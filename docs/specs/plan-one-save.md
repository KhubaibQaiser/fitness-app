# One "Save" for the whole plan

**State: built on the web.** Owner's rulings of 2026-12-25 to 2026-12-29: O783, O785, O787 to O799, O816 to O819, O826, O827 ([`docs/revamp/rulings.md`](../revamp/rulings.md)). The pictures are [`plan-v6.html`](../revamp/screens/plan-v6.html), [`plan-v7.html`](../revamp/mocks/S06/plan-v7.html) and [`plan-v7-late-states.html`](../revamp/mocks/S06/plan-v7-late-states.html); the sizes, words and states are in the plan design, section 18 ([`docs/revamp/design/plan/design.md`](../revamp/design/plan/design.md)). Web only. The classic editor and the phone app save each change by itself, as [`fr-c6-plan-publish.md`](fr-c6-plan-publish.md) says.

## Invariant

A coach's changes to a draft are stored only when the coach presses "Save", and then all of them or none. Energy, macros and "in range" come from the server before and after "Save" (ADR-0001); the page sums nothing. An allergen or a food rule is checked by the server at the same moments as today: when the food is chosen, and again at "Save".

## 1. The behaviour, in plain words

```
 the coach changes a draft            the page keeps a list of waiting changes
        |                             and asks the server to check them (nothing stored)
        v
  "2 unsaved changes"  ->  [ Save ]  ->  one request, all changes
                                           |
                 +-------------------------+--------------------------+
                 v                         v                          v
              saved                    not saved               refused, or the plan
          "Saved." 4 s           everything stays,             is no longer the one
                                   "Try again"                    on screen
```

### 1.1 What waits for "Save"

| Action                               | Waits? | Request                                                                  |
| ------------------------------------ | ------ | ------------------------------------------------------------------------ |
| Change an amount                     | yes    | `set-portion`                                                            |
| Swap a food                          | yes    | `swap`                                                                   |
| Add a food                           | yes    | `add`                                                                    |
| Remove a food                        | yes    | `remove`                                                                 |
| Remove an option (after its confirm) | yes    | `remove-option`                                                          |
| Build an option by hand              | yes    | its foods are `add` changes; the server has the option only after "Save" |
| Plan name                            | no     | its own sheet, its own "Save" and failure line, live today (shared 9.61) |
| The planner builds an option         | no     | `add-option`, alone in its request                                       |
| "Fit the amounts"                    | no     | `fit-amounts`; the amounts come from the server                          |
| "New meal for this option"           | no     | `POST …/days/{day}/meals/{mealIndex}/regenerate`                         |
| "New meals for the whole draft"      | no     | `POST …/regenerate`                                                      |
| Publish, discard the draft, the PDF  | no     | their own requests                                                       |

Adding and removing a snack are planner actions too, as the server refits the other meals ([`fr-c6-plan-publish.md`](fr-c6-plan-publish.md)). Not on the new plan page, so not part of this work: `override-macros` and `apply-day-to-week`, which only the classic editor sends. The classic editor keeps saving each change by itself. A proposal card of ADR-0024, once built, is a coach edit through the same path, so accepting one is a waiting change.

### 1.2 A planner action or "Review and publish" while changes wait (O787)

The page saves the waiting changes first and says so ("Saving 2 changes…", then "Saved."), then starts the action. When that save fails, the action does not start and the bar shows the failure. The "Add option" sheet says it before the press: "Your 2 unsaved changes are saved first." While changes wait, "Review and publish" reads "Save and review". Opening the classic editor does the same: it saves first, and a failed save stops it (O797). What the planner makes is stored by the planner's own request and never counts as a waiting change; its "Undo" works as today.

### 1.3 Numbers before "Save" (O791)

After each change the page sends the whole list of waiting changes to a check on the server that stores nothing (section 2.1). The answer carries the energy of every food, each option's total and "in range", and any refusal. Quick taps are joined as today: one check at a time, then only the newest list. While a check is out, the changed food's energy and the option's total wait at 45% opacity, in the sheet and on the meal card; an option built by hand has no figure yet and reads "–" (O798). A check that fails for the network leaves the changes in the list, keeps the last figures of a saved food, reads "–" for a new one, and says "Not checked: couldn't reach the server." with "Try again"; "Save" still works, because the save checks again.

A change the check refuses is not taken: the food is not added or swapped, and the page says why where the coach is, as today ("Contains {peanut}, a severe allergy for this client."). The food search still marks and blocks such a food before any request. When a later check refuses a food that was taken earlier, because the client's allergies or rules changed meanwhile, the food stays in the list and the bar names it, with "Show the food" and no "Save" until it is swapped or removed (O796).

### 1.4 "Save" (O785)

A bar at the bottom of the plan, only while changes wait: "{2} unsaved changes" / "Saved together when you press Save.", "Discard changes" and "Save". Busy: "Saving {2} changes…". Saved: "Saved. The client sees nothing until you publish." for 4 seconds, then the bar leaves. With nothing to save there is no bar.

"Discard changes" asks first ("Discard {2} unsaved changes?" / "The draft goes back to how it was last saved. The draft itself stays.") and then drops the list. "Discard this draft" in the More menu is unchanged and deletes the draft.

### 1.5 When "Save" does not work

One message, in the bar. Everything the coach changed stays.

| Case                                                                      | The page                                                                                                                                                                                                |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No answer, no connection, a server error                                  | "Not saved: couldn't reach the server." / "Your {2} changes are still here." with "Try again". The repeat carries the same request key, so a save that did arrive is not applied twice (2.5).           |
| A refused food (`ALLERGEN_CONFLICT`, `FOOD_RULE_CONFLICT`)                | "Not saved: {Peanut butter} in {Breakfast}, option {B} contains {peanut}, a severe allergy for this client." / "Nothing was saved. Swap or remove it, then save." with "Show the food". No "Try again". |
| The plan is no longer the one on screen (`PLAN_CHANGED`) (O788)           | "This plan was changed somewhere else" / "Your {2} unsaved changes can't be saved on top of it. Loading the plan again drops them." with "Look first" and "Load the plan again".                        |
| The repeat finds the first try saved after all (409 `ALREADY_SAVED`, 2.5) | The changes are saved. The page loads the plan again and the bar reads "Saved." as after any save.                                                                                                      |
| Any other refusal (O795)                                                  | "Not saved: something went wrong." / "Your {2} changes are still here. Change one and save again, or discard them." with "Discard changes" only. The bar is normal again as soon as something changes.  |
| The plan may no longer be read (403, 404) (O795)                          | The plan leaves the page as today; the changes leave the page and the memory, and the note adds "Your {2} unsaved changes were not saved."                                                              |
| The plan was published or discarded (`PLAN_NOT_EDITABLE`, 404)            | The page loads the plan again, as today.                                                                                                                                                                |

The server stops at the first refused food, so two refused foods are shown one after the other.

### 1.6 Leaving

- Back, the dock, the sidebar, with changes waiting: the leave sheet the forms use. "Discard your changes?" / "{2} unsaved changes to this draft have not been saved. The draft itself stays as it was last saved." with "Keep editing" (focus) and "Discard changes".
- After a save that failed: "Leave with unsaved changes?" with "Keep editing" and "Leave". The list is kept in the app's memory until sign-out or a reload (shared 9.61, O746), the toast offers "Open plan" (O749), and the page comes back with the list.
- "Discard this draft" with changes waiting: the question adds "Your {2} unsaved changes go with it." (O795). Nothing is saved first.
- A reload or a closed tab (O789): the browser asks first; after that the waiting changes are lost. The last saved draft is not touched. Nothing is stored on the device.

## 2. The contract

Old clients keep working at every step: every addition below is a new route or an optional field, and no answer loses a field.

### 2.1 The check: `POST /v1/meal-plans/{id}/check` (new)

|              |                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Who          | The same callers as `PATCH /v1/meal-plans/{id}`: `plan.edit` on the plan's client, enforced on the server, with a negative test for another coach and another organisation.                                                                                                                                                                                                         |
| Input        | `{ ops, shown? }`, the same shapes as the save (2.2). Allowed ops: `set-portion`, `swap`, `remove`, `add`, `remove-option`. Every other op (`add-option`, `fit-amounts`, `override-macros`, `apply-day-to-week`, `set-title`) is refused with 422 `CHECK_NOT_SUPPORTED`.                                                                                                            |
| What it does | Runs the changes exactly as the save would, in the same order, with the same refusals, and stores nothing: no plan change, no audit entry, no feedback event, no request-key record. A request key sent with it is ignored.                                                                                                                                                         |
| Answer, 200  | `{ plan, items, drift }`: `plan` and `items` as `GET /v1/meal-plans/{id}` would give them after the save, and `drift` as `GET /v1/meal-plans/{id}/drift` would. An added food carries an id that is valid in this answer only and must never be sent back.                                                                                                                          |
| Order        | An option's foods come back in their saved order, added foods after them in the order sent. Today every added food is stored at the same position (99), so their order is not kept; the server pull request gives added foods increasing positions after the option's last food, in the save and in the check. The page matches an added food by meal, option, food and that order. |
| Errors       | Those of the save: 404; 409 `PLAN_CHANGED`; 422 `ALLERGEN_CONFLICT`, `FOOD_RULE_CONFLICT`, `ITEM_NOT_FOUND`, `FOOD_NOT_FOUND`, `OPTION_NOT_FOUND`, `OPTION_GAP`, `OPTION_LIMIT`, `LAST_OPTION`, `PLAN_NOT_EDITABLE`, `VALIDATION_FAILED`.                                                                                                                                           |
| Numbers      | Every energy and macro is `per100g x grams` from the food record, and the range is the rule publish applies (`planDrift`). A swapped food's amount is the one the server picks for the same energy, as in a save.                                                                                                                                                                   |

The route is registered in `apps/api/src/routes/plans.ts`, and the committed OpenAPI file is regenerated.

### 2.2 The save: `PATCH /v1/meal-plans/{id}` (one optional field more)

The body stays `{ ops }`, at most 50, saved in one transaction or not at all. New: an optional `shown` beside `ops`, the same field `publish` and `regenerate` take (`shownPlan`: every food of the plan on screen as last saved, by item id, food and amount to a tenth of a gram, in any order). The save compares it with what the plan holds, inside the transaction and before the first change. When they differ: 409 `PLAN_CHANGED`, nothing is saved. Without `shown` the save behaves as today.

A meal from which the request takes food away (`remove-option`, `remove` or `apply-day-to-week`) must still hold at least one option when the request is finished; otherwise 422 `LAST_OPTION` and nothing is saved. `detail` names the meal and the option it lost last. Other meals are not checked. The server judges this at the end of the request, inside the transaction, not after each change, so a request may remove a meal's saved options and build new ones in any number up to three. A request that only removes the last option, or its last food, is refused. The check follows the same rule.

New as well (O794): an `add` takes exactly one of `portionGrams`, as today, or `kcal`, an energy. With `kcal` the server picks the food's amount for that energy, the way a `swap` picks the new food's amount (`portionForKcal`, in the food's unit, within its largest amount), in the save and in the check alike. A body with both, or with neither, answers 422 `VALIDATION_FAILED`. A body with `portionGrams` alone behaves as today.

A whole-plan save sends the plan's `shown` and leaves out the `shown` of single changes (`add`, `remove-option`): that one names an option as the server holds it, and an earlier change in the same request may already have changed the option.

### 2.3 A refusal names the food

422 `ALLERGEN_CONFLICT` today carries `detail: "allergen={code}"`. It becomes `allergen={code}, foodId={id}`, as `FOOD_RULE_CONFLICT` already carries `rule={rule}, foodId={id}`. The page reads the food's name and place from its own list, and "Show the food" opens the option under the letter the coach sees on screen, with their unsaved removals counted, not under the number the request carried. No shipped client reads this detail text (checked: the pages read the code only).

### 2.4 The list of waiting changes, and its order

The page keeps the net change, not every tap:

| What the coach did                            | What is sent                                                                                                                                                         |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| An amount changed several times               | one `set-portion` with the last amount; back at the saved amount, nothing                                                                                            |
| A food added, then its amount changed         | one `add` with the last amount (the server has no id for it yet, so `set-portion` cannot name it)                                                                    |
| A food added, then swapped                    | one `add` of the new food with `kcal`: the energy the check gave for the food it replaces (O794). Once the coach changes the amount: `portionGrams` with that amount |
| A food added, then removed                    | nothing                                                                                                                                                              |
| A saved food swapped, then its amount changed | `swap`, then `set-portion`                                                                                                                                           |
| A saved food removed                          | `remove`                                                                                                                                                             |
| An option built by hand, then removed         | nothing                                                                                                                                                              |
| A saved option removed                        | one `remove-option`, and nothing for its foods                                                                                                                       |

**Swapping a food that is not saved yet (O794, "Keep the energy, as today (Recommended)").** It behaves as the swap of a saved food does: the new food appears with the amount that gives about the same energy. The page works nothing out. It sends the energy the check gave for the food being replaced, as `kcal` (2.2), and the check answers with the new food's amount and energy. So "Swap" on an added food waits, at 45% opacity like the other waiting controls, until the check has answered for that food; when that check got no answer, it waits until "Try again" has one.

Order in the request. Each change carries the option number that is right at the moment it runs:

1. Changes to saved foods (`swap`, `set-portion`, `remove`); they go by item id.
2. `remove-option` changes, within a meal the highest number first. The server moves later options up.
3. `add` changes, with option numbers as they are after those removals, sorted by option number, lowest first; within an option, in the order the coach added them. An option built by hand takes the next free number, and several built options go in the order they were built (the server refuses a skipped number with `OPTION_GAP` and a fourth option with `OPTION_LIMIT`).

There are no exceptions, because the server judges a meal's last option on the result of the whole request (2.2). Two examples. Options A, B and C, B removed and a new one built: the removal leaves two options, and the new one is added as option 3. Only option A, removed, and three built: A is removed first, and the new ones are added as options 1, 2 and 3.

An option's last food cannot be removed: the server would refuse the gap (`OPTION_GAP`). An added food counts as the other food only once a check has taken it.

Nothing is sent for the foods of a removed option, so step 1 never names a food that step 2 removes. A saved option whose saved foods were all removed while added foods wait for it is filled again in step 3 under its number.

The check and the save get the same list in the same order.

### 2.5 The request key, and a repeat

The save is sent with a request key (the `idempotency-key` header). The page keeps that key together with the list of waiting changes and hands it to the save itself, as onboarding hands its own. It does not use the client's shared key slot (`idempotent: true`): that slot holds one key and is emptied by every other write, so a check or a plan-name save between a failed save and "Try again" would give the repeat a new key. The page makes a new key when the list changes, and after one hour. This is part of the web pull request (`packages/contracts/src/client.ts`: `plans.patch` takes the key). The server's rules exist today (`apps/api/src/idempotency.ts`):

- The same key with the same body after the save succeeded: the stored answer comes back and nothing runs again, so "Try again" after an answer that was lost cannot add a food twice.
- The same key while the first is still running: 409 `IDEMPOTENCY_IN_PROGRESS` with `retryAfterSeconds`; the client waits and asks again.
- The same key with another body: 422 `IDEMPOTENCY_CONFLICT`. It cannot happen while the page makes a new key whenever the list changes.
- The same key after the first try was stored but its answer was not kept (an error after the commit): 409 `ALREADY_SAVED`. The changes are saved; the page loads the plan again (1.5).
- A refusal the coach can act on (4xx, not 429) is stored too; a server error is not, so the repeat runs.

**A save that arrived without an answer, and then another change.** The next request then answers `PLAN_CHANGED`, although the coach changed the plan and nobody else did. Before the page says "changed somewhere else", it sends each earlier save that got no answer once more, with its own key, body and `shown`. A save that arrived answers with what it stored: that plan becomes the last saved one, and only the newer changes stay in the list. A save that never arrived is refused with `PLAN_CHANGED` and stores nothing, and the page then says that the plan was changed somewhere else. A swap of a food added in the arrived save is sent as `remove` and `add` with the energy the check gave. When that repeat answers `ALREADY_SAVED`, the server kept no answer, so the page reads the plan again and compares every food and its grams with the last check of the sent list. The same: it is the own save, as above. Not the same, or the sent list was never checked: the page asks as for a plan changed somewhere else. When the plan cannot be read, everything stays and the page tries again later.

**A refused save** gets a new key for the next try, because the server keeps the refusal under the old one. **Changes discarded after a save without an answer:** the page reads the plan again and the bar says so (O816); no change is taken and "Review and publish" waits while the read runs. The save had arrived: the bar says that the discarded changes had already been saved and are in the plan now, with "Close" (O817). The read failed: the bar says so, and "Try again" reads once more. "Review and publish" and the planner's actions read once more as well, and start only when that worked and the plan is as it was. The coach may also go on changing the plan. When the server then answers `PLAN_CHANGED` and the own save is found, the list takes in what undoes the discarded changes, and the bar counts them all and says how many of them undo (O818). A discarded swap, removal or removed option can't be taken back exactly once it is saved; the page then says that the plan was changed somewhere else. A plan that differs in another way was changed somewhere else (1.5). So was a plan that is read with other meals, such as one more snack, while changes wait: the page says so at once, and until the plan is loaded again it draws the changes on the meals they were made on.

Keys are kept for 24 hours. A client that sends no key is served as today.

### 2.6 The limit of 50 (O792)

A request takes at most 50 changes. The page counts net changes (2.4), so 50 is rarely reached. At 50 waiting changes the page takes no further new change and says so in the bar: "50 changes are waiting. Save them before you change more." What would add to the list is dimmed, and pressing it says the sentence aloud (O799). Changing a food that is already in the list still works, since it adds nothing to the list; a new amount for a saved food that was swapped is a second change, so it waits and a line under the food says why (O819). The same holds the other way round: a swap of a saved food whose amount was changed waits, and a line says so (O826). The planner's actions stay available: they save first. The page never saves by itself, and it never splits one save into two requests: the first could be saved and the second refused, which would break "all or none". The server's limit stays 50.

## 3. Pull requests

Server first. The web pull request merges only after the server one is live, since it calls the new route.

**1. Server** (`apps/api`, `packages/modules`, `packages/contracts`, the OpenAPI file). The check route, `shown` on the save, the food in the allergen refusal, increasing positions for added foods, `kcal` on `add` (O794), and `LAST_OPTION` judged on the result of the request. Tests:

- `packages/modules/src/nutrition/plan-ops.test.ts`: a save with `shown` that matches saves; one that differs answers `PLAN_CHANGED` and stores nothing; a save without `shown` behaves as before; a request in the order of 2.4 lands every change on the right option, with the cases "three options, one removed, one built", "the only saved option removed, three built", "A, B and C, all three replaced", "an emptied and refilled option together with a removed and a built one", and "two emptied and refilled options, the higher one changed first"; a save on a plan with meals that have no food yet, and a request without `remove-option` that empties a meal, behave as today; the last option removed with nothing built is refused with `LAST_OPTION` and nothing is saved; added foods keep the order sent (increasing positions); an `add` with `kcal` gives the same amount as adding the first food, saving, and swapping it; an `add` with both `portionGrams` and `kcal`, or with neither, is refused; an `add` with `portionGrams` alone is unchanged; a check stores nothing (no item, no audit entry, no feedback event) and answers what the save then stores.
- `apps/api/tests/plan-versions.test.ts`: the check answers the same energy, range and refusals as the save and the reads after it; every op but the five allowed ones answers `CHECK_NOT_SUPPORTED` in a check; the allergen refusal names the food.
- `apps/api/tests/tenant-isolation.test.ts`, `org-scope.test.ts`, `joined-coach.test.ts`: the check refuses a coach without `plan.edit` on that client.
- `apps/api/tests/idempotency.test.ts`: a repeated save with the same key adds a food once; a repeat after a stored first try answers `ALREADY_SAVED`; a check leaves no key record.
- `apps/api/tests/caller-mistakes.test.ts`: a check with a bad body answers `VALIDATION_FAILED`.

**2. Web** (`packages/app/src/features/plan-deck`, `packages/app/src/api`, `packages/contracts/src/client.ts`). The list of waiting changes, the check, the bar, the leave sheet, "Save and review", the failures; the design docs' "not built yet" marks come off in the same pull request. The same pull request changes ADR-0032 point 4, which still names the plan as a page that saves each change by itself, to the text the owner accepted (O793): "On a page that saves each change by itself (the units, notes, vitals, and what the planner does on the plan), only a newer save of the same change replaces the older one. Since O783 the plan's own changes are saved together by one "Save", so they follow the rule for a form: the last values win." Tests:

- `use-plan-deck-edit.test.ts` (rewritten): each row of 2.4's table; the order of 2.4; quick taps send one check at a time and then only the newest; a change the check refuses is not taken; a swapped added food is sent with the `kcal` the check gave, and with `portionGrams` once its amount is changed; "Swap" on an added food waits for the check; at 50 waiting changes a new change is not taken and the bar says so, while a food already in the list can still be changed (2.6).
- `use-plan-deck-options.test.ts`: an option built by hand sends nothing until "Save"; a planner action with changes waiting saves first and does not start when the save fails.
- `use-plan-deck-publish.test.ts`: "Save and review" opens the review sheet only after a save that worked.
- `use-plan-deck.test.ts`: the leave question with and without a failed save; the kept list after a failed save; `beforeunload` only while changes wait.
- `apps/web/components/plan-failed-saves.test.tsx`: one message for a failed save; "failed save, then a check, then Try again sends the same key"; `ALREADY_SAVED` loads the plan again and says "Saved."; a refused food opens its option under the letter on screen; `PLAN_CHANGED` asks and loads the plan again.
- `plan-deck-web-css.test.ts`: the bar's sizes and motion values of plan design 18.
- Screenshots at 390 and 1440, light and dark, beside `plan-v6.html`.

The half of pull request #903 that does not depend on saving each change (publish, discard, the PDF, the plan name, making a draft) goes live before both, by itself (O790).

**The phone app:** not part of this work; it needs its own leave question on the back gesture and its own bar above the tab bar, and it keeps saving each change by itself until then.
