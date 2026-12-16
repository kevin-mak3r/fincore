# Preparación del primer despliegue

El material en `infra/terraform/` representa una arquitectura para una cuenta de pruebas. La siguiente secuencia describe una etapa futura con autorización explícita. La validación local realizada aquí se limita a los esquemas del proveedor y a un plan simulado con datos ficticios.

## 1. Revisar costos y límites

Usa AWS Pricing Calculator para la región elegida. Calcula por separado una tarea Fargate de 0,5 vCPU y 1 GiB durante las horas de funcionamiento, ALB y unidades de capacidad, IPv4 públicas, RDS PostgreSQL db.t4g.micro Single-AZ, 20 GiB de almacenamiento, snapshots y copias, ECR, Secrets Manager, logs, S3, CloudFront y transferencia. Un laboratorio sin usuarios puede seguir generando costos. Configura presupuesto y alertas antes de autorizar el alta. El cambio a dos tareas requiere compartir sesiones y rate limiting. La base Single-AZ tiene una ventana de indisponibilidad durante determinados eventos de mantenimiento. [Calculadora de AWS](https://calculator.aws/) · [Recursos gestionados por Express Mode](https://docs.aws.amazon.com/AmazonECS/latest/developerguide/express-service-work.html)

## 2. Arrancar la base

Usa una cuenta dedicada con un perfil temporal de IAM Identity Center. Registra la región y confirma soporte regional para la clase y motor RDS y para ECS Express Mode. Prepara un bucket S3 separado para el estado privado, con versionado y bloqueo. Copia `infra/terraform/backend.s3.example` a `infra/terraform/backend_override.tf` y configura el backend con la clave `fincore/demo.tfstate`. La guía Terraform explica el ciclo de revisión del plan.

La primera versión usa `backend_digest=null`. El plan incluye VPC, subredes, permisos, bucket de archivos, repositorio ECR, secreto vacío y RDS con protección contra borrado. Anota los outputs tras el primer aprovisionamiento autorizado. La contraseña maestra la administra RDS. Crea la identidad de aplicación desde un cliente temporal en la VPC autorizado mediante el grupo de la tarea. Por ejemplo, dentro de `psql`, conectado a `fincore_db` como administrador:

```sql
CREATE ROLE fincore_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE;
GRANT CONNECT ON DATABASE fincore_db TO fincore_app;
GRANT USAGE, CREATE ON SCHEMA public TO fincore_app;
```

Usa `\password fincore_app` para introducir un valor generado sin incluirlo en el historial SQL. Carga el mismo valor como **texto plano** en el secreto indicado por el output `app_secret_arn`. El rol de ejecución solo puede leer este secreto. En el laboratorio Flyway y el proceso de Spring usan la misma identidad. Para separar funciones en un entorno con más requisitos, ejecuta migraciones con un rol dedicado y concede a la aplicación únicamente acceso a las tablas y funciones que necesita.

## 3. Generar una primera versión

El workflow `.github/workflows/deploy.yml` compila ambos proyectos y exige CI correcto para el mismo commit. Copia el paquete público de autoridades de RDS a la imagen derivada `infra/aws/Dockerfile`. JDBC comprueba tanto la cadena como el nombre del servidor con `sslmode=verify-full`. Antes del despliegue, comprueba vigencia y procedencia del paquete y ensaya la rotación de credenciales en un entorno de prueba. [Certificados y CA de RDS](https://docs.aws.amazon.com/AmazonRDS/latest/UserGuide/UsingWithRDS.SSL.html)

La primera publicación produce un digest en ECR y archivos en el prefijo S3 `releases/<commit>/`. Para la primera activación, fija ese digest en `backend_digest`, revisa el plan y autoriza la creación del servicio Express y la distribución. La causa del orden es que el origen de CloudFront necesita el nombre DNS generado por ECS. El ALB y la tarea se ubican en subredes públicas; ECS administra la comunicación hacia la tarea y el puerto SQL solo permite el grupo de aplicación. Sube los assets versionados al prefijo raíz antes de reemplazar `index.html`. Para las siguientes versiones, el workflow `promote.yml` automatiza esta parte y solo admite una actualización del servicio existente. Si la infraestructura requiere cambios adicionales, pide una revisión separada del plan.

## 4. Verificación posterior a un despliegue autorizado

1. En ECS comprueba que la revisión alcance estado estable y que el balanceador consulte `/actuator/health/readiness`.
2. Abre el output `web_domain` por HTTPS. Comprueba que las respuestas de `/api/` no se almacenen en caché y que la cookie de sesión tenga `Secure` y `HttpOnly`.
3. Con cuentas ficticias, realiza una transferencia usando el formulario, recarga los movimientos y comprueba las dos contrapartidas del asiento desde PostgreSQL privado.
4. Correlaciona el identificador de la petición con `/fincore/api`. Si falla el arranque, revisa eventos ECS, descarga ECR, permisos de Secrets Manager, validez de CA y conectividad hacia RDS.
5. Para revertir, recupera un digest ya probado y su prefijo de frontend. Revisa si el esquema migrado sigue admitiendo esa versión. Una reversión de la imagen no revierte las migraciones de PostgreSQL.

La URL pública de ECS y el dominio de CloudFront se conocen al aprovisionar. No se han creado recursos reales durante la construcción del proyecto.
