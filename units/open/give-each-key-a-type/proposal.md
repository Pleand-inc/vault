# Proposal

## Why

The vault asks a person again for each asked key, and which keys are asked keys is said key by key: `--asked` and `--open` of `vault key add --vault`, and `asked` for a new key of `production`. Nothing says what a key can do. A key that can change servers and a key that reads a page of the team look the same in the list, and a person who wants to be asked for every key that reaches customers has to find each of them.

The extension shows neither whether a key is asked for nor a way to change it. A person has to type the command with the value of the key again.

This unit gives a key a type, which says what the key can do and whether it is important. An important key is an asked key. The type is also what a later unit needs to let a person set, for a whole type, whether its keys are important.

## What Changes

- **A key gets a type.** The six are `서비스 관리`, `발송과 쇼핑몰`, `고객 데이터`, `서버 비밀값`, `사용료` and `팀 내부`. The first four are important, the last two are not. A key has one type or none.
- **The type decides whether the vault asks.** A key of an important type is asked for at its use when its environment is `production` or it has none. A key of another environment, such as `staging`, is not asked for because of its type.
- **One key can differ from its type.** A person chooses for one key `중요한 키` or `보통 키`, and that choice comes before everything else.
- **Nothing changes for a key without the two.** A key that is asked for today stays so until a person chooses otherwise, also when it gets a type.
- **The edit screen of a key in the extension** gets the lists `종류` and `쓸 때 확인`. The second holds `종류대로`, `중요한 키` and `보통 키`. The first of them says what the type gives this key, as `종류대로 (중요한 키)` or `종류대로 (보통 키)`, and follows another choice of `종류` before a save. No value of a key has to be typed for a change of them.
- **`vault key add --vault` takes `--type <word>`.** `--type none` takes the type of a key away. `--asked` is the choice `중요한 키` and `--open` the choice `보통 키`. A new key of `production` that gets a type and neither of the two is asked for by its type alone, and one without a type is asked for as today. A type for a maker is refused. `vault key list --vault` shows the type of a key that has one.
- **A key that is asked for is called `중요한 키`** on the card of an approval in the extension, and in the list, the messages and the help of the commands, in the place of `쓸 때마다 묻는 키` and `쓸 때마다 물음`.
- **The commands of a Mac and the extension that answers a Mac decide alike.** A type and a choice go along when a key is sent to another device or matched with the account.
- **`README.md`** says what a type is and how it decides.

What this unit does not build:

- A setting of which types are important, and of how long keys stay open. The four important types are fixed in the programs, and `keyMinutes` and `askedMinutes` stay as they are. A later unit reads such settings from a server.
- A page of settings in the extension.
- A type for a key that a program adds with `vault key add` without `--vault`. Such a key asks no person, as today.
- A guess of the type from the name or the address of a key.
- A use of the type for a maker, the key with which the vault makes other keys. No command gets it, so nothing is asked for.
- The rule in the app for iPhone. The app goes on deciding by the `level` alone, and is brought to the rule in a later unit.

## Capabilities

### New Capabilities

- none

### Modified Capabilities

- `keys-for-commands`: the fields `type` and `confirmation` of a key, which key is an asked key, the options and the messages of `vault key add --vault`, the list, the edit screen of a key, what is kept when the file is written and when a key is sent, and one file of cases for the programs that decide.
- `commands-of-the-vault`: `--type` and its words in the help, its two forms, and its refusal at a login.
- `approvals-in-the-extension`: the card and the answer of a device follow the type and the choice of a key, and the card calls an asked key `중요한 키`.
- `approvals-on-a-phone`: the text alone, which says what holds today where it pointed to requirements of `approvals-in-the-extension` that change here.

## Impact

- `crates/vault-file`: the two fields of an entry, the six types and the rule. `crates/vault-key`: the reading of a key at the opening, and the words of `state.rs`, `protocol.rs` and `command.rs` for an asked key. `crates/vault`: `--type`, the messages, the list and the help.
- `extension/`: the rule beside `src/keys-for-an-approval.ts`, the word of the card in `src/words-of-an-approval.ts`, the two lists of the edit screen with their words, the saving of an entry, and the fields of `src/share.ts`.
- `test-vectors/asked-keys.json`: the cases that the tests of the crates and of the extension read.
- `README.md`, `extension/README.md` and `docs/decisions.md`. `README.md` also says that a change of the type or of the choice in the extension counts on a Mac from the next opening of its keys on, and that `vault key lock` makes it count at once.
- The file of the vault keeps its format. A program from before this unit leaves both fields as they are and does not read them: it asks for a key with `중요한 키`, and does not ask for a key that only its type makes important. The programs of a person are to be updated on each device before a person relies on a type.
- No server, no permission of the extension and no dependency changes.
