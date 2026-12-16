CREATE TABLE users (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text NOT NULL UNIQUE,
 password_hash text NOT NULL, role text NOT NULL DEFAULT 'USER' CHECK(role IN ('USER','ADMIN')),
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX users_email_ci ON users(lower(email));
CREATE TABLE customers(user_id uuid PRIMARY KEY REFERENCES users, display_name text NOT NULL);
CREATE TABLE currencies(code char(3) PRIMARY KEY);
INSERT INTO currencies VALUES ('PEN');
CREATE TABLE bank_accounts(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL DEFAULT 'Cuenta personal',
 currency char(3) NOT NULL REFERENCES currencies, balance numeric(19,2) NOT NULL DEFAULT 0,
 equity boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(equity OR balance>=0)
);
CREATE UNIQUE INDEX equity_per_currency ON bank_accounts(currency) WHERE equity;
INSERT INTO bank_accounts(name,currency,equity) VALUES ('Patrimonio de simulación','PEN',true);
CREATE TABLE account_holders(user_id uuid REFERENCES customers(user_id),account_id uuid REFERENCES bank_accounts,PRIMARY KEY(user_id,account_id));
CREATE TABLE transfers(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor_id uuid NOT NULL REFERENCES users,
 source_id uuid NOT NULL REFERENCES bank_accounts,destination_id uuid NOT NULL REFERENCES bank_accounts,
 amount numeric(19,2) NOT NULL CHECK(amount>0), created_at timestamptz NOT NULL DEFAULT now(), CHECK(source_id<>destination_id)
);
CREATE INDEX transfers_from ON transfers(source_id,created_at DESC);
CREATE INDEX transfers_to ON transfers(destination_id,created_at DESC);
CREATE TABLE ledger_transactions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),transfer_id uuid UNIQUE REFERENCES transfers,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE ledger_entries(transaction_id uuid REFERENCES ledger_transactions, account_id uuid REFERENCES bank_accounts,
 delta numeric(19,2) NOT NULL CHECK(delta<>0),PRIMARY KEY(transaction_id,account_id));
CREATE TABLE idempotency_keys(actor_id uuid REFERENCES users,request_key uuid NOT NULL,transfer_id uuid UNIQUE NOT NULL REFERENCES transfers,PRIMARY KEY(actor_id,request_key));
CREATE TABLE transaction_limits(currency char(3) PRIMARY KEY REFERENCES currencies,per_transfer numeric(19,2) NOT NULL CHECK(per_transfer>0));
INSERT INTO transaction_limits VALUES ('PEN',5000);
CREATE TABLE audit_logs(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,actor_id uuid REFERENCES users,action text NOT NULL,resource_id uuid,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE security_events(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,user_id uuid REFERENCES users,event text NOT NULL,created_at timestamptz NOT NULL DEFAULT now());

CREATE FUNCTION check_book() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF (SELECT count(*)<>2 OR coalesce(sum(delta),0)<>0 FROM ledger_entries WHERE transaction_id=NEW.id)
 THEN RAISE EXCEPTION 'unbalanced_journal'; END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER balanced AFTER INSERT ON ledger_transactions DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_book();
CREATE FUNCTION immutable_record() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'immutable_record'; END $$;
CREATE TRIGGER immutable_entry BEFORE UPDATE OR DELETE ON ledger_entries FOR EACH ROW EXECUTE FUNCTION immutable_record();
CREATE TRIGGER immutable_journal BEFORE UPDATE OR DELETE ON ledger_transactions FOR EACH ROW EXECUTE FUNCTION immutable_record();
CREATE FUNCTION record_pair(src uuid,dst uuid,qty numeric,transfer_ref uuid) RETURNS void LANGUAGE plpgsql AS $$
DECLARE journal uuid;
BEGIN
 INSERT INTO ledger_transactions(transfer_id) VALUES(transfer_ref) RETURNING id INTO journal;
 INSERT INTO ledger_entries VALUES(journal,src,-qty),(journal,dst,qty);
 UPDATE bank_accounts SET balance=balance-qty WHERE id=src;
 UPDATE bank_accounts SET balance=balance+qty WHERE id=dst;
END $$;
CREATE FUNCTION open_account(actor uuid,ccy text,label text) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE account uuid; treasury uuid;
BEGIN
 SELECT id INTO STRICT treasury FROM bank_accounts WHERE equity AND currency=ccy FOR UPDATE;
 INSERT INTO bank_accounts(currency,name) VALUES(ccy,label) RETURNING id INTO account;
 INSERT INTO account_holders VALUES(actor,account);
 PERFORM record_pair(treasury,account,1000,NULL);
 INSERT INTO audit_logs(actor_id,action,resource_id) VALUES(actor,'ACCOUNT_OPENED',account);
 RETURN account;
END $$;
CREATE FUNCTION post_transfer(actor uuid,src uuid,dst uuid,qty numeric,request_key_arg uuid) RETURNS uuid LANGUAGE plpgsql AS $$
DECLARE previous transfers%ROWTYPE; origin bank_accounts%ROWTYPE; target bank_accounts%ROWTYPE; receipt uuid;
BEGIN
 IF qty IS NULL OR qty<=0 OR qty<>round(qty,2) OR qty='NaN'::numeric OR src=dst OR request_key_arg IS NULL THEN RAISE EXCEPTION 'invalid_transfer'; END IF;
 IF NOT EXISTS(SELECT 1 FROM account_holders WHERE user_id=actor AND account_id=src) THEN RAISE EXCEPTION 'account_unavailable'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(actor::text||request_key_arg::text,0));
 SELECT t.* INTO previous FROM transfers t JOIN idempotency_keys k ON k.transfer_id=t.id WHERE k.actor_id=actor AND k.request_key=request_key_arg;
 IF FOUND THEN
  IF (previous.source_id,previous.destination_id,previous.amount) IS DISTINCT FROM (src,dst,qty) THEN RAISE EXCEPTION 'idempotency_conflict'; END IF;
  RETURN previous.id;
 END IF;
 PERFORM id FROM bank_accounts WHERE id IN(src,dst) ORDER BY id FOR UPDATE;
 SELECT * INTO origin FROM bank_accounts WHERE id=src;
 SELECT * INTO target FROM bank_accounts WHERE id=dst;
 IF target.id IS NULL OR target.equity OR origin.currency<>target.currency THEN RAISE EXCEPTION 'account_unavailable'; END IF;
 IF qty>(SELECT per_transfer FROM transaction_limits WHERE currency=origin.currency) THEN RAISE EXCEPTION 'transaction_limit'; END IF;
 IF origin.balance<qty THEN RAISE EXCEPTION 'insufficient_funds'; END IF;
 INSERT INTO transfers(actor_id,source_id,destination_id,amount) VALUES(actor,src,dst,qty) RETURNING id INTO receipt;
 PERFORM record_pair(src,dst,qty,receipt);
 INSERT INTO idempotency_keys VALUES(actor,request_key_arg,receipt);
 INSERT INTO audit_logs(actor_id,action,resource_id) VALUES(actor,'TRANSFER_POSTED',receipt);
 RETURN receipt;
END $$;