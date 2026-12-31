## MODIFIED Requirements

### Requirement: `vault key` refuses a word that is no act

`vault key` with a first word that is none of the nine acts, and none of `help`, `--help` and `-h`, SHALL write the forms of the nine commands on the standard error, end with 64 and start nothing, whatever words follow, a word of the help among them.

#### Scenario: A word that is no act

- **WHEN** `vault key show`, `vault key added`, `vault key Run`, `vault key ''`, `vault key show records` and `vault key show --help` are run while no process holds the keys
- **THEN** each writes the forms of the nine commands on the standard error and nothing on the standard output, ends with 64, and no process holds the keys after it

#### Scenario: The word `help` after an act

- **WHEN** `vault key run help VALUE -- <command>` and then `vault key remove help` are run while an added key `help` of the scheme `variable` is there
- **THEN** the command gets the value of that key, the key is taken away after it, and `vault` prints no line of the help

