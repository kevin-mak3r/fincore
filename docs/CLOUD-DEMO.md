# FinCore · Configuración de una demo privada

Estos archivos son plantillas locales. No se ha enlazado un proyecto de Pages, sincronizado un Blueprint ni provisionado una base. El uso de un plan gratuito depende de las cuotas vigentes. Comprobarlas antes de autorizar cualquier alta.

## Flujo previsto

```mermaid
flowchart LR
  B[Navegador] -->|HTTPS| P[Cloudflare Pages]
  P -->|/api/*| F[Pages Function]
  F -->|HTTPS| R[Render · API Spring]
  R -->|JDBC con TLS| D[(Neon PostgreSQL)]
```

React sigue usando rutas relativas. La función recibe la sesión en el origen de Pages, reenvía únicamente la cookie JSESSIONID y conserva el encabezado CSRF y la clave de idempotencia. Rechaza escrituras desde otros orígenes y redirecciones del servidor. Las respuestas del proxy llevan no-store. No se abre CORS global ni se desactiva CSRF.

## Neon

Preparar en el futuro una base exclusiva de demostración y un rol limitado a esa base con permisos para las migraciones Flyway. Usar el endpoint **directo** sin el sufijo pooler. El nombre de base y el host deben coincidir con el proyecto. La [plantilla de valores](../infra/cloud/settings.example) utiliza el almacén de confianza de Java, validación de host y canal autenticado. No guardar la contraseña en la URL, en Git ni en variables VITE. Validar en un entorno autorizado que el certificado y el controlador admitan esa configuración. No degradar TLS ante un fallo.

## Render

El [Blueprint](../infra/cloud/render.yaml) describe un servicio Docker con contexto backend, puerto 8080 y activación automática de despliegues deshabilitada. Una primera creación o sincronización podría iniciar el servicio. No conectarlo como paso de validación. Las tres variables SPRING_DATASOURCE se suministran en el entorno protegido del servidor. No copiar el .env de Docker. No hay claves de administrador ni de demostración preconfiguradas. El pool tiene un máximo de cuatro conexiones y un mínimo de cero inactivas. Revisar consumo de memoria y tiempo de arranque en el plan elegido.

## Cloudflare Pages

| Campo | Valor previsto |
| --- | --- |
| Directorio raíz | frontend |
| Compilación | npm ci && npm run build |
| Salida | dist |
| Node | 22 |
| Función | functions/api/[[path]].js |
| Variable del servidor | FINCORE_API_ORIGIN, origen HTTPS exacto del servicio onrender.com sin ruta ni barra final |

No configurar la variable en previsualizaciones no confiables. La función depende de la estructura de Pages Functions y de la variable del servidor. Publicar solo dist en un servidor estático no ejecutaría el proxy. Las reglas de rutas y cabeceras se copian desde public al compilar.

## Comprobaciones antes de una futura publicación

- Probar con base desechable el arranque Flyway, la disponibilidad, registro, inicio de sesión, CSRF, reintento, CSV y cierre de sesión bajo HTTPS.
- Revisar acceso directo a la URL pública de Render. La función de Pages no convierte el backend en privado. Diseñar una restricción de origen antes de exponer una demo y comprobar los límites por cliente detrás del proxy.
- Verificar el comportamiento al suspender el servicio. Las sesiones en memoria pueden caducar al reiniciar.
- Revisar las cuotas de Functions, compilaciones, egreso, almacenamiento y horas de cómputo. Usar solo datos ficticios. Conservar el respaldo y separar los entornos.

La prueba local `node --test qa/pages.test.mjs` desde frontend simula el servidor. La verificación del esquema de Render solo valida estructura. Ninguna de las dos comprueba una conexión real a la nube.

Referencias oficiales de [Pages Functions](https://developers.cloudflare.com/pages/functions/routing/), [Render](https://render.com/docs/blueprint-spec), [Neon](https://neon.com/docs/connect/connection-pooling) y [TLS en pgJDBC](https://jdbc.postgresql.org/documentation/ssl/).
