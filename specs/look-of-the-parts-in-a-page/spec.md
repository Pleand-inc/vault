# look-of-the-parts-in-a-page

## Purpose

Which colors the parts have that the extension draws inside the page of a site.

In this spec:

- The parts over a page are the menu of the logins of a field, the box that holds a sentence and one button, and the question about a typed login. The icon is the icon in a field. What each says and what a press in it does is what `logins-that-ask-another-device`, `logins-typed-at-a-site` and `passwords-made-at-a-site` say, and where the icon stands is what `icon-in-a-field` says.
- The colors of the popup are the values that `extension/src/ui.css` gives its variables, once for the light look and once for the dark look. A color is named here by its variable, such as `--surface`.
- A device asks for the dark look while the media feature `prefers-color-scheme` of the page is `dark`. The popup follows the same feature.

## Requirements

### Requirement: The parts over a page take the look that the device asks for

Each part over a page SHALL be drawn in the colors of the popup for the dark look while the device asks for the dark look, and in those for the light look otherwise. A part that is open while the device changes what it asks for SHALL take the other look without being opened again, and the focus of the keyboard SHALL stay on the thing of the part that it was on.

#### Scenario: The light look and the dark look

- **WHEN** the menu of a field, the box and the question are shown, each in its turn, once while the device asks for no dark look and once while it asks for the dark look
- **THEN** each thing of the three that the table of "Each thing of a part has the color of its role" names without the pointer and without the focus has its color with the value of the light look the first time, and with that of the dark look the second time

#### Scenario: The device changes its look while a part is open

- **WHEN** the menu of a field, the box and the question are open, each in its turn, in the light look, with the focus of the keyboard on a row of the menu, on the button of the box and on `닫기` of the question, the device begins to ask for the dark look, and then asks for it no longer
- **THEN** each of the three is still open, and its background, its border, its texts and the thing with the focus have the colors of the dark look after the first change, and those of the light look after the second
- **AND** after each change the focus of the keyboard is on the row or the button that it was on

### Requirement: A page does not change the colors of a part

Neither the colors of a page, nor the color scheme that a page states, nor a value that a page gives to a custom property with the name of a variable of the popup, on an element or on every element, SHALL change a color that a part over a page sets. This requirement does not hold a style by which a page changes how everything over it is drawn, such as a filter on the whole page.

#### Scenario: A page of the other look

- **WHEN** the device asks for no dark look and the page has a black background, a white text on every element and the property `color-scheme: dark`, and in another case the device asks for the dark look and the page has a white background, a black text on every element and the property `color-scheme: light`, and the menu of a field, the box and the question are shown, each in its turn
- **THEN** each thing at rest of each of the three has its color of the table below, with the values of the look that the device asks for

#### Scenario: A page that sets the variables of the popup

- **WHEN** a page gives each of the nine variables of the popup that the table below names the value `red`, on every element without `!important`, on every element with it, and on the element that carries the part with it, and the menu of a field, the box and the question are shown, each in its turn, in both looks
- **THEN** each thing at rest of each of the three has the color that it has on a page without such a style

### Requirement: Each thing of a part has the color of its role

In both looks, each thing of a part over a page SHALL have the color of this table. The row of the menu with the focus of the keyboard SHALL have the background of that state also when it is the row of the login that stands in the fields.

| The thing | Its color |
| --- | --- |
| The background of the menu, of the box and of the question | `--surface` |
| The border of each of the three | `--border` |
| The shadow of each of the three | black at 18 percent, in both looks |
| The title of a login in the menu, the sentence of the box, and the sentence of the question | `--text` |
| The line `vault` at the top of each of the three, the user name of a login in the menu, whose login the question is about, and `이 사이트는 묻지 않기` | `--muted` |
| `새 비밀번호 만들기` of the menu, the button of the box, `닫기` of the question, and the mark `✓ 현재` | `--accent` |
| The row of the menu of the login that stands in the fields | the background `--surface-2` |
| The row of the menu with the focus of the keyboard, and the button of the box, `닫기` and `이 사이트는 묻지 않기` under the pointer | the background `--accent-soft` |
| `저장` and `바꾸기` of the question | `--accent-text` on `--accent`, and on `--accent-hover` under the pointer |
| The ring of the focus of the keyboard, on the button of the box and on each button of the question | `--accent` |

#### Scenario: The things at rest in both looks

- **WHEN** the menu of a field with two logins, of which one stands in the fields, and with `새 비밀번호 만들기`, the box, the question with `저장` and the question with `바꾸기` are shown, once in the light look and once in the dark look
- **THEN** in each look, each thing that the table names without the pointer and without the focus has the color that the table gives it, with the value that the popup gives that variable in that look
- **AND** the shadow of each of the three is black at 18 percent in both looks

#### Scenario: The things under the pointer

- **WHEN** in each look the pointer is over the button of the box, over `닫기`, over `이 사이트는 묻지 않기`, over `저장` and over `바꾸기`, each in its turn
- **THEN** the first three buttons have the background `--accent-soft` of that look, and `저장` and `바꾸기` have the text `--accent-text` on the background `--accent-hover`

#### Scenario: The things with the focus of the keyboard

- **WHEN** in each look the focus of the keyboard is on a row of the menu, on the button of the box, and on `닫기`, `이 사이트는 묻지 않기`, `저장` and `바꾸기` of the question, each in its turn
- **THEN** the row has the background `--accent-soft` of that look, and each of the buttons has a ring in `--accent` of that look

#### Scenario: The row of the login that stands in the fields, under the pointer and with the focus

- **WHEN** in each look an arrow key brings the focus of the keyboard to the row of the login that stands in the fields, and in another case the pointer moves over it
- **THEN** in both cases the row has the background `--accent-soft` of that look and not `--surface-2`, and shows the mark `✓ 현재`

### Requirement: The icon in a field has one look

The icon in a field SHALL have the same colors while the device asks for the dark look as while it asks for none: a white glyph on `#4f46e5`, a white glyph on `#8b8b99` while the vault is locked and while the login is asked of another device, and a ring of `#4f46e5` with the focus of the keyboard.

#### Scenario: The icon in both looks

- **WHEN** the icon stands in a field that can be filled, in a field while the vault is locked, and in a field whose login is asked of another device, each with the focus of the keyboard on it in another case, once while the device asks for no dark look and once while it asks for the dark look
- **THEN** the first has a white glyph on `#4f46e5` and each of the other two a white glyph on `#8b8b99`, and each has a ring of `#4f46e5` with the focus, both times

### Requirement: A text of a part is read against what it stands on

Each text of a part over a page SHALL have a contrast of at least 4.5 to 1, by the formula of WCAG 2.2, against the background that it stands on, in both looks, at rest, under the pointer and in the row of the login that stands in the fields.

#### Scenario: The contrasts in both looks

- **WHEN** the contrast of each text of the menu, of the box and of the question against its background is computed from the colors that the browser gives, in the light look and in the dark look, at rest, under the pointer and in the row of the login that stands in the fields
- **THEN** each contrast is 4.5 or more

### Requirement: The menu of a field lights one row, and Enter takes that row

While the menu of a field is open, the row with the focus of the keyboard SHALL be the only row with the background `--accent-soft`, and the return key SHALL do what a press on that row does. A pointer that moves SHALL bring the focus to the row that it is over, also when it moves within one row. A pointer that does not move SHALL bring the focus to no row, also when the menu opens under it and when the page is scrolled under it. A row under the pointer that has not the focus SHALL have the background that it has without the pointer.

#### Scenario: The pointer moves over another row

- **WHEN** the menu of a field with three logins and `새 비밀번호 만들기` is open with the focus on its first row, and the pointer moves over the third row, and in another case over `새 비밀번호 만들기`
- **THEN** the row under the pointer has the focus and is the only row with the background `--accent-soft`
- **AND** the return key fills the third login in the first case, and makes a password in the other

#### Scenario: An arrow key after the pointer

- **WHEN** the pointer has moved over the third row of that menu and rests there, and the up arrow key is pressed
- **THEN** the second row has the focus and is the only row with the background `--accent-soft`, the third row has the background that it has without the pointer, and the return key fills the second login

#### Scenario: The pointer moves within its row

- **WHEN** the pointer rests on the third row while the second row has the focus after an arrow key, and the pointer moves to another point of the third row
- **THEN** the third row has the focus and is the only row with the background `--accent-soft`

#### Scenario: A menu that opens under a pointer that rests

- **WHEN** the pointer rests where the third row of the menu comes to stand, and the menu is opened with the keyboard
- **THEN** the row that has the focus when a menu opens has it, and is the only row with the background `--accent-soft`

#### Scenario: The page is scrolled under a pointer that rests

- **WHEN** the menu is open with the focus on its first row, the pointer rests beside the menu, and the page is scrolled so that the third row comes to stand under the pointer
- **THEN** the first row has the focus and is the only row with the background `--accent-soft`

#### Scenario: The pointer leaves the menu

- **WHEN** the pointer has moved over the third row and then moves off the menu
- **THEN** the third row has the focus and is the only row with the background `--accent-soft`
