# Leer y verificar Terraform

Trabaja desde `D:\Repositorio\OWN-PROYECT\04-FinCore\infra\terraform`. El módulo declara la topología en `network.tf`, los permisos en `iam.tf`, el servicio en `main.tf` y la distribución en `frontend.tf`. Terraform compara estos archivos con su estado y con los datos del proveedor.

## Ejercicio local

```powershell
$tf = '..\..\.tools\terraform\terraform.exe'
& $tf fmt -recursive -check
& $tf init -backend=false -input=false -lockfile=readonly
& $tf validate
& $tf test
```

`fmt` sin `-check` ordena la presentación de HCL. `init` instala el proveedor identificado en `.terraform.lock.hcl`. `validate` comprueba expresiones y esquemas con ese proveedor. `test` usa datos simulados declarados en `tests/topology.tftest.hcl`. Puedes modificar temporalmente una aserción y ver exactamente qué propiedad incumple. La prueba de red verifica el cifrado y aislamiento declarados. Una segunda prueba rechaza una etiqueta mutable como `latest`. La tercera comprueba que un digest válido prepara un servicio ECS y una distribución con el endpoint de readiness esperado.

## Ciclo con una cuenta AWS autorizada

| Comando | Qué hace | Qué revisar |
| --- | --- | --- |
| `terraform init` | Configura el backend de estado y los plugins. | Antes de trabajo compartido, configura un bucket privado con versionado, cifrado y bloqueo S3. Usa `backend.s3.example` con parámetros de backend, sin claves. |
| `terraform plan -out=revision.tfplan` | Consulta la cuenta, calcula altas, cambios y reemplazos. | Perfil temporal, región, estado correcto y costo de recursos. |
| `terraform show revision.tfplan` | Expone el plan guardado. | Revisar especialmente red pública, permisos y efectos sobre datos. Los planes pueden contener datos sensibles. |
| `terraform apply revision.tfplan` | Ejecuta ese plan e impacta servicios facturables. | Solo en la etapa futura autorizada y después de revisar el plan. |
| `terraform destroy` | Solicita eliminar recursos del estado. | Requiere autorización adicional y un plan de recuperación. RDS tiene protección contra borrado. El snapshot final y las copias pueden seguir facturando. |

En la promoción, el estado debe estar ya inicializado en el bucket aprobado con la clave `fincore/demo.tfstate`. Las contraseñas se cargan directamente en Secrets Manager. Terraform administra el contenedor del secreto y la referencia ARN. Nunca se debe registrar su valor en `.tfvars`. El digest se suministra como `backend_digest`; `null` representa la etapa base. Volver a `null` tras desplegar eliminaría la distribución y el servicio, por lo que debe conservarse el digest de la última promoción.

[Recurso ECS Express del proveedor AWS](https://registry.terraform.io/providers/hashicorp/aws/latest/docs/resources/ecs_express_gateway_service) · [Backend S3 de Terraform](https://developer.hashicorp.com/terraform/language/backend/s3)
