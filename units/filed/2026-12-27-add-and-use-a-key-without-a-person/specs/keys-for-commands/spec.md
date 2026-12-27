## MODIFIED Requirements

### Requirement: A run asks for the presence of a person when the keys are not open

When a run that asks at the Mac is started, one of its names is no added key of the Mac in the sense of the spec `keys-that-a-program-adds`, and no process holds the keys open, macOS is made to ask for the presence of a person, with a reason that names the first key of the run that is no added key, and the environment when the run asked for one. The command of the run starts only after the presence was given, and a run waits for it as long as macOS shows its prompt. A run without a presence file for the vault in use, a run that the person refuses, and a run whose presence file no longer opens the vault end without starting the command. A process that holds keys which another device gave, and none that a presence or a code opened, opens the keys for such a run as a process that was just started does, also when a code had opened the keys before, and keeps the keys that it holds.

#### Scenario: The keys are not open and the person is present

- **WHEN** `vault-key run measuring-1 ADDRESS TOKEN -- <command>` is started, no process holds the keys open, and the person gives their presence
- **THEN** presence was asked once with a reason that holds `measuring-1`, and the command is started

#### Scenario: A prompt that waits

- **WHEN** a run is started, no process holds the keys open, and the person gives their presence 5 minutes after the prompt appeared
- **THEN** the run was going on until then, presence was asked once, and the command is started after it

#### Scenario: The person refuses

- **WHEN** a run is started, no process holds the keys open, and the person cancels the prompt
- **THEN** the run ends with 1, its message says that the keys were not opened, and the command is not started

#### Scenario: The Mac is not enrolled

- **WHEN** a run is started and no presence file holds the id of the vault in use
- **THEN** the run ends with 1 without asking for presence, its message names `vault-key enroll` and the path of the file of `vault-key`, and the command is not started

#### Scenario: The presence file does not open the vault

- **WHEN** a run is started, the person gives their presence, and the key that the presence file unwraps does not open the vault file
- **THEN** the run ends with 1, its message names `vault-key enroll`, and the command is not started

#### Scenario: A run that asks for an environment

- **WHEN** `vault-key run records --in staging ADDRESS TOKEN -- <command>` is started, no process holds the keys open, and the person gives their presence
- **THEN** presence was asked once with a reason that holds `records` and `staging`, and the command is started

#### Scenario: A process that holds keys of another device alone

- **WHEN** on a connected Mac whose server cannot be reached a process holds `third`, which another device gave and the vault file of the Mac does not hold, and no other key, once a process that a run started and once one that `vault-key hold` started and whose window ended, a run of `first` is started, the person gives their presence, and a run of `third` is started
- **THEN** each time presence was asked once with a reason that holds `first`, and the commands of both runs are started

#### Scenario: Each name is an added key

- **WHEN** a run names two added keys of the Mac, and no process holds the keys open
- **THEN** no presence is asked, and the command is started

#### Scenario: An added key before a key of the vault

- **WHEN** a run names the added key `first` and then `second`, which is no added key, and no process holds the keys open
- **THEN** presence is asked once, with a reason that holds `second` and not `first`

### Requirement: A run names one open key

A run takes a name and an environment that an added key of the Mac has from the added keys, as the spec `keys-that-a-program-adds` says. It names every other key as an open key, by its name and its environment, and without an environment the open key of that name that has none. A run refuses a name that two open keys of the same environment, or without one, have, and, when it asks at the Mac, a name that no open key has. The message of that refusal also names each environment under which the name is an added key of the Mac.

#### Scenario: A name that no key has

- **WHEN** a run names `absent` and no open key has that title
- **THEN** the run ends with 1, its message names `absent`, and the command is not started

#### Scenario: A name that two keys have

- **WHEN** a run names `measuring-1` and two open keys without an environment have that title, or a run names `measuring-1 --in staging` and two open keys of `staging` have that title
- **THEN** the run ends with 1, its message says that two keys have the name, and the command is not started

#### Scenario: A key without an environment beside one with an environment

- **WHEN** the vault holds the key `measuring-1` for `production` and without an environment, each with a value of its own, and the command of a run of `measuring-1` without `--in` sends a request
- **THEN** the service receives the value of the key without an environment

#### Scenario: A key with an environment beside one without

- **WHEN** the vault holds the same two keys, and the command of a run of `measuring-1 --in production` sends a request
- **THEN** the service receives the value of the key of `production`

#### Scenario: A name that an added key has

- **WHEN** a run names `records`, which is an added key of the Mac, and no open key has that title, and in another run a run names `records` with `--in staging`, which is an added key under that environment alone
- **THEN** each command is started with the added key

#### Scenario: A name that is an added key under another environment

- **WHEN** `records` is an added key of `staging` alone, no open key has that title, and a run names `records` without `--in`
- **THEN** the run ends with 1, its message names `records` and `staging`, and the command is not started

### Requirement: A run gives its command an address and a token, and not the value

`vault-key run <name> <variable of the address> <variable of the token> -- <command>` starts the command with the environment of the run and two more variables: the first holds an `http` address on `127.0.0.1` with a port that this run alone has, and the second holds a token that is made for this run. A run of a key of the scheme `variable` gives its command the value in one variable, as the spec `keys-that-a-program-adds` says, and this requirement does not hold for it.

#### Scenario: The two variables

- **WHEN** `vault-key run measuring-1 ADDRESS TOKEN -- <command>` is started with `OTHER=1` in its environment
- **THEN** `ADDRESS` of the command starts with `http://127.0.0.1:`, `TOKEN` is not the value of the key, and `OTHER` of the command is `1`

#### Scenario: Two runs at one time

- **WHEN** two runs of the same key are going at one time
- **THEN** their addresses have different ports, and their tokens differ

#### Scenario: A key of the scheme `variable`

- **WHEN** a run names an added key of the scheme `variable` with one variable
- **THEN** the command gets that variable with the value, and no variable with an address or a token

### Requirement: The first line of a run says which keys it uses, how and for which program

The line that is written when a run is let through or refused is one JSON object with these fields:

- `id`: the identifier of the run, 16 hexadecimal digits, which no other run has and which is no part of the token of the run.
- `time`: when the run was let through or refused, in UTC, in the form `2026-12-22T09:00:00Z`.
- `act`: `run`, or `stand` for a standing address.
- `environment`: the environment that the run asked for, or null when it asked for none.
- `keys`: an object for each name of the run, in its order, with `name`, `level`, which is `asked` or `open`, and `by`, which is `added` for an added key of the Mac and `added-as-a-value` for one of the scheme `variable`, each with the `level` `open`, `device` for a key that another device gave, `code` for another key when a code opened the keys, and else `presence` for an asked key and `window` for another. In the line of a refused run `level` and `by` are null.
- `refused`: null, or one word for the reason of the refusal.
- `program`: the file name of the program that the run starts, or was to start when it was refused, without its folder and without an argument, or null when the process was not told one.

#### Scenario: A run of an asked key

- **WHEN** a run of the asked key `records` of `production` is let through at 09:00:00 UTC on 2026-12-22 after a presence, and starts `/usr/bin/curl` with arguments
- **THEN** its first line holds an `id` of 16 hexadecimal digits, the time `2026-12-22T09:00:00Z`, `run`, the environment `production`, one key with the name `records`, the level `asked` and `presence`, null for `refused`, and the program `curl`

#### Scenario: Keys that are not asked for

- **WHEN** a run of `first --then second`, two keys without an environment and without a level, is let through while the keys are open by a presence
- **THEN** its first line holds null for `environment`, and the keys `first` and `second` in that order, each with the level `open` and `window`

#### Scenario: Keys that a code opened

- **WHEN** `vault-key hold` opened the keys, and a run of an asked key and a run of another key are started
- **THEN** the first line of each holds `code` for its key

#### Scenario: A key that a device gave

- **WHEN** a run of the asked key `records` of `production` on a connected Mac is let through after another device gave the key
- **THEN** its first line holds the level `asked` and `device` for its key

#### Scenario: A key that a device gave beside one that a code opened

- **WHEN** `vault-key hold` opened the keys of a connected Mac, another device gave `third`, which is no asked key and which the vault file of the Mac does not hold, and a run of `first --then third` is let through
- **THEN** its first line holds `code` for `first`, and the level `open` and `device` for `third`

#### Scenario: The identifiers of two runs

- **WHEN** two runs of `first` are let through
- **THEN** the `id` of the one differs from that of the other, and the token of neither run holds its `id`

#### Scenario: A standing address and a program that tells no name

- **WHEN** `vault-key stand first` begins to serve, and a program other than `vault-key run` is given the address and the token of a run without telling the name of a program
- **THEN** the first line of the standing address holds `stand` and that of the run holds `run`, and each holds null for `program`

#### Scenario: The time of a refusal

- **WHEN** a run is started at 09:00:00 UTC on 2026-12-22 while the keys are not open, and the person cancels the prompt at 09:00:20
- **THEN** its line holds the time `2026-12-22T09:00:20Z`

#### Scenario: The word of each refusal

- **WHEN** runs are refused, one after another, because no presence file holds the id of the vault, the person cancelled the prompt, the presence file does not open the vault file, no open key has the name, the name has no key for the environment, two open keys have the name, a name is given twice, the keys of the run differ in their address, the minutes of an asked key that a code opened have ended, `keyMinutes` or `askedMinutes` is outside its range, the program of the presence failed, a program other than `vault-key run` asked for a run while the keys were not open, and `vault-key stand` named an asked key
- **THEN** their lines hold in that order `not-enrolled`, `presence-refused`, `presence-stale`, `no-key`, `no-key-for-the-environment`, `two-keys`, `named-twice`, `keys-differ`, `new-code-needed`, `minutes-out-of-range`, `trouble`, `keys-not-open` and `asked-key`, each with null for the `level` and the `by` of each key, each but the last two with the file name of the program that `vault-key run` was to start, and the record file holds no line of an end of one of them

#### Scenario: An added key

- **WHEN** a run of an added key of the Mac is let through while no process held keys, and in another run after a code opened the keys of the vault
- **THEN** each line holds that key with `open` and `added`

#### Scenario: An added key of the scheme `variable`

- **WHEN** a run of an added key of the scheme `variable` is let through
- **THEN** its line holds that key with `open` and `added-as-a-value`

### Requirement: Other programs wait while the prompt for an asked key is shown

While macOS shows the prompt for an asked key, the process that holds the keys answers no other program, as while the keys are being opened: a run that names a key that is no added key, a `vault-key state` and a `vault-key lock` that are started then wait until the prompt has ended. A request of a run that is going on does not wait. A run whose names are each an added key asks that process nothing and does not wait, as the spec `keys-that-a-program-adds` says.

#### Scenario: Commands that are started during the prompt

- **WHEN** the keys are open, the prompt for an asked key is shown, a run of a key that is not asked and `vault-key state` are started, and the person gives their presence 10 seconds later
- **THEN** neither the command of that run is started nor `vault-key state` ends before the presence, and both go on as they do while the keys are open after it

#### Scenario: A lock during the prompt

- **WHEN** the keys are open, the prompt for an asked key is shown, `vault-key lock` is started, and the person gives their presence 10 seconds later
- **THEN** `vault-key lock` ends with 0 after the presence and not before, and no process holds the keys after it

#### Scenario: A request of a run that is going on

- **WHEN** the command of a run of a key that is not asked sends a request while the prompt for an asked key is shown
- **THEN** the request is sent on, and the command receives its answer before the prompt has ended
