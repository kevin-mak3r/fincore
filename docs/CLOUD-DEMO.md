# FinCore · Operación de la demo pública

El [recorrido sin registro](https://fincore-kevin.pages.dev/demo) funciona en memoria. El [acceso con perfil](https://fincore-kevin.pages.dev/) utiliza Pages Functions, Render Free y Neon Free en Ohio. El repositorio permanece privado. La publicación es manual y el Blueprint es una referencia. El uso de un plan gratuito depende de las cuotas vigentes. Comprobarlas antes de autorizar cualquier alta.

## Flujo con perfil

```mermaid
flowchart LR
  B[Navegador] -->|HTTPS| P[Cloudflare Pages]
  P -->|/api/*| F[Pages Function]
  F -->|HTTPS| R[Render · API Spring]
  R -->|JDBC con TLS| D[(Neon PostgreSQL)]
```

React sigue usando rutas relativas. La función recibe la sesión en el origen de Pages, reenvía únicamente la cookie JSESSIONID y conserva el encabezado CSRF y la clave de idempotencia. Rechaza escrituras desde otros orígenes y redirecciones del servidor. Las respuestas del proxy llevan no-store. No se abre CORS global ni se desactiva CSRF.

## Autenticación del proxy

El perfil `render` requiere `FINCORE_PROXY_SECRET`, un valor aleatorio de 32 bytes codificado en 64 caracteres hexadecimales en minúsculas. Generarlo con un gestor de secretos y configurar el mismo valor en los secretos del backend y de la función de Pages. No añadirlo a React, al repositorio, a capturas ni a entornos de vista previa. Al rotarlo, actualizar ambos extremos en una ventana controlada. Una discrepancia interrumpe las solicitudes.

Pages crea cabeceras nuevas para cada petición. Solo toma la IP del encabezado de entrada que proporciona Cloudflare. El filtro Java comprueba el secreto antes de usar la IP para separar los límites de inicio de sesión y registro. El contador está en memoria y se reinicia con cada instancia. La comprobación GET de `/actuator/health/readiness` permanece disponible sin el secreto para el balanceador. La sesión del usuario y CSRF siguen siendo obligatorios donde corresponda.

El perfil activa cookies seguras, limita Tomcat y el pool y expone solo salud en Actuator. El Blueprint ajusta la JVM a un procesador visible, GC serial, compilación de nivel 1 y heap máximo de 192 MiB. El límite de heap no incluye el resto de la memoria nativa. Usar el perfil solo detrás del proxy con HTTPS. Compose local sigue usando la configuración de desarrollo.

## Neon

La base fincore usa PostgreSQL 18 y un rol sin privilegios de administrador con permisos de migración en el esquema public. El laboratorio local usa PostgreSQL 17. Usar el endpoint **directo** sin el sufijo pooler. El nombre de base y el host deben coincidir con el proyecto. La [plantilla de valores](../infra/cloud/settings.example) utiliza el almacén de confianza de Java, validación de host y canal autenticado. No guardar la contraseña en la URL, en Git ni en variables VITE. Validar en un entorno autorizado que el certificado y el controlador admitan esa configuración. No degradar TLS ante un fallo.

## Render

El [Blueprint](../infra/cloud/render.yaml) describe un servicio Docker con contexto backend, puerto 8080 y activación automática de despliegues deshabilitada. Una primera creación o sincronización podría iniciar el servicio. No conectarlo como paso de validación. Las credenciales de conexión y el secreto del proxy se suministran en el entorno protegido del servidor. No copiar el .env de Docker. No hay claves de administrador ni de demostración preconfiguradas. El pool tiene un máximo de cuatro conexiones y un mínimo de cero inactivas. Revisar consumo de memoria y tiempo de arranque en el plan elegido.

## Cloudflare Pages

| Campo | Configuración de referencia |
| --- | --- |
| Directorio raíz | frontend |
| Compilación | npm ci && npm run build |
| Salida | dist |
| Node | 22 para la aplicación. Para Wrangler se usó Node 24 |
| Función | functions/api/[[path]].js |
| Variable del servidor | FINCORE_API_ORIGIN, origen HTTPS exacto del servicio onrender.com sin ruta ni barra final |

No configurar la variable en previsualizaciones no confiables. La función depende de la estructura de Pages Functions y de la variable del servidor. Publicar solo dist en un servidor estático no ejecutaría el proxy. Las reglas de rutas y cabeceras se copian desde public al compilar.

## Comprobaciones antes de cada publicación

- Probar con base desechable el arranque Flyway, la disponibilidad, registro, inicio de sesión, CSRF, reintento, CSV y cierre de sesión bajo HTTPS.
- Revisar acceso directo a la URL pública de Render. La función de Pages no convierte el backend en privado. Verificar el rechazo de accesos sin autenticación de proxy y los límites por cliente en el entorno real. El secreto protege la aplicación pero no sustituye una red privada.
- Verificar el comportamiento al suspender el servicio. Las sesiones en memoria pueden caducar al reiniciar.
- Revisar las cuotas de Functions, compilaciones, egreso, almacenamiento y horas de cómputo. Usar solo datos ficticios. Conservar el respaldo y separar los entornos.

La prueba local `node --test qa/pages.test.mjs` desde frontend simula el servidor. La verificación del esquema de Render solo valida estructura. Ninguna de las dos comprueba una conexión real a la nube.

Referencias oficiales de [Pages Functions](https://developers.cloudflare.com/pages/functions/routing/), [Render](https://render.com/docs/blueprint-spec), [Neon](https://neon.com/docs/connect/connection-pooling) y [TLS en pgJDBC](https://jdbc.postgresql.org/documentation/ssl/).
