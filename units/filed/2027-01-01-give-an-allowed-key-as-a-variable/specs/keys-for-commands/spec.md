## MODIFIED Requirements

### Requirement: The first line of a run says which keys it uses, how and for which program

The line that is written when a run is let through or refused is one JSON object with these fields:

- `id`: the identifier of the run, 16 hexadecimal digits, which no other run has and which is no part of the token of the run.
- `time`: when the run was let through or refused, in UTC, in the form `2026-12-22T09:00:00Z`.
- `act`: `run`, or `stand` for a standing address.
- `environment`: the environment that the run asked for, or null when it asked for none.
- `keys`: an object for each name of the run, in its order, with `name`, `level`, which is `asked` or `open`, and `by`, which is `added` for an added key of the Mac and `added-as-a-value` for one of the scheme `variable`, `allowed` for an allowed key of the spec `keys-allowed-to-a-computer` and `allowed-as-a-value` for one of the scheme `variable`, each of these with the `level` `open`, `device` for a key that another device gave, `code` for another key when a code opened the keys, and else `presence` for an asked key and `window` for another. In the line of a refused run `level` and `by` are null.
- `refused`: null, or one word for the reason of the refusal.
- `program`: the file name of the program that the run starts, or was to start when it was refused, without its folder and without an argument, or null when the process was not told one.

#### Scenario: A run of an asked key

- **WHEN** a run of the asked key `records` of `production` is let through at 09:00:00 UTC on 2026-12-22 after a presence, and starts `/usr/bin/curl` with arguments
- **THEN** its first line holds an `id` of 16 hexadecimal digits, the time `2026-12-22T09:00:00Z`, `run`, the environment `production`, one key with the name `records`, the level `asked` and `presence`, null for `refused`, and the program `curl`

#### Scenario: Keys that are not asked for

- **WHEN** a run of `first --then second`, two keys without an environment and without a level, is let through while the keys are open by a presence
- **THEN** its first line holds null for `environment`, and the keys `first` and `second` in that order, each with the level `open` and `window`

#### Scenario: Keys that a code opened

- **WHEN** `vault part hold` opened the keys, and a run of an asked key and a run of another key are started
- **THEN** the first line of each holds `code` for its key

#### Scenario: A key that a device gave

- **WHEN** a run of the asked key `records` of `production` on a connected Mac is let through after another device gave the key
- **THEN** its first line holds the level `asked` and `device` for its key

#### Scenario: A key that a device gave beside one that a code opened

- **WHEN** `vault part hold` opened the keys of a connected Mac, another device gave `third`, which is no asked key and which the vault file of the Mac does not hold, and a run of `first --then third` is let through
- **THEN** its first line holds `code` for `first`, and the level `open` and `device` for `third`

#### Scenario: The identifiers of two runs

- **WHEN** two runs of `first` are let through
- **THEN** the `id` of the one differs from that of the other, and the token of neither run holds its `id`

#### Scenario: A standing address and a program that tells no name

- **WHEN** `vault key stand first` begins to serve, and a program other than `vault key run` is given the address and the token of a run without telling the name of a program
- **THEN** the first line of the standing address holds `stand` and that of the run holds `run`, and each holds null for `program`

#### Scenario: The time of a refusal

- **WHEN** a run is started at 09:00:00 UTC on 2026-12-22 while the keys are not open, and the person cancels the prompt at 09:00:20
- **THEN** its line holds the time `2026-12-22T09:00:20Z`

#### Scenario: The word of each refusal

- **WHEN** runs are refused, one after another, because no presence file holds the id of the vault, the person cancelled the prompt, the presence file does not open the vault file, no open key has the name, the name has no key for the environment, two open keys have the name, a name is given twice, the keys of the run differ in their address, the minutes of an asked key that a code opened have ended, `keyMinutes` or `askedMinutes` is outside its range, the program of the presence failed, a program other than `vault key run` asked for a run while the keys were not open, and `vault key stand` named an asked key
- **THEN** their lines hold in that order `not-enrolled`, `presence-refused`, `presence-stale`, `no-key`, `no-key-for-the-environment`, `two-keys`, `named-twice`, `keys-differ`, `new-code-needed`, `minutes-out-of-range`, `trouble`, `keys-not-open` and `asked-key`, each with null for the `level` and the `by` of each key, each but the last two with the file name of the program that `vault key run` was to start, and the record file holds no line of an end of one of them

#### Scenario: An added key

- **WHEN** a run of an added key of the Mac is let through while no process held keys, and in another run after a code opened the keys of the vault
- **THEN** each line holds that key with `open` and `added`

#### Scenario: An added key of the scheme `variable`

- **WHEN** a run of an added key of the scheme `variable` is let through
- **THEN** its line holds that key with `open` and `added-as-a-value`

#### Scenario: An allowed key

- **WHEN** a run of `first`, which is allowed to a connected Mac, is let through, in another run `first --then second`, of which `second` is an added key, and in a third `first --then third`, of which a device gave `third`
- **THEN** the first line of each holds `first` with `open` and `allowed`, that of the second holds `second` with `added`, and that of the third `third` with `device`

#### Scenario: An allowed key of the scheme `variable`

- **WHEN** a run of `database`, which is allowed to a connected Mac and has the scheme `variable`, is let through with one variable, and in another run the key of that name of a further account is
- **THEN** the line of each holds `database` with `open` and `allowed-as-a-value`, and that of the second holds the address of the person of the further account
