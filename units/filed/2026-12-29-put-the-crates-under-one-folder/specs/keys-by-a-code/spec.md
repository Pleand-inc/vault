## MODIFIED Requirements

### Requirement: `part lock` and `part hold` read neither the enrollment nor the rules

`vault` SHALL take, as its first words, `part lock`, which closes the keys as `vault key lock` does, and `part hold` with the path of a vault file, which opens the keys of that file as the spec `keys-for-commands` says. It SHALL do both as the user that it was started as, and SHALL read neither the enrollment nor the rules of `sudo` for them. The rule of the enrolled user SHALL allow neither of the two, and no message of `vault` SHALL give one of the two as a command to type.

#### Scenario: `part lock` by an ordinary user

- **WHEN** a process holds the keys of an ordinary user open, that user starts `vault part lock` without `sudo` where the enrollment file and the file of the rules are named pipes into which nobody writes, and `vault key state` is run
- **THEN** the first ends with 0 at once, and the second says that the keys are closed and ends with 3

#### Scenario: `part hold` by an ordinary user

- **WHEN** an ordinary user starts `vault part hold` without `sudo` where the enrollment file and the file of the rules are named pipes into which nobody writes, with the path of another vault file than the one that this user uses and the key of that other vault on its standard input, and a run of a key of that vault is started with `VAULT_FILE` set to that path
- **THEN** `part hold` writes at once that the keys are open, no presence is asked, and the command of the run is started

#### Scenario: Words that it does not take

- **WHEN** `vault part code hold`, `vault part open 123456`, `vault part lock now` and `vault lock` are run while a process holds the keys open
- **THEN** each ends with a status other than 0, no message holds `part hold` or `part lock`, and the keys are still open

#### Scenario: The rule of `sudo`

- **WHEN** the enrolled user runs `sudo -n -u _vaultotp` with the path of the file of `vault` and `part hold` with the enrolled vault file, and with `part lock`
- **THEN** `sudo` starts neither without a password

#### Scenario: The messages of the programs

- **WHEN** each line with a letter of Hangul in the Rust files of `crates/vault/src` and `crates/vault-key/src` is read
- **THEN** none holds `part lock`, `part hold` or `part code`
