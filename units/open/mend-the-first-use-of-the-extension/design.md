# Design

## Context

The popup is a document 360 pixels wide that Chrome cuts at 600 pixels of height. Its edit screen for a new entry was 604 pixels high in a trial of which 498 were seen, so `취소` and `저장` stood outside. The head of the popup is sticky at its top.

The settings page shows its parts by the attribute `data-show`, in the order in which they stand in `options/options.html`. The service worker starts to receive when it hears that the vault opened (`src/background.ts`, `onLockStateChange`), and the page asks for the state of the receiving when it loads and hears each later one. Between the two the state says neither that it receives nor why not.

## Goals / Non-Goals

- A person who has no vault yet can make one, add a login and find the settings of each day without a search.
- An offer to keep a login that was typed at a site, and a made password at a field of a site, are not part of this unit.
- `vault --version` and the help of the commands are not part of this unit.

## Design levels

- Screen: the representative task is the first login that a person adds. It starts at the first empty field, asks for each value once and ends at a button that is in sight.
- Content: the button of a row names its act. `Specified native messaging host not found.` says in English what the heading above it says already.
- Web: a field that has the focus is not covered by what sticks to an edge of the window, and `보기` is a button with a name that says what a press does.
- Layout: the two ends of a form and its message belong together, so they stick as one group.

## Decisions

### One field takes a password, and a press shows it

`#edit-password2` goes. `보기` beside `#edit-password` turns the type of the field between `password` and `text`.

- Reason: the second field was there to catch a mistake in a field that is never seen. A person who can look sees the mistake, and a made or a pasted password has none. NIST SP 800-63B-4 asks to offer a look at the typed password, and the guide of GOV.UK for passwords says that a second field is not needed.
- Reason for the attributes: the enhanced spell check of a browser sends the text of a field to a server, and a browser keeps what was typed into a text field for later forms. `spellcheck="false"` and `autocomplete="off"` ask it to do neither. That Chrome keeps no such text of a page of an extension was not looked at.
- Dropped: two fields with a button to show both. It keeps the work that a look makes needless.
- The entry on the two fields goes out of `docs/decisions.md`, and one on the shown field comes in.
- The decision that a saved password stands in the document only while it is shown is kept: the field holds what was typed or made, and never the saved password.

### A key has neither button

- Reason: a value of a key is shown nowhere, and it comes from its service. A made one would open nothing.

### `만들기` is offered for a new login alone

- Reason: at a login that is there, a made password that is saved takes the place of the one that the site knows, and the person could not sign in any more. A change at the site is what `비밀번호 자동 변경` does.

### A made password has 15 characters of four kinds, with the symbols `!@#$`

`newPasswordFor` of `src/new-password.ts` makes it, as it makes those of the changes.

- Reason: sites cap the length and name the symbols that they take, and the popup does not know the rules of the site. Four Korean sites were looked up: a tax service takes 9 to 15 characters, a shop system 10 to 16, a portal 6 to 16 and a market 8 to 19. In a published list of the rules of 478 sites, 178 cap the length under 20. 15 characters drawn from 66 are about 90 bits.
- What a site takes is not known beforehand. A person whose site refuses the password changes it in the field, which shows it.
- Dropped: 16 characters with the eight symbols of the keys 1 to 8, which the first of those sites refuses. 20 characters, which each of them refuses.

### A typed or made password does not leave the form by the clipboard

The field refuses `copy`, `cut` and `dragstart`, and `#edit-msg` says that the password is filled after it was saved.

- Reason: a press on the page closes the popup, and what was not saved is gone with it. A made password that was carried to a sign-up form first would stand at the site alone. Saved first, it is filled by a press.
- Reason: a saved password has no way to the clipboard, and a made one is a saved one a moment later.

### The ends of the form stick to the bottom of the popup

`취소`, `저장` and `#edit-msg` stand in one part with `position: sticky` at the end of the form. `삭제`, `다른 기기로 보내기` and the list of devices stand before it. The document gets a `scroll-padding` of the height of its head and of that part, so that a field that takes the focus is moved clear of both.

- Reason: the form of an entry that is there can be far longer than the popup, so making the form shorter would not be enough.
- Dropped: a part of the form that scrolls by itself inside the popup. Two places that scroll stand in each other's way.
- The list of devices opens right above that part, where it would be covered. The press moves it into sight with `scrollIntoView`, which keeps the `scroll-padding`.
- Only a browser shows whether a part is in sight, so `extension/test/e2e/screens-in-sight.ts` measures the form and the head of the settings page in Chrome, and the checks of a pull request run it. Without the `scroll-padding` it ends with `edit-password is covered`.

### The order of the cards is the order in the document

The cards are moved in `options/options.html`, and no script and no style orders them.

- Reason: the order of the Tab key and that of a screen reader follow the document.
- With a locked vault `자동 잠금` stands between `잠금 해제` and the card for a new master password. The popup leads a person without a password to that card by its address.

### The sentence of Chrome is dropped where the failure is made

`HostUnavailableError` drops `Specified native messaging host not found.` and keeps each other detail.

- Reason: the popup, the settings page and the sending between devices all read the detail of that failure. Another detail, such as that of a host that ended, says what the heading does not.

### The card for other devices no longer speaks of a lock

- Reason: the page shows the card with an open vault alone, so a state without a reason means that the start is under way.
- `startPairing` of `src/share-agent.ts` waits for the start already, so a press on `연결 요청 받기` in the meantime is handed on in place of being refused.

## Risks / Trade-offs

- A person who types a password without looking saves a mistake. The entry shows it at a press on `보기`, and the site still takes the right one.
- The part at the bottom takes about 60 pixels of the popup, and more with a message.
- A form that was not saved is gone when the popup closes, as before. A made password is lost with it, and it stands nowhere else.
- The message of what is wrong with the form stays until the next press on `저장`, as before, when the person filled the field that it names by typing. `만들기` takes it away.

## Scenario review

10 requirements were searched. The run returned 34 clauses, of which 18 were shown by no scenario or in part, and 5 behaviors that every scenario of a requirement let through.

A second run searched one requirement, "`만들기` writes a made password into the form of a new login", after its characters and its length had changed. It returned 10 clauses, of which 2 were not shown, and 1 behavior.

A third run searched that requirement and "The ends of the form stay in sight", after the message that goes and the list of devices had come to them. It returned 13 clauses, of which 3 were shown in part, and 2 behaviors.

Ended: 2026-12-31T01:39:40Z

Ended: 2026-12-31T02:02:59Z

Cut:

- "`보기` shows a typed password of a login": the scenarios "What the browser is asked while a password is shown" and "A press on `저장`" were written, because the sentence held both and no scenario showed them.
- Nothing else was cut: each other requirement states one behavior, and each of its scenarios shows one alternative.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| The label `비밀번호`, and the one field, its label and the kept password at a key | none needed | "A new login", "An entry that is there" |
| `보기` at a login that is there: shown, concealed and concealed again at the next opening | none needed | "Shown and concealed", "The next opening" |
| What the browser is asked for a made password | none needed | "What the browser is asked while a password is shown" |
| `보기` at an empty field brings the saved password into it | "SHALL not bring the saved password into it" | "An empty field of a login that is there" |
| Which characters are drawn, and at which places | none needed | "A thousand made passwords" |
| A made password that was carried to a site is lost when the popup closes | "SHALL take nothing out of it" | "A made password that a person tries to take to a site" |
| Where `만들기` stands, and what it does to a typed password | none needed | "The place of the button", "A password that was typed before" |
| A made password whose characters another program can foretell | "each draw SHALL come from the random source that the browser has for secrets" | "The source of a made password" |
| The message after the form was moved, at a login that is there, and as the thing that covers a field | none needed | "A message", "Going through the fields by the keyboard" |
| The places of the other cards, a card that does not apply and a card that asks for an answer | none needed | "With a master password", "Without a master password", "Settings that changed" |
| `자동 잠금` stands before `잠금 해제` with a locked vault | "With a locked vault `잠금 해제` SHALL stand before each of them" | "A locked vault" |
| The link in the head of the page, and without a host | none needed | "The top of the page" |
| Another reason of Chrome on the settings page | none needed | "A host that ends" |
| The card `다른 기기` with a locked vault | none needed | "A locked vault" of `sending-between-devices` |
| A press on `연결 요청 받기` before the start is answered with a sentence on a locked vault | "SHALL wait for the start and then wait for a request, and SHALL not say that the vault is locked" | "A press before the start" |
| A maker that asks the random source once and draws the rest from an ordinary generator | "each draw SHALL come from the random source that the browser has for secrets" | "The source of a made password", with the count of the askings |
| A made password with most characters of one kind | "one of each of the four and the others from all 66 alike" | "A thousand made passwords", with the 100 times |
| Another message than the one that asks for a password | "SHALL take away the message of the form, whatever it said" | "A message that the form shows" |
| A button with the focus behind `취소` and `저장` | "No field and no button that the Tab key brings the focus to SHALL be covered by them" | "Going through the fields by the keyboard" |

A field that has the focus from a press of the pointer goes behind that part when the person moves the form, as it goes out of the window at the other edge. The requirement now speaks of the Tab key alone.

Asked: none

Dropped:

- A computer on which the program was never installed is told to run a command that it lacks: "They need not say how to get the program, because the extension is installed with it" allows it.

Not searched: the scenarios and the sentences that the three reviews added, and the three modified requirements of `passwords-that-the-vault-changes`, `keys-for-commands` and `entries-of-a-company`, which only name the field and the place of the message anew.
