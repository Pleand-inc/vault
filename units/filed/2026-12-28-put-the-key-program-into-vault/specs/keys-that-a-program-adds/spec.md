## MODIFIED Requirements

### Requirement: An added key is sealed to a key of the Mac that asks no person

The command SHALL seal the value to an enclave key of the Mac that is used without a prompt. It SHALL have the helper that the spec `keys-for-commands` describes make that key when the file of the added keys holds none, and SHALL seal each later key to the one that the file holds. The file SHALL hold no value in the clear. The name, the environment, the scheme, the address, the identifier of the access key and the day of the end of a key SHALL be bound to its sealed value: a key of which one of them was changed in the file opens for no run. A key SHALL open on the Mac that added it, also after a later install, and on no other Mac.

#### Scenario: The first add makes the key

- **WHEN** a Mac has no file of the added keys, and `first` and then `second` are added
- **THEN** the helper of `vault` was asked once to make a key, of the kind that asks no person, and a run opens `first` and a run opens `second`

#### Scenario: What the file holds

- **WHEN** `records` was added with the value `the-value`, and the file is read
- **THEN** it holds the name, the environment, the scheme, the address and the day on which the key was added, and no `the-value` in any encoding of base64 or of hexadecimal digits

#### Scenario: A field that was changed

- **WHEN** the address of `records` is changed in the file to `https://other.example.com`, and in other runs its name, its environment, its scheme, the identifier of its access key and the day of its end
- **THEN** each time a run of that key ends with 1 without starting its command, says that the added key does not open, and sends no request

#### Scenario: A file on another Mac

- **WHEN** the file of the added keys of one Mac is put on a Mac with another enclave key
- **THEN** a run of its key ends with 1 and starts no command

#### Scenario: A key that an earlier install added

- **WHEN** the `vault-key` of an earlier install added `records` with the scheme `variable` and the value `the-value`, `vault` is then installed on the same Mac, and `vault key run records VALUE -- <command>` is run
- **THEN** the command sees `the-value` as `VALUE`, no presence was asked, and the file of the added keys has the bytes that it had

### Requirement: An add ends with 0 only for a key that the Mac opens

Before the command writes, it SHALL have the Mac open what it sealed. When the Mac does not open it, or makes no enclave key, the command SHALL end with 1 and write nothing: it SHALL say that the screen is locked when it is, and else that this Mac does not open the added keys of the file, with the path of the file.

#### Scenario: A file that came from another Mac

- **WHEN** the file of the added keys came from another Mac, and a key is added
- **THEN** the add ends with 1, says that this Mac does not open the added keys of the file, names the path of the file, and the file is as before

#### Scenario: A Mac that makes no key

- **WHEN** the helper of `vault` ends with 1 when it is asked to make the key
- **THEN** the add ends with 1, says that this Mac does not open the added keys of the file, names the path that the file would have, and writes no file

#### Scenario: An add while the screen is locked

- **WHEN** the screen of the Mac is locked, and a key is added
- **THEN** the add ends with 1, says that the screen is locked, and the file is as before

### Requirement: A run gives a key of the scheme `variable` to its command as the value of one variable

`vault key run <name> <variable> -- <command>` SHALL start the command with the environment of the run and one more variable, which holds the value of the added key of that name whose scheme is `variable`. It SHALL take `--environment <environment>` after the name. It SHALL give no address and no token, and SHALL listen at no port. It SHALL end with the status of its command. The command keeps the value that it got. The value SHALL be in no output of `vault` but the answer of its helper, which the run alone reads, and in no line of the record.

#### Scenario: The variable

- **WHEN** `database` was added with `--scheme variable --environment production` and the value `the-address`, and `vault key run database --environment production DATABASE_URL -- <command>` is started with `OTHER=kept` in its environment and a command that ends with 7
- **THEN** the command sees `the-address` as `DATABASE_URL`, `kept` as `OTHER`, and no further variable of the run, `vault` listens at no port while it goes on, the run ends with 7, and neither its output nor the record holds `the-address`

#### Scenario: A key that is replaced while the command goes on

- **WHEN** the command of a run of `database` goes on with `the-address` as `DATABASE_URL`, `database` is removed and added again with the value `another-address`, and the command then writes its `DATABASE_URL`
- **THEN** it writes `the-address`

### Requirement: `vault key list` names the added keys

`vault key list` SHALL print one line for each added key, in the order of the names and then of the environments: its name, its environment, its scheme, the host of its address, the day on which it was added and the day of its end, with a word that says so when that day has passed. It SHALL print no value, ask no person and open no key, and SHALL say that the Mac has no added key when it has none.

#### Scenario: A list

- **WHEN** the file holds `records` of `staging` for `https://api.example.com/v1` with the scheme `bearer`, added on 2026-12-01, that ended yesterday, `database` of the scheme `variable`, whose day of the end is tomorrow, and `records` of `development`, and `vault key list` is started while the helper of `vault` ends with 1 for each act
- **THEN** it prints `database` with `variable` and the day of its end without the word for a key that ended, then `records` of `development`, then `records` of `staging` with `bearer`, `api.example.com`, `2026-12-01`, the day of its end and the word for a key that ended, and no value, and the helper was not started

#### Scenario: No added key

- **WHEN** `vault key list` is run on a Mac that has no file of the added keys, and in another run on one from whose file the only key was removed
- **THEN** each time it ends with 0 and says that there is none
