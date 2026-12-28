## Purpose

`vault` in a Linux under WSL keeps the keys that a program adds under a key of the TPM of the computer: what the helper of Windows, `crates/vault/presence/main.ps1`, keeps and answers, when it refuses, how `scripts/install-in-wsl.sh` installs `vault` and the helper, and where the tests of the helper run. The spec `keys-that-a-program-adds` states what `vault` does with the helper, and holds for this helper as for the one of the Mac.

## MODIFIED Requirements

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
