# Design

## Context

A fill of a login writes the password into the first password field in sight of the page and the user name into the text field before it in its form (`fillCredentials` of `extension/src/autofill.ts`). Three callers use it: `채우기` of the popup, the fill that a press of the icon or a row of the menu asks of the background script, and the fill of a login that another device gave. None of them looks at what the field is for.

The spec `passwords-made-at-a-site` already tells the fields for a new password of a form, by their marks and by their number, for the offer `새 비밀번호 만들기`. At a site of which the vault holds a login the offer is not made, so that a form that changes a password does not get a second login. The fields of such a form still have the icon, as each field for a password of a page has it where the vault holds a login that fits the page, and a press fills the kept login.

The findings `A form for a new login has its icons at a site of which the vault holds logins` and `A press of the icon at a form for a new login leaves a typed user name as it is` hold five sightings of what follows: the typed user name of a second account is replaced, and the password of the first account stands in the field for the new password.

## Goals / Non-Goals

- No way of a fill puts a kept password into a field that the extension reads as a field for a new password.
- A person at a form for a new account keeps what they typed.
- An icon stands in a field for a new password only where a press has something for that field.
- A form that the extension reads as asking for the present password and for a new one is filled as today.
- Not a goal: to offer `새 비밀번호 만들기` at a site of which the vault holds a login.
- Not a goal: another way to tell the fields for a new password.
- Not a goal: which of two forms that sign in a fill writes into, and how a made login is filled.

## Design levels

- Screen. The state and the act match: the icon stands where a press does something for the person, and not in a field into which the vault has nothing to put. A fill that writes nothing says so where the person pressed or unlocked: in the popup.
- Web. No part gets another focus or another role.
- Content. One new sentence, in the popup, says what happened and what the person can do: `새 비밀번호를 받는 입력란이라 채우지 않았어요. 로그인 화면에서 다시 눌러 주세요`. It uses the word `입력란` of the other sentences of a fill in the popup, and ends as the sentence of the box of a login of another device ends, which it stands beside.
- Layout. Nothing changes.
- Architecture. The page tells the fields, as it does for the offer, and each fill is made in the page: nothing of it moves to the background script.
- Code. One telling of the fields for a new password serves the offer, the icon and each fill.
- API. No call over HTTP changes.

## Decisions

### A kept login goes into a field for the present password alone

- Reason: a field for a new password is read by the site as the password that the account gets. A kept password there gives a second account the password of the first, or sets the old password again in a form that was to change it.
- The fill takes the first field for the present password in sight of the page, where today it takes the first password field. On a page with a form for a new account before the form that signs in, the fill so reaches the form that signs in.
- It holds for each way of a fill, because the person gets the same wrong form from each of them: the popup, the icon, the menu and the login of another device.
- Rejected: to fill the user name alone into such a form. In a form for a second account it replaces the name that the person typed.
- A page without a password field gets the user name as today, and a login that was made on the page is filled as today: the unit is about a kept password in a field for a new one.
- Settled without a question to a person.

### Nothing is written where each password field takes a new password

- Reason: the page has no field that the kept password belongs in.
- The popup says so in the place of the sentences that it has for a fill that wrote nothing, and for that reason alone: a page without any field keeps its sentence.
- The sentence ends with `로그인 화면에서 다시 눌러 주세요`. A person who came to sign in, and whose form that signs in is behind a tab of the page, is sent to it, and a person who makes a second account reads that the kept login belongs to the sign-in. The first wording, `새 비밀번호는 직접 적어 주세요`, told the person who came to sign in to type a new password.
- The popup shows the sentence for 5 seconds, after `채우기` and after an unlock, while its other messages keep their 1.6 seconds. Reason: the sentence says what happened and what to do in two clauses, and after an unlock it is the one thing that tells why the popup did not close. Set after the build, whose pictures showed the sentence at the time of a short word such as `저장했어요`. While it shows, it covers a part of the first row of the list, as each message of the popup does.
- The box of a login that another device gave keeps the sentence that it has for a page with nothing to fill, which ends in the same words.
- Not asked of a person: whether the new sentence comes for other reasons too. Nothing written answered it, and the answer follows from what the sentence says.

### A field for a new password has the icon only where its list holds a row

- Reason: an icon whose press does nothing for the field, or that writes a kept password into another field than the one that was pressed, promises what the product does not do. The spec already takes the icon away from a field for a new password whose list would be empty; a kept login was a row of that list, and is none now.
- It holds in a form that asks for the present password too. There the field for the present password and the field for the user name keep their icons, and a press of one of them fills the present password.
- In a form whose password fields all take a new password, the field for the user name has the icon only where the page has a made login, which a press of it fills as today.
- Where a fill of a kept login would write nothing into the page, no field has the icon for a kept login. This takes the icon from a field for a user name that stands in a form of its own beside a form for a new account, whose press would write nothing and say nothing.
- A made login is what the spec calls one: written since the browser was opened. A login that was made at a sign-up before the browser was closed is a kept login, and the sign-up has no icon for it.
- Rejected: an icon that shows a sentence at a press. It would stand in each form for a new account of each site with a kept login, to say only that nothing is done.
- A locked vault keeps its grey icons there, because the page is told what the vault holds only after the unlock.
- Settled without a question to a person.

### An unlock that such a field asked for says why nothing follows

- Reason: a person who pressed a grey icon and gave the master password gets neither a fill nor a menu, and the icons go. Without a word they unlocked for nothing, at each lock again.
- The popup stays open with its list, as the requirement `An unlock that a press of the icon asked for goes on to what the press was for` has it where nothing follows, and says the sentence of a fill that wrote nothing. It says it only where the vault holds a login that fits the page, because where it holds none there is nothing that was not filled, and only where the pressed field still stands, because on another page the sentence would give a reason that is not the reason.
- In a form that has a field for the present password too, the press of a grey icon in a field for a new password goes on as a press in the field for the present password does. Reason: the sentence would send a person who changes a password to the page that signs in, while the field that takes the kept password stands in the same form. It is also what the extension does there today. Where the pressed field offers `새 비밀번호 만들기`, its list opens, as the offer is not changed.
- The sentence comes too after an unlock from the field for a user name of a form of its own, on a page whose password fields all take a new password: the reason that nothing was filled is the same.
- Settled without a question to a person.

### A box that asks for another press goes where the press has nothing to do

- Reason: the box stands for a press that made no password. Where another device wrote a login of the site in the meantime, the offer is gone, and the kept login is not filled into the field. The press then takes the box and the icon away, so that nothing asks for a press that does nothing.
- Today that press fills the login of the other device into the form for the new account, which is the fill that this unit ends.
- The sentence speaks of a press on an icon with an open vault. A going on after an unlock is no such press: the requirement `An unlock that a press of the icon asked for goes on to what the press was for` of the spec `icon-in-a-field` says that a box stays where the going on neither fills nor opens a menu, and it holds here too, so that the box and its icon stand after such an unlock and go at the next press. The first build took the box away at the going on; it was mended after the build run named the two sentences.
- The requirement `A press of the icon follows the user name that is typed in the form` of the spec `icon-in-a-field` says that a press fills the one login of a site. It speaks of a press of an icon, and this unit changes which field has one: a field that takes no kept login has no icon for it, so that no press is left that would fill against that sentence. A reading of the two texts; no run compared them.
- Not asked of a person: nothing written answered what that press does, and it is a press that a person meets only where another device writes a login of the site while the list of a form for a new account is open.

### The offer of a made password stays where it is

- Reason: the requirement `The offer stands where the vault holds no login` keeps it from a site with a kept login, so that a form that changes a password does not make a second login. This unit takes a wrong fill away and widens no offer.
- The wish for the offer at a form for a second account is written as the finding `A form for a second account offers to make its password`, with what the looks saw of it.

### The two findings are taken out

- Their sightings are of the fill of a kept login into a form for a new login, which this unit ends, and of the missing offer, which the new finding takes over.

## Risks / Trade-offs

- A form that signs in, or that changes a password, with two unmarked password fields is no longer filled. The popup then says that the fields take a new password, which is not so for the first of them. Not seen at a site; the text for the user names it among the limits.
- A form for a new account with one unmarked password field is still filled with a kept login. The text for the user names it among the limits.
- A person who looks for the icon in a form for a new account finds none and no word in the page, also where one stood before the update.
- A login that was made on the page and is filled again leaves the field that repeats the password empty, as today.

## Scenario review

The first run searched 4 requirements with 13 scenarios and returned 19 clauses, 6 of them not shown or shown in part, and 4 behaviors, and named two requirements of the main spec that the delta contradicted without modifying them.

A second run searched the three requirements that the look before the build changed, "The field for a user name of a form that takes a new password alone has the icon for a made login alone", "An unlock from a field that takes no kept login says so in the popup" and "The offer stands where the vault holds no login", and returned 24 clauses, 12 of them not shown or shown in part, and 3 behaviors.

A third run searched the two requirements that changed after the build, "A fill that writes nothing for want of a field for the present password says so" and "An unlock from a field that takes no kept login says so in the popup", and returned 13 clauses, 3 of them shown in part, and 3 behaviors.

Ended: 2027-01-02T06:06:58Z

Ended: 2027-01-02T06:09:41Z

Ended: 2027-01-02T07:56:21Z

Cut:

- The requirement "A form that takes a new password alone has the icon only where its menu holds a row" was split: the sentences on a locked vault and on the unlock went into a requirement of their own, with the scenario "An unlock from a form for a second account". Reason: where the icon stands with an open vault and what an unlock ends at are two behaviors.
- The requirement "A kept login is filled into a field for the present password alone" got the scenario "A row of the menu of a field". Reason: the row of the menu is one of the four ways of a fill that its sentence lists, and no scenario named it.
- The scenario "A form that changes a password" of the requirement on the icon lost its press and its fill, and the requirement got the sentence that a form with a field for the present password has its icons as a form that signs in. Reason: the fill into such a form is shown by the row `c`, `n`, `n` of "Forms and the field that takes the kept password", and the scenario shows where the icon stands.
- The sentence on the icon beside a box that asks for another press points to the requirement "A press that filled nothing can be made again" in place of "SHALL stand as before". Reason: that requirement states the behavior and has its scenario.
- Before the second search, the requirement on the icon of a form that takes a new password alone was rewritten as "The field for a user name of a form that takes a new password alone has the icon for a made login alone", and the icon of a field for a new password went into the modified requirement "The offer stands where the vault holds no login", which says that a kept login is no row of its list. Reason: the look returned that the icon of a field for a new password of a form that changes a password writes the old password into another field, and the search returned that the main requirement said "The icon as before" of a sign-up at a site with a login.
- Before the second search, the requirement on the unlock was renamed "An unlock from a field that takes no kept login says so in the popup" and got the sentence of the popup, with the scenario "An unlock at a site whose login does not fit the page". Reason: the look returned that a person unlocks for nothing without a word.
- Before the second search, the sentence of the popup got the end `로그인 화면에서 다시 눌러 주세요` in place of `새 비밀번호는 직접 적어 주세요`. Reason: the look returned that a person who came to sign in is told to type a new password.
- Before the third search, the requirement "A fill that writes nothing for want of a field for the present password says so" got the sentence that the popup shows its sentence for 5 seconds, with the scenario "The sentence stands long enough to be read". Reason: the run that built the unit named that the sentence showed for 1.6 seconds.
- Before the third search, the requirement "An unlock from a field that takes no kept login says so in the popup" got the exception of a box that asks for another press in its sentence on the icon after an unlock, with the scenario "An unlock beside a box that asks for another press". Reason: the run that built the unit named that the spec `icon-in-a-field` has a box stay across a going on after an unlock.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| "the first field for the present password in sight of the page": no field out of sight | | The scenario "A field for the present password that is out of sight" |
| "This SHALL hold for each way of a fill": no login of another device that goes into a field for the present password | | The second run of the scenario "A login that another device gave" |
| A login that was made on the page is not filled into a form that signs in | The proposal, Not changed: the fill of a login that was made on the page | The sentence that a made login is no kept login and is filled into the first password field, and the scenario "A login that was made on the page" |
| A page without a password field gets nothing | The proposal, Not changed: "What is filled into a page without a field for a password" | The sentence on a page without a password field, and the scenario "A page that asks for the user name alone" |
| "The fields of a page that are in no form are read as one form" | | The second run of the scenario "A form for a second account at a site with a kept login" |
| "the icon only where its menu would hold a row": no row `새 비밀번호 만들기` | | The requirement "The offer stands where the vault holds no login" is modified in the delta, with its scenario "Pages and the offer" |
| The field for the user name has the icon where the page has a made login, against "The field for the user name of such a form has no icon" of the proposal | The scenario "A login that was made here" of the main spec, which presses that icon | The proposal says that the field has the icon only where the page has a made login; the requirement on the field for a user name, and the scenario "A made login beside a kept one" |
| "With a locked vault the fields of a form that takes a new password alone SHALL have the icon": the field for the user name not named | | The scenario "An unlock from a form for a second account" names the three fields and a press of each kind |
| The row "The sign-up, and a login of the page from before" of the main spec says "The icon as before" | | The requirement "The offer stands where the vault holds no login" is modified: the row says "No icon", and the scenario "A made login and a login that was kept after it" |
| The scenario "A login to fill" of the main spec fills the login that another device wrote into a form for a new account, and no scenario showed the icon beside a box | | The requirement "A press that filled nothing can be made again" is modified, with the scenario "A login that another device wrote" |

| Second run. "where it has password fields in sight": no password field out of sight | | The third run of the scenario "A form for a second account at a site with a kept login" |
| Second run. A press of the icon of the field for a user name with several made logins, where a list opens | | The sentence speaks of that icon alone, and the scenario "Two made logins beside a kept one". The icon of a password field is shown by "A made login and a login that was kept after it" of the modified requirement |
| Second run. With a locked vault, the icon of a field for a new password of another form, and the unlock from it | | The sentence on an unlock from a form that has a field for the present password, and the scenario "An unlock from a field for a new password of a form that changes a password" |
| Second run. "where it holds none it SHALL say no such sentence": the field for the user name not named | | The second run of the scenario "An unlock at a site whose login does not fit the page" |
| Second run. A login that was made before the browser was closed keeps the icon of the sign-up, by the words "not made on the page" | The spec `passwords-made-at-a-site`: "A made login is a login that a press on `새 비밀번호 만들기` wrote since the browser was opened" | The requirement and the proposal tell a kept login by that term; the row "The sign-up, and a login of the page from before" of "Pages and the offer" |
| Third run. "for that reason alone": no scenario names a fill that wrote a login | | The scenario "`채우기` at a form that signs in" |
| Third run. Each message of the popup shown for 5 seconds | The proposal: "shows that sentence for 5 seconds, where its other messages show for 1.6" | The sentence that each other sentence after `채우기` shows for less than 3 seconds, and the THEN of the scenario "`채우기` at a page without a field" |
| Third run. "go on as a press of the icon of the field for the present password": the menu with several logins not shown | | The scenario "An unlock from a form that changes a password at a site with two logins" |
| Third run. "where the page was loaded again" not shown | | The second run of the scenario "An unlock after the form for a second account went" |
| Third run. After an unlock from a field for a new password that offers `새 비밀번호 만들기`, in a form with three unmarked password fields and no login, no list opens, by the sentence on the field for the present password read to the letter | The proposal, Not changed: "Where `새 비밀번호 만들기` is offered"; the spec `icon-in-a-field`: the page goes on as a press of that icon goes on with an open vault | The sentence that the page goes on as a press of the pressed field where that field offers `새 비밀번호 만들기`, and the scenario "An unlock from a field that offers a new password" |

Asked:

- Not asked of a person, second run: what a field for a user name in a form of its own does beside a form for a new account, where a press would write nothing and say nothing. The field has no icon: the decision "A field for a new password has the icon only where its list holds a row", the sentence on a page into which a fill would write nothing, and the scenario "A field for a user name beside a form for a new account".
- Not asked of a person, third run: what the popup says after an unlock from the field for a user name of a form of its own, beside a form for a new account, at a site with a kept login. It says the sentence, as the reason is the same: a fill of the kept login would write nothing into the page. The decision "An unlock that such a field asked for says why nothing follows", the sentence of the requirement on a page into which a fill of a kept login would write nothing, and the scenario "An unlock from a field for a user name beside a form for a new account".
- Not asked of a person, second run: what the popup says where the form went before the master password was given. It says no such sentence: the decision "An unlock that such a field asked for says why nothing follows", and the scenario "An unlock after the form for a second account went".
- Not asked of a person: the new sentence of the popup comes where each password field in sight takes a new password, and for no other reason. The decision "Nothing is written where each password field takes a new password" holds it, with the scenario "`채우기` at a page without a field".
- Not asked of a person: what a press of the icon beside a box does where another device wrote a login of the site. The decision "A box that asks for another press goes where the press has nothing to do" holds it.

Dropped:

- Second run. "other than beside a box that asks for another press" of the requirement "The offer stands where the vault holds no login": the scenarios "A host that runs again" and "A box that is closed" of the requirement "A press that filled nothing can be made again" show the icon beside the box.

Not searched: the scenarios and the sentences that the three sortings added, and the requirements "A kept login is filled into a field for the present password alone" and "A press that filled nothing can be made again" as they stand after the first sorting.

## Use as the user

### Before the build

The run was handed the user as a person who keeps the logins of sites in a vault on their own computer and signs in at sites in Chrome with the extension; what that person uses today as not recorded; what they came for as four acts at a site of which the vault holds a login (to make a second account, to sign in on a page with a form for a new account and one that signs in, to change the password of the kept login, and to do the first right after the vault was locked); and the text of What Changes as it stood before this look, with one paragraph on how the fields are told and on what a press does today, as that text said "as today" and the run had no product to read it from. It had no product and no text of the extension for its user.

| What the run returned | What was done |
| --- | --- |
| The text for the user says what is not done at a form for a second account, and not what the person does there | What Changes has that text say what a person does there: type the password, and press `저장` at the question |
| How the new version comes, and that icons are gone where they stood | Left: the unit does not change how an update comes. Accepted says that the icon is gone without a word at the page |
| At a form for a second account nothing at the page says why there is no icon | Left, as Accepted says: the popup and the text for the user say it |
| The person wants a password made for the second account, and the sentence of the popup does not say that the login is asked about later | Left: the offer stays where it is, and the finding `A form for a second account offers to make its password` holds the wish. The sentence no longer tells the person to type a password |
| A form for a new account with one unmarked password field is filled with the kept login | Left, as Accepted and the risks say: the fields are told as before |
| A page of a new account that asks for the user name alone gets the kept user name | Left, as Accepted says: what is filled into a page without a password field is not changed |
| Whether the login of a second account is kept beside the first or in its place | What Changes says that it is kept beside the first; the spec `logins-typed-at-a-site` holds it |
| On a page whose first form is for a new account with one password field, a press in the form that signs in fills the first | Left, as Accepted says: the finding `A fill of the icon writes into the form of the pressed field` holds it |
| A person who came to sign in, with the form that signs in behind a tab of the page, is told to type a new password | The sentence ends with `로그인 화면에서 다시 눌러 주세요`: the decision "Nothing is written where each password field takes a new password" |
| A form that changes a password with two unmarked fields is not filled, against "A form that asks for the present password and for a new one is filled as today" | What Changes says which forms the extension reads so, by the mark or by three fields, and Accepted names the form with two |
| In a form that changes a password, the icon of a field for the new password writes the old password into another field | A field for a new password has the icon only where its list holds a row, in each form: the decision of that name, the modified requirement "The offer stands where the vault holds no login" and the scenario "A form that changes a password" |
| After a changed password, whether the vault takes the new one | Left: the question `바꾸기` of the spec `logins-typed-at-a-site` is not changed, as Not changed says |
| After the unlock from a form for a second account nothing says why nothing followed, and the reason comes only at a press of `채우기` | The popup says the sentence after such an unlock: the decision "An unlock that such a field asked for says why nothing follows" and the requirement "An unlock from a field that takes no kept login says so in the popup" |
| Whether grey icons come when the vault locks while the page is open, and go after another unlock | What Changes says that they stand whenever the vault is locked and go when it is opened, by whatever way |
| Whether the question to keep a login comes after a form that was sent with a locked vault | Left: the requirement `A locked vault keeps nothing of a page` of the spec `logins-typed-at-a-site` says that it does not, and Not changed names the question |
| More accounts at one site: a password is thought up each time | Left: the finding `A form for a second account offers to make its password` |
| Forms for a new account of several sites differ, some without an icon and some filled | Left, as Accepted says of the form with one password field |
| The grey icon looks the same where it leads to something and where it does not | Left, as Accepted says; the popup now says the sentence at each such unlock |

The run could try no act on a page, no update and no unlock, as there was no product, and made no comparison with what the person uses today, which is not recorded. It could not read what the box of a login of another device says, whose words the brief did not give, and how fields in no form are counted.

### After the build

The run was handed a copy of the built extension with its text for the user and the program of the vault, in a folder of its own, started in a Chrome for Testing without a window, and the acts of the look: to sign in, to make a second account, to change a password, a page with both forms, `채우기` in the popup, a sign-up with `새 비밀번호 만들기` and a sign-in after it, each also after the vault was locked, and several times in a row. What the person uses today and what they came for beyond the text of the extension are not recorded.

| What the run returned | What was done with it |
| --- | --- |
| The table of the text for the user says that a sign-up of a site with a login has no icon, while a locked vault shows grey icons there and a login that was made since the browser was opened brings the icon | The row of the table says both |
| After a login was made with `새 비밀번호 만들기`, on a page whose form for a new account stands before the form that signs in, a press of the icon in the form that signs in fills the form for the new account, and so does `채우기`; the site refuses the sign-in. Not so with a login that was added by hand, and not after the browser was started again | Left: the unit fills a kept login into a field for the present password and does not change the fill of a made login. A sighting of the finding `A fill of the icon writes into the form of the pressed field`, and a line of Accepted |
| At the form for a further account of a site with a made login, with another user name typed, the list of the field for the new password opens on the made login, and the return key writes its user name and password | Left: which row a list opens on is not changed. A sighting of the finding `The menu of a field says that the typed name is that of no login` |
| At the form for a second account of a site with a kept login, no icon and no word in the page, and the sentence of the popup names the page that signs in and not what to do here | Left, as Accepted says. A sighting of the finding `A form for a second account offers to make its password` |
| With a locked vault each field of that form has the grey icon, and after the master password the icons go, nothing is filled and the popup says the sentence | Left: a locked vault does not tell the page which logins it holds, so that the icon stands in each field for a login, as the spec `icon-in-a-field` has it. In the same sighting |
| A login that is added with `+ 추가` while the page of its site is open brings no icon there before the page is loaded again | Left, not of this unit. A sighting of the finding `A login that is added while the page of its site is open gets its icon there` |
| At a form that changes a password with three logins of the site, the list opens on another login than the one that is signed in | Left, not of this unit. A sighting of the finding `The menu of a field opens on the login that was filled there last` |
| At a form that changes a password of a site with a made login, the fields for the new password have the icon, and a press fills the field for the present password or nothing that is seen | Left: the row of a made login is not changed. The finding `A form that changes a password offers to make the new one`, and a line of Accepted |
| A sign-up with a typed password while the vault is locked brings no question | Left: the requirement `A locked vault keeps nothing of a page` of the spec `logins-typed-at-a-site`. A sighting of the finding `A sign-in while the vault is locked says that nothing was kept` |
| A login of a sign-up that the site refused stays in the vault and is offered beside the one that was made after it | Left, not of this unit. The finding `A login of a sign-up that the site refused is told from the logins that sign in` |

Mends of what a user meets that no run looked at: the row of the text for the user that the first line of the table names.

The run used the extension after the two mends that followed the build: the sentence of the popup for 5 seconds, and the box that stays across an unlock.

Parts that got no look after the build: an update from the version before, which needs an installed copy of it; a login that another device gives, which needs a second device (the settings page of the copy said `발견 포트 47133 를 열 수 없어요`); a Chrome with a window and a real site.

The run could not try the install from the installer, a third site, and the comparison with what the person uses today.

Ended: 2027-01-02T07:53:34Z
