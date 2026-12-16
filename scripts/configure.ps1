$ErrorActionPreference = 'Stop'
$target = Join-Path (Split-Path $PSScriptRoot) '.env'
if (Test-Path -LiteralPath $target) { throw 'Ya existe .env. Se conserva la configuración.' }
function New-LocalPassword {
    $bytes = New-Object byte[] 32
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    [Convert]::ToBase64String($bytes)
}
$content = "FINCORE_DB_ADMIN_PASSWORD=$(New-LocalPassword)`nFINCORE_DB_PASSWORD=$(New-LocalPassword)`n"
$content += "FINCORE_DEMO_PASSWORD=$(New-LocalPassword)`nFINCORE_ADMIN_PASSWORD=$(New-LocalPassword)`n"
[IO.File]::WriteAllText($target, $content)
Write-Host 'Credenciales locales generadas en .env.'
