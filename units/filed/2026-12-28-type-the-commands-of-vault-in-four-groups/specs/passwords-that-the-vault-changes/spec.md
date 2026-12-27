## MODIFIED Requirements

### Requirement: Each program that writes the file keeps `connectedAt`

The vault program and the extension SHALL write `connectedAt` as they read it, and a restore SHALL write what the backup holds of it. The vault program SHALL add it to no file, and `vault-key` SHALL read a file with it as one without it.

#### Scenario: Each command and each write of the extension

- **WHEN** a file has `connectedAt`, `vault add`, `vault rm`, `vault master change`, `vault master recovery-key` and `vault master recover` are run on it, an entry is saved in the popup, the master password is changed there, a passkey is added, and a backup of the file is restored
- **THEN** after each the file holds `connectedAt` with the value that it had

#### Scenario: A file without the field

- **WHEN** `vault add` is run on a file without `connectedAt`
- **THEN** the file that it writes has no such field

#### Scenario: A run of a key

- **WHEN** a file has `connectedAt` and a key, and `vault key run` names the key
- **THEN** the command of the run is served with the key

### Requirement: Each program that writes the file keeps the fields of a change

The vault program and the extension SHALL leave each field of a change as it was, with a field inside it that they do not know, when they write the file for another reason than those that this spec gives.

#### Scenario: The vault program writes the file

- **WHEN** the file holds X with each of the five fields, one with a further field inside it, and `vault add` adds an entry, `vault rm` takes another one out, and `vault master change` is run
- **THEN** X holds the five fields with their values, and the added entry has none

#### Scenario: The extension writes the file

- **WHEN** the file holds X with each of the five fields, `change` and one of `passwordKept` with a further field inside it, another entry is saved and one is received from a paired device, a match takes an entry in, and the master password is changed
- **THEN** X holds the five fields with their values, the two further fields among them
