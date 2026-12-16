terraform {
  required_version = ">= 1.10, < 2.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
  }
}

provider "aws" {
  region = var.region
  default_tags {
    tags = { Project = "FinCore", Environment = "simulacion" }
  }
}

variable "region" {
  type    = string
  default = "us-east-1"
}

variable "backend_digest" {
  description = "Digest ECR autorizado. Null permite aprovisionar primero la infraestructura base."
  type        = string
  default     = null
  validation {
    condition     = var.backend_digest == null ? true : can(regex("^sha256:[0-9a-f]{64}$", var.backend_digest))
    error_message = "Se requiere un digest sha256."
  }
}

resource "aws_ecr_repository" "api" {
  name                 = "fincore-api"
  image_tag_mutability = "IMMUTABLE"
  image_scanning_configuration {
    scan_on_push = true
  }
}

resource "aws_cloudwatch_log_group" "api" {
  name              = "/fincore/api"
  retention_in_days = 14
}

resource "aws_ecs_cluster" "bank" {
  name = "fincore"
}

resource "aws_db_instance" "bank" {
  identifier                          = "fincore-sim"
  engine                              = "postgres"
  engine_version                      = "17"
  instance_class                      = "db.t4g.micro"
  allocated_storage                   = 20
  storage_encrypted                   = true
  db_name                             = "fincore_db"
  username                            = "fincore_owner"
  manage_master_user_password         = true
  publicly_accessible                 = false
  db_subnet_group_name                = aws_db_subnet_group.private.name
  vpc_security_group_ids              = [aws_security_group.database.id]
  backup_retention_period             = 7
  auto_minor_version_upgrade          = true
  deletion_protection                 = true
  skip_final_snapshot                 = false
  final_snapshot_identifier           = "fincore-sim-final"
  iam_database_authentication_enabled = false
}

resource "aws_secretsmanager_secret" "app" {
  name        = "fincore/app-db-password"
  description = "Contraseña de fincore_app, cargada fuera de Terraform"
}

resource "aws_ecs_express_gateway_service" "api" {
  count                   = var.backend_digest == null ? 0 : 1
  service_name            = "fincore-api"
  cluster                 = aws_ecs_cluster.bank.name
  infrastructure_role_arn = aws_iam_role.infrastructure.arn
  execution_role_arn      = aws_iam_role.execution.arn
  cpu                     = 512
  memory                  = 1024
  health_check_path       = "/actuator/health/readiness"
  wait_for_steady_state   = true

  primary_container {
    image          = "${aws_ecr_repository.api.repository_url}@${var.backend_digest}"
    container_port = 8080
    aws_logs_configuration {
      log_group         = aws_cloudwatch_log_group.api.name
      log_stream_prefix = "backend"
    }
    environment {
      name  = "SPRING_DATASOURCE_URL"
      value = "jdbc:postgresql://${aws_db_instance.bank.endpoint}/fincore_db?sslmode=verify-full&sslrootcert=/etc/ssl/certs/rds-global-bundle.pem"
    }
    environment {
      name  = "SPRING_DATASOURCE_USERNAME"
      value = "fincore_app"
    }
    environment {
      name  = "FINCORE_SECURE_COOKIE"
      value = "true"
    }
    secret {
      name       = "SPRING_DATASOURCE_PASSWORD"
      value_from = aws_secretsmanager_secret.app.arn
    }
  }
  network_configuration {
    subnets         = [for subnet in aws_subnet.web : subnet.id]
    security_groups = [aws_security_group.app.id]
  }
  scaling_target {
    min_task_count = 1
    max_task_count = 1
  }
  depends_on = [
    aws_iam_role_policy_attachment.express,
    aws_iam_role_policy_attachment.execution,
    aws_iam_role_policy.secret,
    aws_route_table_association.web
  ]
}

output "image_repository" { value = aws_ecr_repository.api.repository_url }
output "api_routes" { value = try(aws_ecs_express_gateway_service.api[0].ingress_paths, []) }
output "database_address" { value = aws_db_instance.bank.address }
output "app_secret_arn" { value = aws_secretsmanager_secret.app.arn }
