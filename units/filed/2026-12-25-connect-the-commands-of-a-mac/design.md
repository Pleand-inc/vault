# Design

## Context

Read on 2026-12-25, with `develop` at 47ac52f. Nothing was run but the tries that the decision on the accessibility of the keys gives. A decision with the mark (chosen here) is one that the agreed requests and bytes between the server and the vault left open, and that was made to fit the specs.

- `vault-key-presence` makes a key in the Secure Enclave for the key agreement, whose use asks for a presence and works only while the Mac is unlocked. It has no key that signs and none without a presence.
- The host is started by Chrome from the file `vault`. `scripts/install.sh` puts `vault-key` beside it on macOS. The signed update replaces `vault` and the extension and leaves `vault-key` as it is.
- The extension signs its requests to the server with a key of its connection. The page of the account lists the devices and ends one.
- The settings file `vault-key.json` is written by a person.

This unit is the first of three. `answer-an-approval-in-the-extension` shows and answers what a Mac asks, and `ask-another-device-for-the-keys-of-a-run` makes a run ask. The bytes of an answer belong to the first of the two, and those of a question to the second.

The unit touches the architecture, in the identity of a Mac and in how programs of different versions meet, the screen of the page of the account, and its words.

## Goals / Non-Goals

**Goals:**

- One press on a Mac makes its commands known to every device of the person.
- The Mac holds no more than it needs to ask and to open an answer, and a copy of its disk holds nothing that does either elsewhere.
- A person sees each connected Mac and ends one from any device.

**Non-Goals:**

- To change what a run does.
- To protect against a program with the rights of the user on the connected Mac beyond what the section on what is accepted says.
- The side of the server.

## Decisions

### The commands of a Mac are an asking device, which is no device of the account

An asking device has an id and two key pairs. It gets the key of its own questions and no key of the account, and the server lists it apart.

- Reason: what an agent can start should hold as little as it needs. An asking device reads no entry, and ending it takes nothing else away.
- An extension from before this unit reads `GET /api/devices` and finds no asking device there, so that it wraps no key of a company for one.
- Rejected: to give `vault-key` a connection as a device has. It would hold the key of the account in a place where the commands of an agent run.

### The seal of an asking device has a key of its own

- Reason: with the key of the seals of devices, a server could show the seal of an asking device as that of a device, and the extension would trust an identity of commands with what a device gets.

### The key of the questions is wrapped as a key of a company is, under names of its own

(chosen here) The layout is the agreed one of 126 bytes. The info and the first line of the associated data are `pleand-vault/approval/question-key/v1`, and the person and the asking device follow in the associated data.

- Reason: the agreed text gives the layout and no name. One name for two uses lets a wrapping of one be taken for the other. The server never sees these bytes, so that only this repository needs the name.

### The two private keys are made with `AfterFirstUnlockThisDeviceOnly` and without a presence

`vault-key-presence` makes both with the accessibility `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly` and the flag `privateKeyUsage` alone (chosen here). By what Apple states they are usable from the first login after a start of the Mac, also while the screen is locked, and on no other Mac.

- Reason: an agent asks while nobody sits at the Mac, and often while its screen is locked. The key of today is made with `WhenUnlockedThisDeviceOnly` and `userPresence`, and serves neither case.
- Tried on 2026-12-25, with the flag `privateKeyUsage` alone and the console not locked, each time with `AfterFirstUnlockThisDeviceOnly` and with `WhenUnlockedThisDeviceOnly`:
  - On a Mac with Apple silicon a signing key of the Secure Enclave was made and signed, and a key for the key agreement was made and agreed with another key.
  - On a Mac with the T2 chip, from a session over SSH, a signing key was made and signed.
- Tried on 2026-12-25 on the Mac with Apple silicon: a host of the native messaging that Chrome for Testing started made and used a signing key and a key for the key agreement with `AfterFirstUnlockThisDeviceOnly`. The keys were those of a program of the try, and not those of this unit.
- **Not tried yet**: a locked console, and a Mac that was started again and whose person logged out. A try of the first waits for the screen of a Mac to lock, and its result is added here and to `docs/platform-facts.md` when it is there. "A locked screen" and "A Mac that was started again" are the scenarios for the two.
- Until then the unit is built as this section says. If the locked console fails, the requirement "The keys of an asking device can be used while the screen is locked" goes back to its proposal, and the rest of the unit stands. If a Mac fails whose person logged out, that requirement is narrowed to a person who is logged in.
- What this does not give: a program of the same user that has the handle can use it.

### The host carries four requests and starts `vault-key` beside it

`asking-device-status`, `asking-device-keys`, `asking-device-connect` and `asking-device-forget` (names chosen here).

- Reason: the extension reaches the Mac only through the host, and the host knows its own folder. It starts no `vault-key` of another folder, because `PATH` of the user could name one that keeps the connection for somebody else.
- The host sees public keys, an address, two ids and a wrapped key. They and the handles go from program to program over the standard input and the standard output, `vault-key-presence` included, because other programs read the arguments of a process, and a file on the way stays when a program is ended in between.
- The status names the server and the person beside the asking device, so that the page can tell a Mac of another account from one whose connection ended.
- A `vault-key` from before this unit does not know what it is started for and ends with a failure. The host says `installed` false then, and the page shows no button. The page does not say why: `extension/README.md` says that `vault-key` comes from `scripts/install.sh` (chosen here).
- Each `asking-device-keys` makes new key pairs, and the connection in use stays until the new one is complete (chosen here). A press that fails halfway leaves a Mac that worked as it was.
- When the second step fails, the page ends the asking device that it had added, so that the list shows no Mac that cannot ask.

### One connection for a Mac, in a file of its own

(chosen here) The file stands beside `vault-key.json` with the mode 0600, and a further connection takes its place.

- Reason: a program that rewrote `vault-key.json` could lose what a person wrote there.
- The file is replaced as a whole, so that a reader finds the old connection or the new one and no part of either.
- The handles of the keys that wait for a connection are kept in the same way, in a file of their own, because they become those of the connection.
- The page shows the button again when the asking device of this Mac is not a live one of this account: it was ended, or the Mac belongs to another account now.

### A Mac of another account is connected after a question

The press asks first when the server or the person of the connection that the Mac holds is not that of the device.

- Reason: the press takes the commands of the Mac away from the other account, whose person may be another one on the same Mac. After an end in the same account there is nothing to lose, and the page asks nothing.
- The asking device of the other account ends when the page of the device that added it is opened on this Mac, by the rule that follows. Until then the other account lists it. The device of this account cannot end it, because it is none of that account.

### The page ends what its device added and its Mac does not hold

When the page of a device is opened and the host gives the status, the device ends each asking device that it added, that has not ended, and that its Mac does not hold. This is a repair.

- It is kept for three things: an answer to `POST /api/asking-devices` that was lost, an end that the server did not take after the Mac kept no connection, and a Mac that went to another account. Each leaves an asking device that no Mac asks as, and that counts among the ten.
- Reason: no press can prevent a lost answer, and the server cannot tell such an asking device from one whose Mac is off.
- The rule needs the device that added it and the Mac that it stands on, and both are known at one place alone, the page of that device.
- It is not done without a status, nor with `installed` false (chosen here): the host then does not know what the Mac holds, and a `vault-key` that is being installed again would lose its connection.
- What a press leaves that went through does not meet it: "Asking devices that are not of this kind".

### The Mac forgets a connection that ended

The page has its Mac forget the connection when it ended it, or when a list says that it ended. The request names the asking device (chosen here).

- Reason: the address, the person, the handles and the wrapped key serve nothing after the end, and would stay for good. With the name of the asking device, a late request takes away no connection that was made since.
- A Mac whose page is not opened forgets at the first run that the server answers 401. The unit `ask-another-device-for-the-keys-of-a-run` holds that. Until that unit is merged, such a Mac keeps the file.

### The page goes by the list of the server after an end

- Reason: an end that is answered 404, or whose answer was lost, has the result that the person wanted. A sentence of failure over it would have them press again for nothing.

### The key of the questions is kept in no storage

- Reason: the extension makes it from the key of the account in one step. A copy would stay after the asking device ended, and the Mac holds it wrapped alone.

### The end of a device ends the Macs that it connected, and the question says so

The server ends the asking devices that the ended device added. The question before the end holds one more sentence when there is one (chosen here).

- Reason: a device that a person ends is one that they trust no more, and what it vouched for goes with it. A person who ends an old extension would otherwise learn from a failed command that its Mac went too.
- The page knows it from `addedBy` of the list, without a request of its own.
- When the list could not be read, the sentence says that the commands end of a Mac that the device connected, if there is one (`…연결한 Mac이 있으면 …`, chosen here), because the page does not know whether there is. A server that answers 404 has no asking devices, and the question says nothing of them.
- Cost: a person who takes out the extension of a Mac and connects it again presses `이 Mac의 명령 연결하기` once more. The page shows the button by itself then.

### The words

- The page says `명령` for the commands of a Mac and `Mac` for what is listed, because `기기` is the word for a device of the account.
- An addition that the server refuses for another reason than ten Macs is told with the sentence of a Mac that makes no keys, `이 Mac의 명령을 연결하지 못했어요. 잠시 뒤에 다시 시도해 주세요` (chosen while building this unit). The person does the same after each of them, which is to press again: the next press makes new keys, so that keys that are taken do not stay taken. The requirement "An addition that the server does not take connects nothing" holds it, and no run searched its scenario.

## What the unit raises of the cost of an attack, and how each is checked

| Attack | What it needs | The check |
| --- | --- | --- |
| The server puts in an asking device of its own | A seal under the key of the account | "An asking device that the key of the account did not seal is shown as not confirmed" |
| The server, or a program that reads what the host is given, wants the key of the questions | The private key in the Secure Enclave of the Mac, or the key of the account | "The key of the questions reaches its Mac wrapped for the asking device", "No argument, no variable and no file on the way carries a value of the connection", "The key of the questions stands in clear nowhere on the Mac" |
| A copy of the disk of the Mac | The Secure Enclave of that Mac | "The private keys of an asking device stay in the Secure Enclave of its Mac", by reading the files. That a handle is of no use on another Mac is what Apple states, and no run checks it |

## What is accepted

- The signed update does not bring `vault-key`. A person installs it again from the source to connect, and an older one counts as not installed.
- A program with the rights of the user on the Mac can use the handles, and can write the file of the connection and point it at a server of its own.
- The name of a Mac in the list is that of the extension that connected it, at the time of the press. A later change of the name of that device does not change it.

## The questions of the design levels

| Level | Question | Where it is answered |
| --- | --- | --- |
| Architecture | Who owns the state? | The server owns which asking devices there are, the Mac owns its connection. Where the two differ, the page goes by the server on what has ended and by the Mac on what it holds: "The page has its Mac forget a connection that ended", "A device ends the asking devices that it added and that its Mac does not hold" |
| Architecture | What of the earlier versions fits? | "The host says whether the commands of the Mac can be connected", "A server without asking devices leaves the page as it was" |
| Architecture | How far does a partial failure reach? | "A Mac that makes no keys is not connected", "An asking device that its Mac did not keep is ended", "A connection that could not be used is not kept", "The page shows what the server lists after an end that was not answered with 200" |
| Architecture | Does a later step put right, in silence, what the product itself sent unfinished? | One repair: "A device ends the asking devices that it added and that its Mac does not hold". It is kept for an answer that the network lost, for an end that the server did not take, and for a Mac that went to another account. The press on `이 Mac의 명령 연결하기` is the one place that sends what it repairs. A press that went through does not meet it, which "Asking devices that are not of this kind" shows |
| Screen | What does the person decide, and with what in view? | Whether the commands of this Mac belong to the account, and which Mac to end. Each row has the name, the time and the mark `이 Mac` |
| Screen | Is an act that cannot be undone confirmed, with what it takes along? | "A person ends the connection of the commands of a Mac after a confirmation", "A Mac that is connected to another account is connected after a confirmation", "The question before the end of a device says that the commands it connected end too" |
| Web | Does it fit a narrow window? | "The new parts of the page fit a narrow window" |
| Content | Are the words those of the person? | The section on the words, and the texts in the spec |

## Risks / Trade-offs

- [The keys cannot be used while the console is locked, or after the person logged out] → The requirement on the locked screen goes back to its proposal or is narrowed, as the decision on the accessibility of the keys says. The connection itself needs neither.
- [The answer to `POST /api/asking-devices` is lost after the server took it] → Every page lists an asking device that no Mac holds, until the page of the device that added it is opened again.
- [The page of a device is opened in a second tab between the two steps of a press in the first] → The second ends the asking device that the first is about to hand to the Mac. The page then lists it as ended and offers the button again.
- [The storage of an extension is copied to a second Mac] → Both are one device, and the page on the second ends the asking device of the first, whose connection the second does not hold. The person connects the first again.
- [The own device ends while the page could not read the list, or another device ends it] → The Mac keeps its connection until a run is answered 401 or the page of a device that is connected again reads the list.
- [A person connects the commands and nothing is different, while the two later units are not merged] → The three are merged one after another, and `extension/README.md` names the use with the last of them.

## How it is tested

- By hand on a Mac with Apple silicon: "The two handles", "Keys that a program of Chrome makes and uses", "A locked screen" and "A Mac that was started again". What they show goes to `docs/platform-facts.md`, with what was tried before.
- The seal, the description, the key of the questions and its wrapping are checked against a computation outside of the extension, with fixed keys. A wrapped key of the extension is opened by `vault-key`, from one fixture that both languages read.
- The host and `vault-key` run in a folder of the test, with the program of the presence replaced as in the tests of today.
- The page runs in the built extension in a browser, against a server of the tests that answers as `docs/requests-of-the-server.md` gives it, with a host of the tests.
- Once by hand at the end: the commands of a Mac are connected, listed on another computer and ended there.

## Scenario review

Searched: 27 requirements with 43 scenarios. The run returned 85 clauses, 34 of them not shown or shown in part, and 9 behaviors.

Cut:

- "The keys of an asking device are used without a presence" was split into "The keys of an asking device are made and used without a presence" and "The keys of an asking device can be used while the screen is locked", because it stated two behaviors, and each has a try of its own.
- "Keys that a program of Chrome makes and uses" was written, because nothing showed keys that a process of the host of Chrome makes.
- "A locked screen" was reworded, because it rested on a run and on an approval, which this unit does not have.
- "Two requests", "What the Mac keeps", "A first connection and a second one", "Each fault" and "A press" were reworded, because each showed its result by a run that asks.
- "A device that connects again" was written, because nothing showed the page after the end of a device that ends the asking devices that it added.
- "The question before the end of a device says that the commands it connected end too" was written with three scenarios, because the end of a device takes more along than before.
- "The key of the questions stands in clear nowhere on the Mac" was written with "The files and the output of a connection", because `vault-key` holds that key from this unit on.
- `account-of-a-device`: two requirements got one clause each, which points to the new spec.
- `host-of-the-extension`: nothing, because the delta holds the Purpose alone.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| "in the folder that holds the file of `vault` itself", with a link | – | A `vault` that is started through a link |
| The `device` of a Mac that holds a connection while `installed` is false | "with `installed` false null for each" | A connected Mac that lost its `vault-key` |
| P-256 and base64url of the public keys, and the connection that stays as it is | – | Two requests |
| The new key pairs stand in the place of those that wait | – | Keys that a further request replaced |
| `vault-key-presence` beside `vault-key` makes the keys | – | The program that makes the keys |
| The keys are made in the Secure Enclave | – | The two handles |
| No other file, output, message or item of the keychain holds more than a handle | – | What the Mac keeps |
| A signature asks for no presence | – | Keys that a program of Chrome makes and uses |
| From the first login after a start on | – | A Mac that was started again |
| The server and the person are kept, and the handle of the key for signatures | – | A first connection and a second one |
| `bad-request` for a `person` that does not fit, and the connection that stays then | – | Each fault |
| The file stands in the folder of the settings file | – | The file of a connection |
| The handles of the keys that wait stand where other users read them | "each in a file of its own in the folder of the settings file, with the mode 0600" | The file of the keys that wait |
| "over the standard input alone": a file on the way; and `vault-key-presence` gets a value as an argument | "Between the host, `vault-key` and `vault-key-presence`, a value of the connection and a handle of a key SHALL go to a program that is started over its standard input alone" | What the started programs are given |
| The request is signed and holds the description and the seal, and the host gets the wrapped key | – | A press |
| A Mac of another account is connected without a word | "SHALL ask `이 Mac의 명령을 이 계정에 연결할까요? 지금 연결된 다른 계정에서는 끊겨요`" | Another person and another server; `취소` before another account; The same account again |
| A host that gives no answer to `asking-device-keys` | – | A failure of `vault-key-presence` |
| An answer with `ok` false to `asking-device-connect` | – | A host that fails at the second step |
| An asking device whose answer was lost stays and counts | "the device SHALL send `POST /api/asking-devices/<id>/end` for each asking device of the list of the server that it added, that has not ended and whose id is not the `device` of that answer" | An asking device whose answer was lost; A Mac that went to another account; Asking devices that are not of this kind; A host that says nothing of the connection |
| An end that the server did not take is not sent again | The same sentence | An end that the server did not take |
| The host gets no `asking-device-connect` for an eleventh Mac | – | An eleventh Mac |
| An empty name and one of more than 64 characters | – | A long name and none |
| A new key pair and 12 random bytes for each wrapping | – | Two wrappings of one key |
| The 32 bytes of the key of the questions as they are | – | The files and the output of a connection |
| The extension keeps the key of the questions, or `vault-key-presence` writes it into a file | "`vault-key-presence` SHALL write no file. The extension SHALL make the key from the key of the account whenever it needs it, and keep it in none of its storages" | The storages of the extension and the files of `vault-key-presence` |
| A time more than a month ago | – | Two Macs and one that ended |
| A list of the asking devices that does not fit, and none | – | A list that cannot be read |
| The question before an end says nothing of a Mac when the list could not be read | "When the list of the asking devices could not be read, it SHALL end with `<name>에서 연결한 Mac이 있으면 그 명령도 함께 끊겨요`" | A question without the list of the asking devices |
| An asking device that is gone stays in the list with a sentence of failure | "the page SHALL read the list again and show it" | An asking device that is gone; An end that did not happen |
| A Mac keeps the connection of an asking device that ended | "The device SHALL send its host `asking-device-forget`", and the requirement "The Mac forgets its connection when the extension says that it ended" | The connection that is named and another one; An end on the page of the Mac; An end elsewhere; A connection that did not end; A host that did not forget |
| The sentence on the Mac after those for a company, at another device | – | A device that a company needs and that connected a Mac, of `account-of-a-device` |
| The sentence on the Mac after those for a company, at this device | – | This device in a company, with a Mac that it connected, of `account-of-a-device` |

Asked:

- none: each behavior was a detail of the design, settled in Decisions

Dropped:

- "or keep them as entries of the person" of "A device that ends itself forgets the account": the clause points to `entries-of-a-company`, whose scenarios "A new entry, a changed one and one that was sent" and "A connection that ended" show the entries that stay.

Not searched: what the table adds, among it the requirements "The Mac forgets its connection when the extension says that it ended", "A Mac that is connected to another account is connected after a confirmation", "A device ends the asking devices that it added and that its Mac does not hold", "The page shows what the server lists after an end that was not answered with 200" and "The page has its Mac forget a connection that ended".

Ended: 2026-12-25T03:28:00Z
