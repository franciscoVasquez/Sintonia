variable "region" {
  description = "Región de AWS (España)."
  type        = string
  default     = "eu-south-2"
}

variable "aws_account_id" {
  description = "Única cuenta donde Terraform puede desplegar (cuenta personal)."
  type        = string
  default     = "854907117229"
}

variable "aws_profile" {
  description = "Perfil de ~/.aws a usar. null = cadena por defecto (variables de entorno, [default]...)."
  type        = string
  default     = null
}

variable "name" {
  description = "Prefijo de nombres de recursos."
  type        = string
  default     = "sintonia"
}

variable "allowed_origins" {
  description = "Orígenes web que pueden llamar a la API (CORS) y volver del login de Cognito."
  type        = list(string)
  default = [
    "https://franciscovasquez.github.io",
    "http://localhost:5173",
  ]
}

variable "app_urls" {
  description = "URLs exactas de la app para el callback y el logout de Cognito."
  type        = list(string)
  default = [
    "https://franciscovasquez.github.io/Sintonia/",
    "http://localhost:5173/",
  ]
}

variable "cognito_domain_prefix" {
  description = "Prefijo del dominio de login de Cognito (único en la región; no puede contener 'aws' ni 'cognito')."
  type        = string
  default     = "sintonia-pareja"
}

variable "allow_self_signup" {
  description = "Si es false, solo se pueden crear usuarios desde la consola/CLI (recomendado: la app es para dos personas)."
  type        = bool
  default     = false
}

variable "budget_limit_usd" {
  description = "Presupuesto mensual de la cuenta en USD para la alerta de coste."
  type        = number
  default     = 5
}

variable "budget_emails" {
  description = "Correos que reciben la alerta de AWS Budgets. Ponerlos en terraform.tfvars (no se sube a git)."
  type        = list(string)
}

variable "log_retention_days" {
  description = "Retención de los logs de Lambda."
  type        = number
  default     = 14
}
