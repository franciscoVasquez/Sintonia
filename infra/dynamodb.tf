# Tabla única (ver docs/aws-migracion.md). Claves genéricas pk/sk:
#   USER#<sub>    KV#<clave>        → compatibilidad con ApiStore (/kv/{key})
#   COUPLE#<id>   META | LEVEL#... | MATCH#... | CARD#...   (fases siguientes)
resource "aws_dynamodb_table" "main" {
  name         = var.name
  billing_mode = "PAY_PER_REQUEST"
  hash_key     = "pk"
  range_key    = "sk"

  attribute {
    name = "pk"
    type = "S"
  }
  attribute {
    name = "sk"
    type = "S"
  }

  # Cifrado en reposo: DynamoDB cifra siempre; sin bloque server_side_encryption usa la clave
  # propiedad de AWS (sin coste). Una CMK de KMS costaría ~1 $/mes.

  # Los códigos de invitación (CODE#...) caducan solos.
  ttl {
    attribute_name = "ttl"
    enabled        = true
  }

  point_in_time_recovery {
    enabled = true
  }

  deletion_protection_enabled = true
}
