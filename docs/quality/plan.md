# Front-end quality plan

The rules are in [ADR-0036](../adr/0036-front-end-code-rules.md) (accepted 2026-12-29). This page is the work order; [`rollout.md`](rollout.md) says how the queue runs and merges. The owner started this work on 2026-12-25, beside the web work. The back end comes later.

## Done means, for every folder

1. **Folders:** laid out as ADR-0036 says.
2. **Effects:** each one judged, and either kept with its outside system named in the pull request, or removed.
3. **Types and lint:** no forced casts, nothing switched off.
4. **Styles:** no `!important` without the owner's approval of that case.
5. **Loading:** data screens use the Suspense structure of ADR-0028.
6. **Shared parts:** used instead of local copies.
7. **Locked:** the folder is in the strict lint block.
8. **Proof:** tests, before and after pictures where the change can show, a fresh review and green CI.

One pull request per folder, in two commits: moves first, then fixes. A folder over about 60 files is split.

## Order

| Step | What                                                                                              | When                                              |
| ---- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| 0    | This plan and ADR-0036                                                                            | done                                              |
| 1    | Outerkit's lint plugin and shared config, with the missing rules, published and installed here    | done                                              |
| 2    | Pilot: the guide pages (`guides-deck`). The owner reviews it before the pattern repeats           | done                                              |
| 3    | Shared code, fixes only, no moves: motion, toast, weight chart, storage, `forwardRef`, test casts | after 2                                           |
| 4    | Meal instructions, check-in, client page, Plan, New client, Account, the forms                    | each after its open "failed saves" work merges    |
| 5    | Today, sign-in, the shell, not-found                                                              | after their open pull requests                    |
| 6    | Inbox, Tools, Clients, the shared Glass Deck parts, then moves in shared code                     | last, because the parked iPhone drafts touch them |
| 7    | The whole front end strict, then the React Compiler, one component at a time                      | end                                               |

Read-only audits of the folders run during step 1. They change no code.

## Working rules

- Web work goes first. Before each folder, check the open pull requests and active branches again, and skip a folder that someone needs.
- Merges follow [`rollout.md`](rollout.md): changes that keep behaviour the same have the owner's standing approval, and the rest need their word.
- Stop and ask at: any workaround, any visible change, two failed tasks in a row, or a red `main`.

## Left out

- The old iPhone-only screens, which hold most of the `index.tsx` main files. The iPhone redesign is expected to replace them.
- The `unstable_settings` exports in the mobile layouts. They wait for mobile work.
