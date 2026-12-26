## MODIFIED Requirements

### Requirement: The icon of the extension shows how many approvals wait

While approvals wait, the icon SHALL show their number, in the place of the number of the received entries. When none waits any more, when the vault locks, and when the connection of the device is marked as ended, it SHALL show the number of the received entries again, or without one that of the keys with a new mark of the spec `uses-of-keys`, or none.

#### Scenario: Two approvals

- **WHEN** an approval of A and one of another asking device wait
- **THEN** the icon of D2 shows 2

#### Scenario: Approvals beside received entries

- **WHEN** D2 received three entries that its person did not see, an approval waits, and it is answered on D1
- **THEN** the icon of D2 shows 1, and 3 within 35 seconds after the answer

#### Scenario: The last approval without received entries

- **WHEN** an approval waits, D2 has no received entry that its person did not see, and the approval is answered on D1
- **THEN** the icon of D2 shows 1, and no number within 35 seconds after the answer

#### Scenario: A lock while an approval waits

- **WHEN** an approval waits, and the vault of D2 locks
- **THEN** the icon shows no number

#### Scenario: A lock beside received entries

- **WHEN** D2 received three entries that its person did not see, an approval waits, and the vault of D2 locks
- **THEN** the icon shows 3

#### Scenario: The end of the connection while an approval waits

- **WHEN** an approval waits, D1 ends D2, and a match of D2 learns of it
- **THEN** the icon of D2 shows no number

#### Scenario: The last approval beside keys with a mark

- **WHEN** two keys got a mark that the person did not see, D2 has no received entry that its person did not see, an approval waits, and it is answered on D1, in another run the vault of D2 locks, and in a third D1 ends D2 and a match of D2 learns of it
- **THEN** the icon of D2 shows 1, and then 2 in each run
