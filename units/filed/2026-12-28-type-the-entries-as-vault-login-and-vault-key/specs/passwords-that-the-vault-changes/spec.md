## RENAMED Requirements

- FROM: `### Requirement: `vault add` with another password ends what a change left`
- TO: `### Requirement: `vault login add` with another password ends what a change left`
- FROM: `### Requirement: `vault list` and the programs of the keys do not show a change`
- TO: `### Requirement: `vault login list` and the programs of the keys do not show a change`

## MODIFIED Requirements

### Requirement: Each program that writes the file keeps `connectedAt`

The vault program and the extension SHALL write `connectedAt` as they read it, and a restore SHALL write what the backup holds of it. The vault program SHALL add it to no file, and `vault-key` SHALL read a file with it as one without it.

#### Scenario: Each command and each write of the extension

- **WHEN** a file has `connectedAt`, `vault login add`, `vault login remove`, `vault key add --vault`, `vault key remove --vault`, `vault master change`, `vault master recovery-key` and `vault master recover` are run on it, an entry is saved in the popup, the master password is changed there, a passkey is added, and a backup of the file is restored
- **THEN** after each the file holds `connectedAt` with the value that it had

#### Scenario: A file without the field

- **WHEN** `vault login add` is run on a file without `connectedAt`
- **THEN** the file that it writes has no such field

#### Scenario: A run of a key

- **WHEN** a file has `connectedAt` and a key, and `vault key run` names the key
- **THEN** the command of the run is served with the key

### Requirement: `vault login add` with another password ends what a change left

When `vault login add` writes to a login that exists a password that differs from the one that it held, it SHALL take out `passwordBeingSet` and `changeFailure` and set `passwordChangedAt` to the time of the write, and leave `change` and each password of `passwordKept`.

#### Scenario: Another password

- **WHEN** X is unsure and holds a failure and two kept passwords, `vault login add <title>` is run and confirmed, and another password is typed
- **THEN** X has that password, `passwordChangedAt` with the time of the write in the form of `updatedAt`, `change` and both kept passwords as before, and neither of the two other fields

#### Scenario: The password as it was

- **WHEN** `vault login add` is run on X with another address of mail and Enter at the password, and with the present password typed again
- **THEN** each time X holds each field of a change as before

### Requirement: A login that becomes a key keeps no field of a change

When `vault key add --vault` makes a login a key, it SHALL take each field of a change out of the entry.

#### Scenario: A login that becomes a key

- **WHEN** X holds each of the five fields, and `vault key add <title> --vault --scheme bearer --url https://api.example.com/` is run and confirmed with a value
- **THEN** the key holds none of the five fields

### Requirement: Each program that writes the file keeps the fields of a change

The vault program and the extension SHALL leave each field of a change as it was, with a field inside it that they do not know, when they write the file for another reason than those that this spec gives.

#### Scenario: The vault program writes the file

- **WHEN** the file holds X with each of the five fields, one with a further field inside it, and `vault login add` and `vault key add --vault` each add an entry, `vault login remove` and `vault key remove --vault` each take another one out, and `vault master change` is run
- **THEN** X holds the five fields with their values, and the added entries have none

#### Scenario: The extension writes the file

- **WHEN** the file holds X with each of the five fields, `change` and one of `passwordKept` with a further field inside it, another entry is saved and one is received from a paired device, a match takes an entry in, and the master password is changed
- **THEN** X holds the five fields with their values, the two further fields among them

### Requirement: `vault login list` and the programs of the keys do not show a change

The output of `vault login list` SHALL be the same for a login with the fields of a change as for one without them, and `vault-key` SHALL read a file with such a login as one without the fields.

#### Scenario: The list and a run

- **WHEN** a file holds X with each of the five fields and a key, `vault login list` is run, and `vault key run` names the key
- **THEN** the line of X is that of a login without the fields, and the command of the run is served with the key
