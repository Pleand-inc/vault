# Design

## Context

Each fill takes its fields from the page (`FieldsOfAFill` of `extension/src/fields-of-a-fill.ts`): a kept login goes into the first field for the present password in sight of the page, a made login into the first password field in sight of the page, and the user name into the field before it in its form. The fill does not know which field asked for it.

The press of an icon works around that: with several logins of a site it opens the menu where a fill would write into another form than the one of the pressed field (the requirement `A press of the icon follows the user name that is typed in the form` of the spec `icon-in-a-field`). With one login of the site the press fills, into whatever form the page rule names.

The finding `A fill of the icon writes into the form of the pressed field` holds two sightings: a press in the second of two forms that sign in fills the first, read in the code, and a made login goes into the form for a new account at a press in the form that signs in below it, seen at each try by the look after the build of the unit `a-kept-login-stays-out-of-the-fields-for-a-new-password`.

## Goals / Non-Goals

- A person who presses the icon of a field gets the fields at that field filled, and no other form of the page is written into.
- A login that was made at a site signs in there before the browser is started again, by the icon and by `채우기`.
- `채우기` fills where the person is, where the page says where that is.
- Not a goal: which fields have the icon, which rows a list holds, and the fields that a kept login is kept out of.
- Not a goal: that a made login fills each field of a form for a new account again.
- Not a goal: the finding `A form that changes a password offers to make the new one`.

## Design levels

- Screen. The act and its result stand in one place: the fields at which the person pressed are the fields that are filled. No screen gets a new part or a new word.
- Web. The focus of the keyboard after a fill is in a field that the fill wrote, as today. The fill reads where the focus of the keyboard stands in the page and moves it no further than today.
- Content. The text of the extension for its user says that a press of the icon fills the form of that field, and that `채우기` fills where the cursor stands or else the first form that signs in. No sentence of a screen changes.
- Layout. Nothing changes.
- Architecture. The page chooses the fields, as today, and it holds the field that asked: for a press, a row of the menu, the going on after an unlock and the box of a login of another device. No element crosses to the background script.
- Code. One choice of the fields serves each way of a fill, with the field at which the fill starts as its one further input.
- API. No call over HTTP changes.

## Decisions

### A fill starts at the field that asked for it, and stays in its form

- Reason: the person pressed at a field and expects the fields there to be filled. The look met the other outcome as a refused sign-in without a word.
- A field asks for a fill by a press of its icon, by a row of its menu, by the going on after the unlock that such a press asked for, and by a login that another device gave after such a press. Each of these starts at one field, which the page holds.
- The fill chooses among the fields of the form of that field. Fields in no form are one form, as the spec `passwords-made-at-a-site` reads them for the fields for a new password.
- Among several fields for the present password it takes the field that asked, else the first after it, else the first. Reason: a page that holds two pairs of fields in no form, as a page that is drawn by a script often does, has no form to tell the pairs by, and the place of the pressed field tells them. The look before the build returned that pair.
- Where the form of the field takes nothing of a kept login, the fill writes nothing, and no other form gets it. With an open vault no icon for a kept login stands in such a form, so that this is met only after a login that another device gave, where the box says what it says today of a page with nothing to fill. The text of the box is not changed: it is named under Accepted of the proposal.
- Where the page holds the field no longer when a login of another device comes, the fill goes by the page, as `채우기` does. Reason: a page that drew its form again would otherwise get nothing, where today it is filled.
- Settled without a question to a person: nothing written said at which field a fill starts.

### `채우기` goes by the page and starts where the cursor stands

- `채우기` has no field that asked for it, and keeps the page as its form.
- It starts at the field for a password or for a text of the page that holds the focus of the keyboard, and at none where a button or a link holds it. Reason: the look before the build returned twice that a person who is in the second form and presses `채우기` gets the first form filled. The cursor is the one sign of where the person is that the page gives. Without a focus the fill takes the first field, as today.
- A cursor in a field of a form that takes nothing does not keep `채우기` from the form that signs in: the fill takes the first field for the present password after the cursor, and the first of the page where none stands after it.
- Settled without a question to a person.

### A made login is filled as a kept one where it can sign in

- Where the fields that a fill chooses among hold a field for the present password, a made login goes into it, by each way. Reason: on a page with both forms, the person who signed out came to sign in, and the form for a new account is the first of the page.
- Where each password field among them takes a new password, the password of the made login goes into each field for a new password of the form of the first of them, as `새 비밀번호 만들기` wrote it, so that a form for a new account that the site showed again after a refusal can be sent again, at a press in it and by `채우기` where the page holds that form alone. Before the unit it went into the first password field alone. The look after the build pressed the icon of the field that repeats the password, took the row of the login, and that field stayed empty; the look after the build of the unit before this one had met the same.
- Where they hold no password field, the user name of the made login is written, as the code does today. The first search returned that no sentence said so.
- Settled without a question to a person.

### A page that takes nothing of a kept login takes nothing at a press in it

- On a page whose password fields in sight each take a new password, a fill of a kept login writes nothing by any way, also where a field of a form that asks for the user name alone asked for it. Reason: the requirement `An unlock from a field that takes no kept login says so in the popup` of the main spec has no icon, no fill and the sentence of the popup there, and the unit does not change where the icon stands. The first search returned that the draft contradicted it.

### A press reads the fields that its fill writes into

- The typed user name and the empty fields are read in the field for the user name and the field for the password that a fill from the pressed field writes into. A press whose fields hold no character is a press without a typed name, also where another form of the page holds a character.
- The two reasons for a menu that stood for another form go: that a fill would write into another form, and that the form of the press is empty while another holds a character. The first cannot happen, and the second was there so that a fill would not write over what the person typed in the other form, which it no longer does.
- A user name that stands in a field which is no field of the press chooses no login, and the press then follows the text of the page or opens the menu. The unit as first built counted such a name as shown by the page: the look after the build filled one login into the first of two forms that sign in, pressed in the empty second to take another, and got the first login without a list. Before the unit that press opened the menu, because a field of the page held a character. An exception for a press without a field for a user name, on a page that asks for the user name in one form and for the password in another, was written and taken out again: the third search returned that nothing said whether such a field must hold the whole user name, and no site with that page was seen. Such a press opens the menu, as before the unit.

### The finding is taken out

- The unit builds both sightings of the finding `A fill of the icon writes into the form of the pressed field`, and removes its file.

## Risks / Trade-offs

- A page that holds the user name and the password in two forms in sight gets one of them at a press. Before the unit it got the password alone at each press. Not seen at a site.
- A press in a form that asks for the user name alone, beside a form that signs in, no longer fills the form that signs in. A person who pressed there to sign in presses again in the form that signs in.
- `채우기` of a made login no longer fills a form for a new account again where the page holds a form that signs in too. The icon of the form for a new account does.
- `채우기` follows a cursor that the page set by itself, such as a field that takes the focus when the page loads. The fill then takes the first field for the present password after that field, which on a page with one form that signs in is the field of today.
- Whether the page still names the field of the cursor while the popup is open is not seen in a Chrome with a window. The tests open the popup as a page. The look after the build opened the popup of the toolbar icon by the means of the browser for tests, without a window, and `채우기` filled the form of the cursor there.
- The page keeps one field for the presses of the icon and one for the askings of another device, each until the next press of its kind. Of two presses of the icon in quick succession the fill of the first starts at the field of the second. A login of another device that was asked for from a field of a frame inside the page is written in the page itself, as before the unit, and starts there at the field of an earlier asking of the page where the page still holds it. No test shows either.
- Where several fields before the field for the password in its form are marked for the user name, the user name goes into the last of them, and before the unit into the first. Two pairs of fields in no form need it, and no scenario shows a form with two such fields before one password field.
- The two scenarios "Two pairs of fields in no form" name the mark `current-password` of their password fields since the build: two password fields in no form without a mark are fields for a new password by the requirement `The fields for a new password are told by their marks and by their number`, which the unit leaves as it is. The text for the user names that limit. No run searched the scenarios after these words were added, as they narrow what the scenarios are given and add no behavior.
- A field of the type password that takes a short code is no password field to the code, and gets the password where the page has no password field in sight, now among the fields that the fill chooses among. The specs do not say it, and the finding `A fill tells a field for a code from a field for a password` of the spec `passwords-made-at-a-site` holds it.

## Scenario review

The first run searched 4 requirements with 25 scenarios and returned 40 clauses, 10 of them not shown or shown in part, and 5 behaviors.

A second run searched the four requirements as they stood after the look before the build, with 34 scenarios, and returned 50 clauses, 9 of them shown in part, and 3 behaviors.

A third run searched the two requirements that changed after the look after the build, "A made login is filled as a kept one where it can sign in" and "A press of the icon follows the user name that is typed in the form", and returned 31 clauses, 2 of them not shown, and 2 behaviors.

Ended: 2027-01-02T09:50:13Z

Ended: 2027-01-02T09:53:54Z

Ended: 2027-01-02T11:38:03Z

Cut:

- The first draft wrote the form of a fill, the fill of a kept login, the fill of a made login by a field and `채우기` of a made login into the one modified requirement "A kept login is filled into a field for the present password alone". It was split: the requirement keeps the sentences that the main spec gives it, and two requirements were added, each with its scenarios. Reason: the draft stated three behaviors.
- The scenario "A login that another device gave" of the modified requirement names the icon that is pressed in its second run, and the run of a press in the form for a new account went into a scenario of the added requirement. Reason: that run shows the form of the field that asked, and not where a kept login goes.
- The scenario "A made login and the form that signs in" lost its run of `채우기`, which went into the scenario "`채우기` of a made login on a page with both forms". Reason: `채우기` is no fill that a field asked for.
- The scenario "A form that a fill does not reach" of the modified requirement "A press of the icon follows the user name that is typed in the form" keeps its name and got a third run, and its first run ends in a fill. Reason: the scenario of the main spec stays under its name, and the sentence on the user name that a field of another form shows had no run.
- After the first search and the look before the build, the added requirement "A fill that a field asked for writes into the form of that field" was rewritten as "A fill starts at the field that asked for it", with the field at which a fill starts for a press and for `채우기`. Reason: the look returned that a press in the second of two pairs of fields in no form fills the first, and that `채우기` fills the first form while the person is in the second.
- The added requirement "`채우기` of a made login signs in where the page has a form for it" was rewritten as "A made login is filled as a kept one where it can sign in", for each way of a fill, with the scenarios "A made login in a form that changes a password" and "A made login on a page that asks for the user name alone", and the scenario "A made login and the form that signs in" moved under it. Reason: with the field at which a fill starts, the press and `채우기` of a made login follow one sentence, and the search returned that nothing said what a made login writes where no password field is in sight.
- The modified requirement "A kept login is filled into a field for the present password alone" holds the sentences of the main spec again, with a pointer to the requirement that says which of several fields a fill takes, and a pointer for the made login. Reason: the draft contradicted the requirement "An unlock from a field that takes no kept login says so in the popup" of the main spec at a form that asks for the user name alone beside a form for a new account.
- The modified requirement "A press of the icon follows the user name that is typed in the form" names the fields of the press in the place of the form of the pressed field, and got the scenario "Two pairs of fields in no form". Reason: a page that holds its fields in no form has no form to read the typed name in.
- After the build, the two scenarios "Two pairs of fields in no form" name the mark `current-password` of their password fields. Reason: two password fields in no form without a mark are fields for a new password by the requirement "The fields for a new password are told by their marks and by their number".
- After the look after the build, the added requirement "A made login is filled as a kept one where it can sign in" writes the password into each field for a new password of the form of the first of them, in the place of the first of them alone, and three scenarios end so, one with a fourth run of a second form for a new account. Reason: the look returned that the field that repeats the password stays empty.
- After the look after the build, the modified requirement "A press of the icon follows the user name that is typed in the form" counted a user name in a field of the page as shown only where the press has no field for a user name, and the scenario "A form that a fill does not reach" ends otherwise in its second and third run and got a fifth run. Reason: the look returned that a press in the empty second of two forms that sign in filled the login of the first without a list.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| Third run. A fill of a made login "starts" as the requirement "A fill starts at the field that asked for it" says: each page had one field for the present password in sight | | The scenario "A made login on a page with two forms that sign in" |
| Third run. A made login without a password field in sight writes the user name "also on a page whose password fields in sight each take a new password": no run pressed the icon of such a form | | The scenario "A made login at a form that asks for the user name alone beside a form for a new account" |
| Third run. Where the press has no field for a user name, a field of another form that holds `kim2` fills the login `kim` | The sentence that took the place of the exception: "A user name that stands in a field which is no field of the press SHALL choose no login" | The fifth run of the scenario "A form that a fill does not reach", which ends in the open menu |
| Third run. With two made logins, a press in a form for a new account that holds a typed password in both password fields fills a login over it | The proposal: "With several logins of a site, a press in a form that holds a password opens the menu" | The first paragraph of the requirement "A press of the icon follows the user name that is typed in the form" names each field for a password that a fill of one of those logins writes into, and the scenario "A form for a new account that holds a password" |
| "a login that was made there before the browser was closed is a kept one": no scenario | | The scenario "A login that was made before the browser was closed" |
| The fields of one form for a fill that a row of the menu asked for: each scenario passed a fill by the page | | The scenario "A row of the menu in the second of two forms" |
| "its user name into the field for the user name that stands before that field in its form": no form had a text field after the password field | | The scenario "A text field after the field for the password" |
| "Where the page has no password field in sight": no page had a password field out of sight and none in sight | | The second run of the scenario "A page that asks for the user name alone" |
| A made login "into the first password field in sight": no form had a password field out of sight before it | | The second run of the scenario "`채우기` of a made login on a page with the form for a new account alone" |
| `채우기` of a made login into "the first field for the present password in sight of the page": no page had one out of sight | | The third run of the scenario "`채우기` of a made login on a page with both forms" |
| A press of the icon fills a made login and leaves the field for the user name empty | The proposal: "with its user name before it" | The sentence of the requirement "A made login is filled as a kept one where it can sign in", and the field for the user name in the scenarios "A login that was made on the page" and "A made login and the form that signs in" |
| `채우기` of a made login on a page with the form for a new account alone leaves the field for the user name empty | The proposal: "as today" | The same sentence, and the field for the user name in the scenario "`채우기` of a made login on a page with the form for a new account alone" |
| After an unlock from a form that asks for the user name alone beside a form for a new account nothing is filled, which the draft of the proposal contradicted | The requirement "An unlock from a field that takes no kept login says so in the popup" of the main spec requires it | The proposal and the requirement "A fill starts at the field that asked for it" say that such a page takes nothing of a kept login by any way, and the second run of the scenario "A login that another device gave after a press in a form that takes none" shows it for a login of another device |
| "A login whose password is unsure SHALL be filled by no press": no run had a press without a typed name | | The third and the fourth run of the scenario "A typed name of a login whose password is unsure" |
| "After the unlock that a press of the icon asked for, the page SHALL go on to what this requirement says": one form and a typed name alone | | The third, the fourth and the fifth run of the scenario "The unlock goes on to what a press does with the typed name", and the scenario "An unlock from the second of two forms" of the spec `passwords-made-at-a-site` |
| Second run. The user name goes into the field before the password field "in its form": each form with a password field had a field for a user name | | The scenarios "A field for the password in another form than the field for the user name" and "A press where the user name and the password stand in two forms", and the third run of the scenario "`채우기` of a made login on a page with the form for a new account alone" |
| Second run. A fill whose field the page holds no longer starts at the focus: no run named a focus | | The third run of the scenario "A login that another device gave in the second of two forms" |
| Second run. With a button or a link between two forms in the focus, `채우기` fills the second form | The proposal: "`채우기` writes into the first form that signs in where the cursor stands in no field of the page" | The requirement "A fill starts at the field that asked for it" names a field for a password or for a text and no other element, and the fourth run of the scenario "`채우기` starts at the field that holds the focus" rejects it |
| Second run. On a page without a password field and with two forms for the user name alone, `채우기` with the cursor in the second writes into the first | The proposal: "Where the fill starts decides which of several fields it takes" | The sentence on the fields without a password field of that requirement, and the scenario "Two fields that ask for the user name alone", whose fourth run shows the field that asked of two in one form |
| Second run. A made login goes into "the first of them": no fill started at the second field for a new password | | The third run of the scenario "A made login and the form that signs in" |
| Second run. A made login without a password field in sight "into the field that asked": the one page had one field | | The scenario "A made login at a form that asks for the user name alone beside a form that signs in" |
| Second run. The field for the password of the press, and "A character in another field of the page SHALL open no menu": no run had a character in a password field of another form or in a field that is neither | | The fourth run of the scenario "A form that a fill does not reach" |

Asked:

- A press of the icon, and `채우기`, of a made login at a form that asks for the user name alone write nothing. Not asked of a person: settled by the session as the decision "A made login is filled as a kept one where it can sign in" says, with the user name written as the code does today. The scenario "A made login on a page that asks for the user name alone" shows it.
- Third run. Whether a field of another form must hold the whole user name of a login to count as shown, where the press has no field for a user name. Not asked of a person: the session took the exception out that raised it, as the decision "A press reads the fields that its fill writes into" says, so that such a field chooses no login.

Dropped:

- Second run. With one login of the site whose password is not unsure, a press in a form whose field for the password holds a character writes the login over it and opens no menu. The sentence "At a site of which the vault holds one login, a press SHALL fill that login" allows it, as the main spec does today, and the line of the proposal under Not changed now names several logins.

Not searched: the scenarios and the sentences that the two sortings added, and the sentences that the second sorting changed in the requirements "A fill starts at the field that asked for it" and "A made login is filled as a kept one where it can sign in". After the third run: the three scenarios and the sentences that its sorting added or changed in the two requirements that it searched, and the mark `current-password` in the two scenarios "Two pairs of fields in no form".

## Use as the user

### Before the build

The run was handed the user as a person who keeps the logins of sites in a vault on their own computer and signs in at sites in Chrome with the extension; what that person uses today as not recorded; what they came for as the acts of signing in by the icon, by a row of its list and by `채우기` on a page with more than one form, and of signing in with a login that was made at the sign-up, before the browser is started again; and the text of What Changes as it stood before this look, with one paragraph on what the icon, the popup and `새 비밀번호 만들기` do today. It had no product, and read no text of the extension for its user, as its folder was empty.

| What the run returned | What was done |
| --- | --- |
| Nothing tells the person that the icon and `채우기` fill in two ways | What Changes has the text for the user say where each fills |
| How an update comes, and whether an open page follows the new version | Left: the unit does not change how an update comes. A sighting at the finding `A tab that was open before an update draws the parts of the new version` |
| Whether an update ends a made login | Left: the unit does not change it. The finding `A made login stays a made one across an update of the extension` |
| A press with a kept login in a form for a new account beside a form that signs in: neither sentence fits | What Changes says that a kept login writes nothing there and that such a form has no icon for it with an open vault |
| A press in the second of two pairs of fields in no form fills the first | Mended: a fill starts at the field that asked, and takes the field for the present password at or after it |
| A page with the user name and the password in two forms gets one of them at a press | Left, as Accepted says |
| A press of a later password field in a form with several: a made login goes into a field for a new password though a field for the present password was pressed | Mended: a made login goes into a field for the present password where the form has one, and into the pressed one of several |
| A made login at a form that asks for the user name alone | Mended: its user name is written |
| Which user name a made login keeps | Left: the requirement `The login takes the user name that is sent` of the main spec, which the unit does not change, says it. Not changed names it |
| `채우기` after a click into the second form fills the first | Mended: `채우기` starts at the field in which the cursor stands |
| `채우기` at a form that asks for the user name alone beside a form that signs in fills the form that signs in | Left, as Accepted says |
| How a field for the present password is told where a site marks none | What Changes says it in one sentence |
| An unlock or a login of another device after the page drew the form again | The going on after an unlock is not changed. For a login of another device What Changes says that the fill goes by the page where the field went |
| What counts as a user name that the page shows | What Changes says: in its text or in another field for a user name |
| The wrong one of several logins was filled, and a second press fills it again | Left: a press in a form that holds a password opens the menu, as the scenario `A form that holds a password`, which the unit does not change, shows. Not changed names it |
| After that the person goes to the popup for the second form | Mended with the cursor: `채우기` starts where it stands |
| A press in the form for a new account by a person who is used to any icon filling the form that signs in | Left: with an open vault that form has no icon for a kept login, and a made login is filled into it |
| A made login on a later day | Left: the login is in the vault, and after the browser was started again it is filled as a kept login. The words of the brief, and not of the product, said that it lasts until then |

No run looked before the build at the mends of what a user meets that this look brought: the field at which a fill starts, `채우기` at the cursor, and the made login in a field for the present password of the pressed form.

The run could not try any act at the product, the text of the extension for its user, or the comparison with the tools of today.

### After the build

The run was handed the same user, with what that person uses today as not recorded, and what they came for as the acts at pages with more than one form: two forms that sign in, with one login and with several, by the icon, by a row of its list and after an unlock; two pairs of fields in no form; a form that signs in beside a form for a new account, with a kept login and with a login made there; a form that asks for the user name alone beside a form that signs in; `채우기` with the cursor in the first form, in the second and in no field; and each several times in a row. It had a copy of the extension as built at the commit before the two mends below, with its text for a user, the program of the vault, and a script that starts a browser for tests without a window, and it kept what the product wrote in its folder.

| What the run returned | What was done |
| --- | --- |
| The text for the user points to the text at the root of the repository for the install, which the folder did not hold | Left: the copy held the text of the extension alone |
| Two pairs of fields in no form without a mark: no icon with an open vault and nothing that says why, `채우기` fills nothing and says `새 비밀번호를 받는 입력란이라 채우지 않았어요. 로그인 화면에서 다시 눌러 주세요` at a screen that signs in; with a locked vault grey icons, and after the unlock nothing is filled, the icons go and the popup says that sentence | Left: the requirement `The fields for a new password are told by their marks and by their number` of the main spec, which the unit does not change, reads two such password fields as fields for a new password. The finding `Two pairs of fields in no form without a mark are told from a form for a new account`. Accepted names it, and the text for the user names the limit |
| Two pairs in no form of which the second alone is marked: a press in the first pair, with an open vault and after an unlock, and `채우기` with the cursor in the first pair, fill the second pair | Left: by that requirement the password field of the first pair is a field for a new password, and the fill takes the first field for the present password after the field at which it starts, as it does in one form that holds the fields of a new account above those that sign in. Settled without a question to a person. The same finding holds it, and Accepted names it |
| `채우기` with the cursor in a form that asks for the user name alone fills the form that signs in beside it, and the popup closes without a word | Left, as Accepted says since the look before the build. Reason: a page often gives the cursor to a text field by itself, such as a field to search, and a `채우기` that wrote the user name into the one text field of such a form would no longer sign in |
| A made login that is filled again into a form for a new account leaves the field that repeats the password empty, also at a press of the icon of that field and of the row of the login | Mended: the password goes into each field for a new password of that form. The line of Accepted that left it is taken out |
| With several logins, after one was filled into the first of two forms that sign in, a press in the empty second form fills that login at once, and a second press gives the list | Mended: a user name in a field that is no field of the press chooses no login, so that the press opens the menu, as before the unit |

No run looked at the two mends. The browser tests of the scenarios that they changed show them.

No look after the build reached a login that another device gave, which needs a second device and an account of a service, or an update of an installed copy, which needs the version before. The run could not try the press of the toolbar icon in a window, as its browser showed none, and opened the popup of that icon by the means of the browser for tests.

Ended: 2027-01-02T12:06:52Z
