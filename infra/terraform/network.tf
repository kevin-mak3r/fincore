data "aws_availability_zones" "available" { state = "available" }
locals {
  zones = { for i, az in slice(data.aws_availability_zones.available.names, 0, 2) : tostring(i) => az }
}
resource "aws_vpc" "bank" {
  cidr_block           = "10.84.0.0/16"
  enable_dns_support   = true
  enable_dns_hostnames = true
}
resource "aws_internet_gateway" "web" { vpc_id = aws_vpc.bank.id }
resource "aws_subnet" "web" {
  for_each          = local.zones
  vpc_id            = aws_vpc.bank.id
  availability_zone = each.value
  cidr_block        = cidrsubnet(aws_vpc.bank.cidr_block, 8, tonumber(each.key))
}
resource "aws_route_table" "web" {
  vpc_id = aws_vpc.bank.id
  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.web.id
  }
}
resource "aws_route_table_association" "web" {
  for_each       = aws_subnet.web
  subnet_id      = each.value.id
  route_table_id = aws_route_table.web.id
}
resource "aws_subnet" "database" {
  for_each          = local.zones
  vpc_id            = aws_vpc.bank.id
  availability_zone = each.value
  cidr_block        = cidrsubnet(aws_vpc.bank.cidr_block, 8, 10 + tonumber(each.key))
}
resource "aws_db_subnet_group" "private" {
  name       = "fincore-private"
  subnet_ids = [for subnet in aws_subnet.database : subnet.id]
}
resource "aws_security_group" "app" {
  name_prefix = "fincore-task-"
  vpc_id      = aws_vpc.bank.id
  description = "Identidad adicional de las tareas ECS para PostgreSQL"
}
resource "aws_security_group" "database" {
  name_prefix = "fincore-db-"
  vpc_id      = aws_vpc.bank.id
}
resource "aws_vpc_security_group_ingress_rule" "database" {
  security_group_id            = aws_security_group.database.id
  referenced_security_group_id = aws_security_group.app.id
  ip_protocol                  = "tcp"
  from_port                    = 5432
  to_port                      = 5432
}
