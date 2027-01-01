# Design

## Context

The list of the popup was read on 2027-01-01 in the pictures that the browser tests of the repository write when `SHOTS_DIR` is set, in the dark look and at 360 CSS pixels, and in its sources.

| What the list draws | Where |
| --- | --- |
| `+ 추가` as a main button | `extension/popup/popup.html`, the class `btn-primary` |
| `채우기` of a row as a main button | `extension/popup/popup.ts`, `entryRow` |
| Each row as a box with a border, and a row that can be filled with a border mixed from the accent color | `extension/popup/popup.css`, `.entry` and `.entry.match` |
| `보내기`, `아이디 복사` and the buttons of the head with a border each | `extension/src/ui.css`, `.btn` |
| The head on the color `--surface` | `extension/popup/popup.css`, `.bar` |

`README.md` says what the vault is for: it keeps passwords in a file on the person's own computer, and the extension fills sign-in forms. Who the person is and how often they open the popup is not recorded in the documents of the repository.

The contrast of the colors that the change puts together, by the formula of WCAG 2.2 and with the values of `extension/src/ui.css`:

| Pair | Light | Dark |
| --- | --- | --- |
| `--muted` on `--bg` | 5.13 | 6.81 |
| `--muted` on `--surface` | 5.54 | 6.20 |
| `--text` on `--surface-2` | 15.68 | 13.08 |
| `--accent-text` on `--accent` | 6.29 | 6.28 |

## Goals / Non-Goals

- A person who opens the popup at the sign-in page of a site sees the logins of that site and one main button, the one that fills.
- Not a goal: a change of what a button does, of its name, of its place, or of the order of the rows.
- Not a goal: the screens of the popup other than the list, apart from the head, which they share.

## Design levels

- Screen. The person decides which login to fill. The one button that is drawn as the main one does the same on every page, which is to fill.
- Layout. The rows that can be filled are one group on a surface, and the rows of the other entries are divided by their spacing and not by a box each.
- Web. A button without a border keeps its size, as its border stays and loses its color. The text of such a button is `--muted`, whose contrast is in the table above. The order in which the keyboard reaches the parts does not change, as no part moves.
- Content. No word changes.
- Code, Architecture and API. No function, no message and no stored value changes.

## Decisions

### `+ 추가` is an ordinary button on every page

- Reason: a button that is drawn as the main one and adds an entry on one page and fills on the next is pressed by habit for the wrong act. The look before the build returned this for a rule that made `+ 추가` the main button where the list shows no `채우기`.
- Dropped: `+ 추가` as the main button where the list shows no `채우기`. It also changes while a person types into the search field, and points to adding when the search found the login under another name.
- Cost: on a page without a login of its site, and in a vault without an entry, the list has no main button. The finding `The list says that the site of the page has no login yet` holds what is missing there.

### A row that can be filled is a surface, and a row of another entry has no box

A row with the class `match` keeps a border in the color `--border` and gets the background `--surface` and the shadow `--shadow`. Another row has no border and no background, and the background `--surface-2` under the pointer. It is 9 px wider on each side than a row with a surface, so that its title starts where the title of its group starts, and not at the inset that a box gave it.

- Reason: a box around every row gives each row the same weight, and the color of a border was the one thing that told a row of the site from the others.
- The class `match` follows the page and not the buttons of the row, so the row keeps its surface while entries are chosen for another device.
- Dropped: a row of the site filled with the soft accent color. The accent then marks the row and its button at once.

### The buttons beside `채우기` are drawn without a border, where they stand

`아이디 복사` of a row, `보내기` and the buttons of the head have a transparent border, no background and the text color `--muted`, and under the pointer the text color `--text` on a background of a tenth of that color over what is under the button, so that it also shows in a row that has its own background under the pointer. With the focus of the keyboard such a button keeps the border in the accent color and the ring that `ui.css` gives every button, and has the background that it has under the pointer. The rules of `popup.css` name the three places.

- Reason: a border around each of them draws as many boxes as the list has buttons, beside the one button that fills.
- Dropped: `보내기` below the list under the name `여러 항목 보내기`, which gives the search field more width. The look before the build returned that a person who updates looks for the button at its place, and that in a long list it is reached after every row.
- Dropped: a class for such a button in `ui.css`. `popup.ts` writes the class of `아이디 복사`, and this change leaves that file as it is.

### The head has the color of the page and keeps its line

- Reason: the band in the color `--surface` stood out more than the list under it. The line under the head stays, so that a row that scrolls under the head ends at a line.

### The bar of an update, a card of an approval and the bar that sends keep their buttons

- Reason: each comes to the list from elsewhere and has an act of its own, which its main button names.

## Risks / Trade-offs

- Chrome on Windows was not looked at.
- The surface of a row that can be filled differs from the page by a contrast of 1.08 in the light look and 1.10 in the dark one. Its border, its shadow, the title of its group and its button tell it too.
- A button without a border shows that it is a button by its words, by its place and by its background under the pointer and at the focus. The look before the build returned that the border no longer shows it. It was left so by the judgment of this design.

## Scenario review

3 requirements with 6 scenarios were searched. The run returned 11 clauses, 3 clauses that the scenarios showed in part, and 5 behaviors.

After the look before the build changed the first requirement and took out the third, the requirement "`채우기` is the one main button of the list" was searched again, with 3 scenarios. The run returned 3 clauses, each shown, and 2 behaviors.

After a reading of `ui.css` gave the requirement "The buttons beside `채우기` are drawn without a border" a sentence on the focus of the keyboard, that requirement was searched, with 3 scenarios. The run returned 4 clauses, 2 clauses that the scenarios showed in part, and 2 behaviors.

Ended: 2027-01-01T14:56:15Z

Ended: 2027-01-01T15:19:17Z

Cut:

- Requirement "The list draws one kind of button as its main button": the scenarios "A page without a login of its site" and "A search that leaves no row of the site" were joined into "A list without `채우기`". Reason: both are conditions of the one clause "while it shows none", which treats them alike.
- Requirement "The choice of several entries starts below the list": the scenario "A press starts the choice" was taken out. Reason: it showed what a press does, which no clause of the requirement states and which the unit does not change.
- After the look before the build, before the second search: the requirement "The list draws one kind of button as its main button" was written again as "`채우기` is the one main button of the list", and its scenario "A list without `채우기`" as "A page without a login of its site". Reason: the clause "while it shows none" went with the change that made `+ 추가` an ordinary button on every page.
- At the same point the requirement "The choice of several entries starts below the list" was taken out with its scenarios. Reason: `보내기` keeps its name and its place.
- After the second search, while the test was written: the scenarios of "`채우기` is the one main button of the list" name "each `아이디 복사`" in place of "`아이디 복사` of each row", and the scenario "The buttons as the list opens" no longer names an `아이디 복사` of the row of K. Reason: a row shows `아이디 복사` only when its entry has a user name, and K, a key, has none. No sentence of a requirement changed, so no run searched again.
- Nothing else was cut.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| Each `채우기` has the background of the accent color: the scenarios named one login of the site | | "A page with two logins of its site" names L and M |
| No other button has it: the scenarios named neither `사용 기록` nor the button of a row that opens its entry | | The two scenarios of that requirement name both |
| The head is a band in another color, and its buttons and `아이디 복사` have a border | The proposal: "`아이디 복사`, `보내기` and the buttons of the head are drawn without a border", "The head has the color of the page" | The requirements "The buttons beside `채우기` are drawn without a border" and "The head has the background of the page", with their scenarios |
| A row of the site loses its surface when `보내기` is pressed | The proposal: "A row of a login that the page can be filled with stands on a surface of its own" | "also while entries are chosen for another device", and the scenario "Entries are chosen for another device" |
| The row of K under the pointer has the background of the row of L | The same sentence of the proposal | "neither that of the list nor that of a row of a login that the page can be filled with", and the THEN of "The pointer over a row of another entry" |
| `+ 추가` is filled with a strong color other than the accent color | The proposal: "`+ 추가` is drawn as an ordinary button, such as `취소` of the edit screen" | "`+ 추가` SHALL have the background and the border that `취소` of the edit screen has", and the scenario "`+ 추가` beside an ordinary button" |
| `설치` in the bar of an update has the background of the accent color above a list with `채우기`. Nothing written spoke of it. Settled without a question to a person: the bar keeps its button | | "`설치` in the bar of an update … SHALL keep the background of the accent color", and the scenario "The bar of an update above the list" |
| A background under the pointer: the scenario named `설정` alone | | "The pointer over such a button" names one button of each place: `설정`, `보내기` and `아이디 복사` of the row of L |
| The border with the focus of the keyboard: the scenario named no button of a row, and compared the color alone | | "The focus of the keyboard on such a button" goes on to `아이디 복사` of the row of L, and compares the color and the width with those of `+ 추가` |
| `아이디 복사` under the pointer takes the background of the row that it stands in, so nothing is seen to change. Nothing written spoke of it. Settled without a question to a person: the background differs from that of the row too | | "a background that is neither that of the page nor that of the row that it stands in", and the THEN of "The pointer over such a button" |
| `아이디 복사` stands before `채우기`, or two buttons of the head change places | The proposal: "Each keeps its name and its place" | "Each SHALL keep its place: …", and the AND of "The buttons as the list opens" |

Asked:

- none

Dropped:

- `여러 항목 보내기` below the list with a border: the requirement on that button was taken out with its change.
- The buttons of a card of an approval and of the bar that sends have the background of the accent color: the proposal says that they keep their buttons as they are.
- `+ 추가` is larger than `채우기`: it is an ordinary button of the ordinary size, and the proposal changes its drawing and not its size.

Not searched: the requirement "The head has the background of the page", and the requirement "A row of the site stands apart from the other rows" as it stands since the first sorting; the scenarios "Entries are chosen for another device" and "`+ 추가` beside an ordinary button", and the sentences that the table above names.

## Use as the user

### Before the build

One run read the text of the change as the person who is at the sign-in page of a site and wants its form filled. It was handed what the vault is for, that person and what they came for, and the section What Changes as it stood then, which made `+ 추가` the main button where the list shows no `채우기` and moved `보내기` below the list as `여러 항목 보내기`. Not recorded, and said so: who the person is beyond that, how often they open the popup, and what they use for the same today.

Returned, with what was done:

- The main button is `채우기` at one site and `+ 추가` at the next, so a press by habit starts an entry; and after a search that leaves no `채우기`, the list points to adding when the login was found under another name. Mended: `+ 추가` is an ordinary button on every page.
- `보내기` changes its name, its place and its border at once, and in a long list it comes after every row. Mended: it keeps its name and its place.
- Buttons without a border, in the head and in a row: what shows that they are buttons. Left as the run met it, by the judgment of this design, which the section on risks gives.
- On a page without a login of its site nothing says that none is kept. This unit does not change it: the finding `The list says that the site of the page has no login yet`.
- The site is named by two labels, and the title of the group does not say which site it is. This unit does not change it: the finding `The group of the site is named by the site`.
- A row of another entry shows a background under the pointer: what a press on it does. Left as the run met it: a press opens the entry, as before, and the row is a button with the title `편집`.
- What the text left unsaid and the unit does not change: what a locked vault shows, how two logins of one site are told apart, what shows after `채우기` and after `아이디 복사`, what shows for the keyboard, the order of the logins of a site, and a sign-in in two steps. Nothing was done for them.

The run could not try anything on a popup, as none was built.

### After the build

One run used a copy of the built extension with the program of the vault, in a folder of its own with a home folder and a profile of Chrome of its own, as the same person. It opened the popup in a tab of a headless Chrome for Testing, 360 px wide, over sign-in pages that it served on this computer, in the light and in the dark look, with a vault that it made: 8 logins of the site, 5 of other sites and 1 key. Not recorded, and said so, as before the build.

The run stopped once in the install, in the first folder that it was handed, which stood under the folder Documents of the computer: macOS refused the program there when Chrome started it. It went on in a folder outside Documents, with a fresh copy.

Returned, with what was done:

- At the sign-in page the popup showed the logins of the site under `이 사이트`, and a press on `채우기` filled the form and closed the popup, for each of three logins with a user name. Of the places below where the run was stopped or misled, none is of what this unit changes, which is the button that is drawn as the main one, the borders of the other buttons, the surfaces of the rows and the color of the head.
- Nothing says that the site of the page has no login. This unit does not change it: a second sighting of the finding `The list says that the site of the page has no login yet`.
- With several accounts of one site, the user name of a row with both buttons is cut before the part that tells the accounts apart, and the address of the site takes room in the same line. This unit leaves the widths of a row as they were: the finding `A row of the site shows its user name whole`.
- `채우기` of a login without a user name leaves the user name of another account in the form, without a word. Not changed by this unit: the finding `A fill of a login without a user name says what it filled`.
- A press on the name of a login of the site opens its entry and does not fill. Not changed: the finding `A press on the name of a login of the site fills`.
- Enter and the arrows do nothing in the search, and the first `채우기` is four presses of Tab away. Not changed: the finding `The keys go from the search to the first fill`.
- The title `전체` stands over a list that a search left. Not changed: the finding `The title of the list says what a search left`.
- A search of words of two fields, or of first consonants, says that nothing was found. Not changed: the finding `A search finds words of two fields and first consonants`.
- `+ 추가` writes the host as the name of each new login. Not changed: the finding `A new login gets a name that tells it from the others of its site`.
- The hint of the search field has a contrast of 3.72 to 1 in the dark look. Not changed: the finding `The hint of the search field is read in the dark look`.
- The screen that says that the program is not connected asked again for the command that had been run, with `Native host has exited.` as its reason. Not changed: the finding `The popup says why the program did not answer` of the spec `host-of-the-extension`.
- The text of the product for its user does not speak of the search of the popup. Nothing was done: the unit changes no text for a user.

A mend of what a user meets that no run looked at:

- After the run returned, a reading of `ui.css` showed that the rule which takes the border from a button also took the border in the accent color that a button shows with the focus of the keyboard. The rule now leaves a button with that focus its border, and gives it the background that it has under the pointer. The requirement "The buttons beside `채우기` are drawn without a border" says so, with the scenario "The focus of the keyboard on such a button", and a third run searched that requirement.
- The title of a row without a box starts where the title of its group starts. The run saw the list with that mend.

No look after the build was made of these parts of what the unit changes, with what a user needs to meet them: the bar of an update above the list, which shows when a newer version of the program is offered; and the popup as Chrome opens it from the toolbar, which a headless Chrome does not show. Of the list while entries are chosen for another device, the run returned that user names show whole there, and nothing of its rows.

The run could not try: the popup from the toolbar, with its height and the key Escape; the clipboard of the computer, in whose place it put a stand-in; the cards of an approval, the rows of a company and several accounts, which need an account on a server; and an update from the version before, of which it had no copy.

Ended: 2027-01-01T15:20:41Z
