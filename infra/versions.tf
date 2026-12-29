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

  # Estado local por ahora (no se sube a git). Cuando haya despliegue desde GitHub Actions,
  # pasar a S3 con bloqueo nativo:
  # backend "s3" {
  #   bucket       = "sintonia-tfstate-<cuenta>"
  #   key          = "sintonia/terraform.tfstate"
  #   region       = "eu-south-2"
  #   use_lockfile = true
  #   encrypt      = true
  # }
}

provider "aws" {
  region = var.region

  default_tags {
    tags = {
      project   = "sintonia"
      managedBy = "terraform"
    }
  }
}
