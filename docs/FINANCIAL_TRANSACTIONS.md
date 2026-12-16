# Recorrido de una transferencia
Lee backend/src/main/resources/db/migration/V1__banking.sql empezando por post_transfer. La clave de reintento pertenece al usuario. Un bloqueo transaccional serializa solicitudes con la misma clave. Si los tres datos económicos coinciden se devuelve el comprobante anterior. Cambiar uno provoca un conflicto.

Las dos cuentas se bloquean por UUID en orden estable antes de leer fondos. Así, dos débitos concurrentes comprueban el saldo que deja la operación anterior. El aislamiento previsto es READ COMMITTED. El sistema valida moneda, titular, destino, saldo y límite por operación. El límite se guarda en transaction_limits.

record_pair inserta la cabecera, las dos partidas firmadas y actualiza ambos saldos. Un fallo revierte también el comprobante, la clave y la auditoría. Un trigger diferido comprueba las partidas al confirmar la transacción. La cuenta patrimonial financia los 1000 PEN ficticios de cada apertura y es la única que admite saldo negativo.

Conciliación del saldo materializado (una ejecución sana devuelve cero filas):

```sql
SELECT a.id, a.balance, coalesce(sum(e.delta),0) AS contable
FROM bank_accounts a LEFT JOIN ledger_entries e ON e.account_id=a.id
GROUP BY a.id HAVING a.balance <> coalesce(sum(e.delta),0);
```

## Repetir la conciliación del stack
Desde la raíz del proyecto, ejecuta en PowerShell:

```powershell
Get-Content -Raw scripts/reconcile.sql | docker compose exec -T db psql -X -U fincore_app -d fincore_db
```

El script usa una instantánea de solo lectura. Comprueba los saldos materializados, el equilibrio de cada asiento y la correspondencia entre importe, cuentas, comprobante y clave de reintento.
