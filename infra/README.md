# Infraestructura AWS (Terraform)

Región `eu-south-2`. Todo etiquetado `project=sintonia`. La web sigue en GitHub Pages.

| Fichero | Qué crea |
|---|---|
| `dynamodb.tf` | Tabla única `sintonia` (pk/sk, bajo demanda, PITR, protección de borrado) |
| `cognito.tf` | User pool por correo, dominio de login, cliente SPA (código + PKCE, sin secreto) |
| `branding.tf` | Diseño del login de Cognito (managed login) con la paleta y el logo de la app (`assets/`) |
| `api.tf` | HTTP API con CORS, autorizador JWT de Cognito, rutas `/kv/{key}`, tope de tráfico |
| `lambda.tf` | Lambda `sintonia-kv` (Node 24, arm64), logs 14 días, IAM mínimo |
| `cost.tf` | AWS Budgets mensual (aviso al 80 % real y 100 % previsto) y grupo de EventBridge Scheduler |

## Desplegar

```bash
cd backend && npm install && npm run build   # genera backend/dist/kv
cd ../infra
cp terraform.tfvars.example terraform.tfvars  # poner el correo de la alerta de coste
terraform init
terraform plan
terraform apply
```

Después, crear los dos usuarios (no hay registro abierto):

```bash
aws cognito-idp admin-create-user --region eu-south-2 \
  --user-pool-id $(terraform output -raw user_pool_id) --username <correo>
```

## Notas
- Estado local (`terraform.tfstate`, ignorado por git). Pasar al backend S3 de `versions.tf` antes de desplegar desde CI.
- Sin alarmas de CloudWatch a propósito (la cuenta está cerca del límite gratuito).
