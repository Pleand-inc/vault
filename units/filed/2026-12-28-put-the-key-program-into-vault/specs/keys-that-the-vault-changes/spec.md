## MODIFIED Requirements

### Requirement: A new key that was tried becomes the present one

The device SHALL then write the new value as `password`, `passwordChangedAt` with the `since` of the change, and into `keysAtTheIssuer` the new key with its identifier and the replaced one with `until` seven days after the write. It SHALL take `keyBeingMade`, `changeFailure` and `passwordToChangeSince` out, but leave a `passwordToChangeSince` that is later than `since`. It SHALL leave the other keys of the list and every other field but `updatedAt`, and match after the write.

#### Scenario: A change from its beginning to its end

- **WHEN** K holds a `changeFailure` and `passwordToChangeSince`, the alarm comes, and the change ends
- **THEN** K holds the value that the test issuer made, `passwordChangedAt` with the time at which the change began, `keysAtTheIssuer` with the new key and its identifier and with `old-key-1` and an `until` seven days later, and none of the three other fields, its name, address, scheme, environment, level, note and `change` are as they were, and D2 holds the same after its next match

#### Scenario: A list that holds an earlier key

- **WHEN** `keysAtTheIssuer` of K holds an earlier replaced key with `triedAt`, and K is changed
- **THEN** the list holds that key as it was, beside the new key and `old-key-1`

#### Scenario: The note is changed during the change

- **WHEN** the person saves another note of K while the test issuer makes the key
- **THEN** K holds that note and the new value

#### Scenario: A key that is moved during the change

- **WHEN** the person moves K to a company whose entries the device shares while the test issuer makes the key
- **THEN** the entry in the company holds the new value, and the old entry of the move the value `old-key-1`

#### Scenario: A mark that comes during the change

- **WHEN** a match gives K a `passwordToChangeSince` that is later than the beginning of the change that goes on
- **THEN** K holds the new value and that mark, and the next alarm changes it again

#### Scenario: The file as `vault key run` uses it

- **WHEN** the process that holds the keys reads the file that a change wrote
- **THEN** a run that names `db-dev` finds one key, with the new value, and the values in `keysAtTheIssuer` are in nothing that the process answers or `vault key run` prints
