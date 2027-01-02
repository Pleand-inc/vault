# Design

## Context

`extension/content/inline.ts` was read on 2027-01-02, at the commit `a768dbd`. No run showed what this section says of it.

- `fillOrOpenTheMenu` decides what a press of the icon does with an open vault, in this order: a field that is offered a new password opens the menu; a site without a login does nothing; a site with several logins opens the menu as soon as one field with an icon holds a character; otherwise the login that `vaultChooseCandidate` chooses is filled; otherwise the menu opens.
- `vaultChooseCandidate` of `extension/content/choose.ts` chooses the one login of a site, and among several the one whose user name is contained in the text that it is given. That text is the first 20,000 characters of the page and what the fields for a user name hold.
- The third step comes before the fourth, so with several logins the typed user name never reaches `vaultChooseCandidate`: a form with a typed name has a field that holds a character, and the menu opens.
- The menu marks the row of the login whose user name equals what a field for a user name holds, without regard to capital letters and to spaces around the typed name (`candidateTypedInAField`), and `openMenu` puts the focus on the first row without the mark.
- After the unlock that a press of the icon asked for, the page calls `fillOrOpenTheMenu` too.
- A login whose password is unsure comes to the page as two rows of one login, and `candidateTypedInAField` gives no mark for a login that is offered twice.
- The fill writes each field as typed and gives it the focus first (`setValueAsTyped` of `extension/src/autofill.ts`), and the icon keeps the focus where it was at a press of the pointer (`keepTheFocusInThePage`).

`extension/README.md` says of a press with an open vault that it fills at once where the site has one login, or where among several one equals the e-mail that the page shows or the value that stands in the field for the user name, and that the menu opens otherwise.

The finding `A press of the icon follows the user name that is typed in the form` of `findings/icon-in-a-field/` holds three sightings of looks at the built extension. In two the person had typed the user name of one login, and the return key in the menu put another login over it. In one the form held a login that the extension had filled, and the return key took the other login at once.

No record says why the menu opens as soon as a field holds a character, or why its focus is on the first row without the mark: both stand in the first commit of the repository.

## Goals / Non-Goals

- A person who typed the user name of one of several logins has that login filled by one press of the icon.
- The return key in a menu that opened takes the login that the fields name, and no other one.
- A person who presses the icon in a form that holds a whole login still gets the menu to take another one.
- Not a goal: another mark, another word or another order of the rows of the menu.
- Not a goal: what a press does at a site with one login, or in an empty form.
- Not a goal: which login is asked of another device on a computer with connected commands.

## Design levels

- Screen. The state and the act match: a form that names one login and lacks its password gets that password, and a form that holds a password gets the menu. The fill moves nothing of the page, and the press is handed to one target: the form where it fills, the menu where it opens. In the menu the key that a person presses without looking, the return key, takes the login that the fields already name, so a change to another login takes an act that chooses it. The name that the person typed is the information that chooses the login, before a name that the page shows.
- Web. The focus of the keyboard after the fill is where a fill leaves it today. The menu that opens has its focus on one row, which is the one row that is lit.
- Content. The text of the extension for its user says that a typed user name chooses the login, and when the menu opens in place of the fill. No word of a screen changes.
- Layout. Nothing changes.
- Architecture. Nothing changes: the page decides with what it holds, the logins that the background script offered it and its own fields.
- Code. One function decides what a press does, and the unlock that a press asked for calls it, so both follow the typed name. One function opens each menu of a field, so each has its focus by one rule.
- API. No call over HTTP changes.

## Decisions

### A typed user name with an empty field for the password is filled

Where the vault holds several logins of the site, the field for the user name holds the user name of exactly one of them, and the field for the password is empty, a press of the icon fills that login and opens no menu.

- Reason: the person named the login by typing it, and pressed the icon for what the form lacks. The menu asked them to name it once more. The text for the user already says that the press fills.
- Dropped: take the step out, so that a field with a character no longer opens the menu. A press in a form that holds a whole login would then fill the same login again, and the person could take another one from the popup alone.
- Cost: a person who wants another login than the one that the field names has the named one filled first, and presses once more. A return key right after the press goes to the form.
- Settled without a question to a person: the looks at the built extension returned it, and nothing written but the text for the user speaks of it.

### The menu opens with its focus on the login that the fields name

A menu of a field has its focus on the row with the mark `✓ 현재`, and on the first row where no row has the mark.

- Reason: with the focus on the first other row, the return key put a login into the form that the person had not named, in each of the three sightings of the finding, and the look before the build returned the same for a form with a typed name and a password, for a name typed over a login that was filled, and for a name that two logins have. A sign-in with another account than the one meant is not seen before the site answers.
- Dropped: keep the focus on the first other row where the form holds a login that the extension filled, and put it on the named row where the person typed the name. The page would have to keep what it filled last and compare it with the fields, and a person would meet two rules for one menu.
- Cost: in a form that holds a whole login the return key fills that login again, and a change to another one takes an arrow key or the pointer. With two logins that is one key more than today.
- The menu of a field that is offered a new password is opened by the same function and takes the same rule. No scenario shows it there: it differs from today only where the page has several made logins and the field names one of them.
- Settled without a question to a person: the look before the build returned it, and no spec says which row has the focus when a menu opens.

### A login whose password is unsure is not filled by the press

Where the typed name is that of a login whose password is unsure, the press opens the menu with its two rows, the focus on the first of them, and no mark.

- Reason: the spec `passwords-that-the-vault-changes` has the person choose between the present password and the one that was being set before either is filled, also where the login is the one login of the site. The fill of a typed name is no choice between the two.
- The first row fills the present password, which is what the return key takes there today at a site with that one login.

### A form that holds a password opens the menu

Where the field for the password holds a character, the press fills nothing and opens the menu.

- Reason: a press that writes over a password that stands in the form, typed or filled, takes away something that the person may have put there, and the menu lets them say which login they want. With the focus on the named row, the return key then fills that login.
- The field for the password is what tells the two cases apart, and not who wrote into the fields: the page does not keep who wrote a value.

### Names are the same where they are equal

The typed name is compared with the user name of a login without regard to capital letters and to spaces around either. A typed name that is the user name of more than one login fills nothing.

- Reason: the choice by the text of the page looks for a user name that the text contains, and `kim` is contained in `kim2`. A typed name is a whole value, and the person who typed `kim2` named one login. A space that was kept after a user name is seen by nobody.
- Cost: a name that is typed without the domain of its e-mail is the name of no login, and the menu opens.

### The typed name goes before a name that the page shows

- Reason: a page shows the name of the last account or of another person, and the person who typed a name said which login they want now.

### A page that asks for the user name alone opens the menu

- Reason: a fill there writes the user name alone, which already stands in the field, so the press would change nothing that a person sees. The menu is what such a press gives today.

### A fill that would not reach the form of the press is not made

A fill writes the password into the first field for a password that is in sight on the page, and the user name into the field before it. Where that is another form than the one of the pressed field, the press opens the menu and fills nothing, and the typed name is read in the form of the pressed field alone.

- Reason: the fill of a typed name would otherwise write over another form than the one in which the person named the login. The menu is what such a press gave before the unit, as a field holds a character there.
- A row that is chosen in that menu fills the first form, as before the unit. The unit does not change where a fill writes.
- The build took this reading where the requirement said "into that form", and the requirement says it now.

### The finding is taken out

The unit adds the requirement under the name of the finding, and takes the finding out with its three sightings: the first and the third are the fill of the typed name, and the second, the return key in the menu of a form that holds a filled login, is the focus on the named row.

## Risks / Trade-offs

- A page that keeps a field for the password out of sight until the user name was sent has an empty field for the password, and the press fills both fields there, as a press at a site with one login does today.
- A browser that fills the password by itself leaves a character in the field for the password, and the press opens the menu there.
- A person who is used to the icon and then the return key for the first other login meets, in a form with a kept name and an empty field for the password, a fill and then a return key in the form.

## Scenario review

One run searched the one requirement of the delta, with 5 scenarios: 13 clauses, 1 shown by no scenario, 4 shown in part, and 2 behaviors.

A second run searched it with 6 scenarios, after the look before the build had changed which row of the menu has the focus: 15 clauses, each shown, and 2 behaviors. It said that it had opened `extension/content/inline.ts`, `extension/src/background.ts` and parts of three main specs beside the two files of its brief.

Ended: 2027-01-02T02:16:45Z

Ended: 2027-01-02T02:20:44Z

Cut:

- The scenarios "A typed name of no login", "A typed name of two logins" and "A page that asks for the user name alone" became the one scenario "A typed name that no fill follows" with three runs: one clause of the requirement lists the three conditions and treats them alike, with the menu and no fill.
- The scenario "After the unlock that the press asked for" got a name that says how the requirement on the unlock changes with this one.
- Nothing was split or taken out: the requirement states one behavior, which login a press follows in a form that holds a typed user name.
- After the first search and the look before the build, before the second search: the requirement got a paragraph of its own on the menu that opens, with the focus on the row of the login of the typed name, where it said before that the focus is on the first row without the mark; the sentences on the menu say "with several logins of the site", and the requirement got the sentence on a site with one login, with its scenario; the names are the same without regard to spaces around either; the scenario "A form that holds a whole login" got the name "A form that holds a password" and two runs more, and says which row has the focus; the scenario "A typed user name and an empty field for the password" got a fourth run; the scenario "A typed name that no fill follows" says which row has the focus in each run; and the scenario on the unlock got the name "The unlock goes on to what a press does with the typed name" and a second run, which ends in the menu.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| The focus of the keyboard on the first row without the mark: the first row was that row in the one scenario | none | The sentence on the focus was written anew after the look before the build. The scenario `A form that holds a password` has the mark and the focus on the second row, and its runs without a mark have the focus on the first |
| Capital letters in the user name that the vault keeps | none | The fourth run of the scenario `A typed user name and an empty field for the password` |
| A password beside an empty field for the user name, and beside a name of no login: that the press fills nothing, that the menu opens, and that no row has the mark | none | The third and the fourth run of the scenario `A form that holds a password` |
| With one login `kim` of the site and `lee` typed, the press fills nothing and opens the menu | The proposal: "A press at a site with one login, which fills that login, also over a typed user name" is not changed | The sentences on the menu say "with several logins of the site", the requirement says that a press at a site with one login fills it, and the scenario `One login of the site and another typed name` |
| A user name that the vault keeps with a space after it, and the same name typed without it, open the menu | The proposal: "The names are compared without regard to capital letters and to spaces around them" | The requirement says "spaces around either of them", and the fourth run of the scenario `A typed user name and an empty field for the password` |
| Second run. Where the typed name is that of a login whose password is unsure, the press fills the present password at once and offers no row ` (새 비밀번호)` | The spec `passwords-that-the-vault-changes`, requirement `The icon in a sign-in field offers both passwords of an unsure login`: "It SHALL fill neither before the person chose a row, also where the login is the only one of the page" | The requirement says that such a login is filled by no press and that the menu opens, and that its rows have no mark, and the scenario `A typed name of a login whose password is unsure` |
| Second run. After the fill the focus of the keyboard is on the icon, so that a return key right after the press opens the menu | The proposal: "A return key right after the first press goes to the form" | The requirement says that the fill leaves the focus in a field of the form, and the scenario `A typed user name and an empty field for the password` names it |

Asked:

- none

Dropped:

- none

Not searched: what the sorting of the second run added: the sentence and the scenario on a login whose password is unsure, the words on the mark of such a login and on the row with the focus among several rows of one name, and the focus after the fill.

## Use as the user

### Before the build

The run was handed the user as a person who keeps the logins of sites in a vault on their own computer and signs in at sites in Chrome with the extension; what that person uses today as not recorded; what they came for as three acts (to sign in at a site with several logins by typing the user name of one and pressing the icon, to take another login in a form that holds one, and to do both right after the vault was locked); and the text of What Changes as it stood before this look, with one paragraph on what a press does today, as that text said "as today" and the run had no product to read it from. It had no product and no text of the extension for its user.

| What the run returned | What was done |
| --- | --- |
| The text does not say whether the text for the user says that a typed name chooses the login | What Changes says that the text for the user says so |
| How the update comes, and whether open sign-in pages need to be loaded again | Left: the unit changes neither the update nor how a page gets the new script, which the section of `extension/README.md` on the update tells |
| A name that is typed with a slip, or in part, opens the menu, and nothing says that the name was not found; the return key there takes the first row | Left in the unit, as Accepted says, and written as the finding `The menu of a field says that the typed name is that of no login` |
| A name that two logins have: the focus would be on a login with another name | The focus is on a row of that name: the decision "The menu opens with its focus on the login that the fields name" |
| A typed name beside a password that the browser filled or that was mistyped: the return key takes a login that was not typed | The same decision: the return key takes the login of the typed name |
| The name of another login typed over a login that was filled: the mark is on the typed one, and the return key takes another | The same decision |
| After the unlock: whether the popup closes by itself and says what it will fill | Left: the finding `The popup that a press of the icon opened says what the master password goes on to` holds it |
| After the unlock from a form that leads to the menu, the text spoke of the fill alone | What Changes and the requirement say that the page goes on to the fill or to the menu, and the second run of the scenario `The unlock goes on to what a press does with the typed name` shows the menu |
| A wrong master password, a popup that is closed, and a name that is changed before the unlock | Left: the requirement `An unlock that a press of the icon asked for goes on to what the press was for` says the first two. A press in the page closes the popup, so a name is not changed while it is open; not tried |
| A form that asks for the name first was not told | What Changes names the form without a field for a password |
| A person who wants another login, where the site keeps the last name and the field for the password is empty, has the named one filled first | Left, as Accepted says |
| The habit of the icon and then the return key ends in a return key in the form | Left, as Accepted and the risks say |
| Typing a name and pressing ends in a fill once and in the menu another time, and the return key does two things | The return key in the menu now takes the typed login, so both ways end in that login; the two ways stay |
| Nothing names the login that went in, and the typed spelling is replaced | Left, as Accepted says: the field for the user name shows the name as the vault keeps it |

The run could try no act on a page, no update and no unlock, as there was no product, and made no comparison with what the person uses today, which is not recorded.

### After the build

No look yet: the unit is not built.
