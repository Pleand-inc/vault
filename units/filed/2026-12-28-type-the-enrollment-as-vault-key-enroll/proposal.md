# Proposal

## Why

The commands of the keys are typed as `vault key <act>`, and `vault-key` is the part behind them. One command that a person types is still a word of `vault-key`: the enrollment of this computer, after which the keys open with the presence of a person.

```zsh
vault-key enroll
```

A person who has learned that the keys are `vault key` meets a second program for this one act, and the messages that send them to it name that second program.

## What Changes

- **`vault key enroll`.** The enrollment is the ninth command of `vault key`. `vault` hands it to `vault-key part enroll` and gives it its place, as it does for the eight others, so the terminal that asks for the master password or the recovery key is the one that `vault` was started in.
- **The old word ends.** `vault-key enroll` does no work: it asks nothing on the terminal, ends with 2 and writes the one line `vault-key enroll 는 vault key enroll 로 바뀌었습니다`.
- **The help.** `vault help` and the help of the group `key` have the line of `vault key enroll`. The help of `vault-key` has no form of its own left: it says that the keys are typed as `vault key`.
- **Messages and the README** that send a person to the enrollment name `vault key enroll`.

What this unit does not build:

- A change of what the enrollment reads, asks, writes or ends with.
- `vault otp enroll`, which enrolls this computer for the codes of an authenticator app, keeps its word and its work.
- `vault-key asking-device` and `vault-key login ask`, which `vault` starts for the extension, keep their words.

## Capabilities

### New Capabilities

none

### Modified Capabilities

- `keys-for-commands`: the enrollment is typed as `vault key enroll`; `vault key` and `vault-key part` have nine acts; the old word ends with the line of the new command; the help of `vault-key` has no form of its own.
- `passkey-of-a-vault`, `runs-that-ask-another-device`: the name of the command in their requirements.
- `commands-of-the-vault`: the help of `vault` has the line of `key enroll`.

## Impact

- `vault/src/`: the act `enroll` of the group `key`, and the help.
- `vault-key/src/`: `enroll` behind `part`, the line of the old word, the help, and two messages.
- The tests of the two crates that start the enrollment, and the fixture of the help of `vault`.
- `README.md` and `docs/decisions.md`, which name the command.
- A person who types `vault-key enroll` gets the line of the new command from the day the `vault-key` of this change is installed. No enrollment that was made changes.
