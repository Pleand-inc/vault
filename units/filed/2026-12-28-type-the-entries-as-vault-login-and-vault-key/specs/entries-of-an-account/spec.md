## MODIFIED Requirements

### Requirement: The vault program reads a file that a match wrote

A match SHALL leave the file of the vault in the format `chrome-vault` of the version 1, with the identifier of the vault, the key of the file and each wrapping of that key, those of the passkeys among them, as they were.

#### Scenario: The file after a match

- **WHEN** D2, with an empty vault, matched the entries of D1, and `vault login list` and `vault key list --vault` are run on the file of D2
- **THEN** the two list the titles of the entries of D1, the file has the identifier of the vault and the two wrappings of its key as before the match, and it opens with the master password and with the recovery key of D2

#### Scenario: The passkeys after a match

- **WHEN** the file of D2 has two passkeys and no master password, and D2 matches an entry of D1 into it
- **THEN** the file holds the entry, the two slots of `passkeys` and the field `recovery` as before the match, and no field `password`, and each passkey opens it
