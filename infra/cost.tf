# Presupuesto del proyecto, solo por correo (sin acciones ni alarmas de CloudWatch).
# Mismo patrón que los demás proyectos de la cuenta: <proyecto>-monthly filtrado por la etiqueta
# `project` (ya activada como etiqueta de asignación de costes). La cuenta entera la vigila
# el presupuesto existente account-total-monthly.
resource "aws_budgets_budget" "monthly" {
  name         = "${var.name}-monthly"
  budget_type  = "COST"
  limit_amount = tostring(var.budget_limit_usd)
  limit_unit   = "USD"
  time_unit    = "MONTHLY"

  cost_filter {
    name   = "TagKeyValue"
    values = [format("user:project$%s", var.name)] # → user:project$sintonia
  }

  dynamic "notification" {
    for_each = [50, 80, 100]
    content {
      comparison_operator        = "GREATER_THAN"
      threshold                  = notification.value
      threshold_type             = "PERCENTAGE"
      notification_type          = "ACTUAL"
      subscriber_email_addresses = var.budget_emails
    }
  }

  notification {
    comparison_operator        = "GREATER_THAN"
    threshold                  = 100
    threshold_type             = "PERCENTAGE"
    notification_type          = "FORECASTED"
    subscriber_email_addresses = var.budget_emails
  }
}

# Grupo de los avisos de los mazos programados (ver push.tf). Scheduler: 14 M invocaciones/mes gratis.
resource "aws_scheduler_schedule_group" "cards" {
  name = "${var.name}-cards"
}
