# Design

## Context

`place` of `extension/content/inline.ts` set the icon by the right side of the field alone. It ran at each look at the page, which follows a change of its elements, and at each `scroll` and `resize`.

The password fields of public pages were read on 2026-12-31 in a browser without the extension, at a window 1280 pixels wide. The distances are pixels before the right side of the field.

| Page | What stands there |
| --- | --- |
| The sign-in of LinkedIn | A button from 48 to 0 |
| The sign-up of LinkedIn | A button from 38 to 8 |
| The sign-in of 11st | A button from 54 to 0 |
| The sign-in of Cafe24 | A button from 36 to 12 |
| The sign-in of Naver Smart Store | Nothing, and after three typed characters a button from 17 before to 41 after |
| The sign-ins of Naver, Instagram, Musinsa, Notion, Facebook, Discord, Aladin, Yes24 and Jobkorea | Nothing |
| The sign-in of Netflix | An element as wide as the field |

The icon lay from 28 to 8 pixels before the right side of a field. It covered the button of the first four, and the edge of that of Naver Smart Store.

## Goals / Non-Goals

- The button of the page can be pressed, and the icon stays in the field.
- A field without such a button looks as before.
- Not a goal: a page that hides the icon on purpose, or that moves it. The guard against a press that a person did not mean is `trustworthyClick`, and stays as it is.

## Design levels

- Screen: a person who has just got a password that they did not see wants to look at it. The button of the page is the one way to that, and the icon stood on it.
- Web: a thing of the page keeps its place and its size as a target. What the extension adds gives way.
- Layout: the space between the icon and what is right of it is the 8 pixels that it had to the side of the field.
- Content: no word changes.

## Decisions

### The browser is asked what a pointer reaches, and not which elements are buttons

- Reason: pages build the button from a `button`, a `span` in a `button`, a `div` or a picture. What a pointer reaches in place of the field is what the icon would take from the person.
- Dropped: a list of names such as `비밀번호 보기`. It would follow each page and each language.
- An element that a pointer passes through is not seen. A mark of that kind can be covered as before.

### An element that begins left of the middle moves nothing

- Reason: such an element is a cover, a label or a wrapper of the whole field, and an icon left of it would stand outside of the field or over the text.

### The icon moves left, and does not leave the field

- Reason: other managers of passwords and the browser keep their marks in the field, and the box and the list of the extension stand under it.
- Dropped: right of the field. Many fields end at the side of their card or of the window.

### The place is asked again at a typed character and when the focus moves

- Reason: a page can show its button by its style alone, for a field with a text or with the focus. No element changes then, so the look at the page does not run.
- Dropped: the same when the pointer moves over the field. It would ask at each element that the pointer crosses, for a kind of button that was not met.

### The places that are asked are 3 pixels apart

- Reason: nothing that a person presses is narrower, and each look asks the browser ten times for each field.

## Risks / Trade-offs

- Over a page that is dark under a dialog the pointer reaches the dialog, and the icon stands at the side of the field until the dialog goes.
- A field that is hardly wider than the button gets the icon nearer to its middle, over the last characters of a long text.

## Scenario review

2 requirements were searched. The run returned 6 clauses, 4 clauses that no scenario shows in full, and 4 behaviors.

Ended: 2026-12-31T09:30:50Z

Cut:

- Where the icon stands and when it is placed again were written as two requirements, because the second shows acts in their order and the first one state.
- The icon stands at the end of its field and covers nothing that stands there: reworded before the search. Its two sentences on what the icon covers became one on the rightmost free end.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| The icon stands at half the height of its field, at rest and after each thing that happens | | The THEN of "What a field holds at its end" and of "Before, during and after" |
| An element that reaches the space beside the icon alone, or the left part of the icon alone | | The rows of the buttons from 6 and from 50 pixels |
| The rightmost of two free ends | | The row of the two buttons that are 50 pixels apart |
| The page shows an element that it held, and changes the size of the field | | The two rows of "Before, during and after" that name them |
| The icon stays beside nothing after the focus left the field | "The icon moves when such a thing comes or goes while the page is open" of the proposal, and "or out of it" | The row of the focus that moves out |

Asked:

- none

Dropped:

- A button that begins left of the middle of the field is covered: the definition of an element that stands in a field leaves it out, and the proposal and a row of the scenario say so now.
- A mark that lets the pointer through is covered: the same.
- A button that the page shows only while the pointer is over the field is covered: the proposal says that it is not looked at.

Not searched: the rows, the words in the THEN and the words "or out of it" that the table above names.
