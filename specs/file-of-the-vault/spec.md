# file-of-the-vault

## Purpose

States where the file of a vault is, what it holds byte for byte, how a program writes it, and what the file and the folder of a recovery key hold, so that `vault`, `vault-key-code`, the extension and a program that somebody else writes read and write one file.

The programs of this repository that read the file are `vault`, which reads and writes it in the terminal and as the host of the extension and reads it for the commands of the keys, `vault-key-code`, which reads it, and the extension, which reads and writes it through the host. In this spec "the program" is `vault`. The configuration folder is `~/Library/Application Support/vault` on macOS and `%AppData%\vault` on Windows, and the configuration file is `config.json` in it.

A file of a vault is a JSON object with these fields, in this order:

| Field | What it holds |
| --- | --- |
| `format` | `chrome-vault` |
| `version` | 1 |
| `id` | a text that names the vault: 16 random bytes in base64 |
| `createdAt`, `updatedAt` | a time in UTC with milliseconds, `2026-12-24T01:02:03.004Z` |
| `connectedAt` | a time of that form, only in the file of a vault that was connected to an account |
| `password` | `kdf`, which is `PBKDF2-SHA256`, `iterations`, `salt` and `wrapped`; absent for a vault without a master password |
| `recovery` | `kdf`, which is `HKDF-SHA256`, `salt` and `wrapped` |
| `passkeys` | a list of slots, as the spec `passkey-of-a-vault` gives them; absent without a passkey |
| `data` | the entries, encrypted; absent in a file that never held any |

Bytes are written in base64 with padding. An encrypted value is an object with `iv`, 12 random bytes, and `ct`, the output of AES-256-GCM with its tag of 16 bytes at the end. Its additional data is the text `chrome-vault/v1/<id>/<purpose>`.

The key of the file is 32 random bytes. `password.wrapped` is that key, encrypted with the purpose `dek/password` under the 32 bytes that PBKDF2 with SHA-256 gives for the NFC form of the master password in UTF-8, the 16 bytes of `salt` and `iterations`. `recovery.wrapped` is that key, encrypted with the purpose `dek/recovery` under the 32 bytes that HKDF with SHA-256 gives for the 20 bytes of the recovery key, the 16 bytes of `salt` and the information `chrome-vault/recovery-kek/v1`. `data` is the JSON list of the entries, encrypted with the purpose `data` under the key of the file.

A recovery key is 20 random bytes, written in the alphabet `0123456789ABCDEFGHJKMNPQRSTVWXYZ`, the first bit first, as 32 characters in 8 groups of 4 with a hyphen between them.

In the scenarios V is a file of a vault that the program made, and `known.json` is a file of the tests that the extension or an earlier `vault`, written in Go, wrote, with its master password, its recovery key and its entries beside it.

## Requirements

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

### Requirement: Each program opens the file that another one wrote

The program SHALL open with its master password and with its recovery key each file of the form that the purpose of this spec gives, and the extension SHALL open each file that the program writes. Each SHALL find the entries with the fields and the values that the other one wrote.

#### Scenario: A file of the extension

- **WHEN** the extension makes a vault with a master password of Hangul and an entry with a title of Hangul and an emoji, and the program opens it with that password, and again with the recovery key in lower case with spaces in place of the hyphens
- **THEN** both give the entry with the values that the extension wrote

#### Scenario: A file of the program

- **WHEN** the program makes a vault with such a password and such an entry, and the extension opens it with the password, and again with the recovery key
- **THEN** both give the entry with the values that the program wrote

#### Scenario: Files from before

- **WHEN** the program opens each `known.json`
- **THEN** its master password, where it has one, and its recovery key open it, and it holds the entries that stand beside it

### Requirement: A master password is the same in each form of Unicode

The program SHALL open a file with a master password that was typed composed when it was set decomposed, and the other way round.

#### Scenario: Hangul in two forms

- **WHEN** a vault is made with a password of Hangul in the form NFC, and another with the same password in the form NFD
- **THEN** each opens with both forms

### Requirement: A recovery key is read as a person may write it

The program SHALL read a recovery key in either case, with spaces, tabs, line ends and hyphens anywhere, with `O` for `0`, and with `I` and `L` for `1`. A text that does not have 32 characters of the alphabet then SHALL be refused as one of another form.

#### Scenario: Ways to write one key

- **WHEN** a recovery key that holds `0` and `1` is typed in lower case, without hyphens, with spaces between the groups, and with `o`, `i` and `l` in the places of `0` and `1`
- **THEN** each opens the vault

#### Scenario: White space and hyphens within a key

- **WHEN** the text of a recovery key is read with a tab and a line end of CR LF between two groups, and with a space and a hyphen within a group
- **THEN** each opens the vault

#### Scenario: Texts that are no recovery key

- **WHEN** a text of 31 characters, one of 33 and one of 32 with a `U` are typed
- **THEN** each is refused with `복구 키 형식이 올바르지 않습니다 (XXXX-XXXX-… 8묶음, 32글자)`

### Requirement: The program writes the file in one form

The program SHALL write the file as JSON with an indent of two spaces and a line feed at its end. A command SHALL write the fields in the order of the purpose of this spec; the order of a write of the host is that of the spec `host-of-the-extension`.

#### Scenario: The bytes of a new file

- **WHEN** the program makes V
- **THEN** the file has the fields `format`, `version`, `id`, `createdAt`, `updatedAt`, `password`, `recovery` and `data` in this order, two spaces before each, and a line feed at its end

#### Scenario: A file with each field

- **WHEN** `vault master change` is run on a file with a master password, `connectedAt` and a passkey, whose fields stand in another order
- **THEN** the file has the fields `format`, `version`, `id`, `createdAt`, `updatedAt`, `connectedAt`, `password`, `recovery`, `passkeys` and `data` in this order

### Requirement: A write of a command keeps no field that the program does not know

A command that writes the file SHALL write the fields of the purpose of this spec alone, and leave out a field beside them that it does not know. A field that it does not know within an entry or within a slot of a passkey stays, as this spec and the spec `passkey-of-a-vault` give it.

#### Scenario: A field beside the known ones

- **WHEN** `vault login add` adds an entry to a file with a field `later` beside those of the purpose
- **THEN** the file has the new entry and no field `later`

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

### Requirement: The program refuses a file of another form

The program SHALL refuse, and leave as it is, a file that is no JSON object of a vault: one with another `format` or `version`, without an `id`, without `recovery`, with a slot of another `kdf` or without its `salt` or its `wrapped`, with a `data` without its `iv` or its `ct`, with `password` set to `null`, or with less than 100,000 or more than 10,000,000 `iterations`. It SHALL say of another version `지원하지 않는 금고 버전입니다` with its number.

#### Scenario: Each fault

- **WHEN** the program reads a file for each of these faults, and one that is no JSON
- **THEN** each is refused with a sentence, no secret is asked for, and the file stays

#### Scenario: A later version

- **WHEN** `vault login list` is run on a file whose `version` is 2
- **THEN** it says `지원하지 않는 금고 버전입니다` with 2, asks for no secret and ends with 1

### Requirement: The program tells a changed file from a wrong secret

When the secret opens the key of the file and `data` does not open under it, the program SHALL say `금고 데이터를 복호화할 수 없습니다. 데이터가 손상되었을 수 있습니다`, end with 1, and leave the file as it is.

#### Scenario: One byte of the entries

- **WHEN** one byte of `ct` of `data` of V is changed, and `vault login list` is run with the right master password
- **THEN** it says that sentence and ends with 1, and the file stays

### Requirement: The program refuses entries that are no list of entries

When `data` opens under the key of the file and is no JSON list of objects, the program SHALL say `금고 데이터 구조가 올바르지 않습니다`, end with 1, and leave the file as it is.

#### Scenario: Data of another form

- **WHEN** `vault login list` and `vault login add New` are run with the right master password on files whose `data` decrypts to `{}`, to `null` and to `[1]`
- **THEN** each says `vault: 금고 데이터 구조가 올바르지 않습니다` and ends with 1, `vault login add` asks for no email, and the files stay

### Requirement: An encrypted value opens in its own place alone

An encrypted value of one vault, or of one purpose, SHALL open in no other vault and for no other purpose.

#### Scenario: Values in another place

- **WHEN** `data` of another vault with the same key of the file is put into V, and in another run `password.wrapped` is put in the place of `recovery.wrapped`
- **THEN** the entries do not open, and the recovery key does not open the file

#### Scenario: Another purpose under the same key

- **WHEN** a file holds as `recovery.wrapped` the key of the file, encrypted with the purpose `dek/password` under the key that the recovery key gives, and another file as `data` its entries, encrypted with the purpose `dek/recovery` under the key of the file
- **THEN** the recovery key does not open the first file, and the entries of the second do not open

### Requirement: An entry holds the fields that a program gave it

The program SHALL write each field of an entry that it does not know with the name and the value that it had, and each field that it knows but that holds another kind of value than a text as it was.

#### Scenario: Fields of a later program

- **WHEN** an entry holds a field `folder` with an object, a number of 20 digits, and `notes` with a list, and the program adds another entry
- **THEN** the first entry holds the three with the values that they had

### Requirement: A login that the program adds holds eight fields

A login that the program adds SHALL hold `id`, a random UUID of version 4, `title`, `url`, `username`, `password`, `notes`, `createdAt` and `updatedAt`. The two times SHALL be the time of the command, in the form of the times of the file.

#### Scenario: A new entry

- **WHEN** `vault login add New` adds a login without an address
- **THEN** the entry has these eight fields and no other one, and `url` and `notes` are empty texts

#### Scenario: The identifier and the times

- **WHEN** `vault login add One` and `vault login add Two` each add a login
- **THEN** each `id` has the form `xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx` in lower-case hexadecimal, with `8`, `9`, `a` or `b` for `y`, the two differ, and `createdAt` and `updatedAt` of an entry are one time of the form `2026-12-24T01:02:03.004Z`

### Requirement: A write is whole or not made

The program SHALL write the file into a new file of the same folder and put that one in the place of the first, so that a reader finds the old bytes or the new ones. After a write that fails the old file SHALL stay, and no other file than that of the lock SHALL be left in the folder.

#### Scenario: Readers during writes

- **WHEN** one program writes the file 200 times while another reads it without a pause, on macOS and on Windows
- **THEN** each read gives a whole file of one of the writes, and each write succeeds

#### Scenario: A write that fails

- **WHEN** the program writes a file into a folder in which the user may make no file
- **THEN** it ends with an error, the file has the bytes that it had, and the folder holds no new file

#### Scenario: A replacement that is refused

- **WHEN** `vault login add New` writes V on macOS while `chflags uchg` keeps the file from being replaced, in a folder in which the user may make files
- **THEN** the command ends with 1, the file has the bytes that it had, and the folder holds no new file but that of the lock

### Requirement: The file of the vault belongs to its user alone

On macOS each write SHALL give the file the mode 0600, and a folder that the program makes for it SHALL have the mode 0700.

#### Scenario: The mode

- **WHEN** the program makes a vault in a folder that is not there, and writes V after `chmod 644`, on macOS
- **THEN** the folder has the mode 0700 and each file the mode 0600

### Requirement: Two programs do not write the file at once

A program that writes the file for a change of what it holds SHALL hold the lock of the file `.<name of the file>.lock` beside it from the read before the change until the write, and wait while another program holds it. The lock SHALL be the one that an earlier `vault`, written in Go, takes: `flock` on macOS, and `LockFileEx` with a range that holds the first byte on Windows. A program that ends SHALL leave no lock.

#### Scenario: Many programs at once

- **WHEN** 20 programs each add an entry to V at the same time, on macOS and on Windows
- **THEN** V holds each of the 20 entries

#### Scenario: A lock that another program holds

- **WHEN** another program holds the lock with the call that the requirement names for the platform, on its first byte, and `vault` is about to write
- **THEN** `vault` writes after that program let the lock go, and not before

#### Scenario: A program that was killed

- **WHEN** a program that holds the lock is killed, and `vault` writes
- **THEN** the write succeeds without a step of a person

### Requirement: The file of a recovery key says what it is

The program SHALL write a recovery key into a new file `vault-recovery-key-<year, month, day>-<hour, minute>.txt` of the folder that the person named, in the time of the computer, and with `-2` to `-99` before `.txt` when that name is taken. The file SHALL hold the time, the first 8 characters of the `id` of the vault, the key on a line of its own, and what the key opens. On macOS the file SHALL have the mode 0600, and a folder that the program makes the mode 0700.

#### Scenario: The name and the lines of the file

- **WHEN** a recovery key of a vault whose `id` begins with `q83vEjRW` is saved at 06:04 UTC on 24 December 2026 on a computer whose time is 9 hours ahead of UTC
- **THEN** the file is `vault-recovery-key-20261224-1504.txt`, and it holds the lines `발급: 2026-12-24 15:04`, `금고 ID: q83vEjRW`, the key alone, and `이 키가 있으면 마스터 비밀번호 없이 금고를 열 수 있습니다.`

#### Scenario: Names that are taken

- **WHEN** a recovery key is saved into a folder in which the name of that minute and those with `-2` to `-98` are taken, and in another run those with `-2` to `-99`
- **THEN** the first makes the file with `-99`, the second says `저장하지 못했습니다: ` with the folder and asks for a folder again, and each file that was there stays as it was

#### Scenario: Two keys in one minute

- **WHEN** a recovery key of V is saved twice within one minute into a folder that is not there
- **THEN** the folder has the mode 0700 and holds two files whose names differ in `-2`, each with the mode 0600 and with its key on a line of its own, and the first is as it was written

#### Scenario: The line of the key and the extension

- **WHEN** the line of the key of the file that the program wrote is typed into the field of the extension at the step that resets the master password with a recovery key
- **THEN** the extension opens the vault with it

### Requirement: The configuration names the folder of the last recovery key

After the program wrote the file of a recovery key, the configuration file SHALL name its folder as `recoveryKeyDir` and keep its other settings. When the configuration file cannot be written, the recovery key SHALL count as saved, and the command SHALL go on and say nothing of the configuration.

#### Scenario: A folder that a person named

- **WHEN** a recovery key is saved into the folder `keys` of the home folder, with a configuration file that names a file of the vault
- **THEN** the configuration file names the absolute path of `keys` as `recoveryKeyDir` and the same `vaultFile`

#### Scenario: A configuration that cannot be written

- **WHEN** `vault master recovery-key` is run with `VAULT_FILE` naming V in another folder, the user may write nothing in the configuration folder, and the key is saved into `keys` of the home folder
- **THEN** the terminal says `저장했습니다: <the path of the file>` and nothing of the configuration, asks for no folder again, the command ends with 0, and the new key opens V

### Requirement: The folder of the recovery keys tells an agent to stay out

The program SHALL put a `README.md` into the folder of a recovery key that forbids an AI agent to read the files there, with the same bytes that the extension writes. It SHALL leave a `README.md` that is there as it is, and say so when that one is not of the vault, which starts with `<!-- vault-recovery-folder -->`.

#### Scenario: An empty folder

- **WHEN** a recovery key is saved into an empty folder
- **THEN** the folder holds a `README.md` with the bytes of `extension/src/recovery-readme.md`, and the terminal says that it is there

#### Scenario: A notice with other words

- **WHEN** a recovery key is saved into a folder whose `README.md` starts with `<!-- vault-recovery-folder -->` and has another text after it
- **THEN** that file stays as it is, and the terminal says that the notice is there

#### Scenario: A README of the person

- **WHEN** a recovery key is saved into a folder that holds a `README.md` with the text `# mine`
- **THEN** that file stays, and the terminal says that no notice was written
