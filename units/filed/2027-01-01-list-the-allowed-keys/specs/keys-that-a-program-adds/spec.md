## MODIFIED Requirements

### Requirement: `vault key list` names the added keys

`vault key list` SHALL print one line for each added key, in the order of the names and then of the environments: its name, its environment, its scheme, the host of its address, the day on which it was added and the day of its end, with a word that says so when that day has passed, and words that say so when the key waits for the vault as the spec `added-keys-for-the-vault` says. It SHALL send no request but the one for the allowed keys, which the spec `keys-allowed-to-a-computer` gives. It SHALL print no value, ask no person and open no added key, and SHALL say that the Mac has no added key when it has none and names no allowed one.

#### Scenario: A list

- **WHEN** the file holds `records` of `staging` for `https://api.example.com/v1` with the scheme `bearer`, added on 2026-12-01, that ended yesterday, `database` of the scheme `variable`, whose day of the end is tomorrow, and `records` of `development`, and `vault key list` is started while the helper of `vault` ends with 1 for each act
- **THEN** it prints `database` with `variable` and the day of its end without the word for a key that ended, then `records` of `development`, then `records` of `staging` with `bearer`, `api.example.com`, `2026-12-01`, the day of its end and the word for a key that ended, and no value, and the helper was not started

#### Scenario: No added key

- **WHEN** `vault key list` is run on a Mac that has no file of the added keys, and in another run on one from whose file the only key was removed
- **THEN** each time it ends with 0 and says that there is none

#### Scenario: A key that waits for the vault

- **WHEN** `records` was added on a Mac whose commands are connected, `plain` with `--only-here`, and `vault key list` is started while the server of the account gives no answer
- **THEN** the line of `records` says that it waits for the vault, and that of `plain` does not
