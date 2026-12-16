# De un contenedor local a AWS

El navegador carga el JavaScript de React y envía las operaciones a `/api/`. En local, el proxy del frontend entrega esas solicitudes a Spring. En AWS el recorrido propuesto comienza en CloudFront. El comportamiento predeterminado lee archivos estáticos de S3 mediante OAC. El comportamiento de la API reenvía cookies y solicitudes al endpoint HTTPS de ECS y desactiva la caché. Puedes seguir ambos en `infra/terraform/frontend.tf`.

## Cómo leer el diseño

| Concepto | Decisión en FinCore | Archivo |
| --- | --- | --- |
| Región y zona de disponibilidad | Dos zonas en una región. RDS usa un grupo de subredes que abarca ambas. La instancia de demostración es Single-AZ. | `infra/terraform/network.tf` |
| VPC | Una red privada lógica con direccionamiento 10.84.0.0/16. Las subredes web tienen ruta hacia Internet. Las de PostgreSQL conservan solo la ruta local. | `infra/terraform/network.tf` |
| Security group | El grupo adicional de las tareas identifica el origen permitido para TCP 5432. En Express Mode, ECS gestiona los grupos que conectan el balanceador con las tareas. | `infra/terraform/network.tf` |
| IAM | El rol de infraestructura permite a ECS construir el balanceador. El rol de ejecución descarga la imagen, publica logs y lee exclusivamente el secreto de la aplicación. | `infra/terraform/iam.tf` |
| ECR y Fargate | ECR conserva la imagen por digest. Fargate le proporciona CPU y memoria. ECS coordina su estado y despliegue. | `infra/terraform/main.tf` |
| CloudWatch | El proceso Java escribe eventos estructurados en stdout. El driver de logs los envía al grupo /fincore/api con retención de 14 días. | `infra/terraform/main.tf` |
| DNS y TLS | Un dominio permite localizar el servicio. TLS autentica el endpoint y cifra el tráfico. La primera maqueta usa dominios y certificados administrados. | `infra/terraform/frontend.tf` |

SSH permite abrir una sesión remota en un servidor con identidad y permisos adecuados. Este diseño carece de servidores EC2 administrados por el desarrollador. La vía de diagnóstico son los eventos de ECS, la señal de readiness y los logs de CloudWatch. Para el alta inicial del usuario SQL hace falta un cliente efímero autorizado dentro de la VPC.

## Por qué ECS Express Mode

El objetivo es estudiar la operación de una API Java persistente. Con ECS sobre Fargate convencional habría que definir por separado el balanceador, sus listeners, target groups, servicio y escalado. Express Mode administra esos elementos y admite una URL HTTPS para Spring. EC2 con Compose conservaría el flujo local pero trasladaría el parcheo del host, los certificados y la recuperación al equipo. Lambda con API Gateway exigiría adaptar el ciclo de vida de la aplicación y dimensionar las conexiones SQL para invocaciones concurrentes. Para este laboratorio elegimos Express Mode y mantenemos PostgreSQL en RDS.

El límite inicial de una tarea reduce el consumo y conserva sesiones locales dentro de una instancia. Un reemplazo puede cerrar sesiones activas. Para escalar en horizontal habría que compartir sesiones y el contador de límites entre réplicas. La aplicación usa datos ficticios.

[Arquitectura de ECS Express Mode](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/express-service-overview.html) · [Recursos administrados por Express Mode](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/express-service-work.html) · [Acceso privado de CloudFront a S3](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/private-content-restricting-access-to-s3.html)
