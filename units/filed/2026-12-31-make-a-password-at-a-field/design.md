# Design

## Context

`content/inline.ts` draws the icon in the fields of a login and a list of the logins of the page. The background script fills a page with `chrome.scripting.executeScript`, so the script in the page never gets a saved password. `src/login-in-the-fields.ts` reads the fields of a page for the question that comes after a sign-in, and `src/typed-logins-of-the-tabs.ts` compares a typed login with the vault. The rules of a made password stand in `popup/typed-password.ts`.

## Goals / Non-Goals

- A person signs up at a new site without inventing a password, and the vault holds the login at the end.
- A made password is never lost, whatever the site does after the press.
- A change of a password at a site whose login the vault holds is not part of this unit.

## Design levels

- Screen: the representative task is a sign-up at a site that the vault does not know. It takes a press on the icon and one on `새 비밀번호 만들기`, and no question at the end.
- Content: the row says what is made, in the words that the popup has for the same act. The box says what happened with it: it was made and it is kept.
- Web: the list and the box are those that stand there today, with their keyboard and their `role="status"`.
- Layout: the row stands last in the list, after the logins.

## Decisions

### The login is written before the page is filled

- Reason: nobody has seen a made password. When the site goes on in a way that brings no question, such as over another site, a password that stands in the page alone is gone, and the person is locked out.
- Cost: a person who leaves the sign-up has a login in the vault that no site knows. It stands in the popup with its name and can be deleted there.
- Dropped: to hold the password in the memory of the browser until the sign-in. It is gone when the browser ends, and the vault locks after a while.

### A list with one row, and no making at the press on the icon

- Reason: the press writes into the vault. The row says so before it happens, and the icon does the same at each field: it shows what can be filled.

### Only where the vault holds no login of the site

- Reason: where it holds one, the form can be one that changes the password. The login would then have two passwords until the site took the new one, and a second login beside it would be wrong.
- The whole site counts, and not only the logins that can be filled on the page. A site often changes a password on another host than the one of its sign-in, and a login that was made there would leave the old password with the login that the person uses.
- Cost: two services on hosts of one site, such as two shops of one host of shops that the list of public suffixes does not name, count as one. The person writes the password there, and the page asks whether to keep the login.
- A login that was made on a page since the browser was opened does not count, so that a person whom the site refused can make another password. It does count at a form that asks for the present password too, because that form changes the password of an account that exists.
- The background script judges it again at the press, because another device can write a login while the list is open.

### The fields are told by their marks, and by their number where they have none

- Reason: a form with two password fields asks for a password twice, and one with three asks for the present one first. One field without a mark is as likely a sign-in.
- A field after a marked one counts without a mark of its own. A repeated field that stays empty could not be filled by a person who has not seen the password.
- Both of two fields are filled, whatever the first one holds. It can be a present password where the vault does not hold the login of a site at which the person has an account, and the person then types it again. A made password in one of two fields for a sign-up would leave a person who has not seen it without a way on.

### 15 characters, and fewer where a field takes fewer

- Reason: the rules are those of the popup, and a script can write more characters into a field than its `maxlength` lets a person type, which the site then cuts or refuses. Below 12 characters, the shortest that the vault makes, nothing is offered.
- Dropped: the attributes `pattern` and `passwordrules`. The first is an expression that tells no rule by itself, and the second is rare outside of the sites of one browser.

### The script in the page finds the fields, and the background script fills them

The script in the page leaves a function in its world, which the script that the background script starts in the same world calls with the password.

- Reason: the rule for the fields needs the pressed icon, and the background script does not know it. A script that is handed to `executeScript` holds no import, so the rule would stand there a second time.
- The password is in the world of the extension in that page for as long as with a fill, and the page cannot reach that world.

### What was made stands in the session storage as identifiers

- Reason: the identifiers and whether each login was sent tell which login a second press means. They hold no secret, and are gone when the browser is closed, after which the login is one like each other.
- Dropped: a mark in the entry. Each program that changes a password would have to take it away.

### The user name is taken without a question

- Reason: the person decided to keep the login at the press on the row. The password was made at random, so a login that holds it is that login.
- A login that was not sent yet and has no user name takes the typed one also with another password, because the person then wrote a password in place of the made one. The question that comes next asks about the password.

### A press writes into a login of the same user name alone, and the user name that is sent joins two

- Reason: at the press the form can be the one that the site refused and emptied, or one for a second account. A press that took the first login would put a new password on an account that may exist. That a login was not sent does not tell that its account does not exist, because a page can take a sign-up in a way that the extension does not see. The user name that is sent tells which of the two it was, and the login of that name then takes the password.
- Each password of a login that goes stays with the other login for 30 days, because any of them can be the one that the site took.
- Cost: a person who writes a wrong user name, makes a password, corrects the name and makes another one has a login of the wrong name in the vault. It can be deleted in the popup.
- Dropped: to take a login that was not sent whatever its user name. It would name the login of one account after another one.

### The icon stays beside a box that says to press again

- Reason: a press fails when the program that reads the vault does not answer, and the state of the page then holds no offer. Without the exception the icon that the sentence names is gone.

### Not in a private window

- Reason: nothing is taken from a sign-in there, so the login would get no user name, and a person who opens such a window does not expect the vault to keep what is done in it.

## Risks / Trade-offs

- A page that marks a field of a sign-in as `new-password` shows an offer that nobody needs there.
- A site that refuses the four signs `!@#$` refuses each made password. The person writes one in its place.
- Two tabs in which the person signs up at one site at the same time have one made login between them where both forms hold the same user name or none. The password before stays with the login for 30 days.
- A sign-in while the vault is locked gives a made login no user name, because a locked vault takes nothing from a page. The next sign-in with an open vault does.
- A sign-up in a frame has no icon, as a sign-in in a frame has none today: the script does not run there.

## Scenario review

9 requirements with 21 scenarios were searched. The run returned 39 clauses, 13 of them not shown or shown in part, and 5 behaviors.

A second run searched the requirements "The offer stands where the vault holds no login", "A press that filled nothing can be made again", "A press after a refusal of the site takes the same login" and "The login takes the user name that is sent". It returned 24 clauses, 5 of them not shown or shown in part, and 5 behaviors.

Ended: 2026-12-31T03:37:44Z

Ended: 2026-12-31T04:04:47Z

Cut:

- The press keeps the password before it fills it: the sentence on the rules and the length of the password went out of it, with its scenario, into the requirement "The password has the rules of the popup and fits its fields", because it is another behavior.
- After the first search, while the unit was built: what the page says after a press that filled nothing, and how long that and the icon stand, was written as the requirement "A press that filled nothing can be made again" with three scenarios, because the browser script found that the icon went away beside a box that asks for another press.
- Nothing else was cut: each other requirement states one behavior, and each of its scenarios shows one alternative.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| Fields of a page that are in no form | | "Forms and their fields" names them |
| Password fields in sight | | "A field out of sight" |
| Each other field beside one marked `current-password`, also before it | | The row `-`, `c` |
| The made row after the logins | | "A login that was made here" names the order |
| No row for a file that cannot be read and for a short field where a list opens | | "A made login and a form without the offer" |
| A password as `만들기` makes it | | "The same maker" |
| Only fields of the form of the pressed icon | | "What the page hears" has two sign-ups |
| Both fields of two after a press before | | "Values that were there" |
| The sentence of the box and its place | | "The box" |
| No message holds the password | | "The messages" names each answer |
| 30 days, and the user name that stays | | "Two presses" and "Two user names" |
| An offer at a form that changes the password of a made login | The list does not hold the row where the page has a made login and the form asks for the present password too | "A made login and a form without the offer" |
| A login that came between the list and the press | Where the page has by then a login that keeps the row away, the press writes and fills nothing | "A login that came meanwhile" |
| A password in the second of two fields alone, with another one in the first | The exception for such a first field was taken out | "Values that were there" |
| A second login after a refusal that emptied the form | Another made login of the page with the user name that is sent takes the password, and the first goes | "A refusal that empties the form" |
| A made login in a private window that gets no user name | The list does not hold the row in a private window | "Pages and the offer" |
| The icon beside a box that asks for another press | | "A host that runs again" and "A box that is closed" |
| The sentence of that box, its place and a press on the icon that shows nothing | | "A box that is closed" |
| A press on the icon of another field | | "A login to fill" |
| The user name that a press gives a login without one | | "Two presses" says what holds after the second press |
| 30 days for the password of a login that another one takes in | Its password stays with the other login for 30 days | "A refusal that empties the form", and "Two presses after a refusal that empties the form" |
| An offer at one host of a site while the vault holds a login of another host | A page shows the icon where no file holds a login of its site other than the made ones of the page | "Pages and the offer" has a row for each |
| A press that names a login of one account after another one, where nothing of it was seen as sent | The press leaves each made login with another user name as it is | "Two user names" |
| A second login at a press for a user name in other letters | The login with the user name counts whatever the case of its letters | "Two presses" |
| A second login that stays after the first one was filled and sent | Each made login that has no user name and is not sent goes where another one has the user name | "The first password after a second one was made" |
| A sign-in at a locked vault | The login takes the user name with an open vault | "A vault that was locked meanwhile" |
| A sign-in as one made login with the password of another one that deletes a login, found by a reading of the code | Every other made login with a user name stays as it is | "Two made logins" |

Asked:

- none

Dropped:

- A frame in which the login gets no user name: the script does not run in a frame, so nothing is offered there.

Not searched: the sentences and the scenarios of the table above.
