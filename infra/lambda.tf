# Lambda /kv/{key}: compatibilidad con ApiStore. Código en backend/ (npm run build → backend/dist/kv).
data "archive_file" "kv" {
  type        = "zip"
  source_dir  = "${path.module}/../backend/dist/kv"
  output_path = "${path.module}/.build/kv.zip"
}

resource "aws_cloudwatch_log_group" "kv" {
  name              = "/aws/lambda/${var.name}-kv"
  retention_in_days = var.log_retention_days
}

data "aws_iam_policy_document" "lambda_assume" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "kv" {
  name               = "${var.name}-kv"
  assume_role_policy = data.aws_iam_policy_document.lambda_assume.json
}

data "aws_iam_policy_document" "kv" {
  statement {
    sid       = "Logs"
    actions   = ["logs:CreateLogStream", "logs:PutLogEvents"]
    resources = ["${aws_cloudwatch_log_group.kv.arn}:*"]
  }

  # Filas de usuario, pareja e invitaciones. La Lambda fija el pk a partir del `sub` del JWT
  # y comprueba la pertenencia a la pareja antes de tocar COUPLE#...
  statement {
    sid       = "KvItems"
    actions   = ["dynamodb:GetItem", "dynamodb:PutItem", "dynamodb:DeleteItem", "dynamodb:UpdateItem"]
    resources = [aws_dynamodb_table.main.arn]
    condition {
      test     = "ForAllValues:StringLike"
      variable = "dynamodb:LeadingKeys"
      values   = ["USER#*", "COUPLE#*", "CODE#*"]
    }
  }

  # Claves VAPID de Web Push: la Lambda las crea la primera vez (sin sobrescribir) y las lee.
  # Solo este parámetro. SecureString con la clave gestionada aws/ssm (su política ya permite
  # cifrar y descifrar vía SSM dentro de la cuenta).
  statement {
    sid       = "VapidParam"
    actions   = ["ssm:GetParameter", "ssm:PutParameter", "ssm:AddTagsToResource"]
    resources = [local.vapid_param_arn]
  }

  # Avisos de tarjetas: schedules de un solo uso, solo dentro del grupo sintonia-cards.
  statement {
    sid       = "CardSchedules"
    actions   = ["scheduler:CreateSchedule", "scheduler:UpdateSchedule", "scheduler:DeleteSchedule"]
    resources = ["arn:aws:scheduler:${var.region}:${var.aws_account_id}:schedule/${aws_scheduler_schedule_group.cards.name}/*"]
  }

  statement {
    sid       = "PassSchedulerRole"
    actions   = ["iam:PassRole"]
    resources = [aws_iam_role.scheduler.arn]
    condition {
      test     = "StringEquals"
      variable = "iam:PassedToService"
      values   = ["scheduler.amazonaws.com"]
    }
  }
}

resource "aws_iam_role_policy" "kv" {
  name   = "${var.name}-kv"
  role   = aws_iam_role.kv.id
  policy = data.aws_iam_policy_document.kv.json
}

resource "aws_lambda_function" "kv" {
  function_name    = "${var.name}-kv"
  role             = aws_iam_role.kv.arn
  runtime          = "nodejs24.x"
  architectures    = ["arm64"]
  handler          = "index.handler"
  filename         = data.archive_file.kv.output_path
  source_code_hash = data.archive_file.kv.output_base64sha256
  memory_size      = 256
  timeout          = 10 # el disparo de una tarjeta envía varios push

  environment {
    variables = {
      TABLE_NAME         = aws_dynamodb_table.main.name
      VAPID_PARAM        = local.vapid_param_name
      VAPID_SUBJECT      = var.app_urls[0]
      SCHEDULE_GROUP     = aws_scheduler_schedule_group.cards.name
      SCHEDULER_ROLE_ARN = aws_iam_role.scheduler.arn
    }
  }

  logging_config {
    log_format            = "JSON"
    log_group             = aws_cloudwatch_log_group.kv.name
    application_log_level = "INFO"
    system_log_level      = "WARN"
  }

  depends_on = [aws_iam_role_policy.kv]
}

resource "aws_lambda_permission" "kv_api" {
  statement_id  = "AllowHttpApi"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.kv.function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_apigatewayv2_api.main.execution_arn}/*/*"
}
