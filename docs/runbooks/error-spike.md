# Runbook: error-rate spike (PostHog email alert)

1. Open the error in PostHog — is it one `route` or everything? Did it start with a deploy?
2. Take its `request_id` and search the API's function log for it: the line with
   `"event":"api_error"` has the same id, and the query text for a database error. PostHog never
   holds error messages or query text. The Vercel Hobby plan keeps logs for one hour.
3. Everything + started at a deploy → roll the API back to the previous deployment.
4. Database errors → check Neon status/console (compute suspended? CU quota? see neon-cu-exhausted.md).
5. Single route → reproduce locally against compose; fix forward with a test.

PostHog gets at most 10 reports of one error kind per running instance, then one every 10 seconds,
so its count is lower than the log's during a spike.

No report but errors in the log: look for `"event":"error_report_failed"` (PostHog could not be
reached), and check that `POSTHOG_PROJECT_TOKEN` is set for the deployment. To switch reporting off,
remove the token and redeploy.

If a personal value is ever seen in PostHog: switch reporting off first, delete the project's events,
then fix the cleaning with a test that fails on that value.
