## MODIFIED Requirements

### Requirement: `vault` prints its help

`vault` SHALL print the list of its commands with their options on the standard output and end with 0 for no command, for `help`, and for a command of the vault or a command that it does not know that is given `--help` or `-h`. For a group of commands without an act, and for a group with `--help` or `-h`, it SHALL print the lines of that group alone and end with 0. For the group `otp` that holds with or without an act and whatever other words follow. For the group `key` it holds for `--help` or `-h` as the first word after `key` and as the first word after an act of the group: a later one is a word of the act, and is handed on with the others. It SHALL ask nothing then.

#### Scenario: Each way to the help

- **WHEN** `vault`, `vault help`, `vault add --help`, `vault list -h` and `vault show --help` are run without a controlling terminal
- **THEN** each prints on the standard output a line for each command of the table of the help, `init`, `add`, `list`, `rm`, `passwd`, `recover`, `recovery-key`, `where`, `use`, `connect-chrome`, `disconnect-chrome`, `version`, `update` and `update-source`, a line for each of `otp enroll`, `otp open` and `otp forget`, and a line for each of `key add`, `key list`, `key remove`, `key run`, `key stand`, `key record`, `key state`, `key lock` and `key enroll`, writes nothing on the standard error, and ends with 0

#### Scenario: The options in the help

- **WHEN** `vault help` is run
- **THEN** it names `--url`, `--key`, `--environment`, `--asked` and `--open` at `add`, `--environment` at `rm`, `--key-file` at `recover`, `--dir` at `connect-chrome`, `--check` and `--yes` at `update`, `--token` at `update-source`, `--scheme`, `--url`, `--environment`, `--until` and `--access-key-id` at `key add`, `--environment` at `key remove`, `--environment` and `--then` at `key run` and at `key stand`, and `--last` at `key record`

#### Scenario: A group without an act

- **WHEN** `vault otp`, `vault otp --help`, `vault otp -h`, `vault otp enroll --help`, `vault otp open -h`, `vault otp forget now --help` and `vault otp show --help` are run without a controlling terminal
- **THEN** each prints on the standard output the lines of the help for `otp enroll`, `otp open` and `otp forget` and no line of another command, writes nothing on the standard error, and ends with 0

#### Scenario: The group of the keys

- **WHEN** `vault key`, `vault key --help`, `vault key -h`, `vault key run --help` and `vault key lock -h` are run without a controlling terminal, on a computer without the file of `vault-key`
- **THEN** each prints on the standard output the lines of the help for the nine commands of `key` and no line of another command, writes nothing on the standard error, and ends with 0

#### Scenario: A `--help` among the words of an act

- **WHEN** `vault key run records ADDRESS TOKEN -- curl --help`, `vault key remove records --help` and `vault key remove records -h` are run
- **THEN** `vault` prints no help, and `vault-key` is started and gets that word as its last word
