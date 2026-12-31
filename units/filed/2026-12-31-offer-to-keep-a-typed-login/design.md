# Design

## Context

`content/inline.ts` runs in the top document of each page and draws the icon in a field, the list of logins and a box in closed shadow roots. It asks the background script for the state of the vault when the page has a field for a login. `src/askings-of-the-tabs.ts` already follows a tab over its pages: it listens to `chrome.tabs.onUpdated` while an asking stands and sends the page what its box says.

The service worker ends after 30 seconds without an event. `chrome.storage.session` outlives it, stays in memory and is closed to content scripts (`setAccessLevel` in `src/background.ts`). The key of the open vault stands there today.

## Goals / Non-Goals

- A login that a person typed at a site gets into the vault with one press.
- No question where the sign-in has to be typed again, as far as the page shows it.
- An end of the questions for a site for good, a made password at a site, and a choice of the place at the question are not part of this unit.

## Design levels

- Screen: the representative task is the first sign-in at a site after the vault was made. It ends with one press on the page where the person arrived, and the person who ignores the question goes on as before.
- Content: the question names what happens with `저장` and `바꾸기`, and shows whose login and which site. It does not show the password, because others may look at the screen of a page.
- Web: the question takes no focus, is told with `role="status"`, and is worked with the keyboard.
- Layout: it stands at the top right with a distance of 8 pixels, where the box of an asked login stands that has no field, and one button of the two is filled.

## Decisions

### The script in the page takes the login at the press, and not from the request

- Reason: the values stand in the fields at that moment, and no permission to read requests is needed. `webRequest` would show the extension each request of each site.
- Cost: a page that empties its fields before the press reaches the document, or that signs in without a button, a link, Enter or a form, brings no question.

### A press on a button counts, and a link counts only when it leads nowhere

- Reason: many sign-in pages have a link with `#` or `javascript:` in place of a button. A link to another page, such as the one for a forgotten password, is a way out of the sign-in, and the page behind it has no password field either.
- A button that says `취소` or `닫기`, and its English word, is a way out as well: it takes a layer with a sign-in away as a sign-in does. A button of that kind that shows a picture and has no label is taken for a sign-in.

### The fields are those of the form of the press

- Reason: a page can hold a form to sign in and one to sign up, and a search. The fields of another form are not what the person sends.

### The password goes from the page to the background script

- Reason: the page has it already, because the person typed it there. The rule that a saved password never reaches the script in the page stays as it is, and the background script hands the typed one to no page either: the page of the question gets the user name, the site and the kind of the question.
- The script in the page hands the login over with a locked vault as well, because it does not know the state at that moment. The background script drops it.

### What is taken is judged in the background script

The script in the page hands the values of the filled password fields with their marks, and the user name. `src/typed-login.ts` says which value is the password and what to ask, from these and from the entries.

- Reason: these rules are functions of values, so they are tested without a browser, and the write uses the same function on the entries as they stand then.

### The user name counts before the present password

- Reason: a present password that the vault does not hold means that the one in the vault is old, and the user name still says which login it is. The present password finds the login where the form names the person in another way, or not at all.
- Two logins with one user name bring no question, because it would have to say which of them it means, and a wrong press would take a password that is still needed. The person changes it in the popup.

### The question waits until no password field was in sight for one second

- Reason: a page that signs in without a load often shows a sign of waiting in place of its form, and then the form again. Whether a site took a login is not told to a browser. That the form is gone is the sign that the password managers named in the proposal use as well.
- A field that is turned off is still in sight. Many forms turn their fields off while they wait.
- Cost: a page that leads to a second step, such as a code, gets the question before the sign-in is at its end. A sign-up page that shows the page of the sign-in next brings no question then, and brings it at the sign-in.

### The worker follows the tab while it lives, and an alarm of 30 seconds takes over

The held login stands in the session storage under the number of its tab. While the worker lives, it hears `chrome.tabs.onUpdated`. An alarm that stands only while a login is held starts the worker every 30 seconds, which asks each such tab again and forgets a login that is older than five minutes.

- Reason: a message from each page at its load would find the same, and would start the worker at every page that a person opens.
- Dropped: `chrome.webNavigation`, which needs one more permission that the person would have to agree to.

### Five minutes, and pages of one site

- Reason: a second step by mail or phone takes minutes. Bitwarden shows its question for 150 seconds, and drops it, as Proton Pass does, when the tab goes to another domain.
- The site is the name below the public suffix, from the list that the extension holds for its passkeys: a sign-in at `nid.example.com` leads to `www.example.com`.

### A new login goes to where the form for a new entry starts

- Reason: the form of the popup starts at the first file and at `개인`, so a login gets to the same place both ways. The popup moves it.

### A typed password replaces one that came from another device meanwhile

- Reason: the site took the typed one minutes ago. A question that came a second time with the same words would look like a press that did nothing.

### `닫기` holds until the browser is closed

The site and the user name stand in the session storage, without the password.

- Reason: a list on the disk would tell in clear at which sites the person signs in. An end of the questions for good needs a list that is sealed with the key of the vault, and a place in the settings to take a site out again.

### A press counts at a question that stood for half a second at its place

- Reason: the page decides when its form goes, and with it when the question comes. It could let the question come under a press that is on its way, or move and scale it under one. A press on `바꾸기` takes the password that the vault holds, so a script in a page of the site must not get it.

### The script is a file of its own

`content/typed-login.ts` stands beside `content/inline.ts` in the list of the manifest. What both need, the check of a press, stands in `src/presses-in-a-page.ts`, whose code the build joins into each of the two built files.

- Reason: the two change for different reasons, and a module that both import is read and checked once.
- Dropped: a third content script that hands the check on through a global, as `content/choose.ts` does. The build joins imported modules into a content script since `content/passkey-calls.ts` came.

## Risks / Trade-offs

- A page can make up a login and show no password field, so that the question comes for a login that nobody typed. A press on `저장` then keeps a login for that site alone, and the person sees the user name in the question.
- The password manager of the browser asks at the same moment when it is on, so the person sees two questions.
- A person who was refused gets the question for a wrong password where the site shows the error on a page without a password field, hides its form for longer than a second and shows it no more, or keeps its form while the person leaves by the address bar, a bookmark or the way back.
- A sign-in at another site than the service, one that goes through another site on its way back, one in a window that closes itself, and one in a frame bring no question.
- A site that asks for the user name on a page of its own, and does not name it on the next one, brings a login without a user name, and no question where the vault holds a login of that site.
- A password field that a page keeps in a shadow root of its own is not seen, so such a sign-in brings no question.
- An element of the page over the question that lets the press through (`pointer-events: none`) is not noticed, as at the icon. What a press can do there stays within the site: it keeps the typed login for that address, or changes the password of a login of that page.

## Scenario review

19 requirements with 38 scenarios were searched. The run returned 78 clauses, 41 of them not shown or shown in part, and 25 behaviors.

Ended: 2026-12-31T02:31:21Z

Cut:

- The question comes when the page no longer asks for a password: it stated when the question comes and what ends it. The second became the requirement "A page that asks for a password again ends the question", with its three scenarios, and a scenario was written for the link to a forgotten password.
- Only what the vault does not hold is asked: it stated four behaviors. Three became requirements of their own, on a login without a user name, on a present password and on a login that the vault is changing. The case without a user name went into a scenario of its own, and the scenario of the present password got a case in which two logins hold it.
- The question stays with the site for five minutes: the scenario "A closed tab" was written, because the clause on a closed tab had none.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| A filled field out of sight; Enter in another field; an address with text after `#`; a made submit and a made Enter; a frame of the same origin | | "A field out of sight", "Ways to sign in", "Links", "Presses that the page makes", "Frames" |
| A button that takes the layer of the sign-in away brings the question | The press "is on a button that is no way out" | "A way out", "Ways out of a refused sign-in" |
| Elements with the role `button` | The section Purpose names what a button is | "Ways to sign in" |
| Marked fields alone; a repeated password whose field has no mark counts as the present one; one password given as both | "A present password that is the password itself SHALL count as none" | "Forms and what is taken" |
| The fields of two forms are counted together | The section Purpose names the fields of a press | "A press in another form" |
| Several text fields, an empty one, a page without a form, a marked field before another text field | "the value of the first one with `autocomplete` `username`" | "Where the user name comes from" |
| A form that is hidden; the second of waiting in the same document | | "A page that stays", "A form that is gone for a moment" |
| The place and the words of the question; the user name and the site on it, and no password | The requirement "The question says whose login it is and what a press does" | "The two questions" |
| A value typed into the field for the user name | | "A refused sign-in on the same page" |
| A login of another site with the same user name or the same present password | | "The vault and the question", "A change of the password at the site" |
| A file that is not open holds the login, and the question comes | "Where a file of the vault cannot be read, nothing SHALL be asked" | "A file that cannot be read" |
| A form that names a user of the vault and gives another present password brings nothing | "Where no login of the page holds the user name, or the typed login has none" | "A change of the password in a form with a user name" |
| A second page; a page after the answer; the time from the press | | "Pages of the site and of another one", "A page after the answer", "Five minutes" |
| A device with two files | | "A kept login" |
| What stays of a changed login, its words, and the lock | "The press SHALL put the lock off as a fill does" | "A changed password" |
| Another password came into the login before `바꾸기` | "SHALL be replaced as well" | "A password that came from another device" |
| `바꾸기` after a change of the file; the vault holds no such login, and the question says that it does | "In every other case the question SHALL go" | "A press after a change of the file" |
| A failed press on `바꾸기`, and the buttons after it | | "A host that does not answer" |
| `닫기` writes nothing, holds until the browser is closed, and holds without a user name | "the same SHALL hold for each login without one at that site" | "The next sign-in", "A login without a user name", "A browser that was closed" |
| Two tabs and the storages at a lock | | "A lock under the question" |
| The other storages, the end by another site, each reason for no question | | "The storages", "Logins that are not asked about" |
| The page of the question gets the password | "The background script SHALL hand the password to no page" | "What the page is told" |
| The `shadowRoot`, a made Enter, a question that the page moves or scales | "the question stood for half a second at its place in its size" | "What a script of the page gets", "A question that the page changes", "A press at the moment of the question" |
| The status for a screen reader, `닫기` and `바꾸기` with the keyboard, what Escape does | "to each of its buttons" | "A field of the page has the focus", "The keyboard" |

Asked:

- none. Each behavior that no sentence answered is a detail of this question and is settled in a decision above.

Dropped:

- A `div` with a script on its press brings no question: the section Purpose names what a button is, and the first decision names the cost.
- The user name of a page before: the requirement allows it with "in the same document", and the proposal names it as not built.
- A page of an error without a password field, a page for a code, and a way out by the address bar: "on a page of the same site that the tab loaded" allows them. The proposal said that a refused sign-in brings none, and says now what holds.
- A sign-in at another site and a window that closes itself: two clauses of "The question stays with the site for five minutes" ask for it, and the proposal names both as not built.
- `닫기` holds for the same user with a changed password: its requirement asks for it.
- The script in the page hands the login over with a locked vault: the requirement says that the background script keeps nothing, and the proposal says so now.
- A host that runs and does not answer: no write of the extension has a time after which it counts as failed.

Not searched: the requirement "The question says whose login it is and what a press does", the sentences and scenarios of the table, and what came with the build: that a password field stands in no shadow root of the page, that an element which lets a press through does not count as one above the question, and the requirement of `checks-of-the-extension`, whose two scenarios name one more built file.
