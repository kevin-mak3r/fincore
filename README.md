# FinCore · Banca digital simulada

¿Cómo demostrar que una transferencia se registró una sola vez, incluso si el navegador reintenta la solicitud? FinCore permite seguir la operación desde la interfaz hasta las dos partidas contables y contrastar el resultado con los saldos.

**React y TypeScript · Spring Boot 4.2 · PostgreSQL 17 · Docker Compose**

[Arquitectura](docs/ARCHITECTURE.md) · [Contrato HTTP](docs/API.md) · [Pruebas](docs/QA.md) · [Colección Postman](postman/FinCore.postman_collection.json)

## Del navegador al libro contable

```mermaid
flowchart LR
  U[React en el navegador] -->|HTTP local| N[Nginx]
  N -->|/api| S[Spring Boot]
  S -->|JDBC| D[(PostgreSQL)]
  N -->|Recursos estáticos| U
```

| Propiedad | Implementación | Cómo comprobarla |
|---|---|---|
| Idempotencia | Clave por usuario y operación | Repetir la solicitud con la misma clave y comprobar el identificador |
| Partida doble | Dos apuntes de signo opuesto | Ejecutar la conciliación de solo lectura |
| Autorización | Sesión y titularidad de la cuenta | Consultar las pruebas de integración del backend |

Todas las operaciones usan dinero ficticio. Cada cuenta personal comienza con S/ 1 000 de demostración, con contrapartida patrimonial.

> **Actualización de PostgreSQL**. Compose utiliza un volumen independiente, `fincore_pgdata_alpine17`. El anterior, `fincore_pgdata`, se conserva por separado. Consulta [la validación y las precauciones de migración](docs/FASE6.md) antes de iniciar si tienes datos previos.

## Abrir la aplicación
Desde la raíz del repositorio, con Docker Desktop en ejecución:

```powershell
# Solo si aún no existe .env
./scripts/configure.ps1
docker compose up -d --build
docker compose ps
```

Abre http://127.0.0.1:8184. Regístrate con datos ficticios o entra con demo@fincore.example. Su contraseña es el valor de FINCORE_DEMO_PASSWORD en el archivo local .env. El usuario admin@fincore.example usa FINCORE_ADMIN_PASSWORD. El aprovisionamiento de esas identidades es opcional y se controla desde Compose.

## Recorrido
1. Abre Mis cuentas y copia el identificador de destino.
2. En Transferencias elige el origen, escribe el destino y un importe, revisa y confirma.
3. Abre el comprobante, vuelve al resumen y consulta el extracto de cada cuenta.
4. Consulta docs/FINANCIAL_TRANSACTIONS.md para comprobar el saldo contra la suma de partidas en DBeaver.

## Comprobar el resultado

En PowerShell, desde la raíz y con los servicios en ejecución, comprueba que cada saldo coincida con sus partidas.

```powershell
Get-Content scripts/reconcile.sql | docker compose exec -T db psql -U fincore_app -d fincore_db
docker compose stop
```

La integración continua crea su propia base temporal. Comprueba Java, React, navegación, carga de lectura, conciliación y Terraform simulado. Los flujos de despliegue y promoción requieren ejecución manual independiente. Para repetir los ensayos de carga utiliza exclusivamente un laboratorio desechable.

## Guías
Empieza por [instalación](docs/SETUP.md), [arquitectura](docs/ARCHITECTURE.md), [Spring Boot](docs/SPRING_BOOT_LEARNING_GUIDE.md) y [base de datos](docs/DATABASE.md). El [informe de estado](PROJECT_STATUS.md) registra las verificaciones realizadas. La infraestructura propuesta y el proceso de despliegue se estudian en [AWS](docs/AWS_DEPLOYMENT_GUIDE.md), [Terraform](docs/TERRAFORM_GUIDE.md) y [CI/CD](docs/CI_CD_GUIDE.md).