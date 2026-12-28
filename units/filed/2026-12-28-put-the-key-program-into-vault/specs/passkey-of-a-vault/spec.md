## RENAMED Requirements

- FROM: `### Requirement: `vault-key` opens the keys of a vault without a master password on a Mac that is enrolled`
- TO: `### Requirement: The keys of a vault without a master password open on a Mac that is enrolled`

## MODIFIED Requirements

### Requirement: The keys of a vault without a master password open on a Mac that is enrolled

`vault key` and the process that holds the keys SHALL read a file of a vault without the field `password`. A Mac that was enrolled with `vault key enroll` or with `vault-key-code enroll` SHALL open the keys of its vault after a passkey was added and after the master password was taken out, without a new enrollment.

#### Scenario: A vault with a passkey and its master password

- **WHEN** a Mac is enrolled with `vault key enroll` and another with `vault-key-code enroll`, a passkey is added to the vault of each, and `vault key run` is started with the presence of the person on the first and `vault-key-code open` is run with a right code on the second
- **THEN** the keys are open on each

#### Scenario: A run after the master password was taken out

- **WHEN** a Mac is enrolled with the master password, a passkey is added, the master password is taken out, and `vault key run` is started and the person gives their presence
- **THEN** the command of the run is started, and a request of it is sent on with the value of the key

#### Scenario: Other acts on a file without a master password

- **WHEN** the file of the vault has no field `password`, `vault key enroll` is run and the person types the recovery key, and `vault key stand` is started with a key of that vault and the person gives their presence
- **THEN** the enrollment ends with 0, and a request to the standing address is sent on with the value of the key

#### Scenario: A code after the master password was taken out

- **WHEN** the same is done on a Mac that is enrolled with `vault-key-code`, and `vault-key-code open` is run with a right code
- **THEN** the keys are open
