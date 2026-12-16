# Modelo de datos
Las migraciones versionadas viven en backend/src/main/resources/db/migration. Flyway registra su versión y checksum en flyway_schema_history. Añade una versión nueva para evolucionar una instalación existente.

| Relación | Ejemplo del dominio |
|---|---|
| users → customers → account_holders ← bank_accounts | Una identidad tiene perfil y titularidad explícita |
| currencies → bank_accounts / transaction_limits | La moneda fija el límite por operación |
| transfers → ledger_transactions → ledger_entries | El comprobante enlaza con cargos y abonos |
| idempotency_keys → transfers | Una clave por actor identifica un único resultado |
| users → audit_logs / security_events | Se distinguen actos de negocio y eventos de autenticación |

El balance usa NUMERIC(19,2). En Java se recibe BigDecimal y el DTO de salida usa cadenas decimales para conservar precisión en JSON. Los índices transfers_from y transfers_to sirven el historial por cuenta y fecha. Una restricción de unicidad parcial limita cada moneda a una sola cuenta patrimonial. Para observar las claves e índices abre la tabla en DBeaver y revisa la pestaña Propiedades.

Para seguir un comprobante, sustituye el parámetro de DBeaver por el UUID que muestra la web:

```sql
SELECT t.id, e.account_id, e.delta
FROM transfers t
JOIN ledger_transactions j ON j.transfer_id=t.id
JOIN ledger_entries e ON e.transaction_id=j.id
WHERE t.id=:transfer_id;
```