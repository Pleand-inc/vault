## ADDED Requirements

### Requirement: The word `help` beside a group prints the help of that group

`vault help <group>` and `vault <group> help` SHALL print on the standard output the lines of the help for that group alone and end with 0, for each of the groups `file`, `login`, `master`, `chrome`, `otp`, `key` and `update`, on each system. The group is the first word after `help`, or `help` the first word after the group, and the words that follow the two count for nothing. For another first word after `help`, `vault` SHALL print the whole help. An option that `vault help` refuses is refused at `vault help <group>` too, and one that `vault <group> --help` refuses at `vault <group> help`, each with the same line. `vault` SHALL ask nothing then, send no request, and open neither the terminal nor the file of the vault.

#### Scenario: Both forms at each group

- **WHEN** `vault help <group>` and `vault <group> help` are run for each of the seven groups, and `vault help key run`, `vault key help run`, `vault otp help enroll`, `vault login help add Bank` and `vault chrome --dir D help` as well, on macOS, Linux and Windows, without a controlling terminal, where `VAULT_FILE` names a named pipe into which nobody writes and the source of an update counts its requests
- **THEN** each prints on the standard output the lines of the help for the commands of its group and no line of another group, writes nothing on the standard error, ends with 0 at once, and no request was sent

#### Scenario: Another word after `help`

- **WHEN** `vault help version`, `vault help show` and `vault help show key` are run
- **THEN** each prints what `vault help` prints and ends with 0

#### Scenario: The word `help` after an act of a group

- **WHEN** `vault login remove help` is run where a login is named `help`, and `vault file use help`
- **THEN** the first asks about that login, the second writes the path `help` into the settings file, and neither prints a line of the help

#### Scenario: A refused option beside the word `help`

- **WHEN** `vault help key --bogus`, `vault login help --bogus`, `vault key help --key bearer` and `vault update help --check` are run
- **THEN** the first two say `vault: 알 수 없는 옵션: --bogus`, the third `vault: --key 는 --scheme 으로 바뀌었습니다` and the fourth `vault: vault update --check 는 vault update check 로 바뀌었습니다` on the standard error, and each writes nothing on the standard output and ends with 64

### Requirement: The whole help ends with the way to the help of one group

The last line of the whole help SHALL be `한 묶음의 명령만 보려면 vault help key 처럼 묶음의 이름을 적습니다.` The help of a group SHALL not hold it.

#### Scenario: The end of the two helps

- **WHEN** `vault help` and, for each of the seven groups, `vault help <group>` are run
- **THEN** the last line of the first is that line, and no line of the others is

## MODIFIED Requirements

### Requirement: `vault` prints its help

`vault` SHALL print the list of its commands with their options on the standard output and end with 0 for no command, for `help` without the name of a group after it, and for a command that it does not know that is given `--help` or `-h`. For a group of commands without an act, and for a group with `--help` or `-h`, it SHALL print the lines of that group alone and end with 0. For the group `otp` that holds with or without an act and whatever other words follow. For the groups `file`, `login`, `master`, `chrome` and `update` it holds with or without an act and wherever `--help` or `-h` stands on the command line, before the group too, other than for `vault update` with an old option, which the requirement of the old words takes, and for a command line with `--key` or with an option that `vault` does not know, which their requirements take. For the group `key` it holds for `--help` or `-h` before `key`, as the first word after `key`, as the first word after an act of the group, and wherever it stands after `add`, `list` or `remove` when `--vault` stands there too: any other one is a word of the act, which gets it with the others. Below `key add` with `--vault` the help SHALL name the words that `--type` takes: the six types and `none`. It SHALL ask nothing then, send no request, and open neither the terminal nor the file of the vault.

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

### Requirement: `vault version` prints the version of the build

`vault version` SHALL print the version that the build gave it, which is `dev` when it gave none. `vault --version` and `vault -V`, as the first word of the command line, SHALL do what `vault version` does with the words that follow. After another word each of the two is an option that `vault` does not know, or a word of the act where the group reads its own words. `-v` SHALL stay an option that `vault` does not know.

#### Scenario: A build with a version and one without

- **WHEN** `vault version` is run of a build with the version `1.1.7` and of a build without one
- **THEN** the first prints `1.1.7`, the second `dev`, and each ends with 0

#### Scenario: The version as an option

- **WHEN** `vault --version`, `vault -V`, `vault --version extra` and `vault -V --url x` are run of a build with the version `1.1.7`
- **THEN** each prints `1.1.7` on the standard output and nothing on the standard error, and ends with 0

#### Scenario: An option that is refused

- **WHEN** `vault login --version`, `vault login list -V`, `vault --help --version`, `vault --version --bogus` and `vault -v` are run
- **THEN** each says on the standard error that its last word is an option that `vault` does not know, writes nothing on the standard output, and ends with 64

#### Scenario: The version among the words of an act

- **WHEN** `vault key run records VALUE -- <command> --version` and the same line with `-V` in its place are run of an added key of the scheme `variable`, and `vault otp enroll --version`
- **THEN** the command gets `--version` in the first and `-V` in the second as its last word, the third writes the three forms that the spec `keys-by-a-code` gives and ends with 64, and none prints a version

### Requirement: A group of `vault` reads an act after its name

`vault` SHALL read `file`, `login`, `master`, `chrome` and `update` as groups of commands: `file` with the acts `init`, `where` and `use`, `login` with `add`, `list` and `remove`, `master` with `change`, `recover` and `recovery-key`, `chrome` with `connect` and `disconnect`, and `update` with `check`, `install` and `source`. The group is the first word of the command line that is no option and no value of an option, and the act is the next such word: an option stands before the group, between the group and the act, and after the act, as it stood before and after a command. `vault <group> <act>` SHALL do, with the words and the options of the command line, what the requirements say of that command. For a word after the group that is no act of it and not `help`, on a command line with neither `--help` nor `-h`, `vault` SHALL write on the standard error the line `vault: 알 수 없는 명령 "<group> <word>".` and after it the lines of the help of that group, write nothing on the standard output, end with 64, send no request, and open neither the terminal nor the file of the vault. `vault update` with `--apply`, which a program starts, and with `--check` or `--yes` and no act, which are old words, has no such word: the first does what the spec `signed-updates` says of it, and the others what the requirement of the old words says.

#### Scenario: Each act is read

- **WHEN** `vault file init`, `vault file where`, `vault file use /tmp/other.vault`, `vault login add Bank`, `vault login list`, `vault login remove Mail`, `vault master change`, `vault master recover`, `vault master recovery-key`, `vault chrome connect --dir D`, `vault chrome disconnect --dir D`, `vault update check`, `vault update install --yes` and `vault update source` are run without a controlling terminal, where the source of an update has no newer version
- **THEN** none ends with 64, none writes `알 수 없는 명령` or a line of the help, the seven that ask a person say that they need a terminal and end with 2, and each of the others does what its requirement says of it

#### Scenario: An option before the group and before the act

- **WHEN** `vault --dir D chrome connect` and `vault chrome --dir D disconnect` are run
- **THEN** the first writes the registration into the folder D, the second takes it away from there, and each ends with 0

#### Scenario: A word that is no act

- **WHEN** `vault file show`, `vault login rm`, `vault login show Mail`, `vault master passwd`, `vault chrome connect-chrome`, `vault update now`, `vault update --dir D now` and `vault master ''` are run on macOS without a controlling terminal, where `VAULT_FILE` names a named pipe into which nobody writes and the source of an update counts its requests
- **THEN** each ends with 64 at once, writes nothing on the standard output, writes on the standard error the line that names its group and that word and then the lines of the help of that group and of no other, and no request was sent

#### Scenario: An act of another group

- **WHEN** `vault file change`, `vault login init`, `vault master init` and `vault chrome check` are run
- **THEN** each ends with 64 and the lines of the group that was named, and does nothing of the command of the other group

#### Scenario: The word that a program starts an update with

- **WHEN** `vault update --apply` runs with one file
- **THEN** it ends as the spec `signed-updates` says of one file, and writes no line of the help of the group

