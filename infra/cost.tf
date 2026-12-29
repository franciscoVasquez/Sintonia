# Alerta de coste de toda la cuenta, solo por correo (sin acciones ni alarmas de CloudWatch).
resource "aws_budgets_budget" "monthly" {
  name         = "${var.name}-mensual"
  budget_type  = "COST"
  limit_amount = tostring(var.budget_limit_usd)
  limit_unit   = "USD"
  time_unit    = "MONTHLY"

  notification {
    comparison_operator        = "GREATER_THAN"
    threshold                  = 80
    threshold_type             = "PERCENTAGE"
    notification_type          = "ACTUAL"
    subscriber_email_addresses = var.budget_emails
  }

  notification {
    comparison_operator        = "GREATER_THAN"
    threshold                  = 100
    threshold_type             = "PERCENTAGE"
    notification_type          = "FORECASTED"
    subscriber_email_addresses = var.budget_emails
  }
}

# Grupo para los mazos programados (fase siguiente). Sin coste mientras no haya schedules.
resource "aws_scheduler_schedule_group" "cards" {
  name = "${var.name}-cards"
}
