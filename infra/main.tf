locals {
  hostname = "cadence.craigforrest.co.uk"
}

resource "cloudflare_worker" "cadence" {
  account_id = var.cloudflare_account_id
  name       = "cadence"

  subdomain = {
    enabled          = false
    previews_enabled = false
  }
}

resource "cloudflare_d1_database" "cadence" {
  account_id = var.cloudflare_account_id
  name       = "cadence"
}

resource "cloudflare_zero_trust_access_application" "cadence" {
  account_id       = var.cloudflare_account_id
  name             = "Cadence"
  type             = "self_hosted"
  domain           = local.hostname
  session_duration = "24h"

  policies = [{
    name       = "Cadence owner"
    decision   = "allow"
    precedence = 1
    include = [{
      email = {
        email = lower(var.owner_email)
      }
    }]
  }]
}

resource "cloudflare_workers_custom_domain" "cadence" {
  account_id = var.cloudflare_account_id
  zone_id    = var.cloudflare_zone_id
  hostname   = local.hostname
  service    = cloudflare_worker.cadence.name

  depends_on = [cloudflare_zero_trust_access_application.cadence]
}
