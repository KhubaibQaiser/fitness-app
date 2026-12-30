# Runbook: error-rate spike (PostHog email alert)

1. Open the error in PostHog — is it one `route` or everything? Did it start with a deploy?
2. Take its `request_id` and search the API's function log for it: the line with
   `"event":"api_error"` has the same id, and the query text for a database error. PostHog never
   holds error messages or query text.
3. Everything + started at a deploy → roll the API back to the previous deployment.
4. Database errors → check Neon status/console (compute suspended? CU quota? see neon-cu-exhausted.md).
5. Single route → reproduce locally against compose; fix forward with a test.

Reports are limited per instance, so PostHog's count can be lower than the log's during a spike.

A report with no `request_id` (a failed start, for example): search the log by route and time.

`[PostHog] Error in beforeSend` in the log: the report could not be cleaned and was not sent.

No report but errors in the log: look for `"event":"error_report_failed"` (PostHog could not be
reached), and check that `POSTHOG_PROJECT_TOKEN` is set for the deployment. To switch reporting off
for the API and the browser, delete the secret `POSTHOG_PROJECT_TOKEN` in `production-infra` and run
the "Infra PaaS" workflow with `apply=true redeploy_web=true`. If its "Redeploy web" job is skipped,
redeploy the web project in Vercel: until then browsers keep reporting.

Browser reports have no `request_id`; use the route and the time.

If a personal value is ever seen in PostHog: switch reporting off first, delete the project's events,
then fix the cleaning with a test that fails on that value.
