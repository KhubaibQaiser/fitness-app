output "neon_project_id" {
  description = "Neon project id."
  value       = neon_project.pilot.id
}

output "database_url_pooled" {
  description = "Pooled DATABASE_URL for the API."
  value       = neon_project.pilot.connection_uri_pooler
  sensitive   = true
}

output "database_url_direct" {
  description = "Direct DATABASE_URL for migrations / seed (GitHub Actions or laptop)."
  value       = neon_project.pilot.connection_uri
  sensitive   = true
}

output "vercel_project_id" {
  description = "Vercel project id."
  value       = vercel_project.web.id
}

output "api_web_origin" {
  description = "WEB_ORIGIN of the Vercel API: the web app's address."
  value       = local.web_origin
}

output "next_steps" {
  description = "Human checklist after apply."
  value       = <<-EOT
    1. tofu output -raw database_url_direct → migrate+seed (needs PILOT_COACH_PASSWORD):
         DATABASE_URL=… pnpm db:migrate && DATABASE_URL=… pnpm db:seed
    2. Open https://<vercel-domain> → sign in as coach@pilot.local
  EOT
}

output "vercel_api_project_id" {
  description = "Vercel API project id (null until manage_vercel_api = true)."
  value       = one(vercel_project.api[*].id)
}

output "database_url_vercel_test_pooled" {
  description = "Pooled DATABASE_URL on the Neon test branch (null until manage_neon_test_branch = true)."
  value       = local.vercel_test_pooled_url
  sensitive   = true
}
