# Design

## Context

Read on 2026-12-25, with `develop` at 47ac52f. Nothing was run. A decision with the mark (chosen here) is one that the agreed requests and bytes between the server and the vault left open, and that was made to fit the specs.

- The background script matches the entries and holds the state of the connection. It signs with the key of the connection, takes a clock that is off from the answer 401, and marks a connection as ended when the server no longer knows it.
- The icon of the extension shows the number of the received entries (`extension/src/share-agent.ts`), and nothing else uses it.
- The manifest asks for Chrome 120 at the least, in which an alarm may come every 30 seconds.
- No screen of the extension gives the value of a key.

This unit is the second of three. It rests on the asking devices, their seal and the key of the questions of `connect-the-commands-of-a-mac`. It reads the question whose bytes the spec `runs-that-ask-another-device` gives, which `ask-another-device-for-the-keys-of-a-run` adds. The two units are written against one set of agreed bytes, so that this one is built and tested before a run asks.

The unit touches the screen of the popup, its words, and the architecture, in which part of the extension asks.

## Goals / Non-Goals

**Goals:**

- A person answers a question of their Mac on any connected device whose vault is open.
- The card holds what the person needs to decide, and what it says does not rest on the asking Mac where the device knows it itself.
- A press gives the keys that the card showed, to the Mac that it named, and nothing else.

**Non-Goals:**

- To prove what a program will do with a key. The question names a program and a key, and both are what the asking Mac says.
- To reach a person who looks at no device.
- A Mac that asks.

## Decisions

### The answer carries the named keys, and not the key of a file

- Reason: a Mac that was taken over gets what was approved and no more. The approving device does not hold the key of the file of another Mac in any case.
- The keys come from the vault of the approving device. A key that the file of the asking Mac does not hold yet can be approved all the same.

### The fields of a key in an answer are those of an entry of the vault

(chosen here) `name`, `environment`, `level`, `kind`, `url`, `scheme`, `username` and `password`. `name` is the `title`, as in the question.

- Reason: a second set of words for the same fields would need a table between them.

### The card shows a question as claims, and the level from its own vault

- The name of the Mac comes from its description, which a holder of the key of the account sealed. The program, the keys and the minutes come from the question. All are drawn as text.
- The question holds no level of a key, because a Mac whose keys are closed cannot read one. The device reads the level from its own vault, and with it which of the two minutes of the question belongs to the key.
- The card says for how long each key opens at the key itself, and not once for the card (chosen here), because one question may hold a key of each level.
- `승인` seals the keys of the question that the popup showed. A server that puts another question under the same id gets an answer that opens nowhere.
- A question whose asking device is not confirmed shows no name of a key and no button (chosen here). What it says is not from a Mac of the person.
- The time is that of the question and not that of the server, so that an old question that the server gives again shows its age (chosen here).

### A key of a company is given as one of the person, and the card marks it

(chosen here) `승인` gives a key of a company to the asking Mac, and the card shows the company at that key as the list of the popup shows it at an entry.

- Reason: the spec `entries-of-a-company` has `vault-key run` use an entry of a company as one of the person. The mark tells the person before the press that the key is not theirs alone.
- That spec lists what a device may send of an entry of a company, and an answer to an approval was not in the list. This unit adds it.
- A key that moved to or from a company stands in the file twice until a match. The old entry is passed over, as that spec has `vault` and `vault-key` do, and the new one counts alone. The card would otherwise say that the key is there more than once, and the person could not approve it.

### A press rests on the vault at the moment of the press

(chosen here) `승인` and `이유 보내기` read the vault anew. When the card would now show another thing at a key, the device sends nothing, draws the card anew and says that nothing was sent.

- Reason: a match can change the vault under a card that is shown. The press would then give one of two keys of one name, or send reasons that no longer hold.
- A value that changed stops no press, because the card shows no value. The answer holds the new one.

### A vault that cannot give a key says why, and that is no refusal

The card has `이유 보내기` in the place of `승인`. The answer is `{ notGiven: [{ name, environment, reason }] }`, with `no-key` for a key that the vault does not hold and `two-keys` for one that it holds more than once.

- Reason: an agent that mistyped a name leaves the person nothing to approve, and a device cannot choose between two keys of one name. A refusal keeps every run of that Mac from asking for 10 minutes, and the run would not learn why.
- The answer names each such key of the question and no other, so that the person sends one answer for both reasons.
- The person presses it, and the device does not answer by itself (chosen here): another device of the person may hold the key, when this one has not matched it yet.
- The press ends the approval for every device, because the server takes one answer. The card says before it that another device may approve, and that the press ends the request (chosen here).
- The answer holds of each key its name, its environment and the reason, and no other field of an entry. The value of a key leaves a device for an approval in the answer of `승인` alone.
- The answer is sealed as one with keys is, so that the server learns neither the name nor which of the two an answer is, but for its length.
- `거절` stays, for a question that the person did not expect.
- `two-keys` stands for more than two as well (chosen here), and the card says `여러 개예요`, which is true of each number.

### The card ends the connection of its Mac

The card has `명령 연결 끊기`, with the question, the buttons and the last sentence of the page of the account.

- Reason: a person who gets questions that they did not expect is looking at the card, and not at the page of the account. The end stops every further question of that Mac, where a refusal stops them for 10 minutes.
- The end takes the approval that waits with it, so that no refusal is sent besides.
- After each answer to the end the popup reads the approvals and the asking devices again and shows what the server says (chosen here). Reason: a Mac that another device disconnected already is what the person wanted, and a sentence of failure over it would come back at each try. That sentence is for no answer, for 503, and for every other answer after which the Mac is still connected, as on the page of the account, so that no press ends without a word.

### An answer that may have arrived is not replaced by another one

(chosen here) When a press got no answer, the card offers to send the same answer again and no other. When the request turns out to have ended, the card says that the answer sent before may have arrived.

- Reason: the server may have taken an `승인` whose answer was lost. A `거절` after it would show a request that ended, and the person would not learn that the Mac may have the keys.
- The same bytes are sent, without a new reading of the vault, because a new reading could turn the answer into another one.
- The sentence also comes when the next list of the approvals lacks this one, which the popup may learn before the person presses again.
- An answer 503 to a first press says that the server did not take it. The card has all its buttons again then.

### The background script asks, and the popup never does

(chosen here) The popup tells the background script what to send.

- Reason: the key that signs and the state of the connection are in one place today, and a refusal has to end the connection once.
- Nothing that the extension does for the approvals without a press is a use of the vault, the opening of a question among it (chosen here). A Mac that asks could otherwise keep the vault of an unattended device open. A press on a card is a use.
- The requests follow a clock that is off as those of a match do, once more with the time of the server (chosen here). A device whose entries match would otherwise show no approval. Only what the spec `entries-of-an-account` takes for an end ends the connection.
- When the connection ended, the popup takes the cards away and says so in the sentence of the page of the account (chosen here). A press on them could have no effect.

### A server that fails changes neither the cards nor the icon

(chosen here) A card stays while a request for the approvals fails, and the icon holds its last number. The number changes by an answer that fits, when the vault locks, and when the connection ended.

- Reason: one failed request says nothing of the approval, and the card and the number would vanish and come back.

### Nothing of a question is kept in a storage

(chosen here) The extension holds the opened questions in memory while the vault is open. The number on the icon alone outlasts them.

- Reason: a question names the Mac, the program and the keys, and in a storage they would stand in clear also after the vault locked.

### A press or a key that was meant for something else answers nothing

(chosen here) A card takes no focus when it appears or changes, and its buttons take no press in the first second after the card appeared or its buttons changed.

- Reason: the first card stands where an entry of the list stood a moment before, and a person who types in the search field presses Enter. A card that is drawn again after a change of the vault has `승인` where `이유 보내기` was, or the other way.

### The number on the icon belongs to the approvals while one waits

(chosen here) Reason: an approval ends after 10 minutes, and received entries wait for as long as they have to.

### The words

- `승인` and `거절` are the words on every device. `이유 보내기` sends the reasons that the card shows at its keys. The last sentence of a card repeats the word of its button: `승인했어요`, `거절했어요`, `이유를 보냈어요`.

## What the unit raises of the cost of an attack, and how each is checked

| Attack | What it needs | The check |
| --- | --- | --- |
| A program on the Mac that asks again and again until the person presses `승인` | The server takes one waiting approval of a Mac, 30 in an hour, and none for 10 minutes after a refusal. The person ends the Mac from the card | "The card offers to end the connection of the Mac that asks". The limits themselves are tests of the server, whose record holds each asking, so that the questions and refusals of a day can be counted |
| The server, or one who holds it, wants to read a key or have a wrong one used | The key of the account. Without it, it can hold back and delay | "An answer is sealed for one question and one asking device" |
| The server gives a question of an asking device of its own | A seal under the key of the account | "The popup offers no answer to an asking device that is not confirmed" |
| A question that says itself how careful the person has to be | The vault of the approving device | "The card takes the level of a key from the vault of its device" |
| A press that the person did not mean | A card that appears or moves under the pointer, or a focus that waits on `승인` | "A card keeps its place while the popup is open", "The buttons of a card take no press right after the card appeared or its buttons changed", "No card takes the focus by itself" |
| A Mac that keeps the vault of an unattended device open by asking | Requests or questions that count as a use | "Of the approvals, only a press on a card is a use of the vault" |
| One who reads the storages of the extension wants to know what was asked | A question in clear in a storage | "Nothing of a question is kept in a storage" |
| A stolen device that approves | Its vault open, which needs the master password, the passkey of the person or the recovery key | As today, without a new check |

## What is accepted

- The person approves what they read, and can be led to approve what they did not mean. Studies found that most people approved the request of an attacker that came beside their own. The names and the minutes in a question are claims of the asking Mac.
- Until there is a notification, a person learns of an approval by the word of the agent or by the icon.
- A device whose vault is open and unattended approves for whoever sits at it, as it fills forms for them today.
- A key of a company reaches, for its minutes, a Mac that no device of the company signed, by the press of a member whose device holds the key.

## The questions of the design levels

| Level | Question | Where it is answered |
| --- | --- | --- |
| Architecture | Which part sends? | The background script alone |
| Architecture | What of the earlier versions fits? | "A server without approvals changes nothing of the extension" |
| Architecture | How far does a partial failure reach? | "A request of a card that failed may be sent again", "An answer that may have arrived is sent again as it was", "An answer that comes too late is told", "The popup shows what the server says after an end from a card" |
| Screen | What does the person decide, and with what in view? | Whether this Mac may use these keys for this long. The Mac, the program, the keys with environment, level and minutes, and the time are on one card, and nothing has to be opened to see them |
| Screen | Do the state and the actions match? | A card waits, is being sent, may have been answered, was answered, ended, cannot be approved on this device, or is not confirmed, and the device may be connected no longer. "The card says which key the vault of its device cannot give, and why", "A press on a card waits for its answer", "The popup says that the device is no longer connected" |
| Screen | Does a change move only what was asked to move? | "A card keeps its place while the popup is open" |
| Screen | Is one choice pushed? | `거절` has the size and the place beside `승인` of an equal choice, and `명령 연결 끊기` stands apart from the two. A person checks both by looking |
| Content | Are the words those of the person? | The section on the words, and the texts in the spec |

## Risks / Trade-offs

- [A person refuses by mistake] → Every run of that Mac waits 10 minutes, or opens its keys with a code.
- [An answer of more than 65,536 bytes] → The server does not take it, and the card says that it cannot connect. No key of a service comes near that length; the greatest was not measured.
- [The clock of the asking Mac is off] → The time on the card is off by the same. The 10 minutes are counted by the server.
- [This device lacks a key that another device holds, and the person presses `이유 보내기`] → The card said before the press that another device may approve. The run ends, names the key with its reason, and may ask again at once.
- [The bytes of a question change while the unit that writes them is built] → One fixture of a question belongs to both units, and a change of it fails the tests of this one.

## How it is tested

- An answer is opened by a computation outside of the extension, with fixed keys, and a question that such a computation made is opened by the extension.
- The popup, the icon and the background script run in the built extension in a browser, against a server of the tests that answers as `docs/requests-of-the-server.md` gives it. A stand-in of the asking Mac adds the approvals.
- Once by hand at the end, against that server: an approval of the stand-in is approved, refused, answered with each of the two reasons and ended from the card.

## Scenario review

Searched: 25 requirements with 46 scenarios. The run returned 78 clauses, 39 of them not shown or shown in part, 13 behaviors, and one pair of sentences that conflict.

Cut:

- "The answer is sealed for one question and one Mac" was split into "An answer is sealed for one question and one asking device" and "An answer with keys holds what a run needs of each", because it stated how an answer is sealed and what it holds, and an answer now has two forms.
- "An approval that the vault of the device cannot answer cannot be given there" was split into "A device answers that its vault does not hold a key" and "A key that the vault of the device holds twice cannot be approved there", because the two conditions had no longer one treatment. After the answer of keys that are not given they had one again, and the two were joined and split anew into "The card says which key the vault of its device cannot give, and why" and "A device answers which keys it cannot give", because what the card shows and what the press sends are two behaviors.
- "An environment that is missing" was written, because a key is missing by its name or by its environment.
- "A refusal for a key that is missing" was written, because `거절` beside the button for a key that is missing had no scenario.
- "The card takes the level of a key from the vault of its device" was reworded, and "A question that hides the level" taken out, because a question holds no level, so that nothing can be hidden.
- "The card says for how long each key opens" was written with two scenarios, because it is a new behavior.
- "Each fault of a question" was reworded, because minutes outside their range are a further fault of the form.
- "The card offers to end the connection of the Mac that asks" was written with two scenarios, because it is a new behavior.
- "A request of a card that failed may be sent again" was reworded, and "An end that failed" written, because a card sends a second kind of request.
- Each scenario that began with a run was reworded, with an approval of A that is added on the server, because no run asks before the unit that follows.
- "A key that is missing", "An environment that is missing" and "Two keys of one name" were reworded, because they show the card alone, with the new button.
- "Both reasons in one answer" was written, for the bytes of the answer, with a key for each reason and one that could be given.
- `account-of-a-device`: "An approval that is answered in the popup" was reworded, with the end of a connection from a card, and three scenarios of the main spec name `/api/approvals` among the paths.
- `entries-of-an-account`: "The answer to an approval of a key" was written before the unit was split from the others.
- `keys-for-commands`: "The answer to an approval" was written before the unit was split from the others.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| A request at the unlock, and every 30 seconds and not more often | – | The requests after an unlock |
| No request on each other device | – | Devices that do not ask |
| A request when the popup is opened | – | An approval that waited before the popup was opened |
| "until it is closed" | – | A popup that was closed |
| The requests of an open popup are no use of the vault | – | The automatic lock while an approval waits |
| The requests or the opening of a question keep the vault open while an approval waits | "Nothing that the extension does for the approvals without a press of the person SHALL count as a use of the vault that puts off its automatic lock" | The automatic lock while an approval waits; A press before the automatic lock |
| The refusal of each other request ends the connection, and no further request follows | – | Each other request of a device that was ended |
| A device whose clock is off shows no approval | "The device SHALL sign the requests of this spec and follow a clock that is off as the spec `entries-of-an-account` says of a match" | A clock ten minutes ahead, and one ten minutes behind; A second refusal |
| A press on a device that was ended shows its buttons again without a word | "the popup SHALL take away all that it shows of approvals and show `이 기기의 연결이 끊겼어요` in its place" | A press on a device that was ended; The end of the connection while an approval waits |
| No answer to `GET /api/approvals`, and the icon at an answer that does not fit | – | A server from before the approvals |
| A card vanishes when one later request fails | "leave the cards that it shows as they are" | A server that is away for a while |
| The icon loses its number while the server fails and the card stays | "The icon SHALL go on showing what it showed before that answer" | The icon while the server is away |
| The number of more than one approval | – | Two approvals |
| No number after the last approval, on a device without received entries | – | The last approval without received entries |
| The number of the received entries after a lock | – | A lock beside received entries |
| A card for each approval, above the entries | – | Two approvals above the entries |
| The name of the asking device as text | – | Names that hold markup |
| The level comes from the vault of the device and from no other source | – | A level that differs between two devices |
| A description that does not open, and nothing of the question beside the sentence | – | Each fault of a question |
| Each key of the question is given | – | What an answer holds |
| `승인` gives one of two keys of one name after the vault changed under the card | "When the card would show another thing at a key of the question by that vault than it showed at the press, the device SHALL send nothing" | A key that can no longer be given; A value that changed |
| `이유 보내기` sends no reason after the vault got the key | The same sentence | A key that can be given by now |
| `승인` gives a key of a company without a word on the card. It is allowed, with a mark | "It SHALL give a key of a company as one of the person"; "the card SHALL show the name of the company" | A key of a company; A key of a company beside one of the person; A company that the device knows no name of; A key of a company that is given for an approval, of `entries-of-a-company` |
| A key that moved to or from a company counts as two until a match | "the device SHALL pass over an entry of its vault that moved" | A key that moved before a match; Two keys that name each other |
| A new key pair and 12 random bytes for each answer | – | Two answers to one asking device |
| An object for each key of the question | – | The fields of two keys |
| The environment in parentheses at a key that the vault holds more than once | – | Two keys of one name and one environment |
| `이유 보내기` sends one request | – | Both reasons in one answer |
| `이유 보내기` ends the approval while another device holds the key. It is allowed, with a word before the press | "A card with that button SHALL show `키가 하나씩 있는 다른 기기에서는 승인할 수 있어요. 이유를 보내면 이 요청은 끝나요` before the press" | A key that another device holds |
| `명령 연결 끊기` at a card with `이유 보내기`, and each card of that Mac without a button to answer it | – | An end beside other cards |
| An end that is answered 404 shows a failure at each try | "After 404 it SHALL not show it" | A Mac that is disconnected already; An end that failed |
| An end that is answered with neither 200, 404 nor 503 while the Mac stays connected shows no word | "when it got another answer than 200, 401 and 404 and the list of the asking devices that is read after it holds the Mac as one that has not ended, or could not be read" | An end that the server answers in another way |
| Each other button of the card during the wait | – | Another button during the wait |
| The answer 404 to `PUT /api/approvals/<id>` | – | An approval that the server does not know |
| `거절` after an `승인` whose answer was lost tells nothing of the `승인` | "the card SHALL have, of `승인`, `이유 보내기` and `거절`, the pressed one alone" | An `승인` that the server took; An answer that did not reach the server; A list without the approval after a lost answer |
| A change of what the popup shows moves no focus to `승인` | – | Cards that appear and change while the person types |
| A card that appears takes the focus to another of its buttons | "No opening of the popup and no change of what it shows SHALL put the focus on a button of a card" | Cards that appear and change while the person types |
| A card that was answered in this popup keeps its sentence | – | A card that was answered in this popup |
| A press that was meant for an entry lands on `승인` | "During the first second after a card appeared" | A card that appears where an entry stood |
| A card that is drawn again puts `승인` under a press that was meant for `이유 보내기`, or the other way | "and after a button of it came, went or gave its place to another one, no button of it SHALL be pressable" | A button that changed under a press |
| The request for the server of a connection without one | – | Connections without a server, of `account-of-a-device` |
| Nothing is sent of a key that nobody approved | – | A key that nobody approved, of `entries-of-an-account` |
| An opened question stays in a storage | "The extension SHALL keep nothing of a question, neither its bytes nor what it opens to, and not the name of the asking device of a card, in one of its storages" | The storages while an approval waits and after a lock |
| The pair: a device sends of a key only the answer that its person approved, and it sends the name of a key that it does not give | "of a key that it does not give its name, its environment and the reason in the answer of `이유 보내기`", of `entries-of-an-account` | Keys that are not given, of `entries-of-an-account` |
| The card of an approval has no control that shows or copies the value | – | The card of an approval, of `keys-for-commands` |
| The edit screen shows the access key id | – | The access key id on the edit screen, of `keys-for-commands` |
| The value in a match and in an entry that is sent to another device | – | A key that is matched and sent to another device, of `keys-for-commands` |
| No answer for an asking device whose seal does not hold | – | An asking device whose seal does not hold, of `keys-for-commands` |

Asked:

- none: each behavior was a detail of the design, settled in Decisions

Dropped:

- "have the background script send" of "The popup asks for the approvals when it is opened and while it is open": "An approval that is answered in the popup" of `account-of-a-device` shows it.
- "send one `PUT /api/approvals/<id>`" of "`승인` gives the keys of the question from the vault of the device": "Two presses in a row" shows it.

Not searched: what the table adds, among it the requirements "A device whose clock is off asks with the time of the server", "The popup says that the device is no longer connected", "The card marks a key of a company", "The card and the answer pass over the old entry of a move", "A press rests on the vault as it stands at the press", "The card says before `이유 보내기` that it ends the request", "The popup shows what the server says after an end from a card", "An answer that may have arrived is sent again as it was", "The buttons of a card take no press right after the card appeared or its buttons changed" and "Nothing of a question is kept in a storage", and "The server gets nothing of an entry of a company in clear" of `entries-of-a-company`, which this step brought into the unit.

Ended: 2026-12-25T03:37:23Z
