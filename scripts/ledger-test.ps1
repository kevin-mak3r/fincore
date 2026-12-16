# Requires PowerShell 7, PostgreSQL 17 and an isolated migrated test database.
param([string]$Psql = 'psql')
$ErrorActionPreference='Stop'
if ($env:PGDATABASE -ne 'fincore_ledger_test') { throw 'Se requiere PGDATABASE=fincore_ledger_test' }
function Invoke-Sql([string]$statement) {
    $result = & $Psql -X -qAt -v ON_ERROR_STOP=1 -c $statement
    if ($LASTEXITCODE) { throw 'Falló el escenario SQL' }
    return $result
}
$actor = [guid]::NewGuid().ToString()
$key = [guid]::NewGuid().ToString()
Invoke-Sql "INSERT INTO users(id,email,password_hash) VALUES('$actor','$actor@test.invalid','disabled'); INSERT INTO customers VALUES('$actor','Ensayo');"
$src = Invoke-Sql "SELECT open_account('$actor','PEN','Origen')"
$dst = Invoke-Sql "SELECT open_account('$actor','PEN','Destino')"
$first = Invoke-Sql "SELECT post_transfer('$actor','$src','$dst',250,'$key')"
$repeat = Invoke-Sql "SELECT post_transfer('$actor','$src','$dst',250,'$key')"
if ($first -ne $repeat) { throw 'Comprobante duplicado' }
function Assert-Rejected([string]$query,[string]$reason) {
    $result = & $Psql -X -qAt -v ON_ERROR_STOP=1 -c $query 2>&1
    if ($LASTEXITCODE -eq 0 -or (($result -join ' ') -notmatch $reason)) { throw "Se esperaba $reason" }
}
Assert-Rejected "SELECT post_transfer('$actor','$src','$dst',251,'$key')" 'idempotency_conflict'
Assert-Rejected "SELECT post_transfer(gen_random_uuid(),'$src','$dst',1,gen_random_uuid())" 'account_unavailable'
Assert-Rejected "SELECT post_transfer('$actor','$src','$dst',751,gen_random_uuid())" 'insufficient_funds'
Assert-Rejected "SELECT post_transfer('$actor','$src','$dst',5001,gen_random_uuid())" 'transaction_limit'
Invoke-Sql "BEGIN; SELECT post_transfer('$actor','$src','$dst',75,gen_random_uuid()); ROLLBACK;" | Out-Null
# Two independent sessions compete for the remaining 750 PEN.
$results = 1..2 | ForEach-Object -Parallel {
    $stmt = "SELECT post_transfer('$using:actor','$using:src','$using:dst',700,gen_random_uuid())"
    $response = & $using:Psql -XAt -v ON_ERROR_STOP=1 -c $stmt 2>&1
    if (!$LASTEXITCODE) { 'posted' } elseif (($response -join ' ') -match 'insufficient_funds') { 'rejected' } else { 'unexpected' }
} -ThrottleLimit 2
if (($results | Sort-Object) -join ',' -ne 'posted,rejected') { throw "Concurrencia incorrecta $results" }
$ok = Invoke-Sql "SELECT (SELECT balance=50 FROM bank_accounts WHERE id='$src') AND (SELECT balance=1950 FROM bank_accounts WHERE id='$dst') AND (SELECT count(*)=2 FROM transfers WHERE actor_id='$actor') AND (SELECT count(*)=2 FROM audit_logs WHERE actor_id='$actor' AND action='TRANSFER_POSTED') AND NOT EXISTS(SELECT transaction_id FROM ledger_entries GROUP BY transaction_id HAVING sum(delta)<>0 OR count(*)<>2)"
if ($ok -ne 't') { throw 'Falló la conciliación final' }
Write-Host 'PASS: transferencia, reintento, conflicto, titularidad, fondos, límite, rollback, concurrencia, auditoría y partida doble.'
