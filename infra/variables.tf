variable "cloudflare_account_id" {
  type        = string
  description = "Cloudflare account that owns the Cadence Worker, D1 database, and Zero Trust team."
}

variable "cloudflare_zone_id" {
  type        = string
  description = "Cloudflare zone ID for craigforrest.co.uk."
}

variable "access_team_domain" {
  type        = string
  description = "Existing Zero Trust team hostname, without a scheme or slash."

  validation {
    condition     = can(regex("^[a-z0-9-]+[.]cloudflareaccess[.]com$", var.access_team_domain))
    error_message = "Use the hostname shown in Zero Trust, such as example.cloudflareaccess.com."
  }
}

variable "owner_email" {
  type        = string
  sensitive   = true
  description = "Email address that Cloudflare Access and the Worker permit to sign in."

  validation {
    condition     = can(regex("^[^[:space:]@]+@[^[:space:]@]+$", var.owner_email))
    error_message = "Enter a single email address."
  }
}
