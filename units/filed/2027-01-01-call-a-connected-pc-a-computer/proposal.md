# Proposal

## Why

The commands of a Linux under WSL can be connected to an account, and the page of the account then lists that PC under `명령을 연결한 Mac`, offers `이 Mac의 명령 연결하기` in Chrome on Windows, and says `이 Mac의 명령을 연결했어요`. The commands in that Linux say `이 Mac의 명령 연결이 끊겼습니다`. Each of these texts is untrue there.

## What Changes

- **The extension calls a computer whose commands are connected `컴퓨터`**, in the list, in the buttons, in the questions and in the messages. On a Mac it says the same word.
- **`vault` calls the computer it runs on `컴퓨터`** in its help, its lines and its messages, on each system.
- **`Mac` stays where a text is true of a Mac alone**: `Mac 비밀번호` beside Touch ID, the Secure Enclave, and the sections of `README.md` on being away from a Mac.
- **`README.md` and `extension/README.md` use the same word**, and the second says that the button also stands in Chrome on Windows when `vault` is installed in WSL.
- **`README.md` says how `vault` is installed in WSL**, which keys work there, and that `vault key enroll` does not.

What this unit does not build:

- Other names in the code, in the names of its files and in the English text of the specs. `Mac` there is the word of the code for a connected computer.
- The line of the record on the web of the vault, `<time>에 명령을 연결한 컴퓨터`. Another repository holds it, and it has the word already.

## Capabilities

### New Capabilities

- none

### Modified Capabilities

- `connection-of-the-commands`, `account-of-a-device`, `approvals-in-the-extension`, `approvals-on-a-phone`, `keys-allowed-to-a-computer`, `logins-that-ask-another-device` and `runs-that-ask-another-device`: the word in the texts that they quote.

## Impact

- `extension/src/account-words.ts`, `words-of-an-approval.ts` and `words-of-an-asking.ts`, `ios/VaultCore/Sources/VaultCore/WordsOfACard.swift`, and the texts of `crates/vault-key/src` and `crates/vault/src`.
- No change of a request, of a file, of a message between the extension and the host, or of what a command does.
