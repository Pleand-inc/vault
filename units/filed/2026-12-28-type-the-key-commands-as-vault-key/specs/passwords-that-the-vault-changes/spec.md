## MODIFIED Requirements

### Requirement: Each program that writes the file keeps `connectedAt`

The vault program and the extension SHALL write `connectedAt` as they read it, and a restore SHALL write what the backup holds of it. The vault program SHALL add it to no file, and `vault-key` SHALL read a file with it as one without it.

#### Scenario: Each command and each write of the extension

- **WHEN** a file has `connectedAt`, `vault add`, `vault rm`, `vault passwd`, `vault recovery-key` and `vault recover` are run on it, an entry is saved in the popup, the master password is changed there, a passkey is added, and a backup of the file is restored
- **THEN** after each the file holds `connectedAt` with the value that it had

#### Scenario: A file without the field

- **WHEN** `vault add` is run on a file without `connectedAt`
- **THEN** the file that it writes has no such field

#### Scenario: A run of a key

- **WHEN** a file has `connectedAt` and a key, and `vault key run` names the key
- **THEN** the command of the run is served with the key

### Requirement: `vault list` and the programs of the keys do not show a change

The output of `vault list` SHALL be the same for a login with the fields of a change as for one without them, and `vault-key` SHALL read a file with such a login as one without the fields.

#### Scenario: The list and a run

- **WHEN** a file holds X with each of the five fields and a key, `vault list` is run, and `vault key run` names the key
- **THEN** the line of X is that of a login without the fields, and the command of the run is served with the key
