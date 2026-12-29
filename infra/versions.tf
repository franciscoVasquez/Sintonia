terraform {
  required_version = ">= 1.10"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 6.0"
    }
    archive = {
      source  = "hashicorp/archive"
      version = "~> 2.7"
    }
  }

  # Estado en S3 con bloqueo nativo (use_lockfile). El bucket se creó aparte (bootstrap),
  # con versionado, cifrado, acceso público bloqueado y solo TLS; ver infra/README.md.
  # El perfil local se toma de la cadena por defecto (aws login), igual que el provider.
  backend "s3" {
    bucket       = "sintonia-tfstate-854907117229"
    key          = "sintonia/terraform.tfstate"
    region       = "eu-south-2"
    use_lockfile = true
    encrypt      = true
  }
}

provider "aws" {
  region  = var.region
  profile = var.aws_profile

  # Seguro contra despliegues en otra cuenta (en este PC hay perfiles de trabajo).
  allowed_account_ids = [var.aws_account_id]

  default_tags {
    tags = {
      project   = "sintonia"
      managedBy = "terraform"
    }
  }
}
