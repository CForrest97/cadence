variable "cloudflare_account_id" {
  type        = string
  description = "Cloudflare account that owns the Cadence Worker, D1 database, and Zero Trust team."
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
