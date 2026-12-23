# Weight progress in three steps, on Check-in and Plan versions

How weight progress shows as weigh-ins come in. **Approved by the owner 2026-12-23** (O507 "Three steps", O516 "Too early to tell", O521 with "Early progress" on the strip at steps 1 and 2). The states are written into the check-in doc (5.14.3) and the Plan doc (5.11.1); those docs are what a builder follows, and this file is the picture of them.

Also in the file, **not approved**: a draft that breaks a food rule (Plan doc 5.11.2), and the check-in's mini trend drawn as the shared chart beside the approved small line.

**File:** [`prototype.html`](prototype.html). It holds the approved Check-in prototype and the approved Plan prototype whole and unchanged; only the words of the finished check-in's plate, the version rows' result line and the version panel's rows are replaced, and the two weight graphs are drawn as the shared weigh-in chart with its axes (shared 9.18, O521). One line is added to the embedded Plan file so its states can be switched. No new part and no new look. The "states" tab on the left edge picks the screen, the goal and the step. The address does the same: `?screen=ci|plan|panel|rule|rulereview&goal=lose|gain|keep&state=few|same|gap|change|early|warn|track|wide|adjust&theme=dark&rm=1&axes=0&open=1`.

## The three steps

| From                     | The coach sees                                                       |
| ------------------------ | -------------------------------------------------------------------- |
| 2 weigh-ins              | The change: "0.8 kg down in 7 days."                                 |
| 3 weigh-ins over 13 days | The weekly pace with its range, marked "Early estimate"; the warning |
| 4 weigh-ins over 20 days | The pace with its range, and advice on calories                      |

## The words, the same in both places

| Fact       | Words                                                                                                                                                                                                                                                                |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Change     | "{0.8} kg down in {7} days", "{0.4} kg up in {7} days", "No change in {7} days"                                                                                                                                                                                      |
| Pace       | "Losing about **{0.5} kg a week**", "Gaining about **{0.3} kg a week**", "Holding steady" (under 0.05)                                                                                                                                                               |
| Range      | "between {0.1} and {0.9}" when both ends are on one side; "between {0.2} kg down and {0.8} kg up" when it crosses no change                                                                                                                                          |
| Step 2     | "Early estimate" after the range                                                                                                                                                                                                                                     |
| Planned    | "Planned: {0.50} kg a week down", "Planned: {0.25} kg a week up", "Planned: hold weight"                                                                                                                                                                             |
| Too early  | Strip "Too early to tell" (O516): when the range holds both the planned pace and no change. No advice on calories. "That can’t be told from no change yet, so there is no advice on calories. With weekly weigh-ins it usually takes 5 or 6 of them. There are {4}." |
| Warning    | "Rapid weight loss" (the shipped flag's words)                                                                                                                                                                                                                       |
| Too few    | "One weigh-in so far." / "The change shows from the second weigh-in."                                                                                                                                                                                                |
| Same day   | "Weigh-ins on one day only." / "The change shows from a weigh-in on another day." Never "in 0 days"                                                                                                                                                                  |
| A long gap | When the last two weigh-ins are more than 22 days apart: "No recent weigh-ins to compare." / "The weigh-in before this one was **{30} days ago**. The change shows from the next weigh-in."                                                                          |

## Where the range sits

Never in the title, never bold, never on a bar or an axis beside the goal. It follows the estimate in the same sentence, in plain weight, and at step 2 the sentence ends "Early estimate". The title is always a fact (the measured change) or the advice. The planned pace is on its own smaller line, so the range is not read against it as a promise.

## On the check-in

| State                    | Strip                 | Title                                 | Body                                                                                                                                                                                                                            |
| ------------------------ | --------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| One weigh-in             | "Not enough data yet" | "One weigh-in so far."                | "The change shows from the second weigh-in."                                                                                                                                                                                    |
| Step 1                   | "Early progress"      | "{0.8 kg down in 7 days}."            | "The weekly pace shows from 3 weigh-ins over 13 days. There are **2 over 7 days**."                                                                                                                                             |
| Step 2                   | "Early progress"      | "{1.1 kg down in 14 days}."           | "Losing about **0.5 kg a week**, between 0.1 and 0.9. Early estimate." Small: "Planned: 0.50 kg a week down. Advice on calories comes from 4 weigh-ins over 20 days. There are 3 over 14 days."                                 |
| Step 2, too fast         | "Red flag"            | "Review before continuing."           | The flag row "Rapid weight loss"; the pace sentence; small: the change and the planned pace; then the ruled paragraph (O316)                                                                                                    |
| Step 3, on track         | "On track"            | "Keep the current plan."              | The pace sentence with its range; small: the planned pace and the change                                                                                                                                                        |
| Step 3, too early (O516) | "Too early to tell"   | "{0.6 kg down in 21 days}."           | The pace sentence; small: "Planned: 0.25 kg a week down. That can’t be told from no change yet, so there is no advice on calories. With weekly weigh-ins it usually takes 5 or 6 of them. There are 4." "Log vitals" and "Done" |
| Same day                 | "Not enough data yet" | "Weigh-ins on one day only."          | "The change shows from a weigh-in on another day."                                                                                                                                                                              |
| A long gap               | "Not enough data yet" | "No recent weigh-ins to compare."     | "The weigh-in before this one was **30 days ago**. The change shows from the next weigh-in."                                                                                                                                    |
| Step 3, advice           | "Adjust targets"      | "Lower calories by {148} kcal a day." | The pace sentence; small: the planned pace and the change; the pace bars "Planned" and "Estimate"; the target rows                                                                                                              |

**What changes on the live check-in** (check-in doc 5.14):

- "Not enough data yet": title "Need 4 weigh-ins over 10 days." and body "There are 3 over 7 days. Log a weigh-in between check-ins and the verdict will follow." become the three rows above. "Log vitals" and "Done" stay.
- "On track" and "Adjust targets": "Losing **0.52 kg a week** against a planned 0.50 kg a week." becomes "Losing about **0.5 kg a week**, between 0.2 and 0.8." with "Planned: 0.50 kg a week down." under it. The pace is one decimal, because two would look more exact than it is; the planned pace keeps two.
- The pace bars' second label "Actual" becomes "Estimate", and its figure gains "about".
- "Red flag" with rapid loss gains the pace sentence under the flag row.
- A new strip word, "Too early to tell" (the `clock` icon, `ink-2`), for a small goal that cannot be told from no change yet (O516). Its title is the measured change, and it gives no advice on calories. The word and the "5 or 6" are one constant each in the file (`WIDE_STRIP`, `WIDE_NEEDS`).
- Two new strip words: "Early progress" at steps 1 and 2 (O521) and "Too early to tell" (O516). "Not enough data yet" stays for one weigh-in, one day only and a long gap.
- Nothing else moves: the other strip words, the buttons, the line under the plate, "What was entered".

## On Plan

- **The version row's line** (Plan doc 5.6): "{5} weeks · {−0.6} kg a week, goal {−0.5} · adherence {4.0} of 5" becomes, by step: "1 week · not enough weigh-ins yet · adherence …", "1 week · 0.8 kg down in 7 days · …", "2 weeks · losing about 0.5 kg a week, early estimate · …", "5 weeks · losing about 0.3 kg a week, planned 0.50 · …". With the warning the line starts "rapid weight loss ·". Too early: "3 weeks · losing about 0.2 kg a week, too early to tell · …". A long gap: "no recent weigh-ins to compare"; one day only: "weigh-ins on one day only".
- **The version panel's rows** (Plan doc 5.11): "Change a week: −0.3 kg, goal −0.5" becomes the rows Change, Pace, Range, Planned (and Warning when it applies), in the words above.

## The graphs (O521)

Every weight graph is the one shared chart with its x and y axis (shared 9.18 has the table of where each graph stands). In this file the version panel's plot is that chart at 140 tall, and the check-in's mini trend is that chart at 112 tall; "Check-in trend" in the states tab switches back to the approved 76 px line to compare. The planned pace is the chart's dashed line in both.

## Data

`progress.change` and `progress.pace` (kg a week with its low and high) from pull request 654. "Too early to tell" is read from the range crossing no change. The Plan rows need the same `progress` per version (pull request 640 does not send it yet). No new table or column.

## Demo values

Every weight, pace and range in the file is made up to show the words. The mini trend, "What was entered", the adherence bars and the meals are the approved files' own demo and do not follow the chosen state. Weights are in kg only here.
