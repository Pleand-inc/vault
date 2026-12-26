# Design

## Context

Read on 2026-12-26, with `develop` at 94377d5. A decision with the mark (chosen here) is one that the agreed plan of the phone app left open.

- A connected Mac asks the devices of its person for the keys of a run and for a login for its Chrome. The Chrome extension of another computer answers. Both were run on two Macs against a deployed server.
- The server moves ciphertexts between the devices of an account, and its requests, which `docs/requests-of-the-server.md` lists, ask nothing that an iPhone cannot do. Its cryptography is ECDSA and ECDH on P-256, AES-256-GCM, HKDF and HMAC with SHA-256. CryptoKit of Apple has each of them.
- There is no membership of the Apple Developer Program. Without it an app cannot get a push, and cannot be handed to people through TestFlight.
- Small apps of one file were run on 2026-12-26 in simulators of iOS 18.5 and 26.5. Their results are named below where a decision rests on one.

The unit touches the screens of a new app, its words, and the architecture, in which part knows the key of the account.

## Goals / Non-Goals

**Goals:**

- A person who is away from every computer answers a question of their Mac, from the question on the screen to the command that goes on.
- A phone that is lost or taken gives nothing without its face or its passcode, and can be shut out from a computer.
- One set of bytes, in two implementations that cannot drift apart unseen.

**Non-Goals:**

- To reach a person who does not look at the phone.
- To manage entries on a phone, or to fill sign-ins there.
- To withstand an iPhone whose system was broken.

## Decisions

### The app is a device of the account, and the server does not change

- Reason: a phone has to open the question, find the key and seal the answer. That is what a device does, and each request for it exists.
- The list of the devices on a computer shows it, and ending it there shuts it out.
- Rejected: a phone that only says yes, with the key given by another computer. Nothing would answer while every computer is locked, which is the case that this unit is for.

### The person types the key that the extension takes, and scans no code

(chosen here)

- Reason: the extension shows a one-time key of 16 characters today, and the app needs no change of it. A QR code needs one, a camera and a permission, and the simulator has no camera that the scanner of iOS takes.
- The step has the words of the extension, `연결 키` among them, because the computer that shows a one-time key says `새 기기의 연결 키 칸에 이 키를 넣어 주세요`. It takes the kept connection key too, which opens its wrapping as a one-time key does, under another name.
- A passkey is not offered. It is tied to the domain of the server, which an app may use only after its identifier is registered at Apple.
- An account without a device is not begun on the phone: its first device draws the connection key that the person has to keep, and the extension has the screens for that.

### The key of the account asks for the person, and the key for signatures does not

(chosen here)

- The key of the account is an item of the keychain with `kSecAttrAccessibleWhenPasscodeSetThisDeviceOnly` and `userPresence`. The two private keys are made in the Secure Enclave without a presence.
- Reason: a signature alone gives ciphertexts, and what opens them is the key of the account. A key for signatures with a presence would tie each request to the answer of a person, also those every 5 seconds.
- `userPresence` takes the passcode where the face does not match. Rejected: `biometryCurrentSet`, which ends the item when a face is added. A person who is away from every computer would then be shut out, and whoever knows the passcode can add a face in any case.
- In the simulator an item with `userPresence` was given without a question, and a key of the Secure Enclave with a presence could not be made. That iOS asks before it gives the item is seen on an iPhone alone. The app therefore asks with `evaluatePolicy` first, whose question the simulator shows, and hands its answer to the keychain, which checks it again on an iPhone.

### The person is asked once at an opening, and not at each `승인`

(chosen here)

- Reason: the app locks when it leaves the screen, so that each `승인` follows an answer to the question in the same stay. A question at each card would be answered by habit.
- It locks at `background` and not at `inactive`. The trial showed that the question of the iPhone itself makes the scene `inactive`, so an app that locks there would lock at its own question. The cover hides the screen while the scene is `inactive`.
- iOS asks the person once whether the app may use Face ID, before its first question.
- It locks after 5 minutes without a touch, for a phone whose screen never turns off. Rejected: no limit, because the 5 seconds between two requests go on for as long as the app is open.

### The app keeps the connection, and reads the entries at each opening

(chosen here)

- Reason: an approval needs the server in any case, so that a copy of the entries on the phone would help nothing. What is not kept is not taken from a lost phone or from a backup.
- Cost: one request for each 40 entries at each opening. An account of 400 entries takes 11.
- A press reads what changed since then, as the extension reads its vault anew.

### A connection that ended is forgotten whole

(chosen here)

- The extension keeps the key of the account when its connection ended, and connects again by a code of the mail alone. The app removes everything.
- Reason: a phone is ended from a computer because it was lost. What it holds then belongs to whoever has it.

### An installation that finds the keychain of an earlier one removes it

(chosen here)

- Reason: iOS leaves the items of the keychain when an app is deleted. Without the file of the connection such an item serves nobody.

### An answer whose reply was lost during the connection is not remembered

(chosen here)

- The extension writes a connection that waits before `POST /api/devices`. The app holds it in memory and sends the same request once more.
- Cost: an app that is closed in those seconds leaves a device in the list that nobody holds, which the person ends there, and needs a new one-time key.
- Rejected: to keep it. The person would need a new code of the mail to go on in any case, and the app would hold a key of the account for a device that it does not know.

### A press is finished after the app left the screen

(chosen here)

- Reason: a person presses `승인` and puts the phone away. The press reads the entries before it sends the answer, so that an app that stops at the lock would send nothing, and the command would wait on.
- iOS gives an app that asks for it some seconds in the background. The press takes 10 at most, and holds what it needs alone.
- The person may lock the iPhone right after the press. The key for signatures is therefore made to work after the first unlock of the iPhone, and not only while it is unlocked. What that key signs is worth nothing without the key of the account.
- A press that got no answer in 10 seconds sends nothing more. Without that rule an answer could leave after the person had pressed `거절`.

### An iPhone without a passcode is not connected

(chosen here)

- Reason: the item of the keychain exists only with a passcode, and without one whoever holds the phone holds the account.
- iOS removes the item when the passcode is taken off, so that the app has to be connected again. It then ends its old device itself, with the key for signatures, which iOS keeps. The list on a computer would else hold two devices of one name.

### The card and its words are those of the extension

- Reason: one approval stands on several devices at once. `승인`, `거절` and `이유 보내기` and every sentence of a card are the same, `이 기기의 금고` among them. The specs point to the requirements of the extension and do not write them again, and the tests of the app run their scenarios.
- New sentences are for what a phone alone meets: that the server is not reached, that nothing waits, that the requests are fetched, that the iPhone needs a passcode, and that a further approval stands below the edge of the screen. Without the first, an empty screen would say that nobody asks.
- The sentence on the server and the button for the approval below stand at the lower edge, where they move no card. A card that moves under a finger could take a press that was meant for another one.
- The sentence of a waiting run, and that of the box of a waiting login, named the Chrome extension as the only place. They say `금고가 열린 기기에서` now.

### The entries of a company come with a later unit

- Reason: a device has to be signed for a company before it reads its entries, which adds a second set of keys and bytes. Every key that exists today was put with a person.
- A card says of such a key what the popup of a computer without it says, and that another device can approve.
- Cost: of a name that the person and a company both use, the app gives the key of the person, and a computer gives none. The names lie in ciphertexts, so that the app cannot learn of the second one without the keys of the company.
- An entry that a computer moved to a company stands in the account as it was until that computer matched, and no field of it tells the move. The app gives it until then, as another computer of the person does.

### Two examples for each form of bytes, in one file

(chosen here) `test-vectors/account.json` holds an example that the extension made and one that the app made. Each side opens both in its tests.

- Reason: two implementations of one format agree until one of them changes. A test that seals and opens with the same code passes with any format.
- The folder has the name that cryptography gives such examples.

### The code without a screen is a package of its own

(chosen here)

| Part | What it knows |
| --- | --- |
| `ios/VaultCore/` | The bytes, the requests, the entries, the matching of a login to a page, and what a card is after each press. It imports Foundation and CryptoKit alone |
| `ios/Vault/` | The screens, the question of the iPhone, the keychain and the Secure Enclave. It uses `VaultCore` |
| `ios/VaultUITests/` | A run that connects the app and answers approvals, as a person does |

- Reason: a Swift package runs its tests on a Mac without a simulator, in seconds. What needs a simulator is the run through the screens.
- The name under the icon is `Vault`.
- The project of Xcode uses folders that Xcode reads by itself, so that a new file does not change the project file. Rejected: a generator of the project, because one app with two targets has no conflicts to spare.

### Asynchronous code stays on the main actor

(chosen here)

- The module of the app is isolated to the main actor by default. Each screen starts its work in the modifier `task`, which ends with the screen, and a press sets a mark before its first `await`.
- Reason: the network has no form in iOS that waits in its caller. One actor and work that ends with its screen leave no second place where a card can change.

### A server that names no domain of the mail is taken as the extension takes it

The page of the extension takes such a server, and the app does what the page does, with the same words and the same form of a mail address. The form stands a second time in `ios/VaultCore/Sources/VaultCore/StepsOfAConnection.swift`, because the app does not run the code of the extension. Rejected: a later unit. Until then the app would answer that it finds no server at an address that the extension takes, while its spec names the requirement of the extension.

### The app runs on the newest iOS alone

The lowest version is iOS 27, and each run of the app is made on the newest version that is released, which was 27.2 on 2026-12-26. Nothing is written or tried for an earlier iOS. The reason was not recorded. What follows: an iPhone that has an earlier iOS cannot install the app before it is updated.

### The identifier of the app is a placeholder

The app is built with `example.vault`. The identifier cannot be changed once an app is registered at Apple, so it is decided with the membership.

## What the unit raises of the cost of an attack, and how each is checked

| Attack | What it needs | The check |
| --- | --- | --- |
| A phone that was taken while it was locked | The face or the passcode of the person, before they end the phone from a computer | "The key of the account is given only after the question of the iPhone", "An app whose connection ended forgets it". The first is seen on an iPhone alone |
| A phone that was taken while the app was open | Hands on it within 5 minutes, without leaving the app | "The app locks when it leaves the screen", "The app locks after 5 minutes without a touch" |
| A copy of the phone from a backup | It holds no key | "The app writes no secret into a file", "A backup on another iPhone" |
| A picture of the app switcher | It holds no card | "The app covers its screen while it is not in front" |
| The server, or one who holds it, wants a key | The key of the account | "The app shows a card as the extension does", with an asking device of the server |
| A program that asks until the person presses `승인` | As at the extension: one approval of a Mac at a time, 30 in an hour, none for 10 minutes after a refusal | Tests of the server |
| A press that the person did not mean | A card that comes under the finger | "A card of the app takes no press right after it appeared, changed or moved" |

What gets no dearer: a person who approves what an agent of their own Mac asks for gives it to that Mac.

## Risks

- [The app cannot be handed to people until there is a membership of Apple] → it is built and tried in the simulator, so that only the registration is left then. A free account of Apple puts it on the person's own iPhone for 7 days at a time.
- [What iOS does with the keychain on an iPhone was read and not run] → the scenarios that need an iPhone are listed as not verified in the pull request, and run on the first one.
- [The last computer of an account can be ended while a phone is connected, and the extension warns only at the last device] → the kept connection key connects a new computer. The app gets `다른 기기 연결하기` with a later unit.
- [The newest iOS moves] → the job of CI names no version of Xcode or of iOS. It takes those of the image of GitHub, and prints the version of iOS on which the app passed. Until GitHub changes the image, the app is tried on the version before the newest.
- [A run in a simulator adds minutes to CI] → it is a job of its own beside the others, and boots the simulator while it builds.
- [The runner of GitHub is slow while a new simulator starts, and iOS ends a question of Face ID whose screen does not come up within 5 seconds] → the test presses `열기` again, as a person does.

## Verification

- The tests of `VaultCore` on a Mac: the bytes, the examples, the requests against a stand-in, and each state of a card.
- One run through the screens in the simulator, against the stand-in of the server that the tests of the extension have, with the code that stands in for the asking Mac as the one that opens the answers.
- After the merge, and once a person agrees to it by name, one run by hand with the app in a simulator, a deployed server and a connected Mac: a run and a login, from the question to the command that goes on. It connects a device to a real account, reads a code of its mail and makes keys in the Secure Enclave of that Mac, which no test of this unit does. Until then the pull request lists it as not verified.
- On an iPhone, once the app can be put on one: "The key of the account is given only after the question of the iPhone", "The app asks for a passcode of the iPhone first", "The app opens with the question of the iPhone", "A press is finished after the app left the screen", "An app that was installed again starts without a connection".

## Scenario review

36 requirements and 79 scenarios were searched. The run returned 122 clauses, 60 of them shown by no scenario or in part, and 22 behaviors.

"The app writes no secret into a file" was searched again after the mail domain of the server was taken out of what the app keeps: 5 clauses, 4 of them shown in part, and 2 behaviors.

"The app knows the entries of the person alone" was searched again after the sentence on the field `movedTo` was taken out of it: 3 clauses, 2 of them shown in part, and no behavior.

"The app takes a code of the mail as the extension does" was searched again after the server without a mail domain was added to it: 16 clauses, 1 of them shown in part, and 2 behaviors.

Ended: 2026-12-25T22:00:13Z

Ended: 2026-12-25T22:54:06Z

Ended: 2026-12-26T01:22:44Z

Ended: 2026-12-26T03:34:48Z

Cut:

- "A card of the app takes one press at a time" was split into "A press on a card of the app waits for its answer" and the requirement on a card that just appeared, and "A server that does not answer" and "A button that takes the place of another one" were written, because the wait for an answer and the first second of a card are two behaviors.
- "The app tells what became of a press" was split, because the words after an answer and the bytes of a second press are two behaviors.
- "The app locks when it leaves the screen" was split, and "The app locks after 5 minutes without a touch" is a requirement of its own.
- "An app that was installed again starts without a connection" was split, and "An app whose key is gone asks to be connected again" is a requirement of its own.
- While the search ran, and told to the run: "A one-time key opens the key of the account on the app" was rewritten as "The app opens the key of the account with the key that the person types", "The app says how to get a one-time key when the account has nothing that a typed key opens" was written, and "The app shows the server before it asks for the mail" points to the extension.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| The clauses that say of the app what the extension does | | The requirements name the requirements of the extension, and a scenario "The scenarios of the extension" runs theirs with the app |
| The ticket and the code in memory alone; no private key, no value and no title in a file; the connection left out of a backup; no cookie and no kept answer | | "An app that iOS ended", "The folder of the app and the log after an approval", "The file of the connection", "An answer of the server that may be kept" |
| The key pairs in the Secure Enclave; 503 at the adding of the device | | "The private keys", "An answer that was lost" |
| The reason of the question; nothing of an approval while the app is locked; its own question does not lock it; what a lock lets go | | "A face that matches", "A person who cancels", "Its own question", "What the app holds while it is locked" |
| The cover without an animation; `다시 연결`; the order at a new installation; the connection stays when the keychain fails | | "The first picture", "`다시 연결`", "An app that was deleted", "A keychain that fails" |
| The size of the text, 44 points, a message that is read | | "The largest text", "The smallest control", "A message" |
| An entry that opens to no entry; no request that changes one; a request that failed alone; entries that cannot be read at a press; `거절` without a reading | | "An entry that does not open", "The requests of many openings", "One request of the three", "Entries that cannot be read", "A question that the person did not expect" |
| No control that copies a value; nothing on the clipboard; each form of the examples, and where they come from | | "Every screen", "The forms", "A change on one side", "Where the examples come from" |
| The app forgets its step while the person reads the mail on the same iPhone | "it SHALL keep its step, what the person typed and its ticket in memory" | "The code is read on the same iPhone" |
| A server that is away counts as a wrong one-time key | "The app tells a request of the connection that failed as the extension does" | "A server that is away at the step of the connection key" |
| The sentence on a missing computer has no way on | "`다시 확인` SHALL send `GET /api/keys` again" | "A computer that was connected meanwhile" |
| An iPhone without a passcode is added and holds no key | "SHALL send none when the keychain did not take the item", "The app asks for a passcode of the iPhone first" | "A keychain that does not take the item", "An iPhone that never had a passcode" |
| Nothing is asked after the first connection | "When the app was just connected" | "The first opening" |
| A name, a mail address or an identifier in the log of iOS | "the app SHALL write no line to the log of iOS" | "The folder of the app and the log after an approval" |
| An opened entry in the keychain | "The keychain SHALL hold the two private keys and the key of the account of the app alone" | "The keychain after an approval" |
| A setting, a note, an environment and a reason in a file; a second file of the app; a cookie that is kept and not sent | | "The folder of the app and the log after an approval", "The file of the connection", "An answer of the server that may be kept" |
| The app keeps the screen lit | "SHALL leave the time after which iOS turns the screen off as the person set it" | "An iPhone that turns its screen off" |
| `승인` before a lock sends nothing | "A press is finished after the app left the screen" | "A person who presses and leaves" |
| Two devices of one name after a key that was gone | "SHALL send `POST /api/devices/<id>/end` for itself" | "A key that is gone" |
| Nothing says which login is picked | "a login that is picked SHALL be told as picked" | "Names" |
| A card that says that a key is missing before the entries were read | "Until the entries were read after an opening, the app SHALL show no card" | "Entries that take long" |
| The button `명령 연결 끊기` | "The card SHALL have no button `명령 연결 끊기`" | "A run", "A login" |
| Entries that failed are not read again | "It SHALL send the request that failed again" | "An opening without a network", "One request of the three" |
| A user name that changed is sent unseen; the card is silent when the entries cannot be read | "A press rests on the account as it stands at the press" | "A user name that changed while the card stood", "Entries that cannot be read" |
| An answer that leaves after 10 seconds | "A press that has no answer after 10 seconds SHALL send nothing more" | "Entries that come after the press was given up" |
| A card that moves under a finger | "at the lower edge of the screen, where it moves no card", "after a card moved without a touch of the person" | "A tunnel", "A card that moved" |
| A login that a company alone has, and one that a company has too | | "A login of a company", "A site for which a company has a login too" |
| An approval below the edge of the screen | "The app tells of an approval below the edge of the screen" | "A screen full of cards that ended" |
| The 401 to a ticket at each request that carries one | | "A ticket that ended" |
| The app sends the ticket of one server to another one | "`코드 받기` SHALL let go of a ticket that the app holds, so that a ticket goes to no server but the one that gave it" | "A ticket and another server" |
| A code with a space beside it is refused as a wrong one | "The app SHALL leave out the spaces around a typed code" | "A code with spaces around it" |

Asked:

- none. Each behavior is a detail that the design settles, and no one of them splits the architecture.

Dropped:

- `서버 주소 바꾸기` that does nothing: the requirement of the extension with that name, to which the app now points, says what it does.
- A device in the list that nobody can use, after the app ended before the answer: "An app that got no answer 200 or 201 SHALL hold no connection, also when it ended before the answer came" allows it, and the person ends it on a computer.
- A login that a computer moved to a company and that the account still holds: the review had added a scenario on the field `movedTo`, and it was taken out, because a device sends that field to no server.
- A connection that cannot be ended on the iPhone: the proposal says that it is not in this unit.
- A key of the person that is given although a company has one of the same name: "a held one SHALL count as the only one, also when a company has one of the same name" allows it.

Not searched: the sentences and the scenarios that this review added.
