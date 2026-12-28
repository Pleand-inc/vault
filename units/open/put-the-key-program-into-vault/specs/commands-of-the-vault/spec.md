## MODIFIED Requirements

### Requirement: `vault` prints its help

`vault` SHALL print the list of its commands with their options on the standard output and end with 0 for no command, for `help`, and for a command that it does not know that is given `--help` or `-h`. For a group of commands without an act, and for a group with `--help` or `-h`, it SHALL print the lines of that group alone and end with 0. For the group `otp` that holds with or without an act and whatever other words follow. For the groups `file`, `login`, `master`, `chrome` and `update` it holds with or without an act and wherever `--help` or `-h` stands on the command line, before the group too, other than for `vault update` with an old option, which the requirement of the old words takes, and for a command line with `--key` or with an option that `vault` does not know, which their requirements take. For the group `key` it holds for `--help` or `-h` before `key`, as the first word after `key`, as the first word after an act of the group, and wherever it stands after `add`, `list` or `remove` when `--vault` stands there too: any other one is a word of the act, which gets it with the others. It SHALL ask nothing then, send no request, and open neither the terminal nor the file of the vault.

#### Scenario: Each way to the help

- **WHEN** `vault`, `vault help`, `vault show --help` and `vault show -h` are run without a controlling terminal
- **THEN** each prints on the standard output a line for `version`, a line for each of `login add`, `login list` and `login remove`, a line for each of `file init`, `file where`, `file use`, `master change`, `master recover`, `master recovery-key`, `chrome connect`, `chrome disconnect`, `update check`, `update install` and `update source`, a line for each of `otp enroll`, `otp open` and `otp forget`, and a line for each of `key add`, `key list`, `key remove`, `key run`, `key stand`, `key record`, `key state`, `key lock` and `key enroll`, and a line for each of `key add`, `key list` and `key remove` with `--vault`, prints no line that starts with an old word of a command, writes nothing on the standard error, and ends with 0

#### Scenario: The options in the help

- **WHEN** `vault help` is run
- **THEN** it names `--url` at `login add`, `--scheme`, `--url`, `--environment`, `--asked`, `--open` and `--maker` at `key add` with `--vault`, `--environment` at `key remove` with `--vault`, `--key-file` at `master recover`, `--dir` at `chrome connect` and at `chrome disconnect`, `--yes` at `update install`, `--token` at `update source`, `--scheme`, `--url`, `--environment`, `--until` and `--access-key-id` at `key add` without `--vault`, `--environment` at `key remove` without `--vault`, `--environment` and `--then` at `key run` and at `key stand`, and `--last` at `key record`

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

### Requirement: `vault` refuses a command line that it does not know

For a command that it does not know without `--help` and `-h`, an option that it does not know and an option without its value, `vault` SHALL name what is wrong on the standard error, end with 64, and open neither the terminal nor the file of the vault. `--vault` SHALL be an option that it knows among the words after the act of `key add`, `key list` and `key remove` alone. Among the words after `otp` and after another act of `key` it is a word of that command.

#### Scenario: An unknown command

- **WHEN** `vault show Mail` is run
- **THEN** it says `vault: 알 수 없는 명령 "show". vault help 를 보세요.` on the standard error, writes nothing on the standard output, and ends with 64

#### Scenario: An unknown option

- **WHEN** `vault login add Mail --password old` is run
- **THEN** it says `vault: 알 수 없는 옵션: --password` on the standard error, writes nothing on the standard output, and ends with 64

#### Scenario: An option without its value

- **WHEN** `vault login add Mail --url`, `vault key add records --vault --scheme`, `vault key remove records --vault --environment`, `vault chrome connect --dir` and `vault master recover --key-file` are run
- **THEN** each names its last word on the standard error as an option that needs a value and ends with 64

#### Scenario: An option after an act of `key` without `--vault`

- **WHEN** `vault key add records --url` and `vault key lock --bogus` are run on macOS, and on Linux with `vault-key-presence` beside `vault`
- **THEN** each writes on the standard error the message of its act and no line that begins with `vault: `, the first message names `--url` as an option that needs a value, and each ends with 2

#### Scenario: Neither the terminal nor the file is opened

- **WHEN** `vault show Mail`, `vault login add Mail --password old` and `vault login add Mail --url` are run on macOS without a controlling terminal, and `VAULT_FILE` names a named pipe into which nobody writes
- **THEN** each ends with 64 at once, and none says that it needs a terminal

#### Scenario: `--vault` at a command that does not take it

- **WHEN** `vault login list --vault`, `vault login add Mail --vault`, `vault master change --vault`, `vault file where --vault` and `vault --vault key list` are run on macOS without a controlling terminal, where `VAULT_FILE` names a named pipe into which nobody writes
- **THEN** each says `vault: 알 수 없는 옵션: --vault` on the standard error, writes nothing on the standard output, and ends with 64 at once

#### Scenario: `--vault` as a word of another command

- **WHEN** `vault otp enroll --vault`, `vault key lock --vault` and `vault key run records VALUE -- <command> --vault` of an added key of the scheme `variable` are run on macOS, and on Linux with `vault-key-presence` beside `vault`
- **THEN** the first ends with 64 and writes the three forms that the spec `keys-by-a-code` gives, the second ends with 2, the command of the third gets `--vault` as its last word, and none says `알 수 없는 옵션: --vault`

### Requirement: The old option `--key` ends with the option that took its place

`vault` with `--key`, with a value after it, as `--key=<value>` or as the last word of the command line, SHALL write on the standard error the one line `vault: --key 는 --scheme 으로 바뀌었습니다`, whatever else stands on the command line, a word of the help among it. It SHALL write nothing on the standard output, end with 64, and open neither the terminal nor the file of the vault. An old word on the same command line ends with the line of that word. The words after `otp`, and those after an act of `key` on a command line without `--vault` after the act, are no words that this requirement reads.

#### Scenario: The old option at each kind of command

- **WHEN** `vault login add Mail --key bearer`, `vault login add Mail --key bearer --help`, `vault key add records --vault --key bearer --url https://api.example.com/`, `vault key remove records --vault --key bearer`, `vault file where --key bearer`, `vault --key bearer key list`, `vault login add Mail --bogus --key bearer` and `vault login show --key bearer` are run on macOS without a controlling terminal, where `VAULT_FILE` names a named pipe into which nobody writes
- **THEN** each writes on the standard error `vault: --key 는 --scheme 으로 바뀌었습니다` and no other line, writes nothing on the standard output, and ends with 64 at once

#### Scenario: The old option in one word and as the last word

- **WHEN** `vault login add Mail --key=bearer`, `vault key add records --vault --key=bearer`, `vault login add Mail --key` and `vault key add records --vault --key` are run on macOS without a controlling terminal, where `VAULT_FILE` names a named pipe into which nobody writes
- **THEN** each writes that line on the standard error and no other line, writes nothing on the standard output, and ends with 64 at once

#### Scenario: The old option beside an old word

- **WHEN** `vault add Mail --key bearer`, `vault --key bearer list` and `vault passwd --key` are run
- **THEN** each writes on the standard error the line of its old word and no line on `--scheme`, writes nothing on the standard output, and ends with 64

#### Scenario: The old option after an act of `key` without `--vault`

- **WHEN** `vault key add records --key bearer`, `vault key lock --key x` and `vault key run records VALUE -- <command> --key x` of an added key of the scheme `variable` are run on macOS, and on Linux with `vault-key-presence` beside `vault`
- **THEN** the first two end with 2, the command of the third gets `--key` and `x` as its last words, and none writes `vault: --key 는 --scheme 으로 바뀌었습니다`

#### Scenario: The old option after an act of `otp`

- **WHEN** `vault otp enroll --key x` is run
- **THEN** it ends with 64 and writes the three forms on the standard error, as the spec `keys-by-a-code` says of an option after `enroll`, and no line on `--scheme`
