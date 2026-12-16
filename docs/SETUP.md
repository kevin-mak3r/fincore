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
## Repetir los tests de esta instalación
El clúster de ensayo creado en este equipo se conservó apagado tras las verificaciones. La aplicación sigue funcionando en el contenedor db. Para repetir los tests nativos desde la raíz:

```powershell
$pgBin = 'C:\Program Files\PostgreSQL\17\bin'
& "$pgBin\pg_ctl.exe" -D .local/pgdata -o '-p 55434 -h 127.0.0.1' -l .local/pg.log start
$env:PGHOST='127.0.0.1'
$env:PGPORT='55434'
$env:PGUSER='fincore'
$env:PGDATABASE='fincore_ledger_test'
$env:PGPASSWORD=[IO.File]::ReadAllText((Resolve-Path .local/pgpass))
./scripts/ledger-test.ps1 -Psql "$pgBin\psql.exe"
$env:JAVA_HOME='D:\JetBrains\jbr'
$env:FINCORE_TEST_DB='true'
$env:SPRING_DATASOURCE_URL='jdbc:postgresql://127.0.0.1:55434/fincore_test'
$env:SPRING_DATASOURCE_USERNAME='fincore'
$env:SPRING_DATASOURCE_PASSWORD=$env:PGPASSWORD
Push-Location backend
try {
  & 'D:\JetBrains\plugins\maven-plugin\lib\maven3\bin\mvn.cmd' '-Dmaven.repo.local=.m2' verify
} finally { Pop-Location }
& "$pgBin\pg_ctl.exe" -D .local/pgdata -m fast stop
```

Para pruebas de navegador, utiliza la instalación de Node 22.16 o Node 24 y Edge en este PC. Con el proyecto Docker disponible en 8184, desde frontend ejecuta:

```powershell
npm ci
node --env-file=../.env node_modules/@playwright/test/cli.js test
```

Estas pruebas crean identidades ficticias y hacen operaciones de importe reducido en el entorno de demostración. Los secretos se leen del entorno local.
