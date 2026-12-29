# Avisos push de los mazos programados.
#
# Al crear una tarjeta, la Lambda crea un schedule de un solo uso at(...) en el grupo sintonia-cards
# (ActionAfterCompletion DELETE: se borra al dispararse). Scheduler, con este rol, invoca la misma
# Lambda, que manda el push al otro miembro de la pareja.
#
# Las claves VAPID viven en SSM Parameter Store (SecureString) y las crea la propia Lambda la primera
# vez: así la privada no pasa por git, por variables del build ni por el estado de Terraform.
# Terraform no gestiona ese parámetro; si se borra, la Lambda genera otro par y hay que volver
# a activar los avisos en cada móvil.

locals {
  vapid_param_name = "/${var.name}/vapid"
  vapid_param_arn  = "arn:aws:ssm:${var.region}:${var.aws_account_id}:parameter${local.vapid_param_name}"
}

data "aws_iam_policy_document" "scheduler_assume" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["scheduler.amazonaws.com"]
    }
    # Solo schedules de esta cuenta y de este grupo.
    condition {
      test     = "StringEquals"
      variable = "aws:SourceAccount"
      values   = [var.aws_account_id]
    }
    condition {
      test     = "ArnEquals"
      variable = "aws:SourceArn"
      values   = [aws_scheduler_schedule_group.cards.arn]
    }
  }
}

resource "aws_iam_role" "scheduler" {
  name               = "${var.name}-scheduler"
  assume_role_policy = data.aws_iam_policy_document.scheduler_assume.json
}

data "aws_iam_policy_document" "scheduler" {
  statement {
    sid       = "InvokeKv"
    actions   = ["lambda:InvokeFunction"]
    resources = [aws_lambda_function.kv.arn, "${aws_lambda_function.kv.arn}:*"]
  }
}

resource "aws_iam_role_policy" "scheduler" {
  name   = "${var.name}-scheduler"
  role   = aws_iam_role.scheduler.id
  policy = data.aws_iam_policy_document.scheduler.json
}
