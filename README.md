# FinCore · Banca digital simulada

> **Actualización de PostgreSQL**. Compose inicia un volumen nuevo vacío, `fincore_pgdata_alpine17`. El anterior, `fincore_pgdata`, se conserva por separado. Consulta [la validación y las precauciones de migración](docs/FASE5.md) antes de iniciar si tienes datos previos.

Aplicación en español para estudiar una transferencia bancaria de extremo a extremo. Cada cuenta personal empieza con S/ 1000 de demostración, respaldados por un asiento contra la cuenta patrimonial. Puedes crear otra cuenta, transferir entre ellas y descargar tu extracto.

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

## Guías
Empieza por [instalación](docs/SETUP.md), [arquitectura](docs/ARCHITECTURE.md), [Spring Boot](docs/SPRING_BOOT_LEARNING_GUIDE.md) y [base de datos](docs/DATABASE.md). El [informe de estado](PROJECT_STATUS.md) registra las verificaciones realizadas. La infraestructura propuesta y el proceso de despliegue se estudian en [AWS](docs/AWS_DEPLOYMENT_GUIDE.md), [Terraform](docs/TERRAFORM_GUIDE.md) y [CI/CD](docs/CI_CD_GUIDE.md).