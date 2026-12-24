# Proposal

## Why

The vault holds three faults. The first two came over from its earlier program in Go, and the third is one of the extension.

- `vault init`, `vault recover` and `vault recovery-key` show a new recovery key on the alternate screen of the terminal. When another program ends the command there with SIGINT, SIGTERM or SIGHUP, the terminal stays on that screen, and the key stays on it for whoever looks at the terminal next. The key opens the vault without the master password.
- `vault add` with the name of an entry asks whether to change it, and takes Enter for the values that are to stay. When another device or the extension takes the entry out before the last answer, the command adds a new login with an empty email and an empty password and says `수정했습니다`. With `--key` it adds a key without the level that the old one had, so that a key that asked for each use comes back as one that does not ask.
- The extension never changes the password of a login that belongs to a shop of a customer, which it knows by words that the build gives it. It looks for them in the address and in the user name alone. A login whose name or note holds the word, and whose address is the one that all shops of a service share, has its password changed when a recipe serves that address.

## What Changes

- A command that is ended by one of the three signals while a new recovery key is on the alternate screen clears that screen and goes back to the one before, as it does at Ctrl-C.
- `vault add` that was to change an entry which is gone by then says `그 사이 "Mail" 항목이 없어졌습니다. 다시 실행하세요.`, ends with 1 and leaves the file as it is, for a login and for a key.
- A login whose name or note holds one of the words of the shops of customers is treated as one whose address or user name holds it: the edit screen shows no choice `비밀번호 자동 변경`, and no change begins.
- Not in this change: the screen on which `vault-key-code enroll` shows its secret, and what `vault rm` says when the entry is gone already.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `commands-of-the-vault`: the requirement on the screen of a new recovery key names the signals, and the requirement on the file as it is then names an entry that went.
- `passwords-that-the-vault-changes`: the requirement on the shops of customers names the name and the note of a login.

## Impact

- `vault/src/on_the_terminal.rs`, `vault/src/terminal.rs`, `vault/src/commands/adding.rs`, `vault/src/commands/adding_a_key.rs`, `vault/src/commands/refusal.rs` and `extension/src/recipes.ts`, with their tests.
- A login with a word of a shop in its name or its note, for which a person had turned the change on, is changed no more, and its edit screen shows the choice no more. The repository holds no recipe for a real service, so that no such login is changed today.
