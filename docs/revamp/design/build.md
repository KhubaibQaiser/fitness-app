# Build brief: the Glass Deck revamp, starting with Today and the shared parts it needs

Status: the brief for the build agent. It replaces `trial-build.md` as the way the build starts. The owner's words, 2026-12-05: "give me the prompt to pass to the agent on the other machine to start building the revamp starting from the Today, and required shared/global components."

## What is being built, and in what order

GymOS is a coaching app: web and mobile from one codebase (Tamagui, React Native with Reanimated, Gesture Handler, expo-blur and Skia, Expo, Next.js, a Hono API, Drizzle). The owner rejected the shipped Today screen and approved a new design language, "Glass Deck", through moving prototypes. The build starts now with:

1. The shared parts Today needs (tokens, the sky backdrop, the glass surface per depth level with its fallback, type and the two fonts, the segmented control, the dock, buttons, the avatar token, the week ring, the weigh-in chart with its no-data states, the list tray, row and lens, the sheet, the empty note, skeletons, the motion helpers).
2. The Today API change (the card's weigh-in series, notes and plan line).
3. The Today screen, replacing the current one.

Later screens (auth, Clients, the client page, then the rest) follow the same way, one at a time, each only after its `design.md` is on `main`. Do not start a screen whose design doc is not there.

## The design: where it is and which source wins

- `docs/revamp/design/README.md`: the direction, the owner's words, the hard rules, "How to build from these docs", and the checklist every screen doc meets. Read it first.
- `docs/revamp/design/shared/design.md`: every shared part, with values and motion. Build shared parts from here, never from one screen's doc.
- `docs/revamp/design/today/design.md`: the Today screen.
- `docs/revamp/screens/today.html` (the same file is `docs/revamp/design/today/prototype.html`): the approved moving prototype. Open it in a browser and use it. It wins where a doc and the file disagree, EXCEPT where a later ruling in the docs says otherwise (for example: the shared list look is the Clients one, so Today's desktop list follows the shared part, not the older rail in Today's file).
- `docs/adr/0022-glass-deck-design-language.md`: the accepted decision and its limits. `docs/revamp/rulings.md`: the owner's rulings, in his words.
- `AGENTS.md`: this repo's contract (module boundaries, where code may live, tests, the PR contract, hooks). It binds you.

Acceptance, as ADR-0022 sets it: layout and type match the approved prototype to the pixel on each platform; motion matches the documented values and the prototype's behaviour; glass is judged by eye against the prototype per platform, because web, iPhone and Android blur differently. Android below version 12 gets the documented solid surface.

## How to work

- Small pull requests, one logical unit each, off `main`: for example (a) tokens, fonts, sky and glass surface; (b) controls: segmented control, buttons, dock, avatar token, sheet, empty note, skeleton; (c) week ring and weigh-in chart; (d) list tray, row and lens; (e) motion helpers; (f) the Today API change; (g) the Today screen. Group as the code asks, but keep each reviewable in one sitting.
- Merging, as the owner ruled ("Small PRs, agent merges shared parts when CI is green"): a shared-parts or API pull request may be merged by you with a merge commit when CI is green. The Today SCREEN pull request is never merged by you: it waits for the owner's approval of the built screen beside the approved prototype. A pull request that carries an ADR, touches a CODEOWNERS path, authorization, the sign-in proxy, health data schema, or any file under `packages/db/migrations/` also waits for his word. After any merge, confirm both Vercel deployments on the merge commit succeeded. Each merge costs two deployments from a shared limit of 100 a day: do not merge to retry.
- Every UI pull request carries evidence in its body: your build beside the approved prototype at 390x844 and 1440x1000, light and dark, for each state it touches, as image pairs at true size, and for motion a recording or frame sequence of each moment it adds. Look at every animation at its midpoint, not only its ends: a fault there is invisible in before-and-after shots. Check small parts zoomed in: the owner's bar, in his words, is "the design needs to be impeccable!". Suspended by O304 (2026-12-10) until the owner writes "revert extensive pictures": one Playwright run on desktop and phone and a reasonable number of pictures; the pixel-match bar stays.
- Platforms, as he ruled (O212, which replaces O205): each screen pull request works on the web, the iPhone simulator and Android before he reviews it.
- Fonts: he approved adding `@expo-google-fonts/onest` and `@expo-google-fonts/schibsted-grotesk`. Any other new dependency needs his word first.
- The simulator app may be rebuilt if a native change needs it (his ruling: "Rebuild if needed").
- Tests: a test that would have failed before each change; the repo's format, lint, typecheck and tests pass for what you touch; no swallowed errors, no placeholder states, no dead code. The repo's React rules are enforced by a guard: one component per file, logic in `use-*.ts` hook files, direct imports with no barrel index files, named exports.
- Commits as the repo's user, plain messages, no co-author trailer and no generated-by line, in commit messages and pull request bodies alike.

## Data

The owner's rule: "keep any ui element that can be implemented using the data in the backend/db (updating apis or adding new apis is fine), but completely new feature including db changes on the backend is not acceptable." No migration and no schema change.

- Already in `GET /v1/today`: client name, the reason, latest weight, coach, the week's done and total, counts per group.
- In the database, needing an API change only: the weigh-in series (`vitals`), dated coach notes (`coach_notes`), plan version, state and published date (`meal_plans`). The docs' data-mapping sections say what each element needs and list the owed API work.
- The card line "Nobody has reviewed it yet." has no data behind it; he ruled to keep it and add a reviewed state later. Render it as designed and leave the state as owed backend work. "Due today" and "plans blocked" are card kinds in the same deck.
- Local review data: a real local API on a local scratch database, never a fixture server standing in for the product (his choice). The local sign-in uses a throwaway value that is shown to no one, the owner included, and is never written into a committed file, a log, a message or a screenshot.

## Things already learned (a one-pass trial was run and set aside; its code is not to be used, but its findings are)

- The icons' path data, the fonts' packaging, and the words and tint of the "due today" and "plans blocked" cards were the first places the docs fell short. The docs have since been audited and corrected; if you still find a gap, record it (below) rather than guess.
- On the web, Gesture Handler needs its root view set up before the card's drag works; check the shared doc's gesture notes against what you find and record the working set-up.
- On the web, the Today view had to sit above the app shell's bars; solve that in the shell properly, not with a very high z-index.
- A possible existing bug, found by reading and not verified: in the Today query, a plan's "is latest" test may compare a plan's version with the highest version of ANY client, which would hide a client's v1 draft once another client has a v2. Verify it; if real, fix it in the API pull request with a test, or file an issue if it is out of your unit's scope.
- Native values in the docs marked "untested" are exactly that. When you establish a working value on the simulator (blur intensity and tint per depth level, the light edge and shadow, font weights and line heights, the card spring, the frozen-backdrop swap during the flip and the throw), write it down for the docs (below).

## Reporting doc gaps and tested values

The design docs are owned by the design lane, which keeps designing further screens. Do not edit files under `docs/revamp/design/` or `docs/revamp/screens/` in your pull requests. Instead keep `docs/revamp/design/build-log.md` (create it in your first pull request; you own this one file): a dated list of (1) every time a doc failed you, with the section that should have answered it and what you did; (2) every contradiction between docs, or between a doc and a prototype; (3) every native value you tested, as "doc says / tested value / device". The design lane folds these back into the docs.

## Limits that are not negotiable

- Never read an environment file or any other secrets file; never print environment variables; no secret, token or password in code, logs, commits, pull requests or messages.
- Local instances only for anything signed in. Never the deployed database or deployed logs; never sign in to the deployed site as an agent. If a database address in the checkout points at a remote database, never use it. Never start the migrate workflow by hand.
- Delete nothing that is not your own new file. Never force-push, never push to `main` directly, never skip hooks.
- If a guard, a commit gate or a permission check blocks an action, stop that action and tell the owner; do not retry it another way.
- Security-shaped findings (sign-in, sessions, authorization, secrets, health data reaching someone it should not) go to the owner privately, never into a public issue. Other out-of-scope bugs become GitHub issues with file, line, evidence and a suggested fix, and no secrets, names or local paths.
- Usage: tell the owner when a usage limit passes 50%, 75% and 90%, and keep working unless he says otherwise.

## First steps

1. Read `AGENTS.md`, the design README, the shared doc and Today's doc; open `docs/revamp/screens/today.html` in a browser at 390x844 and 1440x1000 and use every interaction and every state in its proto controls.
2. Set up the machine: dependencies, a local scratch database, the API and the web app running locally, the iPhone simulator with the app. Tell the owner what you need from him for that (for example starting Docker, or a first sign-in value he provides locally and never shows you in chat).
3. Post a short plan to the owner: the list of pull requests in order, what each contains, and which wait for him. Then start with the first.
