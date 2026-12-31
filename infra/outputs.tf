output "github_actions_variables" {
  description = "IDs of the provisioned resources used by Deploy Cadence."
  value = {
    CADENCE_D1_DATABASE_ID = cloudflare_d1_database.cadence.id
    ACCESS_AUD             = cloudflare_zero_trust_access_application.cadence.aud
  }
}

output "url" {
  description = "Cadence production URL."
  value       = "https://${local.hostname}"
}
