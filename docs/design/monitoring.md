# Monitoring

Error reports from the API and the web app are built. The crash page and the six counts described
here are not built yet.

GymOS reports errors and counts a few actions in PostHog Cloud EU. Sending needs a project token;
with no token, nothing is sent. The decision record is ADR-0033.

## What is sent

| From    | Built   | When                                                                                                         | Holds                                                                                                                                                     |
| ------- | ------- | ------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API     | yes     | a request, a nightly job or a start fails, or a saved request's answer could not be stored for a safe repeat | error type, places in the code with their source lines, route pattern, method, status, job name, database error code and names, a request id the API made |
| Web app | yes     | an error in the browser                                                                                      | error type, places in the code, route pattern, browser and system name and version                                                                        |
| Web app | not yet | one of six actions succeeds                                                                                  | the action's name                                                                                                                                         |

Every report is built from a short list of fields. Error messages, names, contact details, health
data, ids of clients, coaches and gyms, page addresses with their query, form contents, headers and
cookies are not part of it. In a web app route, every part that holds a digit becomes `:id`.

In the browser nothing is stored: no cookie and no storage entry. There is no recording, no
autocapture and no page-view tracking, and no code or settings are loaded from PostHog.

## Counted actions

| Name                    | Counted when              |
| ----------------------- | ------------------------- |
| `client_intake_started` | the new-client form opens |
| `client_intake_saved`   | a new client is saved     |
| `meal_plan_generated`   | a plan is made            |
| `meal_plan_published`   | a plan is published       |
| `check_in_saved`        | a check-in is saved       |
| `plan_pdf_downloaded`   | a plan PDF is downloaded  |

They count actions, not people, in the web app.

## Setting it up

1. In PostHog (EU): turn "Discard client IP data" on and the GeoIP step off; turn session
   recording, autocapture and heatmaps off; set a billing limit if the plan allows; sign the data
   processing agreement.
2. Set the secret `POSTHOG_PROJECT_TOKEN` in the GitHub environment `production-infra`, then run the
   "Infra PaaS" workflow with `apply=true redeploy_web=true`. It sets `POSTHOG_PROJECT_TOKEN` on the
   API project and `NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN` on the web project. The web value is built into
   the bundle, so it works on the Vercel web project only: the VM runs a ready-made web image that is
   built without it. If the "Redeploy web" job is skipped (an earlier job failed, or a second run found
   no change), redeploy the web project in Vercel.
3. Add an hourly alert on the number of `$exception` events, above 0, sent by email.

## Switching off

Delete the secret and run the same workflow with the same two inputs, and check that "Redeploy web"
ran. That stops the API's reports and the browser's reports and counts together.

## Later

Grafana, fed through OpenTelemetry, is planned for server health and speed. It needs its own design
and approval.
