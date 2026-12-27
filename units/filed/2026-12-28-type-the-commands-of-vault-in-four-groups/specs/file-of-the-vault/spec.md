## RENAMED Requirements

- FROM: `### Requirement: `vault where` says how the file stands`
- TO: `### Requirement: `vault file where` says how the file stands`
- FROM: `### Requirement: `vault use` names the file of the vault`
- TO: `### Requirement: `vault file use` names the file of the vault`

## MODIFIED Requirements

### Requirement: The file of the vault is the one that the person named

`vault` SHALL use the file that `VAULT_FILE` of its environment names, else the one that `vaultFile` of the configuration file names, else `vault.json` in the configuration folder. An empty `VAULT_FILE` SHALL count as one that is not set. A path that starts with `~/` SHALL be one in the home folder.

#### Scenario: Each source

- **WHEN** `vault file where` is run without a configuration file, with one that names `~/safe/vault.json`, and with that one and `VAULT_FILE` set to another path
- **THEN** it prints the path in the configuration folder with `설정: 기본값`, the path in the home folder with `설정: 설정 파일 <the path of the configuration file>`, and the path of the variable with `설정: VAULT_FILE 환경변수`

#### Scenario: An empty variable

- **WHEN** `vault file where` is run with `VAULT_FILE` set to an empty text, without a configuration file, and with one that names `~/safe/vault.json`
- **THEN** it prints the path in the configuration folder with `설정: 기본값`, and the path in the home folder with `설정: 설정 파일 <the path of the configuration file>`

#### Scenario: A configuration file that cannot be read

- **WHEN** the configuration file holds `{`, and `vault file where` is run
- **THEN** it says `설정 파일을 읽을 수 없습니다` with the path of that file, ends with 1, and names no file of a vault

### Requirement: `vault file where` says how the file stands

`vault file where` SHALL say after the path whether there is no file, a vault, or a file that it cannot read, and on macOS warn when another user may read the vault. It SHALL end with 0 in each of these cases and ask nothing.

#### Scenario: Each state

- **WHEN** `vault file where` is run without a file, with V, with V after `chmod 644`, and with a file that holds `{}`
- **THEN** it says `상태: 없음 (vault file init 으로 만드세요)`, `상태: 금고 있음`, the same with a line that names `chmod 600`, and `상태: 읽을 수 없음` with the reason, and ends with 0 each time

#### Scenario: Nobody to ask

- **WHEN** `vault file where` is run with V, without a controlling terminal, and with a standard input that stays open and into which nobody writes
- **THEN** it prints the path and `상태: 금고 있음` and ends with 0 at once

### Requirement: `vault file use` names the file of the vault

`vault file use <path>` SHALL write the absolute form of the path as `vaultFile` into the configuration file and keep the other settings of that file. It SHALL need no file at that path. Without exactly one path it SHALL end with 64.

#### Scenario: A path

- **WHEN** a person runs `vault file use safe/vault.json` in a folder that holds no `safe`, with a configuration file that names a source of the updates, and then `vault file where`
- **THEN** `vault file use` ends with 0, the configuration file names the absolute path in that folder and the same source, and `vault file where` prints that path with `상태: 없음 (vault file init 으로 만드세요)`

#### Scenario: No path and two paths

- **WHEN** a person runs `vault file use` and `vault file use a b`
- **THEN** each says `vault: 사용법: vault file use <금고 파일 경로>` and ends with 64, and no configuration file is written

### Requirement: The program writes the file in one form

The program SHALL write the file as JSON with an indent of two spaces and a line feed at its end. A command SHALL write the fields in the order of the purpose of this spec; the order of a write of the host is that of the spec `host-of-the-extension`.

#### Scenario: The bytes of a new file

- **WHEN** the program makes V
- **THEN** the file has the fields `format`, `version`, `id`, `createdAt`, `updatedAt`, `password`, `recovery` and `data` in this order, two spaces before each, and a line feed at its end

#### Scenario: A file with each field

- **WHEN** `vault master change` is run on a file with a master password, `connectedAt` and a passkey, whose fields stand in another order
- **THEN** the file has the fields `format`, `version`, `id`, `createdAt`, `updatedAt`, `connectedAt`, `password`, `recovery`, `passkeys` and `data` in this order

### Requirement: Each write encrypts anew

For each write the program SHALL take a new `iv` for each value that it encrypts, and `updatedAt` SHALL be the time of the write. Each field of the purpose of this spec that the write does not change SHALL stay as it was.

#### Scenario: Two writes

- **WHEN** an entry is added to V and the same entry is taken out again
- **THEN** `iv` and `ct` of `data` and `updatedAt` differ in each of the three files, and `id`, `createdAt`, `password` and `recovery` are the same in all

#### Scenario: The wrapped keys

- **WHEN** `vault file init` makes V, then `vault master change` and then `vault master recovery-key` is run on it
- **THEN** the three `iv` of the new file differ from each other, the second write gives `password.wrapped` alone a new `iv`, the third `recovery.wrapped` alone, and the values that a write does not change have the `iv` and the `ct` that they had

### Requirement: A master password that is set gets a salt of its own

A master password that the program sets SHALL have a new `salt` and 600,000 `iterations`.

#### Scenario: The same master password twice

- **WHEN** `vault master change` is run twice on V with the same new master password
- **THEN** `salt` and `wrapped` of `password` differ after the two, `iterations` is 600000 each time, and the password opens the file each time

### Requirement: The configuration names the folder of the last recovery key

After the program wrote the file of a recovery key, the configuration file SHALL name its folder as `recoveryKeyDir` and keep its other settings. When the configuration file cannot be written, the recovery key SHALL count as saved, and the command SHALL go on and say nothing of the configuration.

#### Scenario: A folder that a person named

- **WHEN** a recovery key is saved into the folder `keys` of the home folder, with a configuration file that names a file of the vault
- **THEN** the configuration file names the absolute path of `keys` as `recoveryKeyDir` and the same `vaultFile`

#### Scenario: A configuration that cannot be written

- **WHEN** `vault master recovery-key` is run with `VAULT_FILE` naming V in another folder, the user may write nothing in the configuration folder, and the key is saved into `keys` of the home folder
- **THEN** the terminal says `저장했습니다: <the path of the file>` and nothing of the configuration, asks for no folder again, the command ends with 0, and the new key opens V
