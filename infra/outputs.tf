output "api_url" {
  description = "VITE_API_URL para el build del frontend."
  value       = aws_apigatewayv2_api.main.api_endpoint
}

output "user_pool_id" {
  value = aws_cognito_user_pool.main.id
}

output "user_pool_client_id" {
  description = "VITE_COGNITO_CLIENT_ID."
  value       = aws_cognito_user_pool_client.web.id
}

output "cognito_domain" {
  description = "VITE_COGNITO_DOMAIN (login gestionado)."
  value       = "https://${aws_cognito_user_pool_domain.main.domain}.auth.${var.region}.amazoncognito.com"
}

output "table_name" {
  value = aws_dynamodb_table.main.name
}
