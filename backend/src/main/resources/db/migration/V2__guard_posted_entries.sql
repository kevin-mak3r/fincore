CREATE FUNCTION check_entry_book() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF (SELECT count(*)<>2 OR sum(delta)<>0 FROM ledger_entries WHERE transaction_id=NEW.transaction_id)
 THEN RAISE EXCEPTION 'unbalanced_journal'; END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER balanced_entries AFTER INSERT ON ledger_entries DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_entry_book();
