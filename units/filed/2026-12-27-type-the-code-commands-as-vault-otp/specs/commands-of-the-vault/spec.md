## MODIFIED Requirements

### Requirement: `vault` prints its help

`vault` SHALL print the list of its commands with their options on the standard output and end with 0 for no command, for `help`, and for a command of the vault or a command that it does not know that is given `--help` or `-h`. For a group of commands without an act, and for a group with `--help` or `-h`, with or without an act and whatever other words follow, it SHALL print the lines of that group alone and end with 0. It SHALL ask nothing then.

#### Scenario: Each way to the help

- **WHEN** `vault`, `vault help`, `vault add --help`, `vault list -h` and `vault show --help` are run without a controlling terminal
- **THEN** each prints on the standard output a line for each command of the table of the help, `init`, `add`, `list`, `rm`, `passwd`, `recover`, `recovery-key`, `where`, `use`, `connect-chrome`, `disconnect-chrome`, `version`, `update` and `update-source`, and a line for each of `otp enroll`, `otp open` and `otp forget`, writes nothing on the standard error, and ends with 0

#### Scenario: The options in the help

- **WHEN** `vault help` is run
- **THEN** it names `--url`, `--key`, `--environment`, `--asked` and `--open` at `add`, `--environment` at `rm`, `--key-file` at `recover`, `--dir` at `connect-chrome`, `--check` and `--yes` at `update`, and `--token` at `update-source`

#### Scenario: A group without an act

- **WHEN** `vault otp`, `vault otp --help`, `vault otp -h`, `vault otp enroll --help`, `vault otp open -h`, `vault otp forget now --help` and `vault otp show --help` are run without a controlling terminal
- **THEN** each prints on the standard output the lines of the help for `otp enroll`, `otp open` and `otp forget` and no line of another command, writes nothing on the standard error, and ends with 0
