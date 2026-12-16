-- Ejecutar con psql en la base FinCore; una discrepancia produce código de salida 3.
\set ON_ERROR_STOP on
BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY;
DO $$
BEGIN
 IF EXISTS (
  SELECT 1 FROM bank_accounts a LEFT JOIN ledger_entries e ON e.account_id=a.id
  GROUP BY a.id HAVING a.balance<>coalesce(sum(e.delta),0)
 ) THEN RAISE EXCEPTION 'Saldo materializado distinto del ledger'; END IF;
 IF EXISTS (
  SELECT 1 FROM ledger_transactions j LEFT JOIN ledger_entries e ON e.transaction_id=j.id
  GROUP BY j.id HAVING count(e.account_id)<>2 OR sum(e.delta)<>0
 ) THEN RAISE EXCEPTION 'Asiento desequilibrado'; END IF;
 IF EXISTS (
  SELECT 1 FROM transfers t
  LEFT JOIN ledger_transactions j ON j.transfer_id=t.id
  LEFT JOIN ledger_entries debit ON debit.transaction_id=j.id AND debit.account_id=t.source_id
  LEFT JOIN ledger_entries credit ON credit.transaction_id=j.id AND credit.account_id=t.destination_id
  LEFT JOIN idempotency_keys k ON k.transfer_id=t.id AND k.actor_id=t.actor_id
  WHERE debit.delta IS DISTINCT FROM -t.amount OR credit.delta IS DISTINCT FROM t.amount OR k.transfer_id IS NULL
 ) THEN RAISE EXCEPTION 'Transferencia sin contrapartida o clave'; END IF;
END $$;
SELECT current_database() AS base, (SELECT count(*) FROM bank_accounts) AS cuentas,
 (SELECT count(*) FROM transfers) AS transferencias, (SELECT count(*) FROM ledger_entries) AS partidas;
COMMIT;
