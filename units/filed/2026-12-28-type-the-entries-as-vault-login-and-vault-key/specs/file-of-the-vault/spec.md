## MODIFIED Requirements

### Requirement: A write of a command keeps no field that the program does not know

A command that writes the file SHALL write the fields of the purpose of this spec alone, and leave out a field beside them that it does not know. A field that it does not know within an entry or within a slot of a passkey stays, as this spec and the spec `passkey-of-a-vault` give it.

#### Scenario: A field beside the known ones

- **WHEN** `vault login add` adds an entry to a file with a field `later` beside those of the purpose
- **THEN** the file has the new entry and no field `later`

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
