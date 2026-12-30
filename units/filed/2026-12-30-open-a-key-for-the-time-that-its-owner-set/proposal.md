# Proposal

## Why

A person sets on the web of the vault how often the vault asks before a key is used: a period for the usual keys, a period or each use for the important ones, and which of the six types of keys are important. A company sets the same for its keys. The server keeps these settings, and no device follows them.

A key that the extension approves for a connected Mac opens for the minutes of a file on that Mac, at most a day, and which types are important is fixed in the programs. A person who set 30 days is asked again after 8 hours, and one who set each use has given the key to every command for 15 minutes.

After this unit the card of an approval says the time that the owner of the key set, the press gives it, and the Mac holds the key for that time.

## What Changes

- **The extension reads the settings** when the popup shows a card for keys, and again at `승인`. A key of a company follows the settings of the company, and each other key those of the person.
- **The card says the time that was set**, such as `30일 동안 열려요`, and for each use `이번 명령에만 열려요. 쓸 때마다 물어요`. `중요한 키` stands at a key by the types that its owner made important.
- **The answer says for how long each key opens**, in minutes or for each use, and the Mac takes that in the place of its own minutes, up to 10 years.
- **A key that the vault changes by itself** opens for 7 days at the most, since the replaced key ends at its service seven days after a change.
- **The question of an updated Mac says that it takes the time of the answer.** For a Mac of an earlier version the card says, and the answer gives, the minutes of the question, which that Mac keeps to.
- **A key for each use is given to the command that asked and to no other.** It is served until that command ends or the process that holds the keys is ended. Every further command asks again.
- **A setting with which the vault asks less often counts on a device after the person confirmed it there**, once, with a passkey of the vault or with the master password. Until then the device follows, of the period of the usual keys, of that of the important ones and of the types, the stricter of the old and the new. A type that is important no longer waits like this whatever the two periods are. The popup says `키 확인 설정이 바뀌었어요`, and the options page shows what would change and confirms it. A card can be answered without it.
- **A setting with which the vault asks more often counts at the next reading**, without a question. A type that becomes important is one, whatever the two periods are.
- **A device that does not reach the server** goes on with the settings that it follows, which it keeps sealed beside its connection. An earlier sealed copy of the same device that is put back counts. Where it keeps none, 8 hours, 15 minutes and the four types hold.
- **The edit screen of a key** says in `종류대로 (중요한 키)` and `종류대로 (보통 키)` what the settings of the owner give.
- **A process of an earlier version** that holds keys on a Mac is ended when it does not take the time of an approved key, with the line that a run writes for an update today.

What this unit does not build:

- A Mac that follows the settings when it asks its own fingerprint or takes a code. It goes on with `keyMinutes`, `askedMinutes` and the four fixed types. A later unit does that.
- The settings in the app for iPhone. The app shows and gives the minutes of the question as before.
- A setting for the minutes of a login, for the keys that a program adds, and for a Mac without a server.
- A change of the settings in the extension. The web alone changes them.
- A closing of keys that are open. A key keeps its end when a setting becomes stricter.

## Capabilities

### New Capabilities

- `settings-of-the-keys`: how a device reads the settings, which it follows for which key, what it keeps of them, and how a person confirms one with which the vault asks less often.

### Modified Capabilities

- `approvals-in-the-extension`: the card and the answer take the time and the importance of a key from the settings, the answer gets the field `opensFor`, a Mac of an earlier version gets the minutes of its question, and a press sends nothing when a setting changed what the card shows. The card of a login says itself how it tells its minutes.
- `runs-that-ask-another-device`: the question gets the field `takesOpensFor`, a run takes the time of the answer, a key for each use, what serves it and for how long, and when a process of an earlier version is ended.
- `keys-for-commands`: the minutes that the process takes and the keys that go with one request for an address, whose word says which types are important, and the words `종류대로 (…)`.
- `account-of-a-device`: the extension asks the server for the settings too.
- `approvals-on-a-phone`: the text and its scenarios alone, which say what holds for the app where it pointed to requirements that change here.

## Impact

- `extension/`: the request in the module of the server, the settings with their form, their comparison and their kept copy, `src/approvals.ts`, `src/contents-of-a-card.ts`, `src/messages-of-the-approvals.ts`, `src/keys-for-an-approval.ts`, `src/words-of-an-approval.ts`, `src/kinds-of-numbers.ts`, the names that go with the connection in `src/connection.ts`, the popup with its edit screen, and a card on the options page.
- `crates/vault-key`: `takesOpensFor` in `question.rs`, `opensFor` in `keys_of_a_device.rs` and `asking.rs`, the bounds of a key of a device, the keys that go with one request in `protocol.rs`, `client.rs`, `desk.rs`, `choosing.rs` and `agent.rs`, and the state that names a run with such keys.
- `ios/`: no source changes. Tests hold the app to what it does today.
- `docs/requests-of-the-server.md` gets `GET /api/key-confirmation`. `docs/decisions.md` gets the decisions, and its entry on a key that a device gave no longer says that the minutes are those of the question.
- `README.md` and `extension/README.md`: where the time of an approved key comes from, each use, the confirmation on each device, that a restart of the Mac asks again, that `keyMinutes` and `askedMinutes` do not count for a key that an updated extension gives, that a Mac holds an old value until its time ends or `vault key lock`, and that a Mac is to be updated before a person relies on a setting. The section of `extension/README.md` on the automatic change says why such a key opens for 7 days at the most.
- The server has to answer `GET /api/key-confirmation`. With one that does not, the starting settings hold.
- No format of the file of the vault, no permission of the extension and no dependency changes.
