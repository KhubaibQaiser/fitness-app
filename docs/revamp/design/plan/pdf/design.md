# The meal plan's PDF

The approved drawing is [`prototype.html`](prototype.html), a byte-for-byte copy, opened at `#l=B` (ruling O845). Its layout A is not the design. `&c=normal`, `longest`, `long`, `empty` and `short` are its made-up plans; `&urdu=1` draws a choice that was not taken (O846). The code is `apps/api/src/diet-plan-pdf.ts`. Where this doc and the drawing differ, the drawing wins. All values are points on A4 (595.28 × 841.89).

## What is printed

| Part                             | Words                                                                                               |
| -------------------------------- | --------------------------------------------------------------------------------------------------- |
| Title                            | "{client's first name} — Diet Plan"                                                                 |
| The plan's name, when it has one | the name alone, under the title                                                                     |
| Coach                            | "Coach {name}"                                                                                      |
| First sentence                   | "You already took the first step by starting. Keep going. Every meal is a chance to get stronger."  |
| Meal names                       | "Breakfast", "Lunch", "Dinner", "Snack", "Morning snack", "Afternoon snack"                         |
| Option titles                    | "Option 1", "Option 2", "Option 3"; none when a meal has one option                                 |
| An empty meal or option          | "No foods yet."                                                                                     |
| Note                             | "Note:" / "You can have green tea or black coffee without sugar anytime."                           |
| Water                            | "Hydration Note" / "Drink at least 3 litres of water every day. It helps with energy and recovery." |
| Foot, every page                 | the coach at the left, "{page} / {pages}" at the right                                              |
| Head, from page 2                | the title at the left, the plan's name at the right                                                 |

Not printed: calories, macros, allergies, rules. Amounts are the app's (`amountText` in `packages/core/src/units`). Names in Urdu or Arabic letters print as they did before (O846); support for them is later work.

## Type and colour

- `Helvetica`, `Helvetica-Bold`, `Helvetica-Oblique` (built into pdfkit). The title and the meal names are `packages/ui/src/fonts/archivo-wdth112-700.ttf`, embedded (SIL Open Font License 1.1).
- `#1a365d` title, meal names, option titles, heavy lines; `#1a202c` text; `#4a5568` coach, head, foot, thin lines, "No foods yet."; `#276749` "Hydration Note".

## Measurements

- Left and right margin 48. Page 1's body starts at y 48, later pages at y 68. The body ends at y 779.89.
- Head from page 2: text at y 36, 10/12, each on one line, cut with "…"; a 0.5 line at y 56.
- Foot: a 0.5 line at y 793.89; text at y 801.89, 10/12.
- Page 1's head: title Archivo 20/26; plan's name bold 14/20, 2 below; coach 12/16, 2 below; 12 below, a 1 pt line; 12 below, the sentence in italics 12/17.
- A meal: its name 18 below what is above it (none at the top of a page), Archivo 14/18; 5 below it a 1 pt line; 8 below that the options, as equal columns (one, two or three) with 10 of space each side of a 0.5 line. Option title bold 10/14, 4 below. A food is one paragraph 11/15, the amount in bold first; 4 between foods.
- The note and the water advice: 18 below the last meal, a box with a 1 pt line, corners 6, padding 12. Headings bold 12/16, the text 11/15, 2 below its heading; 10 between the two.

## Page breaks

1. Each part is measured first and moves to a new page when it does not fit.
2. Page 1's head, a whole meal and the note box stay whole.
3. A meal taller than a page starts on a new page and runs on, column by column; no heading is repeated.
4. No food, meal or note text is given a height, so none is cut. The head and foot lines from the rules above are the only text cut, with "…".
