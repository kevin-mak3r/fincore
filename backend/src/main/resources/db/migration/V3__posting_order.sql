-- Las transacciones que afectan a una misma cuenta ya están serializadas.
ALTER TABLE ledger_transactions ADD COLUMN posting_order bigint GENERATED ALWAYS AS IDENTITY;
CREATE UNIQUE INDEX ledger_posting_order ON ledger_transactions(posting_order);
