# Design

## Context

The parts were read on 2027-01-02 in `extension/content/inline.ts`, `extension/src/question-in-a-page.ts`, `extension/src/presses-in-a-page.ts`, `extension/src/autofill.ts` and `extension/content/typed-login.ts`.

The menu of a field, the box and the question about a typed login are elements of the extension over the page, each in a closed shadow root. A press on a row of the menu removes the menu in the listener of its `click`, and a press on the button of the box removes the box. The question goes once the background script answered a press on `닫기`. After that, nothing of the extension stands at the place of the press, and the next press there goes to the element of the site that lies under it. A browser counts a press that follows another one at the same place within the time of a double press as the second of one multiple press, and gives its `mousedown`, `mouseup` and `click` the count 2 in `detail`, and a `dblclick` after them.

A key that is held gives a `keydown` again and again, each with `repeat` set. The return key presses a button at its `keydown`. The function that fills a login gives each field the focus as it writes, and so does the one that writes a made password. So after the return key on a row, the focus is in a field of the form, where a further `keydown` of the return key sends the form.

When the menu opens, a row takes the focus. The rows are buttons, so the Tab key goes from row to row. The menu has a listener for the arrow keys and for the Escape key, which removes the menu, and none for the Tab key. The host of the menu is the last child of the root element of the page, so the Tab key sends the focus from the last row to what follows the whole page, and the menu stays open. An element that is removed while it has the focus leaves the focus on no element. The listener for the Escape key is on the menu, so it hears no key while something else has the focus.

The content script of the field sets a mark at a press of the keyboard on the icon and on `새 비밀번호 만들기`, and the next box that is shown gives the focus to its button where the mark is set. The box of a made password goes after four seconds, and gives the focus back to the pressed field when it had it.

The script that takes a typed login listens on the window for each `click`, in the capture phase, and takes the login of the form when the press is on a button that sends it.

Three findings of a look at the built extension stand for these: `A second press at the place of a row of the menu does not reach the page`, `The menu closes when the focus leaves it, and Escape gives the focus back to its field` and `The box of a made password leaves the keyboard in the form`.

## Goals / Non-Goals

- A person who presses a part twice by habit, or holds a key on it, does to the page what one press does.
- A person who works the menu with the keyboard leaves it by the Tab key or the Escape key and is in the field of the menu.
- A person who made a password with the keyboard goes on in the form at once.
- Not a goal: a way to open the menu from the keyboard in the field, and the row that has the focus when the menu opens. Both stand as findings.
- Not a goal: a second press on the icon in a field.
- Not a goal: which keys the question about a typed login takes and where its focus goes, and the same of the box that waits for another device.

## Design levels

- Screen. One act of the person has one effect. A press that the person aimed at a part of the extension does nothing to the site, and a part that goes away leaves the person where they can go on.
- Web. The focus of the keyboard is not lost when the menu closes at a key: it is in the field that the menu belongs to. The Escape key closes the menu and gives the focus back, as the pattern of a menu of the ARIA Authoring Practices has it. A sentence that only reports takes no focus, and is told by its role `status`.
- Content. No word of a part changes. The text of the extension for its user says what a double press does and where that ends.
- Layout. Nothing moves.
- Code. One module, `extension/src/presses-in-a-page.ts`, keeps the counted presses and the repeats of a key from the page, for each part. Each content script starts its listeners before any other listener of its own for a press.
- Architecture and API. No message and no stored value changes.

## Decisions

### The second press is told by the count of the browser

The extension keeps from the page the events of the mouse whose count is 2 or more, from a press of a pointer on a button of a part until a `mousedown` with a count of 1.

- Reason: the count is the judgment of the system on what one multiple press is, with the time that the person set for a double press and the distance that it allows. A press that the system counts anew is a press that the person made apart, and it reaches the page.
- Dropped: an element without a look that stays at the place of the part for half a second and takes each press. Its time is a guess at the time of a double press, which a person can set longer, and it takes a press that the person aimed at the site after that time of the system was over. It would take a press over a frame of another site, which the count does not.
- Dropped: the part stays for the time of a double press after the press. The person sees a menu that does not go, and presses again.
- The events are kept by a listener on the window in the capture phase, which stops them and prevents what they do by default. A `mousedown` that is prevented moves no focus, and a `click` that is prevented sends no form. An event that is stopped there reaches no part of the extension either, so a box that came under the second press is not closed by it.
- The listeners are put on the window when the content script starts, before the listener that takes a typed login, so that a press that is kept is no press for that script either. The script of the field runs before the script of the typed login, and the script of the typed login starts its own before it listens for a `click`.
- Cost: a listener that the page put on the window for the capture phase before the extension came hears the event first. An event of the pointer (`pointerdown`, `pointerup`) and of a touch has no count, and goes to the page. A site that acts on those acts on the second press.
- Cost: the script of the parts runs in the top frame alone and hears no press in a frame. A button in a frame of another site under the part, such as a button to sign in with another service, gets the second press.
- Cost: a person who presses the button of the site on purpose, at the place of the row and within the time of a double press, has that press kept, and nothing shows it. The system gives no way to tell that press from the second of a double press. Nothing written spoke of it. It was settled without a question to a person.

### Each button of a part starts the keeping, also where the part stays

A press of a pointer on a row of the menu, on the button of the box and on each button of the question starts it.

- Reason: the second press of a double press on `저장` of the question lands on the question itself, which stays with its last word, and is kept without a loss. One rule for each button needs no list of the buttons that take their part away.
- The icon in a field starts nothing: it stays where it is, and a second press on it is a press on the icon. What a double press on the icon does is a finding.

### A key that is held is one press, and a key that is pressed again is a second one

Where the return key pressed a button of a part, and where the Escape key or the Tab key closed the menu, each `keydown` of that key that repeats is kept from the page until the key is let go.

- Reason: the return key that is held on a row would send the form that the row filled, and on `닫기` of the box the form that the focus goes back to. The Escape key that is held would close the dialog of the site after the menu.
- The keeping ends at the release of that key, and not at the next key: a Shift key that is pressed while the return key is held does not let the repeats through. Where no repeat came, it ends there too, or when that key is pressed anew. The space key presses a button at its `keyup`, so nothing of it is left to keep. An arrow key presses no button, so its repeats move the focus in the menu as before.
- A key that is let go and pressed again reaches the page: the return key on a row and the return key again is how a person fills and sends with the keyboard. Nothing written spoke of it. It was settled without a question to a person.
- Cost: the release of the key reaches the page. A listener that the page put on the window for the capture phase hears the repeats first.

### The menu does not close because the focus left it

The menu closes at a press outside it, at the Escape key, and at the Tab key that leaves its rows or that is pressed elsewhere in the page. It stays open when a script of the page takes the focus.

- Reason: a dialog of a site that keeps the focus inside takes the focus back from the row as soon as the menu opens. A menu that closed then could not be used in such a dialog at all, where today a row is pressed with a pointer.
- Dropped: the name of the finding, `The menu closes when the focus leaves it`. What was seen for it was the Tab key after the last row and the Escape key that did not close the menu afterwards, and both are answered by the two decisions below.
- This is a reading of how such dialogs are scripted. The scenario `A dialog that takes the focus back` builds one.

### The Tab key goes through the rows, and at the ends to the field of the menu

- Reason: the rows are buttons, and the Tab key goes from one to the next today. A person who does not know the arrow keys of a menu leaves nothing behind. At the last row the menu closes, and the focus is in the field that the menu belongs to for the person, though its element is the last one of the page.
- The key is prevented and stopped at the ends, so the focus stays in the field, and the next Tab key goes on from there as the page has it, a dialog that keeps the Tab key inside among them.
- Dropped: the Tab key at the last row closes the menu and goes on to what follows the field, by giving the field the focus and letting the browser go on. A dialog that moves the focus by its own listener for the Tab key would not hear that key, and the focus would leave the dialog.
- Dropped: the Tab key closes the menu on each row, as the pattern of a menu has it. It takes away what the Tab key does in the menu today.
- Cost: one more press of the Tab key to go on from the field.
- While something else of the page has the focus, as in a dialog that took it back, the Tab key closes the menu and is left to the page: the person goes on in the form, and a menu that stayed would stand over it. Nothing written spoke of it. It was settled without a question to a person.

### The Escape key closes the menu wherever the focus is

A listener that the content script puts on the window when it starts hears the Escape key in the capture phase, and while the menu is open it closes the menu, stops the key and prevents what it does by default.

- Reason: a menu that lost the focus to a script of the page is still over the form, and the Escape key is how a person closes what is over a page. The key is stopped, so a dialog of the site that closes at the Escape key stays open, and the next Escape key closes it.
- Where a row had the focus, the field of the menu gets it: the field is where the person goes on. Where something else had the focus, it stays there.
- Cost: a listener that the page put on the window for the capture phase before the extension came hears the key first.

### The box of a made password takes no focus

The mark that lets the next box take the focus is not set for the box of a password that was made.

- Reason: the box reports and asks for nothing, and it goes after four seconds. The person goes on in the form, where the fill left the focus.
- Where the password was not made, the box stands until `닫기`, and takes the focus after a press of the keyboard as before.
- The requirement `The box is worked with the keyboard` of the spec `logins-that-ask-another-device` gives the focus to the button of a box after a press of the keyboard on the icon. Its box is the one of an asking, which waits for `취소` or `닫기`. This is a reading of that spec, whose scenarios each show an asking.
- Cost: a letter that is typed next goes into the last field that got the password, after the made password. It does so after a press of a pointer today. The requirement `The login takes the user name that is sent` of `passwords-made-at-a-site` has the page that follows ask whether to change the password where another one than the made one was sent.
- Cost: `닫기` of that box is not reached with the keyboard. The box goes by itself. Nothing written spoke of it. It was settled without a question to a person.

## Risks / Trade-offs

- The count of a press and the repeat of a key are set by the browser test. That Chrome gives the second press of a double press of a person the count 2, and a held key its repeats, on each system is what the platform says, and was not seen on Windows.
- Chrome on Windows was not looked at.

## Scenario review

5 requirements with 10 scenarios were searched. The run returned 16 clauses, 4 clauses that no scenario showed or that the scenarios showed in part, and 7 behaviors.

A second run searched the requirements that the look before the build changed: "A key that is held on a part is one press", "The Tab key leaves the menu at its ends for the field of the menu" and "The Escape key closes the menu and leaves the page as it is", 3 requirements with 6 scenarios. It returned 17 clauses, 9 clauses that no scenario showed or that the scenarios showed in part, and 3 behaviors.

A third run searched the requirement "A key that is held on a part is one press", 1 requirement with 5 scenarios, whose sentence changed after the build. It returned 12 clauses, 3 clauses that the scenarios showed in part, and 2 behaviors.

Ended: 2027-01-01T21:03:21Z

Ended: 2027-01-01T22:52:39Z

Cut:

- Requirement "A press that is counted with one on a part does not reach the page": the scenarios "A double press on a row over the button of the site", "A double press on `새 비밀번호 만들기`", "A third press", "The button of the box" and "`닫기` of the question" were joined into "A multiple press on a button of each part". Reason: the buttons of the three parts and the counts 2 and 3 are conditions that one clause lists and treats alike.
- The same requirement: the scenarios "A press that is counted anew" and "A double press of the page after a press on a row" were joined into "Presses after one that is counted anew". Reason: both show the one clause on the presses from the `mousedown` with a count of 1 on.
- Requirement "The menu closes when the focus leaves it, and Escape gives the focus back to its field" was split into "The menu closes when the focus leaves it", "The Tab key in the menu goes on from the field of the menu" and "The Escape key in the menu gives the focus to the field of the menu", each with its scenarios. Reason: it stated three behaviors.
- Requirement "The menu closes when the focus leaves it": the scenarios "A press on the head of the menu" and "A tab that is left and come back to" were joined into "What leaves the menu open". Reason: one clause lists both conditions and treats them alike.
- After the look before the build, before the second search: requirement "The menu closes when the focus leaves it" was taken out with its scenarios. Reason: a dialog of a site that takes the focus back would close the menu as soon as it opens.
- Then too: requirement "The Tab key in the menu goes on from the field of the menu" was written again as "The Tab key leaves the menu at its ends for the field of the menu", with the scenario "The Tab key through the rows". Reason: the Tab key goes from row to row today, and the look returned a person who uses it so.
- Then too: requirement "The Escape key in the menu gives the focus to the field of the menu" was written again as "The Escape key closes the menu and leaves the page as it is", with the scenario "A dialog that takes the focus back" added. Reason: the key closes the menu also while something else has the focus.
- Then too: requirement "A key that is held on a part is one press" was written, with two scenarios. Reason: the look returned the return key that is held on a row.
- After the build, before the third search: requirement "A key that is held on a part is one press" got the clause that the Tab key that is held on a row moves the focus at each repeat and that the page hears no `keydown` of it that repeats. Reason: the run that built the unit returned that the sentence kept the repeats of the Tab key only after it closed the menu, while the scenario "A key that is held" has the page hear no repeat from the first row on.
- Nothing else was cut.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| No listener of the document hears a press that is kept: the scenarios looked at the button alone | | The THEN of "A multiple press on a button of each part" names the document |
| The focus stays where it is: "not on that button" let a focus on nothing pass | | "the focus SHALL stay on the element that had it before that press", and the THEN of the same scenario |
| A press of the keyboard keeps nothing from the page: a multiple press of the mouse after it begins with a count of 1, which ends a keeping, so nothing can break the clause | | The clause and its scenario were taken out. The requirement "A key that is held on a part is one press" says what a press of the keyboard starts |
| A part of the extension that comes up under the second press, such as the box of a password that was not made, is pressed by it. Nothing written spoke of it. Settled without a question to a person: it is not | | "no part of the extension that stands under it SHALL take it", and the scenario "A part under the second press" |
| A button in a frame of another site under the part gets the second press. Nothing written spoke of it. Settled without a question to a person: it is accepted, as the script of the parts hears no press in a frame | | The proposal names it as accepted, and the decision "The second press is told by the count of the browser" as a cost |
| The menu closes when the person goes to another window | The proposal: "while the window of the browser is not the one in front" under Not changed | The requirement that closed the menu when the focus left it was taken out, and no sentence closes the menu then |
| A dialog that keeps the Tab key inside by its own listener does not hear the key, and the focus leaves the dialog | The proposal, as it stood: "goes on from the field of the menu, as if the focus had been in that field" | The Tab key at the ends puts the focus in the field and goes no further, and the scenario "The Tab key through the rows" |
| No listener of an element hears the Escape key, and its repeats reach the page from the field | | The THEN of "A dialog that closes at the Escape key", of "The focus on another thing of the page" and of "A dialog that takes the focus back" name listeners on the root element, on a link, on the dialog and on the field. The repeats are the requirement "A key that is held on a part is one press". The proposal names the release of a key as accepted |
| The browser closes a `dialog` element that is open without being modal at the Escape key | The proposal: "The page does not hear that key" | "what the key does by default SHALL not be done", and the second run of "A dialog that closes at the Escape key" |
| The box that says that a password was not made takes no focus either | The proposal: "The box that says that a password was not made" under Not changed | "The box that says that a password was not made SHALL have the focus on `닫기`", and the scenario "A password that was not made" |
| A screen reader is not told the sentence of the box | The proposal: "its sentence is told to a screen reader as before" | "its sentence SHALL stand in an element of the role `status`", and the THEN of "The return key on `새 비밀번호 만들기`" |
| The Tab key that is held closes the menu and its repeats go on through the page | | The run with the Tab key of "A key that is held" |
| The repeats of a key that is pressed later are kept too | | "A key that is pressed after that one was let go SHALL reach the page, and so SHALL its repeats", and the second run of "A key that is pressed anew" |
| No listener of an element hears a repeat that is kept | | The THEN of "A key that is held" names the element that has the focus |
| A part of the extension takes a repeat that is kept | | The scenario "A part that got the focus under a held key" |
| An arrow key that is held in the menu moves the focus one row and stops | The proposal: "the arrow keys of the menu" under Not changed | "An arrow key that is held in the menu SHALL move the focus at each repeat", and the scenario "An arrow key that is held" |
| Another key that is pressed while the return key is held lets its repeats through | The proposal: "its repeats do not reach the page" | "until that key is let go, also when another key is pressed meanwhile", and the scenario "Another key while the key is held" |
| No listener of an element hears the Tab key that closed the menu | | The THEN of "The Tab key through the rows" names the root element |
| The Shift key with the Tab key on a row that is not the first closes the menu | | The third run of "The Tab key through the rows" |
| The Tab key while a dialog took the focus back leaves the menu open over the form. Nothing written spoke of it. Settled without a question to a person: the menu closes and the page gets the key | | "While the menu is open and something else of the page has the focus, the Tab key SHALL close the menu", and the scenario "The Tab key in a dialog that takes the focus back" |
| The Escape key is heard only in the menu and in its field, and the focus always goes to that field | | The scenario "The focus on another thing of the page" |
| The repeats of the space key are kept: no scenario named that key | | The requirement names the return key alone. The space key presses a button when it is let go, as a probe in the browser showed, so nothing of it follows the press, and the proposal says so under Not changed |
| What a kept Escape key does by default is not done: the dialog of the scenario is closed by a listener | | The run of "A key that is held" with a dialog that the browser closes at that key, and "so that no form is sent and no dialog closes" |
| The up arrow key that is held moves the focus at each repeat | | The second half of "An arrow key that is held" |
| A letter that is pressed while the return key is held is kept from the page and lost | The proposal: "its repeats do not reach the page until the key is let go" speaks of the repeats of that key alone | "The extension SHALL keep no `keydown` of another key for that", and the other run of "Another key while the key is held" |
| A listener of the site on its document hears the first `keydown` of the return key on a button of a part. Nothing written spoke of it. Settled without a question to a person: it is as before this unit, which keeps the repeats alone | | The proposal says so under Not changed, and the finding `A key that presses a button of a part does not reach the page` keeps it |

Asked:

- none

Dropped:

- none

Not searched: the sentences and the scenarios that the rows of Added name.

## Use as the user

### Before the build

The run was handed the user as the text of the extension gives it, a person who keeps passwords in the vault and fills sign-in forms and makes passwords with the extension, what that text says of the icon, the menu, the box and the question today, and the text of What Changes, of Accepted and of Not changed as it stood then, which closed the menu whenever the focus left it and gave the Tab key no rows. Who the person is, how often they sign in and what they use today is not recorded, and the brief said so. The brief held no text of the install, of an update and of a locked vault, and what the run returned of those is that they were unsaid. Nothing was seen: each thing is a reading of that text.

| What the run returned | What was done |
| --- | --- |
| Whether the Tab key reaches the icon is unsaid, so a person without a pointer may be stopped before the menu | Not of what this unit changes. The finding `The menu of a field opens from the keyboard in that field` |
| What Changes says that the presses do not reach the page, and Accepted names sites where they do | The sentence of What Changes names the presses of the mouse. The text of the extension for its user gets a line on a double press and on where the keeping ends |
| A double press on the icon itself | Not of what this unit changes: the icon stays where it is. The finding `A double press on the icon does what one press does`, with a reading of the code |
| The return key on a row that is pressed twice or held: the focus is then in the form, and a further return key sends it | A held key is built: the requirement "A key that is held on a part is one press". A key that is pressed again reaches the page, and the decision on it says why |
| A press on the button of the site at once after a press on the row is kept, with no sign, and it comes back for a person who is quick | Left, and settled without a question to a person: the decision "The second press is told by the count of the browser" names it as a cost |
| The Tab key in the menu, for a person who expects the next row | Built: the Tab key goes through the rows as it does today, and closes the menu at its ends |
| A page that moves the focus by itself, such as a dialog that keeps the focus inside, closes the menu with no act of the person | Built: the menu does not close because the focus left it. The decision "The menu does not close because the focus left it" |
| The Escape key in a dialog of a site whose listener on the window hears it first | Left. The proposal names it as accepted, and the decision as a cost: the extension cannot come before a listener that was there first |
| A letter that is typed after `새 비밀번호 만들기` goes into the password field, and the site gets another password than the vault holds | Left. It is so after a press of a pointer today, and `passwords-made-at-a-site` has the page that follows a sign-up with another password ask whether to change it (scenario `A password that the person wrote in its place`) |
| The return key on `새 비밀번호 만들기` that is pressed twice or held sends an unfinished form | A held key is built. A second press is a press of the person in the field that has the focus |
| `닫기` of the box is not reached with the keyboard, and the box can go unread | Left, and settled without a question to a person: the decision "The box of a made password takes no focus" names it as a cost. That the box can go unread is of the unit before this one |
| The keys of the question about a typed login, and a way back from `이 사이트는 묻지 않기` | Not of what this unit changes, and the proposal says so. After `이 사이트는 묻지 않기` the question says `이제 이 사이트에서는 묻지 않아요. 설정에서 바꿀 수 있어요` (`extension/content/typed-login.ts`), which the brief did not hold |
| Whether `새 비밀번호 만들기` stands again after a refusal of the site | Not of what this unit changes. `passwords-made-at-a-site` holds it (requirement `A press after a refusal of the site takes the same login`) |

What the run could not try: every act, as there is no product before the build; a comparison with the tools of today, which are not recorded.

### After the build

The run used a copy of the built extension in a folder of its own, in a headless Chrome for Testing, with a vault and logins that it made up and pages that it wrote, and the text of the extension for its user. The copy was built before the three additions of the third search of the scenarios got their tests.

| What the run returned | What was done |
| --- | --- |
| A sign-in or a sign-up form in a `dialog` that the page opens with `showModal()` gets no icon, so there is no menu and no `새 비밀번호 만들기` | Not of what this unit changes. A sighting was added to the finding `The parts over a page are seen over a dialog of the site` |
| The return key pressed twice, 150 ms apart, on `닫기` of the question pressed `로그아웃` of the site, which had the focus again | Left, and settled without a question to a person: the decision "A key that is held is one press, and a key that is pressed again is a second one". The proposal names it as accepted now, the text of the extension for its user says that a key that is pressed again reaches the site, and the finding `A key that is pressed again right after it pressed a button of a part does not press a button of the site` keeps it |
| The return key pressed twice on a row of the menu, and on `새 비밀번호 만들기`, sent the form | The same decision, the same line of the proposal and the same finding |
| With the keyboard alone the menu does not open | Not of what this unit changes. A sighting was added to the finding `The menu of a field opens from the keyboard in that field` |
| Letters that are typed while the menu is open go nowhere | Not of what this unit changes: which row has the focus when the menu opens stays. The finding `Letters that are typed while the menu is open go into its field` |
| One Escape closed the menu and a layer of the site that closes when the key is let go | Left. The proposal names the release of a key as accepted, and says so of such a layer now. The finding `The release of a key that a part took does not reach the page` |
| The box of a made password is not closed with the keyboard, and the Escape key then closes a layer of the site behind it | Left: the decision "The box of a made password takes no focus" names it as a cost. The finding `The box of a made password closes at the Escape key` |
| A press on `저장` at the moment the question comes into sight does nothing and gives no sign | Not of what this unit changes. The finding `A press on the question before it takes presses shows that it was not taken` |
| At a site with one kept login, the icon in the field for a new password replaces the typed user name | Not of what this unit changes. A sighting was added to the finding `A press of the icon at a form for a new login leaves a typed user name as it is` |
| After a press on the heading of the menu no row is lit and the arrow keys light none | Not of what this unit changes. The finding `The keys of the menu work after a press on its heading` |
| Near the lower edge of the window the menu is cut off | Not of what this unit changes. A sighting was added to the finding `The menu stands whole inside the window` |

The run went through without a place: a double press with a pointer, the second press 60 to 480 ms after the first, on the rows, on `새 비밀번호 만들기`, on `닫기` of the box and on the four buttons of the question, also with a button of the site underneath; the return key held for up to 2.5 seconds on the rows and up to 1.3 seconds on `새 비밀번호 만들기` and on three buttons of the question; the Tab key through the rows and back to the field, the arrow keys, the Shift key with the Tab key, and a press beside the menu; four sign-ins and two sign-ups in a row.

What the run could not try: getting and loading the extension, and an update from a version before; the keys of the toolbar of Chrome, which the headless browser does not show; touch, a screen reader, a locked vault, a private window and real sites.

Ended: 2027-01-01T23:15:04Z
