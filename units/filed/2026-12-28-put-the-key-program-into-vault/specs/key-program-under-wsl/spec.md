## Purpose

`vault` in a Linux under WSL keeps the keys that a program adds under a key of the TPM of the computer: what the helper of Windows, `vault-key-presence/main.ps1`, keeps and answers, when it refuses, how `scripts/install-in-wsl.sh` installs `vault` and the helper, and where the tests of the helper run. The spec `keys-that-a-program-adds` states what `vault` does with the helper, and holds for this helper as for the one of the Mac.

## RENAMED Requirements

- FROM: `### Requirement: `scripts/install-in-wsl.sh` installs `vault`, `vault-key` and the helper without an administrator`
- TO: `### Requirement: `scripts/install-in-wsl.sh` installs `vault` and the helper without an administrator`

## ADDED Requirements

### Requirement: `scripts/install-in-wsl.sh` takes away the file `vault-key` of an earlier install

After `scripts/install-in-wsl.sh` put `vault` and `vault-key-presence` in place, it SHALL delete a file or a link `vault-key` in the folder that it installs them into. It SHALL delete no such file in another folder, and end no process. When it ends before that, the file `vault-key` SHALL be as it was.

#### Scenario: An install over an earlier one

- **WHEN** another folder of the `PATH` holds a program `vault-key`, and the script runs where the folder of the programs holds a `vault-key` of an earlier install, and in another run a link of that name to the program of the other folder
- **THEN** each time it ends with 0, the folder of the programs holds `vault` and `vault-key-presence` and neither a file nor a link `vault-key`, and the program of the other folder is as it was

#### Scenario: A process of the earlier install

- **WHEN** a process that was started from the `vault-key` of the folder of the programs goes on, and the script runs
- **THEN** the script ends with 0, that folder holds no `vault-key`, and the process still goes on

#### Scenario: An install that fails

- **WHEN** the folder of the programs holds the `vault-key` and the `vault` of an earlier install, and in one run `cargo` ends with 101 and in another the folder that `%LOCALAPPDATA%` names may not be written to
- **THEN** each time the script ends with a status other than 0, and both files are as they were

## MODIFIED Requirements

### Requirement: The helper opens what was sealed to its key

The helper, started with the act `open`, SHALL read one JSON object from its standard input with `key`, `publicKeyOfThePeer`, `salt`, `info`, `sealed` and `associatedData`, each in base64. It SHALL let the named key agree with the key of the peer, derive 32 bytes from what they agree on with HKDF and SHA-256, the salt and the info, and open `sealed` with AES-256-GCM: its first 12 bytes are the nonce, its last 16 the tag, and `associatedData` is authenticated. It SHALL write `{"opened": …}` with the text in base64 and end with 0. For a ciphertext that does not open it SHALL end with 4 and write no answer.

#### Scenario: A text that was sealed to the key

- **WHEN** a text is sealed to the public key of a key that the helper made, as `vault key add` seals an added key, and the helper gets a request with the six fields in base64
- **THEN** it ends with 0, and the field `opened` of its answer is that text in base64

#### Scenario: The parts of the derivation

- **WHEN** what the key agrees on with a software key is compared with what the software key derives, the key of a ciphertext is derived from the input of test case 1 of RFC 5869, and the ciphertext of a test case of the specification of GCM with a key of 256 bits and authenticated data is opened
- **THEN** the two sides agree on the same value, the derived key is the one of the RFC, and the opened text is the one of the specification

#### Scenario: A ciphertext that does not open

- **WHEN** the helper is asked to open with other authenticated data, with one byte of the ciphertext changed, with a ciphertext shorter than a nonce and a tag, and with another key of `encryption` that it made
- **THEN** it ends with 4 each time and writes no answer

### Requirement: `scripts/install-in-wsl.sh` installs `vault` and the helper without an administrator

`scripts/install-in-wsl.sh`, run in a Linux under WSL from a checkout, SHALL build `vault` with `cargo build --release --locked --package vault` and put it into `~/.local/bin`, or into the folder that `VAULT_KEY_BIN_DIR` names. It SHALL copy `vault-key-presence/main.ps1` to `vault\vault-key-presence.ps1` in the folder that `%LOCALAPPDATA%` names on Windows. It SHALL write beside `vault` the program `vault-key-presence`, which starts `System32\WindowsPowerShell\v1.0\powershell.exe` of the folder that `%SystemRoot%` names with the copied helper, gives it the act and the standard input, and ends with its status. It SHALL say when the folder of the programs is not on the `PATH`. It SHALL say, with the path of that file, when the `vault` that the `PATH` gives first is another file than the one it installed. It SHALL put its files in the place of files of those names that are there. When that PowerShell is not there, it SHALL end with 1 and build and install nothing. When the build fails, it SHALL end with the status of the build and install nothing. It SHALL NOT ask for an administrator: when it may not write to the folder of the programs or to that of the copied helper, it ends with a status other than 0 and leaves the files of both as they were. The script and the programs that it starts SHALL read nothing of the standard input of the script.

#### Scenario: The files of an install

- **WHEN** the script runs in a checkout with a `cargo` that builds, on a computer whose `%LOCALAPPDATA%` names a folder with a space and a quote in its name
- **THEN** it ends with 0, `cargo` was asked for `build --release --locked --package vault`, `~/.local/bin/vault` is the built program with the mode 755, `~/.local/bin` holds no `vault-key`, `vault/vault-key-presence.ps1` of that folder is `vault-key-presence/main.ps1`, and the output says that the folder is not on the `PATH`

#### Scenario: The installed helper

- **WHEN** the installed `vault-key-presence` is started with `open` and an input, and another `powershell.exe` is on the `PATH`
- **THEN** the PowerShell of the folder that `%SystemRoot%` names gets `-NoLogo -NoProfile -NonInteractive -ExecutionPolicy Bypass -File`, the Windows path of the copied helper and `open`, it gets the input, the program ends with the status of that PowerShell, and the one on the `PATH` is not started

#### Scenario: A named folder on the `PATH`

- **WHEN** `VAULT_KEY_BIN_DIR` names a folder of the `PATH`
- **THEN** `vault` and `vault-key-presence` are in that folder, nothing is under `~/.local`, and the output does not speak of the `PATH`

#### Scenario: Files of those names that are there

- **WHEN** `VAULT_KEY_BIN_DIR` names a folder that holds files named `vault` and `vault-key-presence` of another content, and the folder that `%LOCALAPPDATA%` names holds a `vault\vault-key-presence.ps1` of another content
- **THEN** the script ends with 0, the first two files are the built program and the program that the script writes, and the third is `vault-key-presence/main.ps1`

#### Scenario: Another `vault` earlier on the `PATH`

- **WHEN** `VAULT_KEY_BIN_DIR` names a folder of the `PATH`, and a folder earlier on the `PATH` holds a program `vault`
- **THEN** the script installs, ends with 0, and its output names the path of that other program and says that the `PATH` gives it first

#### Scenario: A request for an administrator of Windows

- **WHEN** the folder that `%LOCALAPPDATA%` names is there and the person may not write to it
- **THEN** the script starts no `powershell.exe` and no `cmd.exe` with a word that asks Windows for an administrator, such as `-Verb RunAs` or `runas`

#### Scenario: No PowerShell

- **WHEN** no `powershell.exe` is at its place under the folder that `%SystemRoot%` names
- **THEN** the script ends with 1 and says so, `cargo` was not asked, and neither folder was made

#### Scenario: A build that fails

- **WHEN** `cargo` ends with 101, and `target/release/vault` of an earlier build is there
- **THEN** the script ends with 101, does not say that it installed, and neither folder was made

#### Scenario: A folder that the person may not write

- **WHEN** a `sudo` is on the `PATH`, the folder that `%LOCALAPPDATA%` names holds the copied helper of an earlier install, and `VAULT_KEY_BIN_DIR` names a folder that cannot be made, and in another run the folder of the programs of that install, to which the person may not write
- **THEN** each time the script ends with a status other than 0, does not say that it installed, `sudo` was not started, and the copied helper and the files of that folder of the programs are as they were

#### Scenario: A shell that reads its commands from its standard input

- **WHEN** a shell reads from its standard input a command that starts the script and a command after it, and `cmd.exe`, `wslpath` and `cargo` each read their standard input to the end
- **THEN** the script installs and says so, and the shell runs the command after it and ends with 0

#### Scenario: A folder of Windows that cannot be written

- **WHEN** the folder that `%LOCALAPPDATA%` names is there and the person may not write to it
- **THEN** the script ends with a status other than 0, does not say that it installed, and neither the helper nor `vault` is installed

### Requirement: A program adds a key and uses it in a Linux under WSL

With `vault` and the helper installed by `scripts/install-in-wsl.sh` on a computer with Windows 11 and a TPM, `vault key add` SHALL add a key and a run of that key SHALL give it to its command, with no person, as the spec `keys-that-a-program-adds` states for a Mac.

#### Scenario: An add and a run on a computer with a TPM

- **WHEN** on such a computer, with the screen open and from a session over ssh with nobody acting at the computer, a key of the scheme `variable` and a key of the scheme `x-api-key` are added, and a command is run with each
- **THEN** each command ends with 0, the first command got the value that was added, the second got an address and a token in place of the value, and the file of the added keys does not hold a value in the clear
