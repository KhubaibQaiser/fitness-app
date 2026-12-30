# docs/specs/in-memory-api-seed-count.md

## Invariant

The in-memory API (`pnpm --filter @gymos/api dev:pglite`) and the database seed command take the same extra-clients count, checked by one parser. A count that is not a whole number from 0 to 5000 stops the start; it never falls back to 0.

## Acceptance

- Given no `SEED_EXTRA_CLIENTS`, or an empty one, When the in-memory API starts, Then it seeds the demo client only.
- Given `SEED_EXTRA_CLIENTS=29`, When the in-memory API starts, Then the coach's roster holds 30 clients, the extra ones in mixed states.
- Given `SEED_EXTRA_CLIENTS` that is not digits only, or is above 5000, When the in-memory API starts, Then it exits with code 1 before migrating or serving, and the error names the variable and the value.
- Given a bad count as the seed command's argument, When `pnpm db:seed` runs, Then it prints its usage line and exits with code 1, as before.

## Tests

- `packages/db/src/seed-parse-extra-clients.test.ts`: the parser's accepted and refused values.
- `apps/api/tests/dev-pglite.test.ts`, "in-memory API extra clients": the exit before migrating on a bad value.
- `packages/db/src/cli/seed.test.ts`: the seed command's argument handling.
- `packages/db/src/seed-extra-clients.test.ts`: the extra clients and their mixed states.

Gap: no automated test starts the in-memory API with a valid count and reads the roster back. It was checked by hand on 2026-12-30 (29 extra clients gave 30).
