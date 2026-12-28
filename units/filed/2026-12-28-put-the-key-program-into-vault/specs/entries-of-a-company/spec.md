## RENAMED Requirements

- FROM: `### Requirement: The fill, `vault` and `vault-key` use an entry of a company as one of the person`
- TO: `### Requirement: The fill and `vault` use an entry of a company as one of the person`

- FROM: `### Requirement: `vault` and `vault-key` pass over the old entry of a move`
- TO: `### Requirement: `vault` passes over the old entry of a move`

## MODIFIED Requirements

### Requirement: The fill and `vault` use an entry of a company as one of the person

An entry of a company SHALL be filled into a page, listed by `vault login list` or `vault key list --vault` and used by `vault key run` as an entry without the field `company` is.

#### Scenario: An entry of a company in each program

- **WHEN** the file of E1 holds a login of A for `https://example.com` and a key of A, the login is filled from the popup and from the icon in the field, `vault login list` and `vault key list --vault` are run, and `vault key run` names the key
- **THEN** the page holds the user name and the password, the first list holds the title of the login and the second that of the key, and the command of the run is served with the key

### Requirement: `vault` passes over the old entry of a move

While the file holds an entry with the field `movedTo` and the entry that the field names, `vault` SHALL neither list nor change the first, and the process that holds the keys SHALL open no key from it. `vault login remove` and `vault key remove --vault` SHALL take out of the file, with the entry that a person removes, each older entry whose fields `movedTo` lead to it, however many moves there were. An entry whose field `movedTo` names no entry of the file SHALL be used by both as one without the field, and so SHALL each of the entries whose fields `movedTo` lead from one to the next and back to the first. A removal of one entry of such a circle SHALL leave the others of the circle in the file, and of the older entries outside the circle it SHALL take out those whose fields `movedTo` lead to the removed entry before they lead to another one of the circle.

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

- **WHEN** a file holds a login and the three entries of a key that moved twice, all three with the same name and each with another value, `vault login list` and `vault key list --vault` are run, `vault key run` names the key and the command sends a request, `vault key remove --vault` of the key is run and confirmed, the keys that the process holds open are locked, and the two lists and `vault key run` are run again
- **THEN** the list of the keys holds the key once and the service receives the value of the third entry, and after the removal the file holds the login alone, the list of the logins holds it, the list of the keys holds no key, and `vault key run` finds no key of that name

#### Scenario: A mark that names no entry of the file

- **WHEN** a file holds a login and a key whose fields `movedTo` name identifiers that no entry has, `vault login list` and `vault key list --vault` are run, and `vault key run` names the key
- **THEN** the first list holds the login and the second the key, and the command is served with the key

### Requirement: A device that is no longer in a company removes its entries and its keys

When the answer 200 to `GET /api/companies` does not hold a company, or the state of a company says that the enrollment of this device ended, the device SHALL remove each entry of that company from its file but those that it made or changed and did not send, and each key, each agreement and the name of that company from its storage. It SHALL send no deletion for them. It SHALL keep the entries of the person and of each other company. The keys that the process of the spec `keys-for-commands` holds open SHALL stay as they are until its window ends or `vault key lock`.

#### Scenario: A person who left

- **WHEN** Q is a member of A and of B, E1 shares the entries of both, its file holds two entries of A that it matched, a third one of A that E1 made and did not send, one of B and one of Q, the server says that Q is no longer a member of A, and E1 matches
- **THEN** the file of E1 holds the entry of B, that of Q and the third one alone, what E1 keeps opens to no key, no agreement and no name of A and to the key of B, no `PUT` was sent for the two, and D1 still holds them

#### Scenario: A key that the process holds open

- **WHEN** the file of E1 holds a key of A, `vault key run` on the same computer opened the keys, E1 removes the entries of A because Q left, a run names that key, the keys are closed by `vault key lock`, and in another case by the end of the window, the keys are opened again, and a run names the key once more
- **THEN** in each case the first run is served with the key, and the second finds no key of that name

#### Scenario: An enrollment that an admin ended

- **WHEN** the person of D1 ended the enrollment of E1, and E1 matches
- **THEN** the file of E1 holds no entry of A, what E1 keeps opens to no key, no agreement and no name of A, and E1 sends no enrollment for A again

#### Scenario: A person who came back

- **WHEN** E1 removed the entries of A because Q left, the key turned, Q is a member again, and D1 matches and then E1
- **THEN** D1 wrote a wrapping of the generation 2 for E1 without a press, and the file of E1 holds the entries of A again
