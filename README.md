# FinCore · Banca digital simulada

**[Explorar la demo sin registro](https://fincore-kevin.pages.dev/demo)** · [Acceso con perfil](https://fincore-kevin.pages.dev/) · [CI](https://github.com/kevin-mak3r/fincore/actions/workflows/ci.yml)

### Recorrido de dos minutos

1. Abre la demo y revisa el saldo de la cuenta principal y sus doce movimientos.
2. En **Transferir**, elige Cuenta principal y Fondo de reserva. Envía S/ 10,25 y confirma la operación.
3. Comprueba el movimiento en **Movimientos** y el total actualizado en **Reportes**. Usa **Reiniciar** para recuperar el estado inicial.

La demo usa datos ficticios en memoria, independientes por pestaña. Se reinicia al recargar. Las operaciones de esta vista no llegan a Spring Boot ni a Neon. El acceso con perfil sí usa la API y persiste los datos. Utiliza únicamente datos ficticios y una contraseña exclusiva. Si Render está en reposo, la primera conexión puede tardar alrededor de un minuto.

Cloudflare Pages sirve React y reenvía /api/* a Render en Ohio. Flyway aplicó cuatro migraciones en Neon PostgreSQL 18. Las pruebas locales usan PostgreSQL 17. Los despliegues son manuales y la CI verifica los cambios de main y las solicitudes de incorporación.

¿Cómo demostrar que una transferencia se registró una sola vez, incluso si el navegador reintenta la solicitud? FinCore permite seguir la operación desde la interfaz hasta las dos partidas contables y contrastar el resultado con los saldos.

**React y TypeScript · Spring Boot 4.2 · PostgreSQL 17 · Docker Compose**

[Arquitectura](docs/ARCHITECTURE.md) · [Contrato HTTP](docs/API.md) · [Pruebas](docs/QA.md) · [Colección Postman](postman/FinCore.postman_collection.json)

## Del navegador al libro contable

El diagrama muestra el laboratorio Docker local. Consulta también la [arquitectura publicada](docs/CLOUD-DEMO.md) y los [resultados de validación](docs/VALIDACION.md).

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

## Recorrido visual

![Resumen de FinCore con saldos, actividad y movimientos](docs/capturas/02-resumen.png)

| Transferencia entre cuentas propias | Reporte con intervalos rápidos |
| --- | --- |
| ![Confirmación del destino](docs/capturas/06-transferencia.png) | ![Reporte del período UTC](docs/capturas/05-reporte.png) |

[Resumen móvil](docs/capturas/02-resumen-movil.png) · [Tema claro](docs/capturas/07-claro.png) · [Más capturas](docs/capturas) · [Preparación para Cloudflare, Render y Neon](docs/CLOUD-DEMO.md)

1. En **Resumen** alterna entre importes por operación y recuento por día UTC. El gráfico usa hasta 20 movimientos de la cuenta elegida, ordenados del más antiguo al más reciente. El eje numérico de importes indica el orden de cada operación. Los importes contables se procesan en el servidor.
2. Usa el ojo para ocultar los saldos disponibles en las tarjetas y el formulario. Los importes de movimientos y reportes siguen visibles. El tema y la privacidad se restablecen al recargar.
3. En **Transferencias**, elige el origen y selecciona otra cuenta propia en la misma moneda. También puedes pegar un identificador externo. El nombre solo se muestra si el destino coincide con una cuenta propia. Verifica los destinos externos por otro canal antes de confirmar.
4. Consulta el comprobante o filtra **Reportes** por los últimos 7, 30 o 90 días. Los intervalos incluyen el día actual en UTC. La barra representa el número de transferencias, no su valor monetario.

Para reproducir la actividad de las capturas en un **laboratorio nuevo y desechable**, establece `FINCORE_DEMO_ACTIVITY=true` junto a la contraseña de demostración antes del primer inicio. Se generan doce transferencias ficticias con sus fechas reales. No se alteran usuarios ni movimientos existentes. No elimines volúmenes para regenerar las capturas.

La conciliación y los ejemplos SQL están en [transacciones financieras](docs/FINANCIAL_TRANSACTIONS.md).


## Comprobar el resultado

En PowerShell, desde la raíz y con los servicios en ejecución, comprueba que cada saldo coincida con sus partidas.

```powershell
Get-Content scripts/reconcile.sql | docker compose exec -T db psql -U fincore_app -d fincore_db
docker compose stop
```

La integración continua crea su propia base temporal. Comprueba Java, React, navegación, carga de lectura, conciliación y Terraform simulado. Los flujos de despliegue y promoción requieren ejecución manual independiente. Para repetir los ensayos de carga utiliza exclusivamente un laboratorio desechable.

## Seguridad y alcance

Simulación educativa de banca con datos ficticios. La aplicación se puede ejecutar localmente sin cuentas de nube. Las plantillas son opcionales. Consulta la [política de seguridad](SECURITY.md) y la [preparación del entorno de demo](docs/CLOUD-DEMO.md) antes de compartir una instancia. Las claves del proxy y de la base de datos nunca deben llegar al navegador.

## Código y atribuciones

El código propio no tiene una licencia de distribución pública asignada. Los componentes de terceros conservan sus licencias. Consulta el [inventario y los avisos de distribución](docs/TERCEROS.md).

## Guías
Empieza por [instalación](docs/SETUP.md), [arquitectura](docs/ARCHITECTURE.md), [Spring Boot](docs/SPRING_BOOT_LEARNING_GUIDE.md) y [base de datos](docs/DATABASE.md). El [informe de validación](docs/VALIDACION.md) registra las verificaciones realizadas. La infraestructura propuesta y el proceso de despliegue se estudian en [AWS](docs/AWS_DEPLOYMENT_GUIDE.md), [Terraform](docs/TERRAFORM_GUIDE.md) y [CI/CD](docs/CI_CD_GUIDE.md).
