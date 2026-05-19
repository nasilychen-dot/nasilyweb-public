variable "access_key" {
  description = "阿里云 AccessKey ID"
  type        = string
  sensitive   = true
}

variable "secret_key" {
  description = "阿里云 AccessKey Secret"
  type        = string
  sensitive   = true
}

variable "ecs_password" {
  description = "ECS root 密码"
  type        = string
  sensitive   = true
}
