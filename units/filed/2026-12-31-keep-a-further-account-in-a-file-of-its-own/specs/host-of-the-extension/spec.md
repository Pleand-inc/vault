## ADDED Requirements

### Requirement: The host lists the further files of the vault

For `further-list` the host SHALL give as `furtherVaults` the identifier of each further file that the vault of the file opens, in the order of `createdAt`, and as `unread` the path of each file in the folder of the further files that it cannot read, that has another form or that stands under the name of another identifier. It SHALL look at the files whose name ends with `.json` and starts with no dot, and at no other. A further file that names another vault as the one that opens it SHALL be in neither list. Without a file of the vault, and without the folder, both lists SHALL be empty.

#### Scenario: Further files of two vaults

- **WHEN** the folder holds two further files that V opens, the younger one first by name, one that another vault opens, the lock of a further file and a text file, and the host gets `further-list`
- **THEN** `furtherVaults` holds the identifiers of the two of V, the older one first, and `unread` is empty

#### Scenario: Files that are not read

- **WHEN** the folder holds a file `a.json` with `{}`, a folder `b.json` and a further file of V under the name `c.json`, and the host gets `further-list`
- **THEN** `furtherVaults` is empty, and `unread` holds the three paths

#### Scenario: No further file

- **WHEN** the host gets `further-list` for V without the folder, and in another run where there is no file of a vault
- **THEN** each answer has `ok` true and two empty lists, and no folder is made

### Requirement: The host gives a further file

For `further-read` with `id` of a further file as `furtherVault` the host SHALL answer as it answers `read`, with that file. For an identifier without a further file that the vault opens it SHALL give `vault` as `null`. For one that is not 16 bytes in base64 it SHALL answer `bad-request`.

#### Scenario: A further file, and none

- **WHEN** the host gets `further-read` for a further file of V with a field that nobody knows, for an identifier that no file has, for a further file of another vault, and for a further file where there is no file of a vault
- **THEN** the first answer has the file with that field, its revision and its path, and the others have `vault` `null`

#### Scenario: A further file of another form, and one that cannot be read

- **WHEN** the file under the name of the identifier holds `{}`, and in another run is a folder
- **THEN** the answers are `invalid` and `io`

#### Scenario: What is no identifier

- **WHEN** the host gets `further-read` for `../vault`, for 15 bytes in base64 and without `furtherVault`
- **THEN** each answer is `bad-request`

### Requirement: The host writes a further file onto the one that the extension read

For `further-write` with `vault` and `baseRevision` the host SHALL write that further file under the rules that `write` has for the file of the vault: the revision, the conflict, the fields as they were sent, the lock, the mode and the whole write.

#### Scenario: A first further file and a change

- **WHEN** the host gets `further-write` of a further file with a field that nobody knows and `baseRevision` `null`, then a change with the revision of the first answer, then another change with that same revision
- **THEN** the first two answers have `ok` true and the path of the further file, that file holds the field, no other user of the computer may read it, the third answer is `conflict` with the revision of the second, and V has the bytes that it had

#### Scenario: A further file that is locked

- **WHEN** another program holds the lock of a further file and changes it, and the host gets `further-write` with the revision before that change
- **THEN** the answer comes after the lock is free, and is `conflict`

### Requirement: The host refuses what is no further file of the vault

For `further-write` with a vault that is no further file, and with one that names another vault than that of the file as the one that opens it, the host SHALL answer `invalid`, and write nothing.

#### Scenario: What is no further file of the vault

- **WHEN** the host gets `further-write` with a file of a vault that has a master password, with a further file that has a recovery key too, with one that another vault opens, and with a further file where there is no file of a vault
- **THEN** each answer is `invalid`, and no file and no folder is made

### Requirement: The host takes no further file as the file of the vault

For `write` with a further file as `vault` the host SHALL answer `invalid` and leave the file as it is.

#### Scenario: A further file in the wrong request

- **WHEN** the host gets `write` with a further file of V and R
- **THEN** the answer is `invalid`, and V stays
