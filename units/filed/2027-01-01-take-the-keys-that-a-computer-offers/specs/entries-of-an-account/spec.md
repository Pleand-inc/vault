## MODIFIED Requirements

### Requirement: A match reads a ciphertext only for an entry that it has to read

A match SHALL read the list of the entries of the account once, and SHALL read a ciphertext only for an entry that is changed on the account, and for one that is deleted on the account while the file holds it. The list that a device reads again before it writes an offered key, as the spec `keys-offered-by-a-computer` says, comes after the match.

#### Scenario: A match with nothing new

- **WHEN** D1, whose person is in no company, matched, nothing changed on either side, and D1 matches again
- **THEN** the match sent one `GET /api/entries` without an identifier, and the run sent after it one `GET /api/companies`, one `GET /api/offered-keys` as the spec `keys-offered-by-a-computer` gives it, one `GET /api/words-of-the-shops` as the spec `passwords-that-the-vault-changes` gives it, and no other request

#### Scenario: Two entries of ten changed on the account

- **WHEN** D1 and D2 matched ten entries, D1 changed one and deleted another and matched, the account lists a further entry as deleted that D2 never held, and D2 matches
- **THEN** D2 read the ciphertexts of the two identifiers and of no other
