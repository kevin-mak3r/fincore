param([Parameter(Mandatory)][string]$PgBin)
$ErrorActionPreference='Stop'
if ($env:PGHOST -ne '127.0.0.1' -or $env:PGDATABASE -ne 'fincore_browser_test' -or !$env:PGPORT) { throw 'Se requiere la base temporal fincore_browser_test en localhost.' }
$restore='fincore_restore_'+[guid]::NewGuid().ToString('N').Substring(0,12)
$dump=Join-Path ([IO.Path]::GetTempPath()) "$restore.dump"
function Invoke-FinSql($db,$sql) {
    $out=& "$PgBin/psql.exe" -X -qAt -v ON_ERROR_STOP=1 -d $db -c $sql
    if ($LASTEXITCODE) { throw "Error SQL en $db" }
    return $out
}
function Get-FinSnapshot($db) {
    $tables=Invoke-FinSql $db "select tablename from pg_tables where schemaname='public' order by 1"
    foreach($name in $tables) {
        if ($name -notmatch '^[a-z_]+$') {throw 'Nombre de tabla inesperado'}
        Invoke-FinSql $db "select '$name',count(*),md5(coalesce(string_agg(to_jsonb(t)::text,',' order by to_jsonb(t)::text),'')) from public.$name t"
    }
    Invoke-FinSql $db "select sequencename,last_value from pg_sequences where schemaname='public' order by 1"
}
try {
    $origin=$env:PGDATABASE
    $before=@(Get-FinSnapshot $origin)
    if ([int](Invoke-FinSql $origin 'select count(*) from transfers') -lt 1) {throw 'Se requiere una transferencia de ensayo'}
    & "$PgBin/pg_dump.exe" -Fc -d $origin -f $dump
    if($LASTEXITCODE){throw 'Error de pg_dump'}
    & "$PgBin/createdb.exe" -T template0 $restore
    if($LASTEXITCODE){throw 'Error creando base de ensayo'}
    $created=$true
    & "$PgBin/pg_restore.exe" --exit-on-error --single-transaction -d $restore $dump
    if($LASTEXITCODE){throw 'Error de pg_restore'}
    $after=@(Get-FinSnapshot $restore)
    if (Compare-Object $before $after -SyncWindow 0) {throw 'Diferencia de registros o secuencias'}
    & "$PgBin/psql.exe" -X -v ON_ERROR_STOP=1 -d $restore -f "$PSScriptRoot/reconcile.sql"
    if($LASTEXITCODE){throw 'Error de conciliación'}
    Write-Host "PASS restore: $($before.Count) tablas y secuencias comparadas. Bytes: $((Get-Item $dump).Length)"
} finally {
    if ($created -and $restore -match '^fincore_restore_[a-f0-9]{12}$') {
        & "$PgBin/dropdb.exe" $restore
        if($LASTEXITCODE){Write-Warning "Revisar limpieza de $restore"}
    }
    if(Test-Path -LiteralPath $dump){ Remove-Item -LiteralPath $dump }
}
