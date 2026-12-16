CREATE INDEX ledger_account_history ON ledger_entries(account_id, transaction_id);
CREATE INDEX audit_actor_history ON audit_logs(actor_id, created_at DESC);
CREATE TRIGGER immutable_transfer BEFORE UPDATE OR DELETE ON transfers FOR EACH ROW EXECUTE FUNCTION immutable_record();
CREATE TRIGGER immutable_audit BEFORE UPDATE OR DELETE ON audit_logs FOR EACH ROW EXECUTE FUNCTION immutable_record();
CREATE TRIGGER immutable_security_event BEFORE UPDATE OR DELETE ON security_events FOR EACH ROW EXECUTE FUNCTION immutable_record();
