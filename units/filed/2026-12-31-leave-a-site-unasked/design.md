# Design

## Context

`src/typed-logins-of-the-tabs.ts` holds a typed login for each tab, asks `whatToAsk` of `src/typed-login.ts` what the page is to ask, and keeps the logins for which `닫기` was pressed in the session storage. `src/question-in-a-page.ts` draws the question in a closed shadow root. `src/sealed-items.ts` seals an item of the local storage under the key of the vault file.

## Goals / Non-Goals

- One press ends the questions of a site for good, and one press brings them back.
- The question whether to change a password stays.

## Design levels

- Screen: the representative task is a sign-in at a site that the person does not want in the vault. It takes one press, once.
- Content: the button says what it does in the words of the question, and stands apart from `닫기` and `저장` at the left, without a fill. The last word says where the choice is taken back.
- Web: the button is reached with the Tab key as the other two. In the settings the name of each `다시 묻기` holds its site, so that a screen reader tells them apart.
- Layout: the card of the settings stands behind the one for other devices, and only while a site is in it.

## Decisions

### The question to change a password is left as it is

- Reason: it comes only for a login that the vault holds. A site in the list with such a login has one that the person wants there.
- Dropped: a list that ends both questions. The vault would keep an old password in silence.

### The list counts sites and not hosts

- Reason: the question follows the tab through the pages of a site, and `닫기` holds for the site. A second measure would let the question come back at another host of the same site.

### The list stands in one browser, sealed

- Reason: the names of the sites tell where a person has an account. The local storage of an extension is a file that each program of the person can read, and the vault is open at each moment at which the list is read.
- The key alone binds the list to the vault. A new vault begins with an empty list.
- Dropped: an entry of the vault. It would go to each device, and an earlier version of the programs would show it as a login.

### `다시 묻기` also takes back each `닫기` of that site

- Reason: the page says that it asks again. A `닫기` from before would keep it silent for that user name until the browser is closed.

### A question of the same site in another tab ends with the press

- Reason: it would ask what the person just answered, and a press on `저장` there would go against the list.

## Risks / Trade-offs

- A press by mistake ends the questions of a site. The last word says that the settings hold it, for four seconds.
- A person with two browsers presses once in each.
- A password that is made at a field of a site in the list goes into the vault as before, because the person presses for it.

## Scenario review

9 requirements with 17 scenarios were searched. The run returned 38 clauses, 12 of them not shown or shown in part, and no behavior that every scenario passes.

Ended: 2026-12-31T07:07:29Z

Cut:

- `다시 묻기` brings the questions of a site back: the sentences on the focus and on the card that goes went into a requirement of their own, "The focus goes on after `다시 묻기`", with one scenario of three presses in place of one of two, because the focus is another behavior and the button of the last site had no scenario.
- The question says whose login it is and what a press does: the scenario "A question that takes the place of another one" was written, because the third button has to go when the question to keep becomes one to change.
- Nothing else was cut: each other requirement states one behavior, and each of its scenarios shows one alternative.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| The host of the page of the sign-in, where the question stands on a page of another host | The one of the requirement | "The two questions" leads to `www.example.co.kr` |
| The three buttons of a question to keep that takes the place of one to change | The one of the requirement | The second run of "A question that takes the place of another one" |
| No question at a sign-in in another tab before the press | The one of the requirement | "A sign-in before the press" |
| No question to keep after a login of the site was deleted on another device | The one of the requirement | The second run of "A login of the site that the vault holds" |
| The last word stands for four seconds | The one of the requirement | "The last words" looks after three seconds too |
| The list stands in the local storage | The one of the requirement | "What the storages show" |
| Nothing goes to another device | The one of the requirement | "What the storages show" names the program of the vault, which sends to the other devices |
| The card goes when the vault locks while the page stands open | The one of the requirement | "A site that is not asked about" |
| A press in another tab while the page stands open | The one of the requirement | "Three presses" |
| The sentence of `다시 묻기` where the card goes with it | The one of the requirement | "The only site" |
| The focus on the button that follows, and on the last one | The one of the requirement | "Four sites" |
| Beside the clauses the run named the scenario "A host that does not answer" of the main spec, which said that the question has both buttons | "SHALL keep its buttons" | The scenario names the buttons that the question had before |

Asked: none

Dropped:

- "Once" in the list of the sites: the word was taken out, because a list of each site names no site twice.
- "The card goes with its last site": the sentence was taken out, because the requirement on the order leaves out a card that does not apply, and "The only site" shows it.

Not searched: the scenarios and the runs that the table names.
