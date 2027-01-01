# key-program-under-wsl

## Purpose

`vault` in a Linux under WSL keeps the keys that a program adds under a key of the TPM of the computer: what the helper of Windows, `crates/vault/presence/main.ps1`, keeps and answers, when it refuses, how `scripts/install-in-wsl.sh` installs `vault` and the helper, and where the tests of the helper run. The spec `keys-that-a-program-adds` states what `vault` does with the helper, and holds for this helper as for the one of the Mac.

## Requirements

### Requirement: The helper of Windows makes two keys in the TPM that cannot be exported

`crates/vault/presence/main.ps1`, started with the act `make-asking-keys`, SHALL make two P-256 keys in the key storage provider of the TPM, `Microsoft Platform Crypto Provider`: the key of `encryption`, which opens, and the key of `signature`, which signs. It SHALL give each a name that no earlier making gave: `vault-key-encryption-` or `vault-key-signature-` followed by 32 hexadecimal digits. It SHALL write one line of JSON with `encryption` and `signature`, each an object with `key`, the name in base64, and `publicKey`, the 65 bytes of the uncompressed public key in base64, and end with 0. The private half of a key SHALL NOT be exported.

#### Scenario: The answer

- **WHEN** the helper is asked to make the keys
- **THEN** it ends with 0, and its answer is one line of JSON whose `encryption.key` and `signature.key` are, in base64, a name `vault-key-encryption-` and a name `vault-key-signature-` with 32 hexadecimal digits each, and whose two `publicKey` are, in base64, 65 bytes with the first byte 4

#### Scenario: The use of each key

- **WHEN** a text is sealed to the public key of `encryption` and opened with that key, and a text is signed with the key of `signature`
- **THEN** the text opens, and the public key of `signature` verifies the signature

#### Scenario: A second making

- **WHEN** the helper is asked to make the keys a second time
- **THEN** both names differ from those of the first answer

#### Scenario: The private half

- **WHEN** the provider is asked to export the private half of a key that the helper made
- **THEN** it refuses

#### Scenario: The keys of a computer with a TPM

- **WHEN** the installed helper makes the keys on a computer with Windows 11 and a TPM
- **THEN** two files of keys are new in the folder of the platform provider, `Microsoft\Crypto\PCPKSP` of the local application data of the person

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

### Requirement: The helper uses a key for the act that it was made for, and no other key

The helper SHALL open only with a key whose name starts with `vault-key-encryption-` and sign only with one whose name starts with `vault-key-signature-`, each in the form of the names that it gives. For another name it SHALL end with 1 and say that the key is not one that this program made, also when the provider holds a key of that name. For a name of the form that the provider does not hold, it SHALL end with 1.

#### Scenario: A key of another program

- **WHEN** the provider holds a key `a-key-of-another-program`, a text is sealed to it, and the helper is asked to open with that name, and to sign with it
- **THEN** it ends with 1 each time and says `the key is not one that this program made`

#### Scenario: A key that the computer does not have

- **WHEN** the helper is asked to open with `vault-key-encryption-` and 32 zeros, and to sign with `vault-key-signature-` and 32 zeros, names that the provider does not hold
- **THEN** it ends with 1 each time

#### Scenario: The key of the other act

- **WHEN** the helper is asked to open with the key of `signature` that it made, and to sign with the key of `encryption`
- **THEN** it ends with 1 each time

### Requirement: The helper signs with its second key

The helper, started with the act `sign`, SHALL read one JSON object with `key` and `text`, each in base64, sign the SHA-256 hash of the text with the named key, write `{"signature": …}` with the 64 bytes of the signature in base64, and end with 0.

#### Scenario: A signature that the public key verifies

- **WHEN** the helper gets a request with the two fields in base64 and the key of `signature` that it made
- **THEN** it ends with 0, and the field `signature` of its answer is, in base64, 64 bytes that the public key of that key verifies for the SHA-256 hash of the text

### Requirement: No key of the helper asks for a person

The helper SHALL end with 1 for the acts `make` and `agree`, and say that this computer has no key that asks for the presence of a person.

#### Scenario: The two acts

- **WHEN** the helper is started with `make`, and with `agree`
- **THEN** it ends with 1 each time and says `no key that asks for the presence of a person`

### Requirement: The helper ends with 2 for a misuse

The helper SHALL end with 2 and say how it is used when it is started without exactly one act of its list, written as the list writes it. It SHALL end with 2 when the request of `open` or of `sign` is no JSON object, lacks a field or holds a field that is no base64, and when the key of the peer is no P-256 key.

#### Scenario: An act that is not named

- **WHEN** the helper is started with no act, with `close`, with `OPEN`, and with the two acts `open sign`
- **THEN** it ends with 2 each time and writes the line that starts with `usage: vault-key-presence`

#### Scenario: A request that is not of the form

- **WHEN** the helper is asked to open and to sign with the input `not json`, to open with `[1, 2]`, to sign with `5`, to open without the field `associatedData`, to open with a `salt` that is no base64, and to sign without the field `text`
- **THEN** it ends with 2 each time

#### Scenario: A key of the peer that is no P-256 key

- **WHEN** the helper is asked to open and the key of the peer is 65 bytes of zeros
- **THEN** it ends with 2

### Requirement: The helper uses no key while the screen of the person is not open

After it found its one act and before it reads its input or asks the provider, the helper SHALL read the state of the session of the person: the session of its own process, or, when that is session 0, the session at the screen of the computer when that session is of the user that the helper runs as, and no session otherwise. Unless Windows says that a screen shows this session and that it is not locked, the helper SHALL end with 5 for each of its acts: for a locked session, for a state that is not known, for a session that no screen shows and for no session.

#### Scenario: A screen that is not open

- **WHEN** the state of the session says that it is locked, that its state is not known, that no screen shows it, and there is no session, and the helper is started with each of its five acts
- **THEN** it ends with 5 each time

#### Scenario: Before the input and the provider

- **WHEN** the helper is started with `open` behind a locked screen, with a provider that the computer does not have
- **THEN** it ends with 5, and its input was not read

#### Scenario: A misuse behind a locked screen

- **WHEN** the helper is started with `close` behind a locked screen
- **THEN** it ends with 2

#### Scenario: The session of the person

- **WHEN** the helper runs in session 2; in session 0 while the session at the screen is of the same user, written in other letters; in session 0 while that session is of another user; and in session 0 while no session is at the screen
- **THEN** the session of the person is session 2 in the first case, the session at the screen in the second, and none in the last two

#### Scenario: The state that Windows gives

- **WHEN** the helper reads the state of the screen of the person from Windows
- **THEN** it gets two numbers, and on a computer whose person is at the open screen, with the helper started from a service in session 0, they say that a screen shows the session and that it is not locked

### Requirement: `scripts/install-in-wsl.sh` installs `vault` and the helper without an administrator

`scripts/install-in-wsl.sh`, run in a Linux under WSL from a checkout, SHALL build `vault` with `cargo build --release --locked --package vault` and put it into `~/.local/bin`, or into the folder that `VAULT_KEY_BIN_DIR` names. It SHALL copy `crates/vault/presence/main.ps1` to `vault\vault-key-presence.ps1` in the folder that `%LOCALAPPDATA%` names on Windows. It SHALL write beside `vault` the program `vault-key-presence`, which starts `System32\WindowsPowerShell\v1.0\powershell.exe` of the folder that `%SystemRoot%` names with the copied helper, gives it the act and the standard input, and ends with its status. It SHALL say when the folder of the programs is not on the `PATH`. It SHALL say, with the path of that file, when the `vault` that the `PATH` gives first is another file than the one it installed. It SHALL put its files in the place of files of those names that are there. When that PowerShell is not there, it SHALL end with 1 and build and install nothing. When the build fails, it SHALL end with the status of the build and install nothing. It SHALL NOT ask for an administrator: when it may not write to the folder of the programs or to that of the copied helper, it ends with a status other than 0 and leaves the files of both as they were. The script and the programs that it starts SHALL read nothing of the standard input of the script.

#### Scenario: The files of an install

- **WHEN** the script runs in a checkout with a `cargo` that builds, on a computer whose `%LOCALAPPDATA%` names a folder with a space and a quote in its name
- **THEN** it ends with 0, `cargo` was asked for `build --release --locked --package vault`, `~/.local/bin/vault` is the built program with the mode 755, `~/.local/bin` holds no `vault-key`, `vault/vault-key-presence.ps1` of that folder is `crates/vault/presence/main.ps1`, and the output says that the folder is not on the `PATH`

#### Scenario: The installed helper

- **WHEN** the installed `vault-key-presence` is started with `open` and an input, and another `powershell.exe` is on the `PATH`
- **THEN** the PowerShell of the folder that `%SystemRoot%` names gets `-NoLogo -NoProfile -NonInteractive -ExecutionPolicy Bypass -File`, the Windows path of the copied helper and `open`, it gets the input, the program ends with the status of that PowerShell, and the one on the `PATH` is not started

#### Scenario: A named folder on the `PATH`

- **WHEN** `VAULT_KEY_BIN_DIR` names a folder of the `PATH`
- **THEN** `vault` and `vault-key-presence` are in that folder, nothing is under `~/.local`, and the output does not speak of the `PATH`

#### Scenario: Files of those names that are there

- **WHEN** `VAULT_KEY_BIN_DIR` names a folder that holds files named `vault` and `vault-key-presence` of another content, and the folder that `%LOCALAPPDATA%` names holds a `vault\vault-key-presence.ps1` of another content
- **THEN** the script ends with 0, the first two files are the built program and the program that the script writes, and the third is `crates/vault/presence/main.ps1`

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

### Requirement: The tests of the helper run on Windows in the CI

The job of `.github/workflows/ci.yml` that runs `cargo test` on `windows-latest` SHALL run `crates/vault/presence/main.test.ps1` with Windows PowerShell. The tests SHALL use the provider `Microsoft Software Key Storage Provider` unless another one is named, because that runner has no TPM, and SHALL delete each key that they made. The script SHALL end with 1, and name each test that did not hold, unless each test of its file ran and held.

#### Scenario: The step

- **WHEN** `.github/workflows/ci.yml` is read
- **THEN** the job that tests on `windows-latest` has a step for Windows alone with the shell `powershell` that runs `crates/vault/presence/main.test.ps1` with no argument, and the step does not continue on an error

#### Scenario: Tests that do not hold

- **WHEN** the tests are run with a provider that the computer does not have
- **THEN** the script writes `FAILED:` with the name of the test of `make-asking-keys`, and ends with 1

#### Scenario: The keys of the tests

- **WHEN** the tests ran with the platform provider on a computer with a TPM
- **THEN** the folder of the platform provider holds the files of keys that it held before, and no other

### Requirement: A program adds a key and uses it in a Linux under WSL

With `vault` and the helper installed by `scripts/install-in-wsl.sh` on a computer with Windows 11 and a TPM, `vault key add` SHALL add a key and a run of that key SHALL give it to its command, with no person, as the spec `keys-that-a-program-adds` states for a Mac.

#### Scenario: An add and a run on a computer with a TPM

- **WHEN** on such a computer, with the screen open and from a session over ssh with nobody acting at the computer, a key of the scheme `variable` and a key of the scheme `x-api-key` are added, and a command is run with each
- **THEN** each command ends with 0, the first command got the value that was added, the second got an address and a token in place of the value, and the file of the added keys does not hold a value in the clear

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

### Requirement: `scripts/install-in-wsl.sh` writes how Windows starts the installed `vault`

After `scripts/install-in-wsl.sh` put `vault` and `vault-key-presence` in place, it SHALL write the file `vault\vault-in-wsl.json` in the folder that `%LOCALAPPDATA%` names, in the place of one that is there. The file SHALL be one JSON object whose `start` is the list of the words that start the installed `vault` from Windows: the path of `System32\wsl.exe` in the folder that `%SystemRoot%` names, `-d` with the value of `WSL_DISTRO_NAME`, `-u` with the name of the user who runs the script, `--exec`, and the absolute path of the installed `vault`. Without a value of `WSL_DISTRO_NAME` the script SHALL write no such file, delete one that is there, and say that the page of the account does not find this `vault`. An install that ends before that SHALL leave the file as it was.

#### Scenario: The words of an install

- **WHEN** the script runs in the distribution `Ubuntu-26.04` where `%SystemRoot%` and `%LOCALAPPDATA%` name folders of the test and the folder of the programs has a space, a quote, a double quote and a backslash in its path, and in another run with `VAULT_KEY_BIN_DIR` as a path that is relative to the folder in which the script was started
- **THEN** each time the file is JSON, and its `start` is the path of `wsl.exe` as Windows writes it, `-d`, `Ubuntu-26.04`, `-u`, the name of the user, `--exec` and the absolute path of the file `vault` that was installed

#### Scenario: A second install

- **WHEN** the file of an earlier install is there with another distribution, and the script runs
- **THEN** the file holds the words of the second install alone

#### Scenario: A shell without the name of its distribution

- **WHEN** the file of an earlier install is there, and the script runs without `WSL_DISTRO_NAME`, and in another run with an empty one
- **THEN** each time the script ends with 0, `vault` is installed, the file is gone, and the output says that the page of the account does not find this `vault`

#### Scenario: An install that fails

- **WHEN** the file of an earlier install is there, and in one run `cargo` ends with 101 and in another the folder of the programs may not be written to
- **THEN** each time the script ends with a status other than 0, and the file has the bytes that it had
