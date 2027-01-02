## ADDED Requirements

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
