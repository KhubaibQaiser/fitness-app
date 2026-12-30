# Product video: two films of the Glass Deck app

Status: approved by the owner, 2026-12-30.

Quotes are the owner's own words. Lines marked "my call" are the agent's proposals, his to correct.

## 1. Why

The only product video, linked from [`README.md`](../../README.md), shows the design that the UI revamp replaced. The owner: "need a new video to showcase what the new design is, what the new features are", to be posted "on LinkedIn or Instagram or social media and also on YouTube", to show "what GymOS brings new to the table".

## 2. His decisions (2026-12-30)

| Point      | Decision                                                                                                                                          |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Old design | Not shown. "I don't think there is need to show the old design"                                                                                   |
| Audience   | "Both separate videos": one film for coaches and gym owners, one for hiring managers and cofounders                                               |
| Storylines | Film 1: "A with B's opening". Film 2: "C for hiring managers or cofounders to show product and design ui ux sense" (the storylines in section 4)  |
| Formats    | "16:9 master + 9:16 cut"                                                                                                                          |
| Film 1     | Its first take, built on the calorie figure, was not approved: "dont focus too much on nutrition numbers i think there can be a better take/idea" |
| Film 1     | From three new takes he picked "D with E's growing chart" (section 4)                                                                             |
| End cards  | Film 1: the name and the claim only, the link goes in each post. Film 2: his name and his portfolio address                                       |
| Home       | The film's project lives in a folder outside this repo                                                                                            |

## 3. Goals, non-goals, anti-goals

Goals:

- Film 1 leaves a coach with one thought, in their words: "it tells me who needs me today."
- Film 2 leaves a hiring manager or cofounder with one thought: "one design language, held on every screen, in light and dark, on desktop and phone."
- Both show the Glass Deck app as it runs today.

Non-goals (future work, not built here): a voiceover, captions, post text for each platform, uploading, paid music or avatars, a film of the iPad or Android app.

Anti-goals, each a failure even if the film looks good:

- A screen, button, number or label that the running app does not show.
- A real client's name or data, or a known person's name, on screen.
- A before and after with the old design.
- A feature list as cards, or a claim the repo's docs do not make.

## 4. Approaches considered

Two rounds of storylines were laid out. From the first he picked Film 2 and a first take of Film 1; he then asked for a take of Film 1 that is not about nutrition numbers, and picked from a second round.

| Storyline                   | What it is                                                                                                         | Trade-off                                                     | Outcome                           |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------- | --------------------------------- |
| A. One client, one morning  | A coach's morning in one continuous take: Today, the check-in, the plan, publish, the PDF                          | Shows many screens; the thread was one calorie figure         | Not taken: too much about numbers |
| B. Show the working         | One calorie figure, "Where did this number come from?", and a zoom into the calculation                            | Sharpest claim, fewer screens                                 | Not taken: about numbers          |
| C. Glass                    | A fast showreel, one large word per screen, cut on the beat, light to dark, desktop to phone, the dock held still  | Best design showcase, thinnest story                          | Film 2                            |
| D. Who needs you today?     | Thirty clients fold into Today, the coach handles the few who need attention, and the film ends on a cleared Today | Shows the most screens; needs a seeded morning that plays out | Film 1's body                     |
| E. One client, twelve weeks | One client page stays in frame while the weeks pass and the weigh-in line grows to the goal                        | Most emotional; needs twelve weeks of invented history        | One beat inside Film 1: the chart |
| F. From hello to plan       | A new client goes from the New client button to a signed plan and its PDF in one continuous take                   | Easiest to follow; one flow only                              | Not taken                         |

Also not taken: one film for both audiences (he chose two), and a before and after (he ruled the old design out).

## 5. Film 1: "Who needs you today?" (coaches and gym owners)

- **The one thing:** GymOS tells a coach who needs them today, and the work each one needs is one step away.
- **The carrier:** the Today list. Each client the coach handles leaves it, and the film ends when it is clear.
- **Opening (first two seconds):** thirty invented clients fill the frame, built from the app's own Clients rows, with the line "Thirty clients. Who needs you today?".
- **Beats:** the wall of clients → it folds into Today, which names who needs attention → a check-in and its verdict → that client's page, where the weigh-in line grows across the weeks (E's beat) → a plan change, reviewed and published → a new client's intake and signature → Today is clear → the claim → the end card.
- **Form:** one frame that keeps rebuilding around the Today list. Today is the home stage: the film returns to it after each task, one row shorter.
- **Nutrition numbers:** they appear only where a screen shows them. No shot is about one, and no title line names calories or macros.
- **Claim line (my call, from `README.md`):** "Coaching-first operating system for gyms."
- **End card (his decision):** the mark, the name and the claim. No address; the link goes in each post.
- **Length (my call):** 45 to 60 s in 16:9, 20 to 30 s in 9:16.
- **Sound:** a calm track that loses a layer each time a row leaves the list, and a soft sound on each tap. No voice.
- **To confirm on the running build before the shot list:** Today's cleared state, that a handled client leaves Today in the same session, and how the weigh-in chart draws. Where the app's own motion is missing, the film reveals the real chart; it does not animate a drawn one.

## 6. Film 2: "Glass" (hiring managers and cofounders)

- **The one thing:** one design language, held on every screen and every size.
- **Opening (first two seconds):** the word "Today" in very large type, then the Today screen arrives behind it.
- **Beats:** Today → Clients → the client page → Plan → Check-in → light turns to dark → desktop becomes phone with the dock held still → the claim → the end card.
- **Form:** hard cuts on the beat and match cuts. One word per screen, in the app's own type.
- **Claim line (my call):** "One design language. Every screen." Every screen the film shows is a Glass Deck screen.
- **End card (his decision):** the mark, the name, the claim, "Designed and built by Khubaib" and his portfolio address.
- **Length (my call):** 25 to 35 s in 16:9, 15 to 20 s in 9:16.
- **Formats (my call):** his format answer is read as covering both films.
- **Sound:** an upbeat track; each cut lands on a beat. No voice.
- **Limit to respect:** on 2026-12-20 the native app had the Glass Deck shell and Clients only ([`docs/revamp/status.md`](../revamp/status.md)). An iPhone shot uses only a screen the native app has at capture time; otherwise the phone shot is the web app at phone width, and the film does not call it an iPhone app.

## 7. Rules for both films

- **Real screens only.** Every shot of the product is recorded from the app running locally from `main`, at a commit written into the film's project. A feature that is not on that build is dropped from the film and reported; it is never drawn.
- **Invented data only.** The app runs against the local in-memory API (`pnpm --filter @gymos/api dev:pglite`) with clients made for the film. Names are invented and checked against known people. No production data, no real email address, no password on screen.
- **Layouts.** The 16:9 films use the desktop layout (the sidebar shell, from 1024 px). The 9:16 cuts use the app's phone layout with the floating dock, not a cropped desktop.
- **Look.** The app's own sky, glass and type (Glass Deck, [`docs/revamp/design/shared/design.md`](../revamp/design/shared/design.md)). The Sunflower colour is rationed: the payoff and the end card. The mark appears once, on the end card, from the repo's own files (`apps/web/public/icon-512.png`, `docs/revamp/design/app-icon/icon-1024.png`).
- **Words.** At most six words a line, one line at a time. The words are the app's own labels and the repo's own lines. Not used: "unlock", "seamless", "supercharge", "game-changer", "revolutionize", "effortless", "in seconds".
- **Numbers.** Only figures the app itself shows for the film's client.
- **Sound.** Music and tap sounds from free sources, with each source and licence recorded in the film's project.
- **Size.** 1920×1080 and 1080×1920, 30 frames a second.

## 8. How it gets made (my calls)

- **Tool:** HyperFrames (HTML rendered to video), so each film stays editable after delivery.
- **Home (his decision):** a folder of its own outside this repo, with local git, as the earlier demo was. This repo holds this spec and, once a film is published, the new link in `README.md`. Reason: recordings and renders are large files, and the product's CI has nothing to check in them.
- **Order:** the shared data and recordings → Film 1 in 16:9 → its 9:16 cut → Film 2 in 16:9 → its 9:16 cut.
- **Gates, each his:** this design → a shot list per film with every shot's real screen named → the preview of each film → the render. Uploading and the `README.md` link are his to do or to ask for.

## 9. Left to the builder

- The shot list, timings, eases and transitions of each film.
- How each screen is recorded (stills or moving recordings) and at what scale, as long as text stays readable.
- The film's clients: thirty invented people, with a morning in which a few need attention, one whose weigh-ins make a clear line across the weeks, and one new client for the intake.
- The music tracks, within the sound rules above.
- Which theme Film 1 uses; both are recorded and he picks at the preview.

## 10. Open points for the owner

1. The portfolio address on Film 2's end card. He chose his portfolio site (2026-12-30) and has not given its address yet; the end card holds a placeholder until he does.
