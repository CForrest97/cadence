terraform {
  required_version = ">= 1.8.0"

  required_providers {
    cloudflare = {
      source  = "registry.terraform.io/cloudflare/cloudflare"
      version = "~> 5.21.0"
    }
  }
}
