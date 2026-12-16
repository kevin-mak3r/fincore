mock_provider "aws" {
  mock_data "aws_availability_zones" {
    defaults = { names = ["us-east-1a", "us-east-1b"] }
  }
}

run "base_sin_aplicacion" {
  command = plan
  assert {
    condition     = !aws_db_instance.bank.publicly_accessible && aws_db_instance.bank.storage_encrypted && aws_db_instance.bank.manage_master_user_password
    error_message = "La base requiere red privada, cifrado y contraseña maestra administrada."
  }
  assert {
    condition     = length(aws_subnet.database) == 2 && length(aws_subnet.web) == 2 && length(aws_ecs_express_gateway_service.api) == 0
    error_message = "Se esperan dos zonas y ningún servicio ECS antes de seleccionar un digest."
  }
  assert {
    condition     = aws_s3_bucket_public_access_block.web.block_public_policy && aws_s3_bucket_public_access_block.web.restrict_public_buckets
    error_message = "El origen estático debe ser privado."
  }
}
run "digest_invalido" {
  command = plan
  variables { backend_digest = "latest" }
  expect_failures = [var.backend_digest]
}

run "version_candidata" {
  command = plan
  variables {
    backend_digest = "sha256:1111111111111111111111111111111111111111111111111111111111111111"
  }
  assert {
    condition     = length(aws_ecs_express_gateway_service.api) == 1 && length(aws_cloudfront_distribution.web) == 1
    error_message = "Una versión válida debe preparar el servicio y la distribución."
  }
  assert {
    condition     = aws_ecs_express_gateway_service.api[0].health_check_path == "/actuator/health/readiness"
    error_message = "El balanceador debe comprobar disponibilidad de la API y la base."
  }
}
