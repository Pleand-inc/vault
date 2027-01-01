## MODIFIED Requirements

### Requirement: `vault key add` takes a key from its standard input

`vault key add <name> --scheme <scheme>` SHALL take the value of the key from its standard input and write the key into the file of the added keys, `added-keys.json` in the folder of the settings file, which its owner alone reads and writes. It SHALL take `--scheme <scheme>`, `--url <address>`, `--environment <environment>`, `--until <day>`, `--access-key-id <id>` and the word `--only-here` in any order after the name. The spec `added-keys-for-the-vault` says which keys it also offers to the vault of the person, and what `--only-here` keeps from it. It SHALL ask nothing, need no terminal, ask for no presence, no code and no other device, and read no file of a vault. It SHALL take one line feed off the end of the value, and no second one. After the write its output SHALL be one line that holds the name, and the environment when the key has one, and it SHALL end with 0. Commands that write the file at one time SHALL each leave their change.

#### Scenario: A key that is added

- **WHEN** no process holds keys, the user may not read the file of the vault of the Mac, and `vault key add records --scheme bearer --url https://api.example.com --environment staging` is started without a terminal, with `the-value` and a line feed as its standard input
- **THEN** it ends with 0 without a prompt of macOS, its output is one line that holds `records` and `staging` and not `the-value`, and the file of the added keys holds one key, which a run opens as `the-value`

#### Scenario: Options in another order

- **WHEN** `vault key add store --access-key-id AKIDEXAMPLE --until 2027-06-30 --url https://s3.example.com --scheme sigv4` is started with a value
- **THEN** the file holds the key with that identifier and that day, and a request of a run of `store` is signed with the identifier and the value

#### Scenario: Two line feeds at the end

- **WHEN** `vault key add signer --scheme variable` is started with `the-value` and two line feeds
- **THEN** a run gives its command `the-value` and one line feed

#### Scenario: An add beside a removal

- **WHEN** one command adds `first` and another removes `third` at one time, from a file that holds `second` and `third`
- **THEN** the file holds `first` and `second`

#### Scenario: Two first adds

- **WHEN** a Mac has no file of the added keys, and two commands add `first` and `second` at one time
- **THEN** the file holds both keys, and a run opens each

#### Scenario: The file of another user

- **WHEN** a key was added
- **THEN** the file of the added keys gives no other user a right to read or to write it

#### Scenario: The word that keeps a key on the Mac

- **WHEN** `vault key add records --only-here --scheme bearer --url https://api.example.com` is started with a value, `vault key add other --scheme bearer --url https://api.example.com --only-here` too, and in another run with `--only-here` twice
- **THEN** the first two add their keys, and the last ends with 2, names `--only-here` and adds nothing

### Requirement: `vault key list` names the added keys

`vault key list` SHALL print one line for each added key, in the order of the names and then of the environments: its name, its environment, its scheme, the host of its address, the day on which it was added and the day of its end, with a word that says so when that day has passed, and words that say so when the key waits for the vault as the spec `added-keys-for-the-vault` says. It SHALL send no request. It SHALL print no value, ask no person and open no key, and SHALL say that the Mac has no added key when it has none.

#### Scenario: A list

- **WHEN** the file holds `records` of `staging` for `https://api.example.com/v1` with the scheme `bearer`, added on 2026-12-01, that ended yesterday, `database` of the scheme `variable`, whose day of the end is tomorrow, and `records` of `development`, and `vault key list` is started while the helper of `vault` ends with 1 for each act
- **THEN** it prints `database` with `variable` and the day of its end without the word for a key that ended, then `records` of `development`, then `records` of `staging` with `bearer`, `api.example.com`, `2026-12-01`, the day of its end and the word for a key that ended, and no value, and the helper was not started

#### Scenario: No added key

- **WHEN** `vault key list` is run on a Mac that has no file of the added keys, and in another run on one from whose file the only key was removed
- **THEN** each time it ends with 0 and says that there is none

#### Scenario: A key that waits for the vault

- **WHEN** `records` was added on a Mac whose commands are connected, `plain` with `--only-here`, and `vault key list` is started while the server of the account gives no answer
- **THEN** the line of `records` says that it waits for the vault, and that of `plain` does not
