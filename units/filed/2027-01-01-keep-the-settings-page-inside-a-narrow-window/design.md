# Design

## Context

The page was measured on 2027-01-01 in a headless Chrome for Testing on macOS, in windows 320, 360 and 390 CSS pixels wide, without a vault, with a locked one and with an open one.

| Window | What is wider than the window |
| --- | --- |
| 320 | The field `#restore-file` and the label text above it, each 295 pixels wide and ending at 332. The page scrolls sideways by 12 pixels |
| 360, 390 | Nothing |

With every hidden part of the page shown at 320, no further part was wider than the window.

`extension/src/ui.css` gives the fields of a text, a password, a search and an address, the lists and the areas of a text the whole width of what holds them. The field of a file is not in that list, and `extension/options/options.css` gave it a padding alone, so it had the width that the browser gives such a field by itself.

No check had met it. The browser test `screens-in-sight.ts` measured the page at 390 and at 1100 pixels, and no requirement spoke of the settings page in a narrower window.

## Goals / Non-Goals

- The field of the file fits its card at 320 pixels.
- Not a goal: another look of the field or of its button, which the browser draws.

## Design levels

- Code: one value of a style in the file that already styles this field. No function changes.
- Layout: the field follows the width of its card, as its neighbor, the field of the password of the backup, does.
- Web: a window of 320 CSS pixels is the width at which a page is read without a second direction of scrolling at a zoom of 400 percent.
- Screen and Content: no state and no word changes.

## Decisions

### The width stands in the style of the settings page

- Reason: the one field of a file of the extension is on that page, and `options.css` already holds its style.
- Dropped: the field of a file in the list of `ui.css`. That list also gives a border, a background and a padding, which would draw a second box around the button of the browser.

### Rows with a long name without a space are left

- A name of 68 characters without a space in a row of `묻지 않는 사이트`, which the measuring put into the page in the form of its rows, made the page 296 pixels wider than the window at 320. The rows of the paired devices take the same style, and this is a reading, as that row was not measured. It was so before, and has another cause. It is written in `findings/page-of-the-settings/`.

## Risks / Trade-offs

- Chrome on Windows was not measured. The field takes the width of the card there too, by the same style.

## Scenario review

1 requirement with 2 scenarios was searched. The run returned 2 clauses, 1 clause that no scenario shows in full, and 2 behaviors.

Ended: 2027-01-01T07:34:28Z

Cut:

- Nothing was cut: the delta adds one requirement with one behavior, and its two scenarios show its two conditions, before and after a file is chosen.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| The card is no wider than its room. The requirement names the field and the card in place of the room now | "the field of the file in the card `백업에서 복원` SHALL stand inside the card" | The THEN of both scenarios, on the two sides of the card |
| The card cuts off a field that is wider than it | The same sentence | The same |

Asked:

- none

Dropped:

- A long name of a file is cut at its end and not in its middle: the browser decides it, and the proposal says so now.
- Lengths of a name beside 107 characters: the field has the width of the card whatever it holds, and the scenario names one length that is longer than the card.

Not searched: the sentence of the requirement and the words on the two sides of the card, which the table above names.
