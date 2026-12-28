# Proposal

## Why

`vault key <act>` is typed at `vault`, and the work is done by a second program, `vault-key`, that has to lie beside it. That one asks for the presence of a person through a third, `vault-key-presence`, that has to lie there too. A release and `vault update` carry `vault` and the extension alone. Two things follow:

- On a Mac that was installed from a release, `vault key` does nothing: each act ends with the line that `vault-key` is not installed.
- After `vault update` on a computer that was installed from a checkout, `vault` is of the new version and the two others of the old one. The three then have to understand each other's words.

The same program lies in the code folder a second time, for `vault-key-code`, and the two copies have to be equal.

## What Changes

- **The commands of the keys run in `vault`.** `vault key add`, `list`, `remove`, `run`, `stand`, `record`, `state`, `lock` and `enroll` are done by the process that was typed. It starts no `vault-key` for them.
- **On macOS the helper is in `vault` too.** The helper makes and uses the keys of the Secure Enclave and has macOS ask for the presence of a person. It is written in Swift, and until now it was the file `vault-key-presence` beside `vault`. The build of `vault` compiles it for the kind of Mac that it builds for and links it into the one file. No such file is built, installed or started on a Mac.
- **A Mac that gets `vault` has all of `vault key`.** One that is installed from a release, or updated with `vault update`, runs each act and can connect its commands at once, with no second install.
- **`vault` starts its own file for its parts.** The process that holds the keys, what the host of Chrome asks for the connection of the commands and for a login, and on macOS each act of the helper are the file of `vault` with a first word `part`, which no help and no message names.
- **`vault-key-code` starts its own file for the user.** A right code closes the keys and starts the process that holds them with `vault-key-code part lock` and `vault-key-code part hold`, as the enrolled user. The code folder holds one program.
- **No file `vault-key`.** None is built, installed or started. `scripts/install.sh` and `scripts/install-in-wsl.sh` delete the one of an earlier install, after the new programs are in place. `scripts/install.sh` deletes the `vault-key-presence` of an earlier install in the same way.
- **`vault` is signed as `vault-key` was**, with an ad hoc signature and the hardened runtime, because the process that holds the keys now runs from its file.
- **The window that asks for a presence names `vault`.** Until now macOS named `vault-key-presence` in it.
- **On Linux the helper stays a file.** Under WSL it is the script `vault-key-presence` beside `vault`, which starts the PowerShell of Windows. Without it each of the nine acts ends with 1, before it reads or asks anything, and names the script that installs it: `vault-key-presence 가 설치되어 있지 않습니다. vault 저장소의 scripts/install-in-wsl.sh 로 설치하세요`. Until now this was so for a missing `vault-key`. `add`, `list` and `remove` with `--vault` go on without it.
- **`vault` for macOS is built for macOS 11 and later**, for Apple silicon and Intel alike.
- **The lines that a person reads name `vault`.** 15 lines of the programs, of the host and of the extension named `vault-key` as a program, and none does after this unit. The design lists each, before and after.
- **What was there for the second program ends**: `vault-key part <act>`, the lines of the old words `vault-key add` to `vault-key enroll`, and the help of `vault-key`.

What this unit leaves out: `vault-key-code` stays a program that `scripts/install.sh` installs on a Mac that opens its keys by a code. A later unit of its own changes how a code is checked.

What stays as it is:

- What a person types, and the statuses of `vault key` and of `vault otp`, a misuse of `vault key` that ends with 2 among them.
- The files that the keys, the record, the settings and the connection are kept in, with their names `vault-key.json`, `vault-key-record.jsonl` and the others, and the socket of the process that holds the keys.
- The eight requests that this process answers, and the names of the purposes in the cryptography. A key that was added and an enrollment stay good, by a presence and by a code.
- What the helper does at each act, with its JSON and its statuses.
- `vault-key-code` as a file of its own, and the rule of `sudo`, which allows `open` with six digits alone.
- Which files a release ships, and what `vault update` takes.
- Windows: `add`, `list` and `remove` with `--vault` work there, and each other act names WSL.

## Capabilities

### New Capabilities

none

### Modified Capabilities

90 requirements are modified, 18 of them with a new name, 12 are added and 3 are removed. Six specs get a new Purpose.

| Spec | Modified | Renamed | Added | Removed | Purpose |
| --- | --- | --- | --- | --- | --- |
| `keys-for-commands` | 29 | 9 | 7 | 3 | new |
| `logins-that-ask-another-device` | 17 | 2 | | | new |
| `connection-of-the-commands` | 10 | | | | new |
| `runs-that-ask-another-device` | 9 | 2 | | | |
| `keys-that-a-program-adds` | 4 | | | | |
| `key-program-under-wsl` | 3 | 1 | 1 | | new |
| `keys-by-a-code` | 3 | | 1 | | |
| `commands-of-the-vault` | 3 | | | | |
| `entries-of-a-company` | 3 | 2 | | | |
| `approvals-in-the-extension` | 2 | | | | |
| `checks-of-the-extension` | 2 | 1 | 2 | | |
| `passwords-that-the-vault-changes` | 2 | | | | |
| `keys-that-the-vault-changes` | 1 | | | | |
| `passkey-of-a-vault` | 1 | 1 | | | |
| `passkeys-of-services` | 1 | | | | |
| `file-of-the-vault` | | | | | new |
| `install-of-the-vault` | | | 1 | | new |

Most of the modified requirements only name the program that does the work. These change what is built:

- `keys-for-commands`: the act in the process of `vault`, the words by which `vault` starts itself, the acts of the helper and its place in the build of `vault`, the line of Linux for a missing `vault-key-presence`, the program that the prompt of macOS names, the install, the removal of the old files, a process of an earlier install, `vault-key-code part hold`, and the lines on an update, on a process that does not end and on a request to a proxy.
- `keys-by-a-code`: the words by which `vault-key-code` starts itself, the files that it checks, that only `enroll`, `open` and `forget` need root, and the line when `part hold` opened no keys.
- `connection-of-the-commands`: each Mac can be connected, and a Linux when `vault-key-presence` is beside `vault`.
- `logins-that-ask-another-device`: the host starts its own file, and the box names `vault` where a program is of an earlier version.
- `runs-that-ask-another-device`: the line for a process of an earlier version that does not end.
- `key-program-under-wsl`: the install brings one program and the helper, and deletes the old file.
- `checks-of-the-extension`: where the tests that start `vault` for a key stand, how they put a program in the place of the helper, and the check that no released `vault` starts such a program.
- `install-of-the-vault`: the lowest version of macOS.

## Impact

- `vault-key/` becomes a library alone. The 662 lines of `vault-key/src/main.rs` move into it and into `vault/src/`. The 18 lines by which `vault` handed over to `vault-key` go.
- `vault/` depends on the library on macOS and Linux. 24 crates come new into the program there, each with a file of its license. Windows gets none of them.
- `vault/` gets a build script, which compiles `vault-key-presence/main.swift` for macOS, and a feature `stand-ins`, with which its tests are built. A build of `vault` on a Mac, and so its tests, needs the Swift compiler.
- `vault-key-presence/main.swift` gets a function that runs before `main` of `vault` and does something for the words `part presence` alone. Neither language calls the other, so the lints of both stay as they are.
- `vault-key-code/`: the start of its own file, and one file less to check.
- Tests: 18 files with about 6,400 lines start the program `vault-key` today. What starts it moves to `vault/tests/keys`; the tests that call the library stay.
- `scripts/install.sh`, `scripts/install-in-wsl.sh`, `.github/workflows/ci.yml`, `README.md`, `extension/README.md`, `docs/decisions.md`, one text of `extension/src/`, and the tests of the extension that build or start `vault-key` or hold one of the lines. The tests of the extension that put a program in the place of the helper build `vault` with that feature.
- A script that still starts `vault-key` gets the line of the shell for a command that is not there, and no longer the line that names the new command.
- A process that holds the keys goes on over the install, and serves the new `vault`. On a Mac it finds its `vault-key-presence` no more after `scripts/install.sh`: the keys that are open are given, and a run for which it has to ask a presence, such as one of an asked key, ends with 1 until `vault key lock`.
- Two processes of the earlier install look for the file `vault-key` that the install deleted, because they run the code of that install. A standing address serves as long as the process that holds the keys goes on; when it has to start one, it says that it finds no file and tries again each 60 seconds, until another command started a process or the person starts the address again. A host that Chrome started before the install answers that nothing is installed, and an asking with `failed`, until Chrome starts the host again.
- `vault update` deletes no file. On a computer that was installed from a checkout and is then only updated, both files `vault-key`, and on a Mac the file `vault-key-presence`, stay until an install script runs again. The installer for macOS deletes none of them either. The new `vault` starts no `vault-key`, and on a Mac no `vault-key-presence`, and the `vault-key-code` of the earlier install goes on starting the one in its folder.
- No file of a person changes its form.
