## MODIFIED Requirements

### Requirement: An option before `key` has the effect that it has after the act

On a command line `vault <options> key <act> <words>`, for `add`, `list` and `remove` without `--vault` among the words after them and for `run`, `stand`, `record`, `state`, `lock` and `enroll`, an option before `key` that the act takes SHALL have the effect that it has as an option of the act: `--scheme`, `--url`, `--environment`, `--until`, `--access-key-id` and `--only-here` at `add`, `--environment` at `remove`, `--environment` and `--then` at `run` and at `stand`, and `--last` at `record`. The options before `key` count in their order and before those that stand after the act, and one that stands at both places, or twice before `key`, counts as one that is given twice. Before `key`, `vault` SHALL read `--scheme`, `--url` and `--environment` in the two forms `<option> <value>` and `<option>=<value>`, `--only-here` as the one word that it is, and the others in the first form alone. Where the act needs a name and none stands after it, the act SHALL refuse the missing name as it does without the option.

#### Scenario: The environment of a run

- **WHEN** the added keys `records` of `staging` and `records` without an environment, both of the scheme `variable`, are there, and `vault --environment staging key run records VALUE -- <command>` and `vault --environment=staging key run records VALUE -- <command>` are run
- **THEN** each command gets the value of the key of `staging`, and each run ends with 0

#### Scenario: The environment of a removal

- **WHEN** the same two keys are there and `vault --environment staging key remove records` is run
- **THEN** it ends with 0, the key of `staging` is gone, and the key without an environment is there

#### Scenario: The options of an add

- **WHEN** `vault --scheme sigv4 --url https://s3.example.com/ --environment staging --until 2099-06-30 --access-key-id AKIDEXAMPLE key add store` is run with a value piped into it, and in another run `vault --scheme=bearer --url=https://api.example.com/ key add drafts`
- **THEN** each ends with 0, and the file of the added keys holds `store` with that scheme, that address, that environment, that day and that identifier, and `drafts` with that scheme and that address

#### Scenario: The word that keeps an added key on the Mac

- **WHEN** the commands are connected to an account and `vault --only-here key add records --scheme bearer --url https://api.example.com/` is run with a value piped into it
- **THEN** it ends with 0, the file of the added keys holds `records`, and the server of the account got no request

#### Scenario: The next keys of a run and of a standing address

- **WHEN** `vault --then drafts --environment staging key run records --then works ADDRESS TOKEN -- <command>` and `vault --then drafts --environment staging key stand records --then works` are run
- **THEN** each does what it does with `--then drafts --environment staging --then works` after `records`

#### Scenario: Two next keys before the group

- **WHEN** `vault --then drafts --then works key run records ADDRESS TOKEN -- <command>` is run
- **THEN** it does what it does with `--then drafts --then works` after `records`: `drafts` comes before `works`

#### Scenario: The count of a record

- **WHEN** the record holds two lines and `vault --last 1 key record` is run
- **THEN** it prints the last line alone and ends with 0

#### Scenario: An option at both places

- **WHEN** `vault --environment staging key run records --environment production VALUE -- <command>` and `vault --environment staging --environment production key run records VALUE -- <command>` are run
- **THEN** each ends with 2, says that `--environment` is written once alone, and starts no command

#### Scenario: The word that keeps an added key on the Mac twice before the group

- **WHEN** `vault --only-here --only-here key add records --scheme bearer --url https://api.example.com/` is run with a value piped into it
- **THEN** it ends with 2, says that `--only-here` is written once alone, and adds no key

#### Scenario: Each other option at both places

- **WHEN** `vault <option> key add records <option>` with a value piped into it, for each of `--scheme variable`, `--url https://api.example.com/`, `--environment staging`, `--until 2099-06-30`, `--access-key-id AKIDEXAMPLE` and `--only-here`, and `vault --environment staging key remove records --environment staging`, `vault --environment staging key stand records --environment staging` and `vault --last 1 key record --last 1` are run
- **THEN** each writes what it writes with the option twice after the act, ends with 2 and changes no added key

#### Scenario: The second form of an option that has the first alone

- **WHEN** `vault --until=2099-06-30 key add records`, `vault --access-key-id=AKIDEXAMPLE key add records`, `vault --only-here=records key add records`, `vault --then=drafts key stand records` and `vault --last=1 key record` are run
- **THEN** each says `vault: 알 수 없는 옵션: ` and that word on the standard error and ends with 64

#### Scenario: No name after the act

- **WHEN** `vault --scheme bearer key add`, `vault --only-here key add`, `vault --environment staging key remove`, `vault --environment staging key run` and `vault --environment staging key stand` are run
- **THEN** each writes what it writes without the option and ends with 2

### Requirement: An option before `key` that the act does not take is refused

On such a command line, `vault` SHALL refuse an option before `key` that the act does not take: it SHALL write `vault: 알 수 없는 옵션: <option>` on the standard error, with the first such option, write nothing on the standard output, end with 64, and start and change nothing. It SHALL do so on each system, and on Linux also where no `vault-key-presence` is beside `vault`. `list`, `state`, `lock` and `enroll` take none. `vault <options> key` without an act, with a word of the help that prints the lines of the group, and with a word that is no act SHALL do what it does without the options. `vault` SHALL refuse `--until`, `--access-key-id`, `--only-here`, `--then` and `--last` in the same way there, and before another command than those acts, `add`, `list` and `remove` with `--vault` among them.

#### Scenario: An option of another act

- **WHEN** `vault --scheme variable key run records VALUE -- <command>`, `vault --url https://api.example.com/ key stand records`, `vault --then drafts key add records`, `vault --until 2099-06-30 key remove records`, `vault --access-key-id AKIDEXAMPLE key run records VALUE -- <command>`, `vault --last 1 key run records VALUE -- <command>`, `vault --only-here key run records VALUE -- <command>` and `vault --environment staging key record` are run
- **THEN** each says `vault: 알 수 없는 옵션: ` and the name of that option without its value on the standard error, writes nothing on the standard output, ends with 64, and starts no command

#### Scenario: An act that takes no option

- **WHEN** `vault --environment staging key list`, `vault --environment staging key state`, `vault --environment staging key lock` and `vault --environment staging key enroll` are run on macOS, on Windows, and on Linux without `vault-key-presence` beside `vault`
- **THEN** each says `vault: 알 수 없는 옵션: --environment` on the standard error, writes nothing on the standard output and ends with 64

#### Scenario: The word of an add before what does not take it

- **WHEN** the added key `records` is there, and `vault --only-here key` is run with each of `remove records`, `stand records`, `record`, `list`, `state`, `lock`, `enroll`, `help`, `show`, `list --vault` and `remove records --vault` after it and with nothing after it, `vault --only-here otp enroll`, `vault --only-here file where`, and `vault --only-here --yes key remove records`, on macOS, and on Linux without `vault-key-presence` beside `vault`
- **THEN** each says `vault: 알 수 없는 옵션: --only-here` on the standard error, writes nothing on the standard output, ends with 64, and starts and changes nothing: the key `records` is still there, and no process holds the keys

#### Scenario: What a refused act leaves as it is

- **WHEN** a process holds the keys open and `vault --environment staging key lock` is run, and in other runs `vault --environment staging key enroll` in a terminal without a presence file, and `vault --scheme bearer key stand records` while no process holds the keys
- **THEN** the process still holds the keys open, the terminal shows no prompt and no presence file was written, and the third ends and no process holds the keys after it

#### Scenario: An option of another command

- **WHEN** `vault key add records` with `--type usage-fees`, `--dir D`, `--key-file F`, `--asked`, `--open`, `--maker`, `--check`, `--yes`, `--apply` and `--token`, each in a run of its own and before `key`, is run
- **THEN** each names that option as one that `vault` does not know and ends with 64, and no key was added

#### Scenario: Two options that the act does not take, after one that it takes

- **WHEN** `vault --environment staging --yes --scheme bearer key remove records` is run while the added key `records` of `staging` is there
- **THEN** it says `vault: 알 수 없는 옵션: --yes` and ends with 64, and `vault key list` still names the key

#### Scenario: The help and a word that is no act

- **WHEN** `vault --environment staging key`, `vault --scheme bearer key help`, `vault --yes key --help`, `vault --environment staging key run --help`, `vault --environment staging key run -h` and `vault --environment staging key show` are run
- **THEN** the first five print the lines of the help for the group `key` and end with 0, and the last writes the forms of the nine commands on the standard error and ends with 64

#### Scenario: An option of an act without `--vault` beside the help, a word that is no act and another command

- **WHEN** `vault --until 2099-06-30 key`, `vault --until 2099-06-30 key help`, `vault --then drafts key run --help`, `vault --last 1 key show`, `vault --until 2099-06-30 login list`, `vault --then drafts otp enroll`, `vault --last 1 file where`, `vault --only-here login list`, `vault --only-here key add records --vault --scheme bearer`, `vault --access-key-id AKIDEXAMPLE key add records --vault --scheme sigv4`, `vault --until 2099-06-30 key list --vault` and `vault --then drafts key remove records --vault` are run on macOS without a controlling terminal, where `VAULT_FILE` names a named pipe into which nobody writes
- **THEN** each says `vault: 알 수 없는 옵션: ` and the name of that option on the standard error, writes nothing on the standard output, and ends with 64 at once
