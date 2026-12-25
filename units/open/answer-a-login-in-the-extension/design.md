# Design

## Context

Read on 2026-12-25, with `develop` at ce8cd71. Nothing was run. A decision with the mark (chosen here) is one that the agreed bytes and behavior of the two login units left open, and that was made to fit the code and the specs.

- The popup shows a card for each approval that waits. The background script opens the question, looks the keys up in the vault, and seals the answer. The popup gets no value of a key.
- `openedQuestion` in `extension/src/question-of-an-approval.ts` takes one form of a question, that of a run. It passes over a field that it does not know, so that it tells no kinds apart.
- `entryFillability` in `extension/src/site.ts` decides which logins `채우기` and the icon in a field fill into a page: the same scheme and port, and a host that is that of the entry or under it. It takes no key and no page of `http` but a local one.
- `sealedAnswer` in `extension/src/answer-to-an-approval.ts` seals whatever contents it is given for one approval, one question and one asking device.

This unit is the first of two. `ask-another-device-for-a-login` makes the icon of a locked vault ask, on a Mac whose commands are connected. The two are written against one set of agreed bytes. This one is merged first and answers what nobody asks yet.

The unit touches the screen of the popup, its layout and its words, and the architecture, in the form that two programs share.

## Goals / Non-Goals

**Goals:**

- A person gives a Mac of theirs one login for one site from any connected device whose vault is open.
- The card names the site, and the logins come from the vault of the approving device by the rule that fills a form.
- One press gives one login that the card showed.

**Non-Goals:**

- To prove that the page that asks is the one that the person has in mind. The site is what the asking Mac says.
- To reach a person who looks at no device.
- The asking, the fill and the holding of the login for its minutes.

## Decisions

### An approval gives one login, and the vault of the asking computer stays locked

- Reason: a press gives what the card names and nothing else. A Mac that was taken over gets one login for its minutes.
- Rejected: an approval that opens the whole vault. It gives every entry for one press. A copy of the key of the file would also have to be left where the other devices of the person can open it, while today nothing outside the computer of a vault opens its file.

### The asking device of the Mac asks, and the extension there gets none of its own

- Reason: a locked extension holds nothing that signs, and a key that it could read while it is locked would be a key in a file. The page of the account also ends an asking device that `vault-key` does not hold.
- The card therefore confirms the Mac as that of a run: by the seal and the description of its asking device. `명령 연결 끊기` ends the asking for keys and for logins at once.

### A question of a login is told by its `kind`

The plaintext is `{ nonce, askedAt, kind: "login", page, minutes }`, sealed as a question of a run is. A question of a run has no `kind`.

- A question whose `kind` is anything else is not confirmed, also when it has each field of a run. Reason: a question of a later kind would otherwise be shown as one for keys, with `승인`.
- `page` is taken only when it is an origin of `https` or `http` in the form in which a browser writes it (chosen here). Reason: the asking side takes it from the browser, so that every other text comes from somewhere else, and a path or a user name in it could hide the host.
- `minutes` is a whole number from 1 to 1440 (chosen here), the range of `keyMinutes` in a question of a run. Reason: it holds each number that either of the two settings of a Mac may have, so that this unit does not decide which one the asking side takes. The card shows the number, so that the person sees a long one.

### The logins come from the vault of the approving device, by the rule that fills a form

- Reason: a page that imitates a site fits no login of the person, and the device finds none. The approving device binds the answer to the site by its own vault, whatever the person noticed on the card.
- One rule serves `채우기`, the icon and the card, so that an approval gives no login that the device itself would not fill.
- A page of `http` that is not local fits no login (chosen here), as today. It is a question that the device can confirm, and the card says that the vault holds no login for it.
- The old entry of a move is passed over, as for a key.

### The card shows the site as the popup does

(chosen here) The host, with the port where the page has one, and with `http://` before it for a page of `http`. The host is shown whole, over more than one line where it is long, and in the form of the origin, in which letters that look like Latin ones stand as `xn--…`.

- Reason: the site is what the person decides on. `siteLabel` writes it so in the bar of the popup, and one site has one form on every screen.

### A login is shown by its name and its user name

- No password is shown, and none goes to the popup: the background script takes it at the press and seals it.
- A login without a title has the site of its address in its place, as in the list, and one without a user name `아이디 없음` (chosen here), so that the row does not look unfinished.
- The company stands at a login of a company as at a key on the card of a run. The list has the order of the list of the popup (chosen here).

### With more than one login the person picks, and nothing is picked for them

- Reason: a login that is picked beforehand is given by a press that was meant for another one.
- With one login there is nothing to pick, and the card shows no control for it.
- The pick is a group of radio buttons of HTML (chosen here), which the keyboard serves without code of its own. `채울 계정을 골라 주세요` is the name of the group and stands above it for as long as there is more than one login, so that a pick moves nothing on the card.
- The pick stays with its login when the card is drawn again, which happens every 5 seconds, and goes with it (chosen here).
- The pick stands still from the press until the server answered (chosen here). Reason: an answer that may have arrived is sent again as it was, and a card that showed another pick then would say something false of it.

### An answer holds the address, the user name and the password

`{ login: { url, username, password } }`, with the address of the entry as the vault holds it.

- Reason for the address: the asking Mac checks by the same rule that the login fits the page that it asked for.
- `username` is null for a login without one, as in an answer to a run, and `password` is an empty text for a login that holds a passkey alone (chosen here). Such a login fills the user name alone today.
- For a login whose change of password was cut, the answer holds the present password, as `채우기` in the list fills it (chosen here). The icon in a field offers both; a row for each on the card would ask the person to decide between two passwords that they cannot tell apart there.

### A vault without a login for the site says so, and that is no refusal

The card has `이유 보내기` in the place of `승인`, and the answer is `{ notGiven: "no-login" }`.

- Reason: a refusal keeps the Mac from asking for 10 minutes, for its commands too, although the person refused nothing.
- The button and its place are those of the card of a run (chosen here), so that one act has one name. The card says before the press that a device with a login for the site may still approve and that the press ends the request.
- The answer names neither the site nor an entry. The asking Mac knows what it asked.

### A press rests on the vault at the moment of the press

(chosen here) As for a run, `승인` and `이유 보내기` read the vault anew, and send nothing when the card would list other logins or show another thing at one. A password that changed stops no press, because the card shows none.

- The buttons and the logins take no press for a second after the list of the logins changed. Reason: a login that a match brings can move another one under the pointer.

### The card asks for no number

- Reason: the person who approves may be away from the asking Mac, so that nobody there reads a number to them. A study in the domain of approvals found that a number to compare or to pick made more people miss the changed name of the service.

### Nothing of a question or of a login is kept

The opened question, the logins on the card and the pick are held in memory while the vault is open, as what the card of a run shows is. The requirement "Nothing of a question is kept in a storage" holds for both kinds without a change.

### The specs of the entries name the answer

(chosen here) `entries-of-an-account` and `entries-of-a-company` list what a device may send of an entry, and name a key for an approval alone. Both get the login beside it. Without that the answer of this unit would go against them.

### The words

- `계정` is the word of the popup for a login that is kept, as in `첫 계정을 저장해 주세요`, and `아이디` its word for the user name.
- `승인`, `거절`, `이유 보내기` and `명령 연결 끊기` are the words of the card of a run, and so are the sentences after them.

| Where | The words |
| --- | --- |
| Who asks | `작업실 맥의 Chrome이 로그인하려고 해요` |
| The site and the time | `shop.example`, `2분 전` |
| For how long | `15분 동안 다시 묻지 않고 채워요` |
| Above more than one login | `채울 계정을 골라 주세요` |
| A login without a user name | `아이디 없음` |
| No login | `이 기기의 금고에 이 사이트의 계정이 없어요` |
| Before `이유 보내기` | `이 사이트의 계정이 있는 다른 기기에서는 승인할 수 있어요. 이유를 보내면 이 요청은 끝나요` |
| After a change of the vault | `금고가 바뀌어서 아무것도 보내지 않았어요. 계정을 확인하고 다시 눌러 주세요` |

## An extension from before this unit

It opens a question of a login, finds neither `program` nor `keys` in it, and shows the sentence of a request that it cannot confirm, without a button. Its icon counts the approval. The approval waits until a device with this unit answers it or until it ends. This was read in the code and not run. It holds while a question of a login carries none of the fields of a question of a run.

An asking Mac from before the unit that follows asks for keys alone, and its questions have no `kind`. Nothing changes for them.

## What the unit raises of the cost of an attack, and how each is checked

| Attack | What it needs after this unit | The check |
| --- | --- | --- |
| A program on the asking Mac, with the rights of the user, wants a login | An approval of the person for that site by its name. It gets one login and no other entry | "The popup shows which Mac asks for a login for which site", "`승인` at an approval of a login gives one login". That the Mac takes no login of another site and asks again for a second one is a test of the unit that follows |
| A page that imitates a site asks through the icon | A login in the vault of the approving device whose address fits the imitating origin. The card shows that origin, and the device finds none | "A page that imitates a site", "The answer to a page that imitates a site", "A host whose letters look like those of another one" |
| The same program asks again and again | The limits of the asking device, which the runs share. The person ends the Mac from the card | The tests of the server that exist, and "The card offers to end the connection of the Mac that asks" |
| The server, or one who holds it, wants a login | The key of the account, as for a run | "An answer in another place" of the main spec, with a changed byte and with another approval, "A page that was changed under its approval", and "The answer to an approval of a login" of `entries-of-an-account` |
| A question of a kind that the extension does not know is taken for one of keys | A form that passes over the field `kind` | "A question of another kind" |
| A press that the person did not mean | A login that moves under the pointer, or one that is picked beforehand | "Logins that changed under a press", "A press before the pick and one after it", "Logins that changed under the card" |

## What is accepted

- A program with the rights of the user on the asking Mac can start `vault-key` as the host does and ask for any site. The person reads the site on the card, and can be led to approve what they did not mean.
- An entry whose address is a domain fits each host under it, as it does for a fill today. A page on such a host gets the login after an approval.
- The server learns from the length of an answer whether it holds a login, as it does for keys.
- A login of a company reaches, for its minutes, a Mac that no device of the company signed, by the press of a member whose device holds the login, as a key of a company does.
- A device whose vault is open and unattended approves for whoever sits at it, as it fills forms for them today.

## The questions of the design levels

| Level | Question | Where it is answered |
| --- | --- | --- |
| Code | Are external values kept apart from internal assumptions? | The form of the question is checked where it is opened, for both kinds: "Each fault of a question of a login", "A question of another kind" |
| Code | Are responsibilities with different reasons to change mixed? | Which logins fit is `site.ts`, which entry is in use `moves.ts`, and what an answer holds a module of its own beside that of the keys |
| Architecture | Who owns each piece of data and each rule? | The vault of the approving device owns the logins, the question the page and the minutes. The rule of fitting has one place |
| Architecture | What is compatible and what changed? | The section on an extension from before this unit |
| Architecture | How far does a partial failure reach? | The requirements on failures hold for both kinds, and "The pick stands still until the server answered `승인`" |
| Screen | What does the person decide, and with what in view? | Whether this Mac may sign in to this site, and with which account. The Mac, the site, the accounts, the length and the time are on one card |
| Screen | Are the compared options really different choices? | Two logins differ by title, user name and company. Where all three are the same, see the risks |
| Screen | Do the state and the actions match? | One login, several without a pick, several with one, and none each have a scenario. The states after a press are those of a card of a run |
| Screen | Does a change move only what was asked to move? | A pick moves nothing. A change of the vault redraws the list, and the presses wait for a second |
| Web | Can mouse and keyboard complete the task? | "A pick with the keyboard", "A card of two logins that is drawn again" |
| Web | Is a disabled button explained? | `채울 계정을 골라 주세요` stands above the logins while `승인` waits for the pick |
| Layout | What is read as one group? | The site stands in the place of the program, and each login is one row with its pick, its title, its user name and its company. A row is at least 24 CSS pixels high, and the card scrolls to no side at 320. A person checks this by looking |
| Content | Are the words those of the person? | The section on the words |

## Risks / Trade-offs

- [Two logins of one site have one title, one user name and one company] → The card does not tell them apart, and the person may give the one that no longer works. The list of the popup below the card shows the address of each and opens the entry.
- [A login has an unsure password, and the site already takes the new one] → The Mac fills the present one and the sign-in fails. The person settles the password at the approving device first.
- [An extension from before this unit tells the person to check the connected Macs] → A person may end a Mac that did nothing wrong, and connects it again. The sentence cannot be changed in an extension that is installed already.
- [The two units differ in a byte of the question or of the answer] → One fixture of a question and one of each answer belong to both units. The unit that is built second brings them in, and a difference fails its tests.

## How it is tested

- A question that a computation outside the extension sealed is opened by the extension, and an answer is opened by such a computation, with the stand-in of the asking Mac that the tests have.
- The rule of fitting is tried on the addresses of the scenarios at the card itself, and not at the helper alone.
- The popup and the background script run in the built extension in a browser, against the server of the tests, with a card of one login, of several and of none.
- Once by hand at the end: the card at 360 and at 320 CSS pixels, with a long host and a long user name.

## Scenario review

The cutting was made, and the search for a clause that no scenario shows and for a behavior that every scenario lets through was not. This section gets the time of its end when that search was made and its findings were sorted.

Cut:

- "The popup shows who asks for which key" keeps its behavior for an approval of a run, and the card of a login became a requirement of its own, because the two show different things.
- What the card lists and what it shows at a login were split, because the one changes with the rule of fitting and the other does not.
- What `승인` gives and what the answer holds were split, as they are for a run.
- The pick was split into three requirements: that the person picks, that the pick stays with its login, and that it stands still during a press.
- The requirements on the refusal, the end of a Mac, the wait for an answer, failures and the storages speak of a card and an approval alone, hold for both kinds, and got no copy for a login.
