resource "aws_apigatewayv2_api" "main" {
  name          = var.name
  protocol_type = "HTTP"

  cors_configuration {
    allow_origins = var.allowed_origins
    allow_methods = ["GET", "PUT", "POST", "DELETE", "OPTIONS"]
    allow_headers = ["authorization", "content-type"]
    max_age       = 3600
  }
}

# Valida el access token de Cognito antes de invocar ninguna Lambda.
resource "aws_apigatewayv2_authorizer" "cognito" {
  api_id           = aws_apigatewayv2_api.main.id
  name             = "cognito"
  authorizer_type  = "JWT"
  identity_sources = ["$request.header.Authorization"]

  jwt_configuration {
    issuer   = "https://${aws_cognito_user_pool.main.endpoint}"
    audience = [aws_cognito_user_pool_client.web.id]
  }
}

resource "aws_apigatewayv2_integration" "kv" {
  api_id                 = aws_apigatewayv2_api.main.id
  integration_type       = "AWS_PROXY"
  integration_uri        = aws_lambda_function.kv.invoke_arn
  payload_format_version = "2.0"
}

locals {
  # Todas van a la misma Lambda; la identidad sale del JWT.
  api_routes = [
    "GET /kv/{key}", "PUT /kv/{key}", "DELETE /kv/{key}",
    "GET /couple/kv/{key}", "PUT /couple/kv/{key}", "DELETE /couple/kv/{key}",
    "GET /couple", "POST /couples", "POST /couples/join",
    "GET /couple/matrix", "PUT /couple/matrix",
    "GET /push/key", "PUT /me/push", "DELETE /me/push",
    "POST /couple/cards/{id}/schedule", "DELETE /couple/cards/{id}/schedule",
  ]
}

resource "aws_apigatewayv2_route" "kv" {
  for_each = toset(local.api_routes)

  api_id             = aws_apigatewayv2_api.main.id
  route_key          = each.key
  target             = "integrations/${aws_apigatewayv2_integration.kv.id}"
  authorization_type = "JWT"
  authorizer_id      = aws_apigatewayv2_authorizer.cognito.id
}

resource "aws_apigatewayv2_stage" "default" {
  api_id      = aws_apigatewayv2_api.main.id
  name        = "$default"
  auto_deploy = true

  # Tope de tráfico: protege la factura si alguien martillea la API.
  default_route_settings {
    throttling_burst_limit = 20
    throttling_rate_limit  = 10
  }
}

# Las tres rutas /kv existían con claves "GET", "PUT" y "DELETE": son las mismas, no se recrean.
moved {
  from = aws_apigatewayv2_route.kv["GET"]
  to   = aws_apigatewayv2_route.kv["GET /kv/{key}"]
}
moved {
  from = aws_apigatewayv2_route.kv["PUT"]
  to   = aws_apigatewayv2_route.kv["PUT /kv/{key}"]
}
moved {
  from = aws_apigatewayv2_route.kv["DELETE"]
  to   = aws_apigatewayv2_route.kv["DELETE /kv/{key}"]
}
