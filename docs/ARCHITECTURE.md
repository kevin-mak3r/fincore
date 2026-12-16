# Arquitectura de FinCore
El navegador carga React desde Nginx. frontend/nginx.conf envía /api al servicio backend. Spring Security autentica la sesión antes de que el controlador deserialice el DTO. PostgreSQL es el único origen de los saldos y comprobantes.

## Límites de red en Docker Compose

```mermaid
flowchart TB
  B[Navegador] -->|127.0.0.1 puerto 8184| N
  subgraph web[Red web]
    N[Nginx y archivos React] -->|/api en puerto 8080| A[Spring Security y controladores]
  end
  subgraph data[Red interna de datos]
    A --> S[BankingService]
    S -->|JDBC como fincore_app| P[(PostgreSQL 17)]
  end
  L[Cliente SQL local] -->|127.0.0.1 puerto 55433| P
  P --- V[(Volumen persistente)]
```

El controlador y el servicio comparten el mismo proceso Java. El navegador usa un único origen. Los puertos publicados son los predeterminados y se pueden modificar en la configuración local.

## Transferencia y reintento

```mermaid
sequenceDiagram
  actor U as Cliente
  participant A as API Spring
  participant P as PostgreSQL
  U->>A: POST /api/transfers con sesión, CSRF y clave
  A->>P: post_transfer dentro de la transacción
  P->>P: Serializar por actor y clave
  alt Reintento con datos iguales
    P-->>A: Identificador previo
  else Clave reutilizada con datos distintos
    P-->>A: Error, sin nuevo asiento
  else Nueva solicitud
    P->>P: Bloquear cuentas en orden y validar
    alt Operación válida
      P->>P: Saldos, partidas, clave y auditoría
      P-->>A: Identificador nuevo
    else Validación fallida
      P-->>A: Error y reversión
    end
  end
  A-->>U: Comprobante o error
```

La [función SQL](../backend/src/main/resources/db/migration/V1__banking.sql) concentra los invariantes. El [script de conciliación](../scripts/reconcile.sql) los vuelve a comprobar sin modificar registros.

**Identidad.** backend/src/main/java/pe/fincore/infrastructure/UserRepository.java contiene el repositorio Spring Data de BankUser. La tabla customers almacena el perfil, mientras account_holders permite consultar únicamente las cuentas asociadas al usuario de la sesión.

**Transferencias.** backend/src/main/java/pe/fincore/application/BankingService.java abre una transacción mediante Spring y ejecuta la función post_transfer en PostgreSQL. Esto mantiene bajo el mismo commit los cambios de saldo, la información de reintento, la auditoría y el comprobante.

**Observabilidad.** backend/src/main/resources/application.properties configura logs JSON ECS, health, readiness y métricas. RequestFilter.java genera X-Correlation-ID e introduce el identificador en el contexto del log. El acceso a Actuator se rige por SecurityConfiguration.java. La sesión y el contador de intentos viven en memoria, por lo que el despliegue horizontal requiere coordinación adicional.