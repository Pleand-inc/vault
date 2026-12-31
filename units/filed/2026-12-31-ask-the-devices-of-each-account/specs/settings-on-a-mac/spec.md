## ADDED Requirements

### Requirement: The keys of the first file follow the first account alone

For the keys of the file of the vault in use `vault` SHALL do what this spec says of a connected Mac when the commands are connected to the first account, and what the spec `keys-for-commands` says of a Mac without a connection when they are not, whether or not they are connected to a further account.

#### Scenario: A further account alone

- **WHEN** the commands of M are connected to a further account alone, whose copy holds 1 hour as `usual`, the settings file holds `keyMinutes: 120`, and a code opens the keys
- **THEN** `vault key state` says that the keys are open for 2 hours from the code

#### Scenario: Both accounts

- **WHEN** the commands of M are connected to both accounts, the copy of the first one holds 30 days as `usual` and that of the further one 1 hour, and a code opens the keys
- **THEN** `vault key state` says that `first` is open for 30 days from the code
