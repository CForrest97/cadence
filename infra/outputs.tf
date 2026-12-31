output "github_actions_variables" {
  description = "Repository variables for the Deploy Cadence workflow."
  value = {
    CADENCE_D1_DATABASE_ID = cloudflare_d1_database.cadence.id
    ACCESS_TEAM_DOMAIN     = var.access_team_domain
    ACCESS_AUD             = cloudflare_zero_trust_access_application.cadence.aud
  }
}

output "url" {
  description = "Cadence production URL."
  value       = "https://${local.hostname}"
}
