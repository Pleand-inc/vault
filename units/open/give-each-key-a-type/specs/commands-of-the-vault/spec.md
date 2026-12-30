## MODIFIED Requirements

### Requirement: `vault` prints its help

`vault` SHALL print the list of its commands with their options on the standard output and end with 0 for no command, for `help`, and for a command that it does not know that is given `--help` or `-h`. For a group of commands without an act, and for a group with `--help` or `-h`, it SHALL print the lines of that group alone and end with 0. For the group `otp` that holds with or without an act and whatever other words follow. For the groups `file`, `login`, `master`, `chrome` and `update` it holds with or without an act and wherever `--help` or `-h` stands on the command line, before the group too, other than for `vault update` with an old option, which the requirement of the old words takes, and for a command line with `--key` or with an option that `vault` does not know, which their requirements take. For the group `key` it holds for `--help` or `-h` before `key`, as the first word after `key`, as the first word after an act of the group, and wherever it stands after `add`, `list` or `remove` when `--vault` stands there too: any other one is a word of the act, which gets it with the others. Below `key add` with `--vault` the help SHALL name the words that `--type` takes: the six types and `none`. It SHALL ask nothing then, send no request, and open neither the terminal nor the file of the vault.

#### Scenario: Each way to the help

- **WHEN** `vault`, `vault help`, `vault show --help` and `vault show -h` are run without a controlling terminal
- **THEN** each prints on the standard output a line for `version`, a line for each of `login add`, `login list` and `login remove`, a line for each of `file init`, `file where`, `file use`, `master change`, `master recover`, `master recovery-key`, `chrome connect`, `chrome disconnect`, `update check`, `update install` and `update source`, a line for each of `otp enroll`, `otp open` and `otp forget`, and a line for each of `key add`, `key list`, `key remove`, `key run`, `key stand`, `key record`, `key state`, `key lock` and `key enroll`, and a line for each of `key add`, `key list` and `key remove` with `--vault`, prints no line that starts with an old word of a command, writes nothing on the standard error, and ends with 0

#### Scenario: The options in the help

- **WHEN** `vault help` is run
- **THEN** it names `--url` at `login add`, `--scheme`, `--url`, `--environment`, `--type`, `--asked`, `--open` and `--maker` at `key add` with `--vault`, `--environment` at `key remove` with `--vault`, `--key-file` at `master recover`, `--dir` at `chrome connect` and at `chrome disconnect`, `--yes` at `update install`, `--token` at `update source`, `--scheme`, `--url`, `--environment`, `--until` and `--access-key-id` at `key add` without `--vault`, `--environment` at `key remove` without `--vault`, `--environment` and `--then` at `key run` and at `key stand`, and `--last` at `key record`

#### Scenario: The words of a type in the help

- **WHEN** `vault help` and `vault key --help` are run
- **THEN** each names `service-management`, `sending-and-malls`, `customer-data`, `server-secrets`, `usage-fees`, `team-internal` and `none` at `--type`, in the lines of `key add` with `--vault`

#### Scenario: A group without an act

- **WHEN** `vault otp`, `vault otp --help`, `vault otp -h`, `vault otp --help enroll`, `vault otp enroll --help`, `vault otp open -h`, `vault otp forget now --help` and `vault otp show --help` are run without a controlling terminal
- **THEN** each prints on the standard output the lines of the help for `otp enroll`, `otp open` and `otp forget` and no line of another command, writes nothing on the standard error, and ends with 0

#### Scenario: The group of the keys

- **WHEN** `vault key`, `vault key --help`, `vault key -h`, `vault --help key`, `vault -h key run records`, `vault key run --help` and `vault key lock -h` are run without a controlling terminal, on macOS, and on Linux without `vault-key-presence` beside `vault`
- **THEN** each prints on the standard output the lines of the help for the nine commands of `key` and for the three with `--vault` and no line of another command, writes nothing on the standard error, and ends with 0

#### Scenario: A `--help` among the words of an act

- **WHEN** `vault key run records VALUE -- <command> --help` of an added key of the scheme `variable`, `vault key remove records --help` and `vault key remove records -h` are run
- **THEN** `vault` prints no help, the command of the run gets `--help` as its last word, and each of the two removals ends with 2

#### Scenario: Each of the four groups

- **WHEN** `vault file`, `vault file --help`, `vault file --help extra`, `vault file use /tmp/other.vault -h`, `vault file show --help`, `vault --help file`, `vault master`, `vault master --help`, `vault master change --help`, `vault --help master`, `vault chrome`, `vault chrome -h`, `vault -h chrome`, `vault chrome connect --dir D --help`, `vault update`, `vault update --help`, `vault --help update` and `vault update install --yes --help` are run without a controlling terminal, where `VAULT_FILE` names a named pipe into which nobody writes and the source of an update counts its requests
- **THEN** each prints on the standard output the lines of the help for the commands of its group, with the lines that go on under a command, and no line of another group, writes nothing on the standard error, ends with 0 at once, the settings file and the folder D are as they were, and no request was sent

#### Scenario: A help opens nothing

- **WHEN** `vault help`, `vault login remove --help`, `vault otp` and `vault key --help` are run on macOS without a controlling terminal, where `VAULT_FILE` names a named pipe into which nobody writes and the source of an update counts its requests
- **THEN** each ends with 0 at once, and no request was sent

#### Scenario: The group of the logins

- **WHEN** `vault login`, `vault login --help`, `vault login add Bank --help`, `vault login list -h`, `vault --help login remove Mail` and `vault login show --help` are run on macOS without a controlling terminal, where `VAULT_FILE` names a named pipe into which nobody writes
- **THEN** each prints on the standard output the lines of the help for `login add`, `login list` and `login remove` and no line of another command, writes nothing on the standard error, and ends with 0 at once

#### Scenario: A word of the help beside `--vault`

- **WHEN** `vault key add records --vault --help`, `vault key list --vault -h`, `vault key remove records --help --vault` and `vault --help key remove records --vault` are run on macOS without a controlling terminal, where `VAULT_FILE` names a named pipe into which nobody writes
- **THEN** each prints on the standard output the lines of the help for the group `key` and no line of another group, writes nothing on the standard error, and ends with 0 at once

#### Scenario: A word of the help beside an option that `vault` does not know

- **WHEN** `vault login --bogus --help` is run
- **THEN** it says `vault: 알 수 없는 옵션: --bogus` on the standard error, writes no line of the help, and ends with 64

#### Scenario: A word of the help beside an old option

- **WHEN** `vault update --check --help` and `vault login --key bearer --help` are run
- **THEN** the first says `vault: vault update --check 는 vault update check 로 바뀌었습니다` and the second `vault: --key 는 --scheme 으로 바뀌었습니다` on the standard error, and each writes no line of the help and ends with 64

### Requirement: An option of an entry takes its value in two forms

`vault` SHALL read an option that takes an address, a scheme, an environment or a type as `--url <value>` and as `--url=<value>`. It SHALL read the value of `--dir` and of `--key-file` in the first form alone, and refuse the second as an option that it does not know.

#### Scenario: Both forms of an option

- **WHEN** a person runs `vault login add One --url one.example.com` and `vault login add Two --url=two.example.com` on V
- **THEN** the entries hold the addresses `https://one.example.com` and `https://two.example.com`

#### Scenario: Both forms at a key

- **WHEN** a person runs `vault key add One --vault --scheme bearer --environment staging --type usage-fees --url https://api.example.com/v1/` and `vault key add Two --vault --scheme=bearer --environment=staging --type=usage-fees --url=https://api.example.com/v1/` on V
- **THEN** both entries are keys with the scheme `bearer`, the environment `staging`, the type `usage-fees` and that address

#### Scenario: The second form at a folder and at a file

- **WHEN** `vault chrome connect --dir=hosts` and `vault master recover --key-file=key.txt` are run
- **THEN** they say `vault: 알 수 없는 옵션: --dir=hosts` and `vault: 알 수 없는 옵션: --key-file=key.txt`, each ends with 64, and no registration is written

#### Scenario: The first form at a folder and at a file

- **WHEN** `vault chrome connect --dir hosts` is run, and a person runs `vault master recover --key-file key.txt` where `key.txt` holds the recovery key of the vault
- **THEN** the folder `hosts` holds the registration, and the second command asks for a new master password and for no recovery key

### Requirement: A login takes no option of a key

`vault login add` and `vault login remove` with `--scheme`, `--environment`, `--type`, `--asked`, `--open` or `--maker` SHALL ask for nothing, change nothing and end with 1. The message of the first SHALL name `vault key add --vault`, and that of the second `vault key remove <name> --vault` with the name that was given, and with `--environment <word>` when one was given.

#### Scenario: Each option of a key at the add

- **WHEN** a person runs `vault login add work-mail` on V with `--scheme bearer --url https://api.example.com/`, with `--environment staging`, with `--type usage-fees`, with `--asked`, with `--open` and with `--maker`
- **THEN** each ends with 1 and names `vault key add --vault` on the standard error, the terminal shows no question, and the file stays

#### Scenario: Each option of a key at the removal

- **WHEN** a person runs `vault login remove Mail` on V with `--environment staging`, with `--scheme bearer`, with `--type usage-fees`, with `--asked`, with `--open` and with `--maker`
- **THEN** each ends with 1, the first names `vault key remove Mail --vault --environment staging` on the standard error and the others `vault key remove Mail --vault` without an environment, the terminal shows no question, and the file stays
