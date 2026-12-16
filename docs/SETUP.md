# Ejecución local en Windows

> **Actualización de PostgreSQL**. Compose utiliza un volumen independiente, `fincore_pgdata_alpine17`. El anterior, `fincore_pgdata`, se conserva por separado. Consulta [la validación y las precauciones de migración](FASE6.md) antes de iniciar si tienes datos previos.

Abre PowerShell en la raíz del repositorio. Docker Desktop debe estar en modo de contenedores Linux. Ejecuta scripts/configure.ps1 una sola vez para generar las contraseñas criptográficamente aleatorias en .env. Conserva el archivo local, ya que el volumen retiene las credenciales que se usaron al inicializarlo. Si el puerto 8184 o 55433 está ocupado, define FINCORE_WEB_PORT o FINCORE_DB_PORT en ese archivo antes de iniciar.

| Comando | Uso |
|---|---|
| docker compose up -d --build | Compilar el código y arrancar los tres servicios |
| docker compose up -d | Volver a iniciar usando las imágenes locales |
| docker compose ps | Comprobar estado y puertos publicados |
| docker compose logs --tail 50 backend | Investigar el arranque y Flyway |
| docker compose logs -f frontend | Seguir peticiones y errores del proxy |
| docker compose down | Parar el proyecto y retirar sus contenedores, conservando el volumen |

La web y /api comparten origen. Comprueba el servidor web en http://127.0.0.1:8184/healthz y la API en http://127.0.0.1:8184/api/auth/csrf. Obtener un token CSRF no inicia una sesión autenticada.

Para estudiar los datos sigue docs/DBEAVER_GUIDE.md. Para ejecutar los ensayos SQL configura PGHOST, PGPORT, PGUSER, PGPASSWORD y PGDATABASE=fincore_ledger_test apuntando a una base aislada, aplica los SQL versionados en orden y ejecuta scripts/ledger-test.ps1 con PowerShell 7. El script añade usuarios de ensayo con UUID nuevos en cada ejecución.
## Pruebas Java aisladas

Desde la raíz, usa Java 21, Maven y Docker Compose. Estas instrucciones requieren un proyecto de Compose nuevo, sin servicios previos en sus puertos. `configure.ps1` debe haber generado el archivo local .env. Los comandos usan contraseñas locales, nunca de producción. La contraseña de prueba solo vive en el proceso de PowerShell.

```powershell
$project = 'fincore-test-' + [guid]::NewGuid().ToString('N').Substring(0, 8)
$env:FINCORE_DB_PORT = '55434'
try {
  docker compose -p $project up -d --build --wait db
  if ($LASTEXITCODE) { throw 'No se inició el laboratorio' }
  docker compose -p $project exec -T db createdb -U postgres -O fincore_app fincore_test
  if ($LASTEXITCODE) { throw 'No se creó fincore_test' }
  $env:FINCORE_TEST_DB = 'true'
  $env:SPRING_DATASOURCE_URL = 'jdbc:postgresql://127.0.0.1:55434/fincore_test'
  $env:SPRING_DATASOURCE_USERNAME = 'fincore_app'
  $env:SPRING_DATASOURCE_PASSWORD = ((Get-Content .env | Where-Object { $_ -match '^FINCORE_DB_PASSWORD=' }) -split '=',2)[1]
  mvn -f backend/pom.xml verify
  if ($LASTEXITCODE) { throw 'Falló Maven' }
} finally {
  docker compose -p $project down -v
  Remove-Item Env:FINCORE_TEST_DB,Env:SPRING_DATASOURCE_URL,Env:SPRING_DATASOURCE_USERNAME,Env:SPRING_DATASOURCE_PASSWORD,Env:FINCORE_DB_PORT -ErrorAction SilentlyContinue
}
```

Ejecutar en una sesión nueva y sin variables previas de FinCore. El comando de limpieza se limita al proyecto desechable generado. No usar `down -v` en el proyecto habitual.

## Navegador

Para pruebas de navegador, utiliza la instalación de Node 22.16 o Node 24 y Edge en tu equipo. Con el proyecto Docker disponible en 8184, desde frontend ejecuta:

```powershell
npm ci
node --env-file=../.env node_modules/@playwright/test/cli.js test
```

Estas pruebas crean identidades ficticias y hacen operaciones de importe reducido en el entorno de demostración. Los secretos se leen del entorno local.
