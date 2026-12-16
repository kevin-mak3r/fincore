# Integración y publicación de FinCore

## Integración continua

`.github/workflows/ci.yml` define dos jobs independientes. El de aplicación arranca un PostgreSQL efímero con clave aleatoria y nombre `fincore_test`, compila Java 21, ejecuta `mvn verify`, instala a partir de `frontend/package-lock.json`, verifica ESLint y TypeScript, genera los assets y construye ambas imágenes Docker. El job de infraestructura ejecuta formato, inicialización local, validación y pruebas con proveedor simulado. El job conserva los informes JUnit y el XML de cobertura de JaCoCo. En local, tras ejecutar mvn verify con la base de ensayo aislada descrita en SETUP.md, abre backend/target/site/jacoco/index.html. Las métricas de JaCoCo corresponden a las pruebas Java. La CI ejecuta el proxy simulado, Playwright, una carga de lectura de 60 segundos y la conciliación en un entorno desechable. Los ensayos SQL adicionales tienen su propio script.

Cuando Actions está habilitado, al abrir un pull request se comprueba el cambio antes de fusionarlo. Un push a `main` comprueba exactamente el commit que podría publicarse. El token de CI solo puede leer contenido. Esta configuración puede revisarse localmente con `actionlint .github/workflows/ci.yml .github/workflows/deploy.yml .github/workflows/promote.yml`.

## Dos etapas de publicación manual

| Etapa | Requisito | Efecto |
| --- | --- | --- |
| `deploy.yml`, Publicar versión aprobada | Dispatch desde main, `ENABLE_AWS_RELEASE=true`, entorno `fincore-demo`, CI correcto para el SHA | Genera imagen inmutable y distribuye archivos al prefijo S3 de la versión. Reintentar reutiliza la etiqueta ECR inmutable del SHA. |
| `promote.yml`, Activar versión preparada | Segundo dispatch, entorno `fincore-promotion`, publicación aprobada para el mismo SHA, servicio y distribución ya existentes | Lee el estado remoto, aplica un plan limitado a la revisión del servicio, espera estabilidad, copia assets y por último el HTML, e invalida CloudFront. |

GitHub debe configurar ambos entornos para requerir revisores, impedir autoaprobación y permitir despliegues únicamente desde la rama protegida main. La protección disponible depende del plan y la visibilidad del repositorio. Si tu cuenta no puede imponer esas restricciones, mantén el interruptor de publicación desactivado. La publicación manual y la activación comparten un único grupo de concurrencia.

Configura la variable de repositorio `ENABLE_AWS_RELEASE` solamente al autorizar el uso de la cuenta. En los entornos define `AWS_REGION`, `IMAGE_REPOSITORY` (URI ECR completa sin etiqueta), `WEB_BUCKET`; en publicación `AWS_RELEASE_ROLE_ARN`; en promoción `AWS_PROMOTION_ROLE_ARN`, `FINCORE_STATE_BUCKET` y `DISTRIBUTION_ID`. La base de infraestructura y su estado deben existir previamente. Mantén la distribución y el bucket vinculados al mismo entorno. La guía AWS cubre el primer arranque.

## Identidad temporal con OIDC

Configura en IAM el proveedor `https://token.actions.githubusercontent.com`, audiencia `sts.amazonaws.com`. En cada rol, limita la acción `sts:AssumeRoleWithWebIdentity` al proveedor de esa cuenta y usa condiciones `StringEquals` para audiencia y sujeto exacto. Un sujeto clásico para el primer entorno tiene la forma `repo:ORGANIZACION/REPO:environment:fincore-demo`. Para el segundo, el sufijo es `environment:fincore-promotion`. Comprueba si el repositorio usa el formato con IDs inmutables y ajusta la condición al sujeto efectivo. El permiso `id-token: write` de cada job habilita la solicitud de una identidad temporal. [Instrucciones de GitHub para OIDC en AWS](https://docs.github.com/en/actions/how-tos/secure-your-work/security-harden-deployments/oidc-in-aws)

El rol de publicación necesita obtener un token ECR, consultar o subir imágenes exclusivamente al repositorio autorizado y escribir el prefijo de versiones de S3. El rol de promoción necesita lectura del estado y su bloqueo, acceso de actualización al servicio concreto, lectura del digest, lectura y copia de objetos del bucket del frontend y permisos de invalidación sobre su distribución. Si necesita pasar roles, limita `iam:PassRole` a los ARN de ejecución e infraestructura del servicio y a ECS. Revisa las acciones efectivas con un plan antes de entregar permisos de cambio. Los roles de GitHub se preparan en la cuenta durante esa etapa y son distintos de los roles ECS declarados en `infra/terraform/iam.tf`.

## Interpretación de resultados

`actionlint` valida sintaxis y expresiones de Actions. Los simulacros Terraform validan propiedades declarativas. Solo una ejecución posterior del workflow en un repositorio autorizado podrá acreditar el resultado del pipeline en GitHub.
