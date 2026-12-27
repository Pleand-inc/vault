## RENAMED Requirements

- FROM: `### Requirement: `vault add` takes the mark away with another password`
- TO: `### Requirement: `vault login add` and `vault key add --vault` take the mark away with another password`

## MODIFIED Requirements

### Requirement: Each program that writes the file keeps the company of an entry

The vault program and the extension SHALL leave the fields `company`, `passwordToChangeSince`, `passkeyToChangeSince` and `movedTo` of each entry as they were when they write the file for another reason than those that this spec and the specs `passwords-that-the-vault-changes` and `passkeys-of-services` give.

#### Scenario: The vault program writes another entry

- **WHEN** a file holds an entry of A with the fields `company`, `passwordToChangeSince` and `passkeyToChangeSince` and an entry with the field `movedTo`, and `vault login add` and `vault key add --vault` each add an entry and `vault login remove` and `vault key remove --vault` each take out another one
- **THEN** the two entries hold the four fields with their values, and the added entries have none of them

#### Scenario: The extension writes an entry

- **WHEN** the note of an entry of A that has the fields `company`, `passwordToChangeSince` and `passkeyToChangeSince` is changed in the popup, the file holds an entry with the field `movedTo` too, and an entry is received from a paired device
- **THEN** the two entries hold the four fields with their values

### Requirement: The fill, `vault` and `vault-key` use an entry of a company as one of the person

An entry of a company SHALL be filled into a page, listed by `vault login list` or `vault key list --vault` and used by `vault key run` as an entry without the field `company` is.

#### Scenario: An entry of a company in each program

- **WHEN** the file of E1 holds a login of A for `https://example.com` and a key of A, the login is filled from the popup and from the icon in the field, `vault login list` and `vault key list --vault` are run, and `vault key run` names the key
- **THEN** the page holds the user name and the password, the first list holds the title of the login and the second that of the key, and the command of the run is served with the key

### Requirement: `vault login add` and `vault key add --vault` take the mark away with another password

When `vault login add` writes to an entry that exists a password, or `vault key add --vault` a value, that differs from the one that the entry held, it SHALL take the field `passwordToChangeSince` out of the entry. On every other write the vault program SHALL keep the field.

#### Scenario: Another password, and another value of a key

- **WHEN** a login and a key of A have the field, `vault login add <title>` is run for the first and `vault key add <title> --vault --scheme bearer --url https://api.example.com/v1/` for the second, each is confirmed, and another password and another value are typed
- **THEN** neither entry has the field, and both keep the field `company` with its value

#### Scenario: A write that leaves the password

- **WHEN** `vault login add` is run three times on a login of A with the field, once with another address of mail and Enter at the password, once with the password that the entry held typed again, and once without the confirmation
- **THEN** each time the entry has the field with its value

### Requirement: `vault` and `vault-key` pass over the old entry of a move

While the file holds an entry with the field `movedTo` and the entry that the field names, `vault` SHALL neither list nor change the first, and `vault-key` SHALL open no key from it. `vault login remove` and `vault key remove --vault` SHALL take out of the file, with the entry that a person removes, each older entry whose fields `movedTo` lead to it, however many moves there were. An entry whose field `movedTo` names no entry of the file SHALL be used by both programs as one without the field, and so SHALL each of the entries whose fields `movedTo` lead from one to the next and back to the first. A removal of one entry of such a circle SHALL leave the others of the circle in the file, and of the older entries outside the circle it SHALL take out those whose fields `movedTo` lead to the removed entry before they lead to another one of the circle.

#### Scenario: Two entries that name each other in the programs

- **WHEN** a file holds a login and a key of which the field `movedTo` of each names the other, `vault login list` and `vault key list --vault` are run, and `vault key run` names the key
- **THEN** the first list holds the login and the second the key, and the command is served with the key

#### Scenario: Three entries whose moves lead back to the first

- **WHEN** a file holds a login, a key and another login whose fields `movedTo` lead from the first to the second, from the second to the third and from the third to the first, `vault login list` and `vault key list --vault` are run, and `vault key run` names the key
- **THEN** the first list holds the two logins and the second the key, and the command is served with the key

#### Scenario: A removal of one of three entries whose moves lead back to the first

- **WHEN** a file holds three such entries, one older entry whose field `movedTo` names the first of them and one whose field names the second, and `vault login remove` of the first is run and confirmed
- **THEN** the file holds the second, the third and the older entry of the second as they were, and neither the first nor its older entry

#### Scenario: The vault program

- **WHEN** a file holds the old entry of a login that moved and the new one, both with the same title, and `vault login list`, `vault login add <title>` with another password and `vault login remove <title>` are run in this order, each confirmed
- **THEN** the list holds the title once, after `vault login add` the new entry has the other password and the old one what it had, and after `vault login remove` the file holds neither

#### Scenario: A run of a key that moved

- **WHEN** a file holds the old entry of a key that moved and the new one with another value, both with the same name, `vault key run` names the key, and the command sends a request
- **THEN** the service receives the request once, with the new value

#### Scenario: A removal of a key that moved twice

- **WHEN** a file holds a login and the three entries of a key that moved twice, all three with the same name and each with another value, `vault login list` and `vault key list --vault` are run, `vault key run` names the key and the command sends a request, `vault key remove --vault` of the key is run and confirmed, the keys that `vault-key` holds open are locked, and the two lists and `vault key run` are run again
- **THEN** the list of the keys holds the key once and the service receives the value of the third entry, and after the removal the file holds the login alone, the list of the logins holds it, the list of the keys holds no key, and `vault key run` finds no key of that name

#### Scenario: A mark that names no entry of the file

- **WHEN** a file holds a login and a key whose fields `movedTo` name identifiers that no entry has, `vault login list` and `vault key list --vault` are run, and `vault key run` names the key
- **THEN** the first list holds the login and the second the key, and the command is served with the key
