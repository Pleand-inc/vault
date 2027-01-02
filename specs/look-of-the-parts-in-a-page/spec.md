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

### Requirement: A press that is counted with one on a part does not reach the page

After a press of a pointer on a button of the menu, of the box or of the question about a typed login, the extension SHALL keep from the page each `mousedown`, `mouseup`, `click` and `dblclick` whose count of presses (`detail`) is 2 or more, until a `mousedown` with a count of 1 comes. Of a press that is kept, no listener that the page put on its document or on an element of it SHALL hear an event, the focus SHALL stay on the element that had it before that press, no form SHALL be sent, the extension SHALL take no typed login, and no part of the extension that stands under it SHALL take it. From the `mousedown` with a count of 1 on, each press SHALL reach the page, one with a count of 2 or more too.

#### Scenario: A multiple press on a button of each part

- **WHEN** a row of a login of the menu, the row `새 비밀번호 만들기`, `닫기` of the box of a made password and `닫기` of the question about a typed login each lie over a button of the site that sends a form, and the person presses each with a double press, and the row of a login in another run with a triple press
- **THEN** in each run the part did what one press on that button does, the form is not sent, neither the button of the site nor the document of the page heard a `mousedown`, a `mouseup`, a `click` or a `dblclick` of a press after the first, and the focus is on the element that had it after the first press

#### Scenario: A part under the second press

- **WHEN** the host of the extension is away, the person presses `새 비밀번호 만들기` with a double press, and the box that says that the password was not made comes under the place of the row; and in another run the person presses `저장` of the question with a double press
- **THEN** the box stands with its sentence and `닫기`; and in the other run the login is kept once, and the question says `저장했어요`

#### Scenario: A typed login under a double press

- **WHEN** the fields hold a user name and a password that the person typed and that the vault does not hold, a row of another login lies over the button that sends the form, the person presses that row with a double press, and then goes to another page of the site by a link
- **THEN** the question about a typed login is not asked

#### Scenario: Presses after one that is counted anew

- **WHEN** the person presses a row of the menu with a pointer, and then presses the button that sends the form with a press whose count is 1; and in another run presses a word of the page with such a press and then with a double press
- **THEN** the form is sent; and in the other run the page hears the `mousedown`, the `mouseup` and the `click` of each of the three presses, and the `dblclick`

### Requirement: A key that is held on a part is one press

Where the return key pressed a button of the menu, of the box or of the question about a typed login, and where the Escape key or the Tab key closed the menu, the extension SHALL keep from the page each `keydown` of that key that repeats, until that key is let go, also when another key is pressed meanwhile. Of a `keydown` that is kept, no listener that the page put on its document or on an element of it SHALL hear it, what it does by default SHALL not be done, so that no form is sent and no dialog closes, and no part of the extension SHALL take it. The extension SHALL keep no `keydown` of another key for that, so a letter that is pressed while the key is held reaches the page. A key that is pressed after that one was let go SHALL reach the page, and so SHALL its repeats. An arrow key that is held in the menu SHALL move the focus at each repeat, and so SHALL the Tab key that is held on a row, of which the page SHALL hear no `keydown` that repeats.

#### Scenario: A key that is held

- **WHEN** the person holds the return key on a row of a login of the menu until it repeats three times; and in other runs holds it so on `새 비밀번호 만들기`, on `닫기` of the box of a made password and on `닫기` of the question, the Tab key from the first row of a menu of three rows until it repeats four times, and the Escape key in the menu of a form in a dialog that a listener of the document closes at that key, and in the menu of a form in a dialog that the browser closes at that key, one that the page opened with `show()` and `closedby`, and one that the page made modal while the menu was open
- **THEN** in each run the part did what one press of that key does, or for the Tab key what three presses do, the form is not sent, the dialog stands, and neither the document of the page nor the element that has the focus after the first `keydown` heard a `keydown` that repeats

#### Scenario: A part that got the focus under a held key

- **WHEN** the host of the extension is away, and the person holds the return key on `새 비밀번호 만들기` until it repeats three times after the box that says that the password was not made got the focus on `닫기`
- **THEN** that box stands

#### Scenario: Another key while the key is held

- **WHEN** the person holds the return key on a row of a login of the menu, presses the Shift key meanwhile, and the return key repeats three times more; and in another run presses the letter `a` meanwhile
- **THEN** the form is not sent; and in the other run the document of the page heard the `keydown` of the letter, and the field that has the focus holds it after what the row filled

#### Scenario: A key that is pressed anew

- **WHEN** the person presses the return key on a row of a login of the menu, lets it go, and presses it again; and in another run lets it go and holds a letter in the field that has the focus until it repeats three times
- **THEN** the form is sent; and in the other run the field holds that letter four times after what the row filled

#### Scenario: An arrow key that is held

- **WHEN** the menu is open with four rows and the focus on the first, and the person holds the down arrow key until it repeats twice, and then the up arrow key until it repeats twice
- **THEN** the focus is on the fourth row, and then on the first

### Requirement: The Tab key goes through the rows and closes the menu where it leaves them

At the Tab key on the last row of the menu, and at the Shift key with the Tab key on its first row, the menu SHALL close, the focus SHALL go to the field of the menu, and no listener that the page put on its document or on an element of it SHALL hear that `keydown`. On each other row the Tab key SHALL move the focus to the next row, and the Shift key with it to the row before. While the menu is open and something else of the page has the focus, the Tab key SHALL close the menu, and the page SHALL get that key as it does without the menu.

#### Scenario: The Tab key through the rows

- **WHEN** the menu of the user name field is open with three rows and the focus on the first, and the person presses the Tab key three times; in another run the Shift key with the Tab key once; and in a third run the Tab key twice and then the Shift key with the Tab key
- **THEN** after the first and the second press the menu stands and the focus is on the second and on the third row; after the third press the menu is gone and the focus is in the user name field; in the other run the menu is gone and the focus is in the user name field; in the third run the menu stands and the focus is on the second row; and neither the document nor the root element of the page heard the `keydown` of a press that closed the menu

#### Scenario: The Tab key in a dialog that takes the focus back

- **WHEN** the form stands in a dialog whose script gives the focus back to the field whenever the focus leaves the dialog, the person opens the menu of that field, and presses the Tab key
- **THEN** the menu is gone, and the focus is on what follows that field in the dialog

### Requirement: The Escape key closes the menu and leaves the page as it is

While the menu is open, the Escape key SHALL close it, whatever has the focus. Where a row of the menu had the focus, the focus SHALL go to the field of the menu, and where another thing had it, the focus SHALL stay there. No listener that the page put on its document or on an element of it SHALL hear that `keydown`, and what the key does by default SHALL not be done.

#### Scenario: The Escape key

- **WHEN** the focus is on a link of the page, the person opens the menu of the password field with a pointer, presses the Escape key, and types a letter
- **THEN** the menu is gone, the focus is in the password field, and the letter is the last one of that field

#### Scenario: A dialog that closes at the Escape key

- **WHEN** the form stands in a dialog that a listener of the document of the page closes at the Escape key, and the root element of the page has a listener that hears each key; and in another run in a `dialog` element that is open without being modal and that the browser closes at a request to close; and the person presses the Escape key in the menu
- **THEN** in both runs the menu is gone and the dialog stands, and in the first neither listener heard the `keydown`

#### Scenario: The focus on another thing of the page

- **WHEN** the menu is open, a script of the page gives the focus to a link of the page, and the person presses the Escape key; and in another run the script takes the focus from every element
- **THEN** in the first run the menu is gone, the focus is on that link, and a listener on that link heard no `keydown`; and in the other run the menu is gone

#### Scenario: A dialog that takes the focus back

- **WHEN** the form stands in a dialog whose script gives the focus back to the field whenever the focus leaves the dialog, the person opens the menu of that field, and presses the Escape key
- **THEN** the menu stood until the key with the focus in the field, and after the key the menu is gone, the dialog stands, the focus is in the field, and neither the dialog nor the field heard the `keydown`
