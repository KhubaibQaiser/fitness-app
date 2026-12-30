variable "project_name" {
  type        = string
  description = "Base name for the Neon project and the Vercel web project."
  default     = "gymos-pilot"
}

variable "github_repo" {
  type        = string
  description = "GitHub repo as owner/name (must match the Vercel Git integration)."
  default     = "KhubaibQaiser/fitness-app"
}

variable "git_production_branch" {
  type        = string
  description = "Branch that triggers production deploys on Vercel."
  default     = "main"
}

variable "neon_org_id" {
  type        = string
  description = "Neon Organization ID (Console → Settings → General). Required by Neon’s API."
}

variable "neon_region_id" {
  type        = string
  description = "Neon region id (e.g. aws-ap-southeast-1, aws-us-east-1)."
  default     = "aws-ap-southeast-1"
}

variable "neon_pg_version" {
  type        = number
  description = "Postgres major version for the Neon project."
  default     = 17
}

variable "vercel_framework" {
  type        = string
  description = "Vercel framework preset."
  default     = "nextjs"
}

variable "manage_vercel_git" {
  type        = bool
  description = "Connect the GitHub repo to the Vercel project (requires Vercel GitHub app installed)."
  default     = true
}

# --- Vercel API migration (ADR-0016). Everything below is off by default, so an
# --- existing `tofu plan` shows no change until you opt in.

variable "manage_vercel_api" {
  type        = bool
  description = "Create the Vercel project that hosts the API (apps/api). Off until the Phase 0 spike is ready."
  default     = false
}

variable "api_project_name" {
  type        = string
  description = "Vercel project name for the API."
  default     = "gymos-api"
}

variable "api_serverless_region" {
  type        = string
  description = "Vercel function region; keep it next to Neon (aws-ap-southeast-1 is Singapore, sin1)."
  default     = "sin1"
}

variable "api_tenant_manifest_path" {
  type        = string
  description = "TENANT_MANIFEST_PATH for the Vercel API. The build copies infra/tenants/*.json to apps/api/tenants/ and vercel.json bundles it. UNVERIFIED: the runtime cwd; confirm on the first preview."
  default     = "tenants/pilot.json"
}

variable "api_origin" {
  type        = string
  description = <<-EOT
    Public HTTPS origin of the API (no trailing slash) that the web app proxies /v1, /gate
    and /health to (API_ORIGIN), so Next.js rewrites keep the gate cookie same-origin.
    It sets API_ORIGIN for both the production and preview targets of the web project.
    No default: a plan without it fails rather than pointing the web app at nothing.
  EOT

  validation {
    condition     = can(regex("^https://[^/]+$", var.api_origin))
    error_message = "api_origin must be an https:// origin with no path or trailing slash."
  }
}

variable "web_domain" {
  type        = string
  description = "Custom domain for the web project (e.g. gymos.khubaibqaiser.com). Empty = none. DNS lives in the demo-infra repo."
  default     = ""

  validation {
    condition     = can(regex("^[a-z0-9.-]*$", var.web_domain))
    error_message = "web_domain must be a lowercase host, with no scheme, port or path."
  }
}

variable "api_domain" {
  type        = string
  description = "Custom domain for the API project (e.g. gymos-api.khubaibqaiser.com). Attach at the cutover rehearsal, not earlier. Ignored unless manage_vercel_api is true."
  default     = ""
}

variable "manage_neon_test_branch" {
  type        = bool
  description = "Create a copy-on-write Neon branch + pooled endpoint for testing the Vercel API against production-shaped data."
  default     = false
}

variable "api_use_production_db" {
  type        = bool
  description = "CUTOVER STEP: point the Vercel API at the production Neon branch instead of the vercel-test branch."
  default     = false
}

# Secrets arrive as TF_VAR_* from CI secrets. State is client-side encrypted on R2 (versions.tf).
variable "api_jwt_access_secret" {
  type        = string
  description = "JWT_ACCESS_SECRET for the Vercel API (>= 32 chars). Required when manage_vercel_api is true."
  default     = ""
  sensitive   = true
}

variable "api_otp_pepper" {
  type        = string
  description = "OTP_PEPPER for the Vercel API. Required when manage_vercel_api is true."
  default     = ""
  sensitive   = true
}

variable "api_resend_api_key" {
  type        = string
  description = "RESEND_API_KEY for the Vercel API. Required when manage_vercel_api is true."
  default     = ""
  sensitive   = true
}

variable "api_web_origin" {
  type        = string
  description = "WEB_ORIGIN for the Vercel API: the web app's address. Used while web_domain is empty; a web_domain replaces it."
  default     = "https://gymos-pilot.vercel.app"

  validation {
    condition     = can(regex("^https://[a-z0-9.-]+$", var.api_web_origin))
    error_message = "api_web_origin must be https:// and a lowercase host, with no port, path or trailing slash."
  }
}

variable "api_turnstile_site_key" {
  type        = string
  description = "TURNSTILE_SITE_KEY for the Vercel API (public). Required when manage_vercel_api is true."
  default     = ""
}

variable "api_turnstile_secret_key" {
  type        = string
  description = "TURNSTILE_SECRET_KEY for the Vercel API. Required when manage_vercel_api is true."
  default     = ""
  sensitive   = true
}

variable "api_posthog_project_token" {
  type        = string
  description = "PostHog project token for the Vercel API and web projects. Optional: empty leaves the setting off both."
  default     = ""
  sensitive   = true
}

variable "api_email_from" {
  type        = string
  description = "EMAIL_FROM for the Vercel API (a verified sender, never resend.dev)."
  default     = ""
}

variable "vercel_team_id" {
  type        = string
  description = "Vercel team ID or slug the projects live in. Empty = personal account."
  default     = ""
}

variable "neon_database_password" {
  type        = string
  description = "Password of the existing Neon role. CI reads it from the Neon API (scripts/infra/neon-role-password.sh) because an imported project does not carry it. Empty falls back to the provider attribute."
  default     = ""
  sensitive   = true
}
