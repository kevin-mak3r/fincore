# Arquitectura de FinCore
El navegador carga React desde Nginx. frontend/nginx.conf envía /api al servicio backend. Spring Security autentica la sesión antes de que el controlador deserialice el DTO. PostgreSQL es el único origen de los saldos y comprobantes.

```mermaid
flowchart LR
  B[Navegador React] --> N[Nginx]
  N --> S[Spring Security]
  S --> C[BankingController]
  C --> A[BankingService]
  A --> P[(PostgreSQL)]
  P --> L[Ledger y saldos]
```

**Identidad.** backend/src/main/java/pe/fincore/infrastructure/UserRepository.java contiene el repositorio Spring Data de BankUser. La tabla customers almacena el perfil, mientras account_holders permite consultar únicamente las cuentas asociadas al usuario de la sesión.

**Transferencias.** backend/src/main/java/pe/fincore/application/BankingService.java abre una transacción mediante Spring y ejecuta la función post_transfer en PostgreSQL. Esto mantiene bajo el mismo commit los cambios de saldo, la información de reintento, la auditoría y el comprobante.

**Observabilidad.** backend/src/main/resources/application.properties configura logs JSON ECS, health, readiness y métricas. RequestFilter.java genera X-Correlation-ID e introduce el identificador en el contexto del log. El acceso a Actuator se rige por SecurityConfiguration.java. La sesión y el contador de intentos viven en memoria, por lo que el despliegue horizontal requiere coordinación adicional.