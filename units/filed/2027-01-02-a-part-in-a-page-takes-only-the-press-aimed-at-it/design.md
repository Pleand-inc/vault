# Design

## Context

The two parts were read on 2027-01-02 in `extension/content/inline.ts`.

The menu of a field is a list of buttons in a closed shadow root. When it opens, the first row whose login does not stand in the fields takes the focus, and the arrow keys move the focus from row to row. One rule of its style gives a row under the pointer and a row with the focus the background `--accent-soft`. The return key presses the row with the focus. So two rows are lit while the pointer is over another row than the one with the focus, and the return key takes the one that the pointer is not on.

One box holds a sentence and one button, and `placeBox` puts it 4 points under the field whose icon was pressed, or at the upper right of the window when that field is gone. Three sentences use it: that a login is asked of another device, that a password was not made, and that a password was made and kept. The last goes after four seconds. On a form for a new login the button that sends the form stands under the password field, where the box is.

The question about a typed login stands at the upper right of the window, 8 points from its edges.

Both things stand as findings of a look at the built extension: `The menu of a field lights one row, and Enter takes that row` and `The box of a made password covers no button of the form`.

## Goals / Non-Goals

- A person sees one lit row in the menu, and the return key takes that row.
- A person who made a password can press the button that sends the form at once.
- Not a goal: a change of what a press on a row does, of the keys of the menu, or of the row that has the focus when the menu opens.
- Not a goal: the place of the box that waits for another device and of the box of a password that was not made.
- Not a goal: a color of a part.

## Design levels

- Screen. The menu shows one choice at a time, and the act that the return key takes is the one that is shown. The sentence that a password was made asks nothing of the person, so it leaves the place where the next press goes.
- Web. The focus of the keyboard is visible on the row that has it, and a pointer and the keyboard move one mark. A message that reports a result stands where it covers no control, and is told to a screen reader as before, by its role `status`.
- Content. No word changes.
- Layout. The box of a made password stands at the upper right of the window, 8 points from its edges, where the question about a typed login stands.
- Code. The place of a box follows from what the box says, and is set where the sentence is set.
- Architecture and API. No message and no stored value changes.

## Decisions

### The lit row is the row with the focus, and a pointer that moves brings the focus

The style of the menu lights the row with the focus alone. A row takes the focus when the pointer moves over it.

- Reason: the return key presses the element with the focus, so one mark for both says what the key takes. The menus of a browser and of an operating system move one mark with the pointer and with the keys.
- Dropped: two marks, a background for the pointer and a ring for the focus. A person then reads which of two marked rows the return key takes.
- Dropped: the pointer lights a row and the return key takes the row under the pointer without a move of the focus. The focus and what the key does then differ, and a screen reader tells the other row.
- The row is lit by `:focus`, and not by `:focus-visible`, because a browser decides by what came before whether a focus that a script gave is visible.

### A pointer that rests brings no focus

A row takes the focus by a move of the pointer, and not because the pointer is over it.

- Reason: a menu that opens under a pointer that rests would otherwise give the focus to the row under it, and a person who opened the menu with the keyboard would press the return key on a row that they did not choose.
- A move is a `mousemove` whose `movementX` or `movementY` is not 0. Under a pointer that rests, when the menu opened and when the page was scrolled, Chrome for Testing 152 without a window gave events of over and of enter with a movement of 0 and no `mousemove`, so a `mousemove` with a movement of 0 is taken as no move. The row takes the focus with `preventScroll`, so that the page does not move under the pointer.
- Cost: after an arrow key, the row under a pointer that rests is not lit, and a press of the mouse there still fills that row. A pointer that is moved by accident over another row changes the row that the return key takes, `새 비밀번호 만들기` among them, and the lit row is the sign of it.
- Nothing written spoke of it. It was settled without a question to a person.

### The focus stays where the pointer left it

A pointer that moves off the menu leaves the focus on the last row that it was over.

- Reason: a menu with no lit row leaves the return key without a visible aim, and the focus has no other place inside the menu.
- Nothing written spoke of it. It was settled without a question to a person.

### The box of a made password stands at the upper right of the window

- Reason: the sentence reports a result and asks for nothing at the field, and the press that follows it goes to the button of the form. The upper right is where the extension already stands with the question about a typed login, so a person finds both in one place.
- Dropped: the box above the pressed field. It covers the field above, which on a form for a new login is the user name or the first password.
- Dropped: the box under the field, with presses that pass through it. The button stays covered from the eye.
- Dropped: a shorter time. The sentence has to be read, and a press in the first second still lands on the box.
- Cost: the sentence stands away from the field that was filled, and a person who looks at the form can miss it in its four seconds. The fields show the fill by their dots. A person who sends the form at once leaves the page, and the box goes with it.
- Cost: for its four seconds the box covers what a site draws at the upper right of the window, as the question about a typed login does until it is answered.
- A box that asks for an act at a field stands at that field, and a box that only reports stands at the upper right. The box of a password that was not made asks for a press on the icon of the pressed field, and the box that waits for another device ends with an act on that device or with `취소`, while the fields are empty. Both stay under the pressed field.

### The box goes when the question comes

The question about a typed login is not asked for a made login, which the vault holds. Where a person makes a password and signs in with another login within four seconds at a page that does not leave, the question comes to the place of the box, and the box goes.

- Reason: the question waits for an answer and the box only reports, and two parts on one another are read as neither.
- Nothing written spoke of it. It was settled without a question to a person.
- The content script of the field and the one of the typed login share no module, so the first puts a function that closes the box of a made password alone on the isolated world, as it does with the function that fills a made password, and the second calls it when it asks.
- Left: the sentence after an answer of the question, such as `저장했어요`, stands in that corner for four seconds, and a password that is made within them has its box over the sentence. Both only report, and a person who answered the question and makes a password at the same page within four seconds is rare. The proposal names it as accepted. It is a reading of the code, and no run showed it.

### A form at the upper right of the window is covered for four seconds

- Reason: a form for a new login in that corner is rare, and a box that looks for a free place moves from page to page.
- Nothing written spoke of it. It was settled without a question to a person. The requirement is named by the place of the box, and not by the finding `The box of a made password covers no button of the form`, whose name promises every button.

## Risks / Trade-offs

- A page that moves an element under a pointer that rests gives no event of a move, so a row that comes under the pointer by a scroll of the page takes no focus until the pointer moves.
- Chrome on Windows was not looked at.

## Scenario review

4 requirements with 12 scenarios were searched. The run returned 24 clauses, 1 clause that no scenario showed, 4 clauses that the scenarios showed in part, and 3 behaviors.

Ended: 2027-01-01T18:21:10Z

Cut:

- Requirement "The page is told that the login is kept, and not the password": the place of the box was split out into the requirement "The box of a made password covers no button of the form", with the scenarios "The button under the pressed field" and "A page that is scrolled". Reason: what the box says and how long it stands is one behavior, and where it stands is another.
- Requirement "The box of a made password covers no button of the form": the scenario "The box of a press that filled nothing" was taken out. Reason: it showed the place of another box, which the requirement "A press that filled nothing can be made again" of the main spec states.
- Requirement "Each thing of a part has the color of its role": the scenario "The row of the login that stands in the fields, under the pointer and with the focus" keeps the name that the main spec gives it. Reason: a scenario of a modified requirement stays under its name.
- Nothing else was cut.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| The return key does what a press on the row does: no scenario pressed it on `새 비밀번호 만들기` | | The AND of "The pointer moves over another row" |
| A pointer that moves brings the focus: in each scenario the pointer came onto the row from elsewhere | | "also when it moves within one row", and the scenario "The pointer moves within its row" |
| A pointer that does not move brings no focus: no scenario scrolled the page under it | | "also when the menu opens under it and when the page is scrolled under it", and the scenario "The page is scrolled under a pointer that rests" |
| A row under a pointer that rests has another background than that of the focus, such as `--surface-2` | The proposal: "A row under a pointer that rests has no background of its own" | "A row under the pointer that has not the focus SHALL have the background that it has without the pointer", and the THEN of "An arrow key after the pointer" |
| The box covers the button of a form that stands at the upper right of the window. Nothing written spoke of it. Settled without a question to a person: the box keeps its place | | The requirement is named "The box of a made password stands at the upper right of the window", its sentence on the press was taken out, the scenario "The button under the pressed field" names a field away from that corner, and the proposal names the form at the corner as accepted |
| The box and the question about a typed login lie on each other. Nothing written spoke of it. Settled without a question to a person: the box goes | | "It SHALL go when the question about a typed login comes", and the scenario "The question comes while the box stands" |
| The box says its sentence after the fill: no scenario showed the order | | The AND of "The box" |
| No message of the background script holds the password: the scenario named the answers alone | | "The messages" names a message that the background script sends unasked |

Asked:

- none

Dropped:

- none

Not searched: the sentences and the scenarios that the rows of Added name.

## Use as the user

### Before the build

The run was handed the user as the README gives it, a person who keeps passwords in the vault and fills sign-in forms with the extension, what the menu and the box do today, and the text of What Changes as it stood then. Who the person is, how often they sign in and what they use today is not recorded, and the brief said so. The brief held no text of the approach and of the install, and what the run returned of those two stages is that they were unsaid. Nothing was seen: each thing is a reading of that text.

| What the run returned | What was done |
| --- | --- |
| After an arrow key, the row under a pointer that rests is not lit, and a press of the mouse there fills it. The same holds where the menu opens under a pointer that rests | Left, as a menu of the computer does. The decision "A pointer that rests brings no focus" names it as a cost, and the proposal says that a press takes a row that is not lit |
| A pointer that is moved by accident replaces the row that was chosen with the arrow keys, `새 비밀번호 만들기` among them, and the return key then makes a password that was not wanted | Left. The lit row is the row that the key takes, which is what the unit is for. The same decision names the cost |
| Which row is lit after the pointer left the menu was unsaid | The proposal says that the focus stays on the last row |
| Which row is lit where each login of the site stands in the fields was unsaid | Not of what this unit changes: the row that has the focus when the menu opens stays as it is |
| The eyes are on the form, so the box can come and go unread | Left. The decision "The box of a made password stands at the upper right of the window" names the cost |
| "The upper right of the page" may be the part in view, a frame or the whole page | The proposal says the window, also while the page is scrolled. The script of the parts runs in the top frame alone |
| A form in a dialog of the site | Not of what this unit changes. The finding `The parts over a page are seen over a dialog of the site`, which is a reading of the code |
| What the box covers in a narrow window, or where the site has a button of its own at the upper right | Left. The same decision names the cost, and the proposal names a form at that corner as accepted |
| Whether the box stays when the form is sent at once | Left. The box goes with the page, and the same decision says so |
| Whether a question comes for the made login, and whether it lies on the box | `passwords-made-at-a-site` gives a made login the user name that the person signs up with, and asks nothing. For another login the box goes when the question comes |
| A password that needs another device would wait in one place and answer in another | No spec holds a made password that waits for another device |
| The sentence of a password that was not made stays under the field, so the good and the bad answer stand in two places | Left. The same decision gives the rule: a box that asks for an act at a field stands at that field |
| Whether the person is told that the box moved | Left: no sentence is added, and the proposal says so |
| A second password within four seconds: whether the box is the same one, and whether the vault holds one login or two | Not of what this unit changes. The box is shown anew with four seconds of its own, and `passwords-made-at-a-site` gives the made login the later password |
| Whether the keyboard reaches `닫기` at the upper right, and where the focus goes afterwards | Not changed, and the proposal says so: the button of the box takes the focus where `새 비밀번호 만들기` was pressed with the keyboard, and the pressed field gets it back. This is a reading of the code |

What the run could not try: every act, as there is no product before the build; a comparison with the tools of today, and how much each place weighs for this person, which are not recorded.

### After the build

The run used a copy of the built extension in a folder of its own, in a headless Chrome for Testing that was joined to a copy of the program of the vault, on pages of its own on `localhost`, with the text of the extension for its user. What the person uses for the same today is not recorded, and the brief said so. What the person came for was given as two acts of what that text says the extension is for: to choose a kept login in the menu under a field, with the pointer and with the keyboard, and to sign up with a password that the vault makes.

It finished both acts with the pointer, and with the keyboard once the menu was open. It returned no second lit row, no box over a button, and no place at a button beside the field. At a button under the field it returned the second press of the table below, and at the row with the focus the two rows on a typed user name and on a filled form. Each thing that it returned is sorted here as of what this unit does not change.

| What the run returned | What was done |
| --- | --- |
| A double press on a row that lies over a button of the site also presses that button: it signed in, in 6 of 6 tries, and sent the form for a new login, in 8 of 8, once with an empty password | The finding `A second press at the place of a row of the menu does not reach the page`. Before this unit the box of a made password stood over that button for about four seconds and took a press there, which the look of the unit before this one saw in the built extension. A second press now reaches the button also after the box came. That a press before the box came reached the page before this unit too is a reading of the code, in which nothing stands over the button until the box is shown, and no run showed it |
| After Enter on `새 비밀번호 만들기` the focus stands on `닫기` of the box, letters typed in the next four seconds are lost, and Tab does not go on to the next field | The finding `The box of a made password leaves the keyboard in the form`. The focus of the box is as it was, and the look before the build had returned it from the text |
| The menu is not opened from the keyboard in the field, and the text for a user does not say how | The finding `The menu of a field opens from the keyboard in that field` |
| Tab out of the menu leaves it open, and Escape in the menu leaves the focus nowhere | The finding `The menu closes when the focus leaves it, and Escape gives the focus back to its field` |
| Each row shows the address of the site in bold and the user name small under it | The finding `A row of the menu shows first what tells it from the other rows` |
| The menu is cut off by the window at the foot of a page that does not scroll, and is longer than the window with 12 logins | The finding `The menu stands whole inside the window` |
| With a user name typed, the menu opens with `✓ 현재` on its row and the focus on the first other row, and Enter takes that other login | The finding `A press of the icon follows the user name that is typed in the form`. The row with the focus at opening is as it was |
| At a filled form the menu opens with `✓ 현재` on the login in use and the focus on the first other row, and Enter at once takes that other login | A sighting in the same finding. The row with the focus at opening is as it was, and the lit row shows it |
| A form for a second account at a site with kept logins offers those logins alone, and a form at another port has no icon | A sighting was added to the finding `A form for a new login has its icons at a site of which the vault holds logins` |

A mend of what a user meets that no run looked at: none.

Parts of what the unit changes that got no look after the build:

- The box that goes when the question about a typed login comes: the run did not make a password and sign in with another login within four seconds. The browser test builds it.
- A menu that opens under a pointer that rests, and a page that is scrolled under one: the run did not report them. The browser test builds both.
- Chrome on Windows, and a window with a toolbar.

What the run could not try: a site that refuses the made password, a real site over https, a screen reader, and an update from the version before.

Ended: 2027-01-01T19:10:40Z
