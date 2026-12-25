## Purpose

States what a key of the vault holds, how a person puts one in, what the extension does with one, how a person enrolls a Mac, when the presence of a person is asked and for how long the keys stay open, what a command that `vault-key run` starts receives, which requests are sent on and how the value of a key is attached to them, and what is refused.

A run asks at the Mac when it needs a presence for its keys, or a code. Every run does so on a Mac that is not connected, which the spec `connection-of-the-commands` describes. On a connected Mac a run asks another device in that place, and at the Mac only where the spec `runs-that-ask-another-device` says so. That spec also says how the process holds the keys that a device gave. The Mac of each scenario is not connected unless the scenario says so.

The keys are open while the window of a presence or of a code goes on. A key that another device gave is an open key too, for its own minutes, and does not make the keys open.

## RENAMED Requirements

- FROM: `### Requirement: The process that holds the keys answers five requests alone`
- TO: `### Requirement: The process that holds the keys answers six requests alone`

## MODIFIED Requirements

### Requirement: A run asks for the presence of a person when the keys are not open

When a run that asks at the Mac is started and no process holds the keys open, macOS is made to ask for the presence of a person, with a reason that names the key that the run asked for, and the environment when the run asked for one. The command of the run starts only after the presence was given, and a run waits for it as long as macOS shows its prompt. A run without a presence file for the vault in use, a run that the person refuses, and a run whose presence file no longer opens the vault end without starting the command. A process that holds keys which another device gave, and none that a presence or a code opened, opens the keys for such a run as a process that was just started does, also when a code had opened the keys before, and keeps the keys that it holds.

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

### Requirement: The open keys are those that the vault held at the presence

Among the keys that a presence or a code opened, a key that is put into the vault, changed or taken out while they are open is, until the keys are opened again, what it was at that opening. A key that another device gave is what that device gave until its minutes end, also when it is changed or taken out in the vault of that device.

#### Scenario: A key that was added after the presence

- **WHEN** a key is put into the vault while the keys are open, and a run names that key within the window
- **THEN** the run ends with 1, its message says that the key is not among the open keys and names `vault-key lock`, and the command is not started

#### Scenario: A key that was changed or taken out after the presence

- **WHEN** the value of an open key is changed in the vault, or the key is taken out, and the command of a run of that key sends a request within the window
- **THEN** the service receives the value that the key had at the presence

#### Scenario: Keys that change after a code

- **WHEN** `vault-key hold` opened the keys, the value of `first` is changed in the vault and `third` is put into it, and within the window the command of a run of `first` sends a request and a run of `third` is started
- **THEN** the service receives the value that `first` had when `vault-key hold` opened the keys, and the run of `third` ends with 1 with a message that says that the key is not among the open keys

#### Scenario: A key that changes on the device that gave it

- **WHEN** another device gave `first` to a connected Mac, its value is changed in the vault of that device an hour later, and in another case the key is taken out there, and within its minutes the command of a run of `first` sends a request
- **THEN** each time the service receives the value that the device gave, and no approval was added for that run

### Requirement: A run names one open key

A run names an open key by its name and its environment, and without an environment the open key of that name that has none. A run refuses a name that two open keys of the same environment, or without one, have, and, when it asks at the Mac, a name that no open key has.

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

### Requirement: The process that holds the keys answers six requests alone

The process that holds the keys open answers a program that speaks to it six requests: to open the keys, to take the keys that another device gave, to give a run its address and its token, to end that run with a status, to say whether the keys are open and when the window ends, with the end of the asked keys when a code opened them and with the end of each key that a device gave, and to close. It takes the request to end a run on the connection alone on which it gave the run its address, and answers whether the end was recorded. It takes keys that another device gave only when each is of the form in which an entry of the vault is a key, and its minutes are a whole number within the range of `keyMinutes`, or for an asked key within that of `askedMinutes`; else it refuses the request and holds none of its keys. It answers every other request that it does not know it.

#### Scenario: The three requests

- **WHEN** a program asks the process to open the keys, then for the address and the token of a run of an open key, then to close
- **THEN** the first answer says that the keys are open, the second holds an address and a token, and after the third the process has ended

#### Scenario: The request for the state

- **WHEN** a program asks the process whether the keys are open, once while they are and once after the window ended
- **THEN** the first answer says that they are open and holds the end of the window, the second says that they are closed, and neither made the process ask for presence

#### Scenario: The state of keys that a code opened

- **WHEN** `vault-key hold` opened the keys of a vault that holds an asked key at 09:00, with no `keyMinutes` and no `askedMinutes` in the settings file, and a program asks the process at 09:10 whether the keys are open
- **THEN** the answer holds 17:00 as the end of the window and 09:15 as the end of the asked keys

#### Scenario: The request to end a run

- **WHEN** a program was given the address of a run, and tells the status 7 on the same connection
- **THEN** the answer says that the end was recorded, the line of the end holds 7, and the address of the run accepts no connection after it

#### Scenario: An end that another connection tells

- **WHEN** a program was given the address of a run, and tells the status 7 on another connection
- **THEN** the process answers that it does not know the request, the record file holds no line of an end of that run, and the address of the run still accepts a connection

#### Scenario: An end that cannot be recorded

- **WHEN** a program was given the address of a run, the record file is made one that cannot be written, and the program tells the status 7 on the same connection
- **THEN** the answer says that the end was not recorded

#### Scenario: The request to take keys

- **WHEN** a program hands the process that holds no key open the key `first` as one that a device gave, then asks for the address and the token of a run of `first`, and for the state
- **THEN** the first answer says that the key is open, the second holds an address and a token, the third holds the end of `first`, none of them holds its value, and no presence was asked

#### Scenario: Keys that the process does not take

- **WHEN** a program hands the process `first` with an address that starts with `http://`, with a scheme that is not one of the four, and with 100,000 minutes, an asked key with 481 minutes, and in one request `second`, which fits, with `first` with 0 minutes
- **THEN** each request is refused, and after them neither `first`, nor the asked key, nor `second` is open

#### Scenario: A request that the process does not know

- **WHEN** a program sends the process a request other than the six
- **THEN** the process answers that it does not know the request

### Requirement: `vault-key state` says whether the keys are open, and asks for no presence

`vault-key state` writes whether the keys are open. When a presence or a code opened them, it writes the time of the day at which the window ends, with the date before it when the window ends on another day than today, and ends with 0. When a code opened the keys and an asked key is among them, it writes one more line, which says until when the asked keys are open, in the same form, or, after that, that the asked keys are closed and that a new code opens them. When a presence opened the keys, it says nothing of asked keys. For each key that another device gave and whose minutes have not ended, it writes one more line with the name of the key, its environment when it has one, and the time at which its minutes end, in the same form, and ends with 0, also when no other key is open. When no process holds the socket of the keys, and when the process that holds it has no key open, it ends with 3. When that process was started by a `vault-key` from before the environments and the levels of keys, it ends with 3 too, and writes that the next run closes those keys because `vault-key` was updated. On a connected Mac it does the same when that process was started by a `vault-key` that takes no key of another device. It starts no process, ends none and makes macOS ask for nothing.

#### Scenario: The keys are open

- **WHEN** the keys were opened at 09:00 with no `keyMinutes` in the settings file, and `vault-key state` is run at 10:00
- **THEN** the command ends with 0, and its output says that the keys are open until 17:00

#### Scenario: A window that ends on another day

- **WHEN** the keys were opened at 09:00 on 2026-12-21 with `keyMinutes: 1440` in the settings file, and `vault-key state` is run at 10:00 of that day
- **THEN** its output says that the keys are open until 2026-12-22 09:00

#### Scenario: Asked keys that a code opened

- **WHEN** `vault-key hold` opened the keys of a vault that holds an asked key at 09:00, with no `keyMinutes` and no `askedMinutes` in the settings file, and `vault-key state` is run at 09:10 and at 09:20
- **THEN** each time it ends with 0 and writes two lines, the first of which says that the keys are open until 17:00, and the second says at 09:10 that the asked keys are open until 09:15, and at 09:20 that they are closed and that a new code opens them

#### Scenario: A code opened a vault without an asked key

- **WHEN** `vault-key hold` opened the keys of a vault that holds no asked key, and `vault-key state` is run
- **THEN** it ends with 0 and writes the one line that says until when the keys are open

#### Scenario: Asked keys where a presence opened the keys

- **WHEN** a presence opened the keys, an asked key was approved, and `vault-key state` is run
- **THEN** it ends with 0, and its output says nothing of asked keys

#### Scenario: Keys that a device gave

- **WHEN** another device gave `first` at 09:00 and the asked key `records` of `production` at 09:05, on a connected Mac with no `keyMinutes` and no `askedMinutes` in the settings file, no other key is open, and `vault-key state` is run at 09:10 and at 09:30
- **THEN** each time it ends with 0, at 09:10 it writes that `first` is open until 17:00 and `records (production)` until 09:20, and at 09:30 the line of `first` alone

#### Scenario: Keys that a device gave beside those of the vault

- **WHEN** a presence opened the keys of a connected Mac at 09:00, and in another case `vault-key hold` those of a vault that holds an asked key, another device gave `third` at 09:05, with no `keyMinutes` and no `askedMinutes` in the settings file, and `vault-key state` is run at 09:10
- **THEN** each time it ends with 0 and writes that the keys are open until 17:00 and that `third` is open until 17:05, and in the second case also that the asked keys are open until 09:15

#### Scenario: A key of a device whose minutes end on another day

- **WHEN** another device gave `first` at 09:00 on 2026-12-21 with `keyMinutes: 1440` in the settings file, and `vault-key state` is run at 10:00 of that day
- **THEN** its output says that `first` is open until 2026-12-22 09:00

#### Scenario: No process holds the keys

- **WHEN** `vault-key state` is run and no process holds the socket of the keys
- **THEN** the command ends with 3, its output says that the keys are closed, no process holds the socket after it, and no presence was asked

#### Scenario: The window ended

- **WHEN** the keys were opened, the command of a run is still going 481 minutes later with no `keyMinutes` in the settings file, and `vault-key state` is run
- **THEN** the command ends with 3, and no presence was asked

#### Scenario: A process from before the environments and the levels

- **WHEN** `vault-key state` is run while a process that knows no environment holds the keys open, once one that answers a request for the state and once one that does not know that request
- **THEN** each time the command ends with 3, its output says that the next run closes the keys because `vault-key` was updated, no presence was asked, and the process still holds the keys

#### Scenario: A process that takes no key of another device

- **WHEN** `vault-key state` is run while a process that knows the environments and answers five requests holds the keys open until 17:00, once on a connected Mac and once on one that is not connected
- **THEN** on the first it ends with 3 and says that the next run closes the keys because `vault-key` was updated, on the second it ends with 0 and says that the keys are open until 17:00, and on both the process still holds the keys

### Requirement: A run is refused when its name has no key for its environment

When an open key has a name that a run which asks at the Mac gives, and none of the open keys with that name has the environment that the run asks for, the run ends with 1 and its command is not started. For a run without `--in` that is a name whose keys all have an environment. The message holds that name and each environment that the open keys of that name have, says so when one of them has none, names `--in` when the run was given none, and names `vault-key lock`, after which a key that was just added is among the open keys. No request of any run is sent with the value of another environment.

#### Scenario: An environment that the name does not have

- **WHEN** the open keys of the name `records` are one for `production` and one for `staging`, and a run names `records --in preview`
- **THEN** the run ends with 1, its message names `records`, `preview`, `production`, `staging` and `vault-key lock`, and the command is not started

#### Scenario: No environment is asked for

- **WHEN** the one open key of the name `records` is of `production`, and a run names `records` without `--in`
- **THEN** the run ends with 1, its message names `records`, `production` and `--in`, and the command is not started

#### Scenario: A key without an environment

- **WHEN** the one open key of the name `records` has no environment, and a run names `records --in production`
- **THEN** the run ends with 1, its message says that the key `records` has no environment, and the command is not started

#### Scenario: A later name without the environment

- **WHEN** `first` is an open key of `staging`, the one open key of the name `second` is of `production`, and a run names `first --in staging --then second`
- **THEN** the run ends with 1, its message names `second` and `production`, and the command is not started

#### Scenario: Another environment on a connected Mac

- **WHEN** `records` of `production` is open on a connected Mac, a run of `records --in staging` gets its approval, and its command sends a request
- **THEN** the service receives the value of `staging`, and no request with the value of `production`

### Requirement: A run of an asked key asks for the presence of a person for that key

When a run that asks at the Mac names an asked key that has no approval, macOS is made to ask for the presence of a person, with a reason that names the key and its environment, also while the keys are open. The presence is the approval of that key and of no other. A run that names more than one such key asks for each by itself, in the order of the run. The command starts only after each approval was given. A run whose names are refused while the keys are open asks for nothing. The process that holds the keys asks, whichever program speaks to it, and asks for nothing when `vault-key run` tells it that the run asks another device.

#### Scenario: An asked key while the keys are open

- **WHEN** the keys were opened by a presence for `measuring-1`, and a run of `records --in production`, an asked key, is started 10 minutes later and the person gives their presence
- **THEN** presence was asked once more, with a reason that holds `records` and `production`, and the command is started after it

#### Scenario: Another key of the same name

- **WHEN** the asked key `records` of `production` was approved, and a run of the asked key `records` of `staging` is started 1 minute later
- **THEN** presence is asked with a reason that holds `records` and `staging` before the command is started

#### Scenario: Two asked keys in one run

- **WHEN** the keys are open, and a run names `first --then second --then third`, of which `first` and `third` are asked keys without an approval, and the person gives their presence each time
- **THEN** presence was asked twice, first with a reason that holds `first` and then with one that holds `third`, and the command is started after the second

#### Scenario: Names that are refused

- **WHEN** the keys are open, and a run names an asked key and then `--then absent`, a name that no open key has
- **THEN** the run ends with 1, and no presence was asked

#### Scenario: A program that speaks to the process itself

- **WHEN** the keys are open, and a program other than `vault-key run` asks the process that holds the keys for the address and the token of a run of an asked key without an approval
- **THEN** presence is asked for that key, and the program is given an address and a token only after it was given

#### Scenario: A run that asks another device while the keys are open

- **WHEN** a presence opened the keys of a connected Mac, a run of `records --in production`, an asked key without an approval, is started, and the person approves it on another device
- **THEN** no further presence was asked, and the command is started

### Requirement: An asked key that a code opened is open for `askedMinutes` after the code

A process that `vault-key hold` started asks for no presence until its window has ended. The moment at which it opened the keys is the approval of each asked key of the vault, for the minutes that `askedMinutes` of the settings file gives then. After them a run of an asked key that asks at the Mac ends with 1 without asking for presence, its message says to open the keys with a new code of the authenticator app, and its command is not started, while the keys that are not asked stay open until the window ends. A new code is a new start of `vault-key hold`, and so a new approval of each asked key.

#### Scenario: Within the minutes and after them

- **WHEN** `vault-key hold` opened the keys, with no `keyMinutes` and no `askedMinutes` in the settings file, a run of an asked key is started 14 minutes after its line and another 16 minutes after it, and a run of a key that is not asked is started 16 minutes after it
- **THEN** no presence is asked, the first and the third start their commands, and the second ends with 1, its message says to give a new code, and its command is not started

#### Scenario: Minutes from the settings file for the keys of a code

- **WHEN** the settings file holds `askedMinutes: 60` when `vault-key hold` opens the keys and is given `askedMinutes: 480` after its line, and runs of two asked keys, `first` and `second`, are started 59 minutes after the line and again 61 minutes after it
- **THEN** both runs at 59 minutes start their commands, and both at 61 minutes end with 1 with a message that says to give a new code

#### Scenario: A new code

- **WHEN** the minutes of the asked keys ended, `vault-key lock` is run, `vault-key hold` is started again with the key of the vault, and a run of an asked key is started
- **THEN** the command is started and no presence is asked

### Requirement: Each run leaves a line in the record file before its first request

The process that holds the keys appends a line to the record file for each run that it lets through and for each run that it refuses, whichever program asked it. The line of a run that asked another device and got no key from it is written by `vault-key run`, before it ends. The process writes the line of a run that it lets through before it gives the run its address and its token, and the line of a refused run before it answers the refusal. Each program that writes to the record file holds a lock of it for its write, so that no line which another writes at that time is lost. The record file is `vault-key-record.jsonl` in the folder of the settings file.

#### Scenario: A run that is let through

- **WHEN** a run of a key is started, and its command reads the record file before it sends a request
- **THEN** the command finds one more line than before the run, and that line is the one of this run

#### Scenario: A run that was refused

- **WHEN** a run names `absent` and no open key has that name, and another run is started whose prompt the person cancels
- **THEN** the record file holds one more line when the first has ended, and one more when the second has ended

#### Scenario: A program that speaks to the process itself

- **WHEN** a program other than `vault-key run` asks the process for the address and the token of a run of an open key, and receives them
- **THEN** the record file holds one more line than before, without a program

#### Scenario: A run that another device refused

- **WHEN** no process holds the keys of a connected Mac, and the person refuses the approval of a run on another device
- **THEN** the record file holds one more line when the run has ended, and no process holds the keys

#### Scenario: Two programs that write at one time

- **WHEN** the record file of a connected Mac holds 10,000 lines, and while the process that holds the keys lets 100 runs through, 100 further runs end because their question is too long
- **THEN** the record file holds 10,000 lines, and among them the first line of each of the 200 runs

### Requirement: The first line of a run says which keys it uses, how and for which program

The line that is written when a run is let through or refused is one JSON object with these fields:

- `id`: the identifier of the run, 16 hexadecimal digits, which no other run has and which is no part of the token of the run.
- `time`: when the run was let through or refused, in UTC, in the form `2026-12-22T09:00:00Z`.
- `act`: `run`, or `stand` for a standing address.
- `environment`: the environment that the run asked for, or null when it asked for none.
- `keys`: an object for each name of the run, in its order, with `name`, `level`, which is `asked` or `open`, and `by`, which is `device` for a key that another device gave, `code` for another key when a code opened the keys, and else `presence` for an asked key and `window` for another. In the line of a refused run `level` and `by` are null.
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

### Requirement: `vault-key hold` opens the keys with the key of the vault from its standard input

`vault-key hold` reads one line from its standard input, the key of the vault in base64, and reads nothing from a terminal. When that key opens the vault file in use, it holds the keys of the vault that are not asked keys open for the window, counted from that moment and with the length that the settings file gives then, writes one line to its standard output that says that the keys are open, closes its standard output, and serves runs as the process that a run starts does. It asks for no presence. When the process that holds the socket is from before the environments and the levels of keys, `vault-key hold` ends it as a run does, says so in the line on its standard error that a run writes, and goes on. When the process that holds the socket holds keys that another device gave, and none that a presence or a code opened, `vault-key hold` ends it as `vault-key lock` does and goes on, so that those keys are closed. It ends with 1, without holding a key, when the line is no key of the vault, when the key does not open the vault file, when any other process of this `vault-key` holds the socket of the keys, when the process that it ends has not ended within 10 seconds, when `keyMinutes` is outside its range, and when `askedMinutes` is outside its range or no whole number.

#### Scenario: A key that opens the vault

- **WHEN** `vault-key hold` is started with the key of the vault in use on its standard input, and a run of a key of that vault is started after its line appeared
- **THEN** the line says that the keys are open, no presence is asked, and the command of the run is started

#### Scenario: A key that does not open the vault

- **WHEN** `vault-key hold` is started with 32 bytes in base64 that are not the key of the vault in use
- **THEN** it ends with 1, its message says that the key does not open the vault, and a run after it asks for presence

#### Scenario: A line that is no key

- **WHEN** `vault-key hold` is started with an empty standard input, with a line that is no base64, or with a line of 16 bytes in base64
- **THEN** it ends with 1, and no process holds the keys

#### Scenario: A terminal and an empty standard input

- **WHEN** `vault-key hold` is started in a terminal with an empty standard input
- **THEN** it ends with 1, and nothing was asked at or read from the terminal

#### Scenario: What reads the line

- **WHEN** a program starts `vault-key hold` with the key of the vault and reads its standard output to the end
- **THEN** the program reads the one line and reaches the end while `hold` goes on

#### Scenario: Another process holds the socket

- **WHEN** `vault-key hold` is started with the key of the vault while a process holds the keys open
- **THEN** it ends with 1, its message names `vault-key lock`, and the keys of the other process stay open

#### Scenario: A process from before the environments and the levels holds the socket

- **WHEN** `vault-key hold` is started with the key of the vault while a process that knows no environment holds the keys open, and a run of a key is started after its line appeared
- **THEN** that process has ended, the standard error of `vault-key hold` holds one line that says that the keys were closed because `vault-key` was updated, its standard output holds the line that says that the keys are open, no presence is asked, and the command of the run is started

#### Scenario: A process that holds keys of another device alone holds the socket

- **WHEN** on a connected Mac a process holds `third`, which another device gave and the vault file of the Mac does not hold, and no other key, `vault-key hold` is started with the key of the vault, and runs of `first` and of `third` are started after its line appeared
- **THEN** that process has ended, no presence is asked, the command of the run of `first` is started, and the run of `third` adds an approval

#### Scenario: A process that holds keys of another device and does not end

- **WHEN** `vault-key hold` is started with the key of the vault while such a process holds the socket and goes on after it was told to close
- **THEN** it ends with 1 within 15 seconds and holds no key

#### Scenario: The window of a hold

- **WHEN** `vault-key hold` opened the keys, with no `keyMinutes` in the settings file, and a run is started 470 minutes after its line and another 481 minutes after it
- **THEN** the first asks for no presence, and the second asks before its command is started

#### Scenario: A window from the settings file

- **WHEN** the settings file holds `keyMinutes: 60` when `vault-key hold` opens the keys and is changed to `keyMinutes: 600` after its line, and a run is started 59 minutes after the line and another 61 minutes after it
- **THEN** the first asks for no presence, and the second asks before its command is started

#### Scenario: A window outside its range

- **WHEN** the settings file holds `keyMinutes: 0` or `keyMinutes: 1441`, and `vault-key hold` is started with the key of the vault
- **THEN** it ends with 1, and its message names `keyMinutes` and the range from 1 to 1440

#### Scenario: Minutes of an asked key outside their range

- **WHEN** the settings file holds `askedMinutes: 0`, `askedMinutes: 481`, `askedMinutes: "60"` or `askedMinutes: 1.5`, and `vault-key hold` is started with the key of the vault
- **THEN** it ends with 1, no process holds the keys, and its message names `askedMinutes` and the range from 1 to 480

### Requirement: A standing address goes on until it is ended, and asks for the keys again when they close

After it began to stand, `vault-key stand` ends by itself in one case alone, which is that it can no longer take connections at the port, and then with 1. It holds the port from that moment until it ends, so that no other program listens there in between. When the keys close while it stands, by the end of the window or by `vault-key lock`, it asks for the keys again as it does at its start, with the same reason: presence is asked once, however many requests arrive, and after it the address serves again with the same port and the same token. When a process holds the keys closed, as one does while a run of a command goes on after the window, it closes them with what `vault-key lock` does before it asks. A process that holds a key which another device gave is not closed for it: it opens the keys for the address and keeps that key. From the closing until that presence no request to the address is sent on, and a program that sends one receives 503 with the header `retry-after` within 5 seconds, while a prompt is shown and between two prompts alike. An answer that is being returned when the keys close is ended within 5 seconds, also when the service has not answered and when the connection to the service is not made yet. At its start it raises the limit of open files of its process, and of the process that holds the keys, to the most that the Mac allows them, and at least 200 requests that the service has not answered go on at once. A connection that cannot be taken for want of an open file is refused alone: it closes no keys and ends neither process. When that prompt ends without a presence, as it does with the status 3 of the program of presence for a cancel by the person and for one by macOS alike, it does not end: it asks again 60 seconds after the prompt ended, and again after each prompt that ends so. When the keys are open again and a run is refused for a key that it names, as for one that is no longer in the vault, it does not end either: it writes the refusal to its standard error, answers as while the keys are closed, and tries again every 60 seconds without a further presence. The vault is read at an opening of the keys, so that a key that is put back serves after a `vault-key lock` and a presence. It goes on when nobody reads its standard output or its standard error. A process that it started and that has ended is not left in the table of processes. It ends within 5 seconds when it receives the signal SIGINT or SIGTERM, also while a request has no answer, and nothing listens at the port after that.

#### Scenario: The window ended while it stands

- **WHEN** `vault-key stand first` stands, 1441 minutes pass after the presence with `keyMinutes: 1440` in the settings file, a program sends two requests while the prompt is shown, and the person then gives their presence
- **THEN** presence was asked once more and no more, without a new start, with a reason that holds `first`; each of the two requests was not sent on and received 503 with `retry-after` within 5 seconds; and a request that is sent after the presence to the same address with the same token is sent on

#### Scenario: The keys were locked while it stands

- **WHEN** `vault-key lock` is run while `vault-key stand first` stands, a program sends a request while the prompt is shown, and the person then gives their presence
- **THEN** presence was asked again, the request before the presence was not sent on and received 503 with `retry-after` within 5 seconds, and a request that is sent after it to the same address with the same token is sent on

#### Scenario: Another program wants the port while the keys are closed

- **WHEN** the keys close while `vault-key stand first` stands, and another program tries to listen at the port while the prompt is shown, and again in the 60 seconds after a prompt that ended without a presence
- **THEN** that program cannot listen at the port either time, and a request that is sent after the presence is sent on by `vault-key stand`

#### Scenario: An answer that the service holds when the keys close

- **WHEN** a program has sent a request through the standing address, the service has not answered it, and `vault-key lock` is run, or the window ends
- **THEN** the connection of the program is ended within 5 seconds, presence is asked again, and after it a request to the same address is sent on

#### Scenario: A connection to the service that is not made when the keys close

- **WHEN** a program has sent a request through the standing address for a key whose service takes no connection, and `vault-key lock` is run before that connection is made or refused
- **THEN** the connection of the program is ended within 5 seconds, a request that is sent then receives 503 with `retry-after` within 5 seconds, and presence is asked again

#### Scenario: Many connections at once

- **WHEN** `vault-key stand first` is started with a limit of 256 open files, and 200 programs, one after another, each send a request through the standing address that the service takes and does not answer
- **THEN** the service holds the 200 requests at once, no program has an answer before the service ends its connection, and each has the 502 of a service that did not answer after that

#### Scenario: More connections than open files

- **WHEN** `vault-key stand first` stands and programs open connections to the address until one is refused for want of an open file, and then close them
- **THEN** the keys are not closed, no presence is asked, and a request that is sent after that is sent on

#### Scenario: A process that holds the keys closed

- **WHEN** `vault-key stand first` stands, the window ends while the command of a `vault-key run` is still going, so that a process still holds the socket of the keys, and the person gives their presence at the prompt
- **THEN** presence was asked, the address of that run is ended as after a `vault-key lock`, and a request that is sent to the standing address after the presence is sent on

#### Scenario: A process that holds a key of another device

- **WHEN** `vault-key stand first` stands on a connected Mac with no `keyMinutes` in the settings file, another device gave `third`, which the vault file of the Mac does not hold, 100 minutes after the presence, the window ends, the person gives their presence at the prompt, and a run of `third` is started 490 minutes after the first presence
- **THEN** presence was asked once more, a request that is sent to the standing address after it is sent on, and the run of `third` starts its command without an approval of its own

#### Scenario: The prompt ends without a presence

- **WHEN** the keys close while `vault-key stand first` stands, the program of presence ends with 3 at the first prompt and at the second, a program sends a request between the first prompt and the second, and the person gives their presence at the third
- **THEN** it did not end, the second prompt was asked 60 seconds after the first ended and the third 60 seconds after the second ended, the request between the prompts received 503 with `retry-after` within 5 seconds, no process that it started and that ended is left in the table of processes, and a request that is sent after the presence is sent on

#### Scenario: A key that is gone after a closing

- **WHEN** `first` is taken out of the vault while `vault-key stand first` stands, the keys close, the person gives their presence, a program sends a request, `first` is then put back, and `vault-key lock` and a presence follow
- **THEN** it did not end, the request received 503 with `retry-after` within 5 seconds, no presence was asked between the first presence after the closing and the lock, and a request that is sent after the last presence is sent on

#### Scenario: Nobody reads what it writes

- **WHEN** `vault-key stand first` stands, the reading ends of its standard output and of its standard error are closed, and the keys close
- **THEN** it does not end, presence is asked, and a request that is sent while the keys are closed receives 503

#### Scenario: A signal

- **WHEN** `vault-key stand first` stands and receives SIGTERM, or SIGINT, with no request going on, or with a request that the service has not answered
- **THEN** it ends within 5 seconds, and a connection to the port is refused after that
