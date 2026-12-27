## RENAMED Requirements

- FROM: `### Requirement: `vault-key lock` closes the keys`
- TO: `### Requirement: `vault key lock` closes the keys`

- FROM: `### Requirement: `vault-key state` says whether the keys are open, and asks for no presence`
- TO: `### Requirement: `vault key state` says whether the keys are open, and asks for no presence`

- FROM: `### Requirement: `vault-key stand` serves the keys it names at the address of the settings file`
- TO: `### Requirement: `vault key stand` serves the keys it names at the address of the settings file`

- FROM: `### Requirement: `vault-key stand` starts only with a port and a token of the settings file`
- TO: `### Requirement: `vault key stand` starts only with a port and a token of the settings file`

- FROM: `### Requirement: A run with `--in` names the key of that environment`
- TO: `### Requirement: A run with `--environment` names the key of that environment`

- FROM: `### Requirement: `vault-key stand` refuses an asked key`
- TO: `### Requirement: `vault key stand` refuses an asked key`

- FROM: `### Requirement: `vault-key record` prints the last lines of the record`
- TO: `### Requirement: `vault key record` prints the last lines of the record`

## MODIFIED Requirements

### Requirement: A run asks for the presence of a person when the keys are not open

When a run that asks at the Mac is started, one of its names is no added key of the Mac in the sense of the spec `keys-that-a-program-adds`, and no process holds the keys open, macOS is made to ask for the presence of a person, with a reason that names the first key of the run that is no added key, and the environment when the run asked for one. The command of the run starts only after the presence was given, and a run waits for it as long as macOS shows its prompt. A run without a presence file for the vault in use, a run that the person refuses, and a run whose presence file no longer opens the vault end without starting the command. A process that holds keys which another device gave, and none that a presence or a code opened, opens the keys for such a run as a process that was just started does, also when a code had opened the keys before, and keeps the keys that it holds.

#### Scenario: The keys are not open and the person is present

- **WHEN** `vault key run measuring-1 ADDRESS TOKEN -- <command>` is started, no process holds the keys open, and the person gives their presence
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

- **WHEN** `vault key run records --environment staging ADDRESS TOKEN -- <command>` is started, no process holds the keys open, and the person gives their presence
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

### Requirement: The open keys are those that the vault held at the presence

Among the keys that a presence or a code opened, a key that is put into the vault, changed or taken out while they are open is, until the keys are opened again, what it was at that opening. A key that another device gave is what that device gave until its minutes end, also when it is changed or taken out in the vault of that device.

#### Scenario: A key that was added after the presence

- **WHEN** a key is put into the vault while the keys are open, and a run names that key within the window
- **THEN** the run ends with 1, its message says that the key is not among the open keys and names `vault key lock`, and the command is not started

#### Scenario: A key that was changed or taken out after the presence

- **WHEN** the value of an open key is changed in the vault, or the key is taken out, and the command of a run of that key sends a request within the window
- **THEN** the service receives the value that the key had at the presence

#### Scenario: Keys that change after a code

- **WHEN** `vault-key hold` opened the keys, the value of `first` is changed in the vault and `third` is put into it, and within the window the command of a run of `first` sends a request and a run of `third` is started
- **THEN** the service receives the value that `first` had when `vault-key hold` opened the keys, and the run of `third` ends with 1 with a message that says that the key is not among the open keys

#### Scenario: A key that changes on the device that gave it

- **WHEN** another device gave `first` to a connected Mac, its value is changed in the vault of that device an hour later, and in another case the key is taken out there, and within its minutes the command of a run of `first` sends a request
- **THEN** each time the service receives the value that the device gave, and no approval was added for that run

### Requirement: `vault key lock` closes the keys

`vault key lock` ends the process that holds the keys open, and with it each address of a run and each connection that a command had opened to one. It ends with 0 also when no process holds the keys. A program that speaks to the process has 5 seconds to send its request, and holds a `vault key lock` off no longer than that. The time in which the process answers, in which macOS may show a prompt, is not counted in the 5 seconds. A request of more than 64 KiB gets no answer.

#### Scenario: The keys are open

- **WHEN** a person runs `vault key lock` within the window, and a run is started after it
- **THEN** presence is asked again before the command of that run is started

#### Scenario: A run is going on

- **WHEN** `vault key lock` is run while the command of a run is still going
- **THEN** a request that the command sends to its address after that gets no answer from a service

#### Scenario: A connection that was opened before

- **WHEN** the command of a run opens a connection to its address, `vault key lock` is run, and the command sends a request on that connection
- **THEN** the command receives no answer, the service receives no request, and the process has ended

#### Scenario: A program that sends its request slowly

- **WHEN** a program opens a connection to the process and sends a part of a request every 2 seconds, and `vault key lock` is run
- **THEN** `vault key lock` ends within 7 seconds

#### Scenario: A prompt that is answered late

- **WHEN** a run asks for the presence of a person, and the person answers the prompt after 6 seconds
- **THEN** the run is given its address and its token

#### Scenario: A request over 64 KiB

- **WHEN** a program sends the process a request of 64 KiB, and another program one that is a byte longer
- **THEN** the first gets an answer, the second gets none, and the record of the process says that the request was too long

#### Scenario: No process holds the keys

- **WHEN** a person runs `vault key lock` and no process holds the keys open
- **THEN** the command ends with 0

### Requirement: A run gives its command an address and a token, and not the value

`vault key run <name> <variable of the address> <variable of the token> -- <command>` starts the command with the environment of the run and two more variables: the first holds an `http` address on `127.0.0.1` with a port that this run alone has, and the second holds a token that is made for this run. A run of a key of the scheme `variable` gives its command the value in one variable, as the spec `keys-that-a-program-adds` says, and this requirement does not hold for it.

#### Scenario: The two variables

- **WHEN** `vault key run measuring-1 ADDRESS TOKEN -- <command>` is started with `OTHER=1` in its environment
- **THEN** `ADDRESS` of the command starts with `http://127.0.0.1:`, `TOKEN` is not the value of the key, and `OTHER` of the command is `1`

#### Scenario: Two runs at one time

- **WHEN** two runs of the same key are going at one time
- **THEN** their addresses have different ports, and their tokens differ

#### Scenario: A key of the scheme `variable`

- **WHEN** a run names an added key of the scheme `variable` with one variable
- **THEN** the command gets that variable with the value, and no variable with an address or a token

### Requirement: A run ends with the status of its command

`vault key run` ends when its command ends, with the status of the command, also when the keys were closed while the command was going.

#### Scenario: The status of the command

- **WHEN** the command of a run ends with 7
- **THEN** the run has ended within one second after it, with 7

#### Scenario: The keys were closed while the command was going

- **WHEN** `vault key lock` is run while the command of a run is going, and the command ends 2 seconds later with 0
- **THEN** the run does not end before its command, and ends with 0

### Requirement: A run names one open key

A run takes a name and an environment that an added key of the Mac has from the added keys, as the spec `keys-that-a-program-adds` says. It names every other key as an open key, by its name and its environment, and without an environment the open key of that name that has none. A run refuses a name that two open keys of the same environment, or without one, have, and, when it asks at the Mac, a name that no open key has. The message of that refusal also names each environment under which the name is an added key of the Mac.

#### Scenario: A name that no key has

- **WHEN** a run names `absent` and no open key has that title
- **THEN** the run ends with 1, its message names `absent`, and the command is not started

#### Scenario: A name that two keys have

- **WHEN** a run names `measuring-1` and two open keys without an environment have that title, or a run names `measuring-1 --environment staging` and two open keys of `staging` have that title
- **THEN** the run ends with 1, its message says that two keys have the name, and the command is not started

#### Scenario: A key without an environment beside one with an environment

- **WHEN** the vault holds the key `measuring-1` for `production` and without an environment, each with a value of its own, and the command of a run of `measuring-1` without `--environment` sends a request
- **THEN** the service receives the value of the key without an environment

#### Scenario: A key with an environment beside one without

- **WHEN** the vault holds the same two keys, and the command of a run of `measuring-1 --environment production` sends a request
- **THEN** the service receives the value of the key of `production`

#### Scenario: A name that an added key has

- **WHEN** a run names `records`, which is an added key of the Mac, and no open key has that title, and in another run a run names `records` with `--environment staging`, which is an added key under that environment alone
- **THEN** each command is started with the added key

#### Scenario: A name that is an added key under another environment

- **WHEN** `records` is an added key of `staging` alone, no open key has that title, and a run names `records` without `--environment`
- **THEN** the run ends with 1, its message names `records` and `staging`, and the command is not started

### Requirement: Nothing that `vault-key` prints or answers holds a secret

No command of `vault-key` prints the value of a key, the key of the vault, the master password or the recovery key, to its standard output or its standard error. No answer that `vault-key` itself makes, to a command of a run or to a program that speaks to the process which holds the keys, holds one of them. Where the user name and the password of a login that another device gave go is said in the spec `logins-that-ask-another-device`.

#### Scenario: The output of the commands

- **WHEN** a person runs `vault-key enroll` and types the master password, a run of a key is started and ends, and `vault key lock` is run
- **THEN** the output of the three commands holds no part of 8 characters or more of the master password, of the key of the vault in base64 or in hexadecimal, or of the value of the key

#### Scenario: The output of an enrollment with a recovery key

- **WHEN** a person runs `vault-key enroll` on a vault without a master password with a wrong recovery key, and then with the right one
- **THEN** the output of the two commands holds no part of 8 characters or more of either key, with its hyphens and without them, or of the key of the vault in base64 or in hexadecimal

#### Scenario: The answers that `vault-key` makes

- **WHEN** the command of a run sends one request of each kind that is refused, and a program sends the process which holds the keys each request that it answers and one that it does not know
- **THEN** no answer holds a part of 8 characters or more of the master password, of the key of the vault in base64 or in hexadecimal, or of the value of a key

#### Scenario: The answers on a Mac that a recovery key enrolled

- **WHEN** a person ran `vault-key enroll` on a vault without a master password with its recovery key, the command of a run sends one request of each kind that is refused, and a program sends the process which holds the keys each request that it answers and one that it does not know
- **THEN** no answer holds a part of 8 characters or more of the recovery key, with its hyphens and without them

### Requirement: `vault-key hold` opens the keys with the key of the vault from its standard input

`vault-key hold` reads one line from its standard input, the key of the vault in base64, and reads nothing from a terminal. When that key opens the vault file in use, it holds the keys of the vault that are not asked keys open for the window, counted from that moment and with the length that the settings file gives then, writes one line to its standard output that says that the keys are open, closes its standard output, and serves runs as the process that a run starts does. It asks for no presence. When the process that holds the socket is from before the environments and the levels of keys, `vault-key hold` ends it as a run does, says so in the line on its standard error that a run writes, and goes on. When the process that holds the socket holds keys that another device gave, and none that a presence or a code opened, `vault-key hold` ends it as `vault key lock` does and goes on, so that those keys are closed. It ends with 1, without holding a key, when the line is no key of the vault, when the key does not open the vault file, when any other process of this `vault-key` holds the socket of the keys, when the process that it ends has not ended within 10 seconds, when `keyMinutes` is outside its range, and when `askedMinutes` is outside its range or no whole number.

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
- **THEN** it ends with 1, its message names `vault key lock`, and the keys of the other process stay open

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

### Requirement: `vault key state` says whether the keys are open, and asks for no presence

`vault key state` writes whether the keys are open. When a presence or a code opened them, it writes the time of the day at which the window ends, with the date before it when the window ends on another day than today, and ends with 0. When a code opened the keys and an asked key is among them, it writes one more line, which says until when the asked keys are open, in the same form, or, after that, that the asked keys are closed and that a new code opens them. When a presence opened the keys, it says nothing of asked keys. For each key that another device gave and whose minutes have not ended, it writes one more line with the name of the key, its environment when it has one, and the time at which its minutes end, in the same form, and ends with 0, also when no other key is open. When no process holds the socket of the keys, and when the process that holds it has no key open, it ends with 3. When that process was started by a `vault-key` from before the environments and the levels of keys, it ends with 3 too, and writes that the next run closes those keys because `vault-key` was updated. On a connected Mac it does the same when that process was started by a `vault-key` that takes no key of another device. It starts no process, ends none and makes macOS ask for nothing.

#### Scenario: The keys are open

- **WHEN** the keys were opened at 09:00 with no `keyMinutes` in the settings file, and `vault key state` is run at 10:00
- **THEN** the command ends with 0, and its output says that the keys are open until 17:00

#### Scenario: A window that ends on another day

- **WHEN** the keys were opened at 09:00 on 2026-12-21 with `keyMinutes: 1440` in the settings file, and `vault key state` is run at 10:00 of that day
- **THEN** its output says that the keys are open until 2026-12-22 09:00

#### Scenario: Asked keys that a code opened

- **WHEN** `vault-key hold` opened the keys of a vault that holds an asked key at 09:00, with no `keyMinutes` and no `askedMinutes` in the settings file, and `vault key state` is run at 09:10 and at 09:20
- **THEN** each time it ends with 0 and writes two lines, the first of which says that the keys are open until 17:00, and the second says at 09:10 that the asked keys are open until 09:15, and at 09:20 that they are closed and that a new code opens them

#### Scenario: A code opened a vault without an asked key

- **WHEN** `vault-key hold` opened the keys of a vault that holds no asked key, and `vault key state` is run
- **THEN** it ends with 0 and writes the one line that says until when the keys are open

#### Scenario: Asked keys where a presence opened the keys

- **WHEN** a presence opened the keys, an asked key was approved, and `vault key state` is run
- **THEN** it ends with 0, and its output says nothing of asked keys

#### Scenario: Keys that a device gave

- **WHEN** another device gave `first` at 09:00 and the asked key `records` of `production` at 09:05, on a connected Mac with no `keyMinutes` and no `askedMinutes` in the settings file, no other key is open, and `vault key state` is run at 09:10 and at 09:30
- **THEN** each time it ends with 0, at 09:10 it writes that `first` is open until 17:00 and `records (production)` until 09:20, and at 09:30 the line of `first` alone

#### Scenario: Keys that a device gave beside those of the vault

- **WHEN** a presence opened the keys of a connected Mac at 09:00, and in another case `vault-key hold` those of a vault that holds an asked key, another device gave `third` at 09:05, with no `keyMinutes` and no `askedMinutes` in the settings file, and `vault key state` is run at 09:10
- **THEN** each time it ends with 0 and writes that the keys are open until 17:00 and that `third` is open until 17:05, and in the second case also that the asked keys are open until 09:15

#### Scenario: A key of a device whose minutes end on another day

- **WHEN** another device gave `first` at 09:00 on 2026-12-21 with `keyMinutes: 1440` in the settings file, and `vault key state` is run at 10:00 of that day
- **THEN** its output says that `first` is open until 2026-12-22 09:00

#### Scenario: No process holds the keys

- **WHEN** `vault key state` is run and no process holds the socket of the keys
- **THEN** the command ends with 3, its output says that the keys are closed, no process holds the socket after it, and no presence was asked

#### Scenario: The window ended

- **WHEN** the keys were opened, the command of a run is still going 481 minutes later with no `keyMinutes` in the settings file, and `vault key state` is run
- **THEN** the command ends with 3, and no presence was asked

#### Scenario: A process from before the environments and the levels

- **WHEN** `vault key state` is run while a process that knows no environment holds the keys open, once one that answers a request for the state and once one that does not know that request
- **THEN** each time the command ends with 3, its output says that the next run closes the keys because `vault-key` was updated, no presence was asked, and the process still holds the keys

#### Scenario: A process that takes no key of another device

- **WHEN** `vault key state` is run while a process that knows the environments and answers five requests holds the keys open until 17:00, once on a connected Mac and once on one that is not connected
- **THEN** on the first it ends with 3 and says that the next run closes the keys because `vault-key` was updated, on the second it ends with 0 and says that the keys are open until 17:00, and on both the process still holds the keys

### Requirement: A run may name more keys, each after `--then`

`vault key run <name> --then <name> <variable of the address> <variable of the token> -- <command>` names the keys of a run in their order, with `--then` and a name as many times as there are more keys. Each name is one open key, as the name of a run with one key is. A run refuses two names of one key, and keys whose hosts, whose paths or whose schemes differ, and starts no command then.

#### Scenario: A run with three keys

- **WHEN** `vault key run first --then second --then third ADDRESS TOKEN -- <command>` is started and the three are open keys with the scheme `bearer` and the address `https://api.anthropic.com/`
- **THEN** the command is started with one address in `ADDRESS` and one token in `TOKEN`, and its first request is sent with the value of `first`

#### Scenario: A later name that no key has

- **WHEN** a run names `first --then absent` and no open key has the title `absent`
- **THEN** the run ends with 1, its message names `absent`, and the command is not started

#### Scenario: A later name that two keys have

- **WHEN** a run names `first --then second` and two open keys have the title `second`
- **THEN** the run ends with 1, its message says that two keys have the name, and the command is not started

#### Scenario: One key named twice

- **WHEN** a run names `first --then first`
- **THEN** the run ends with 1, its message says that `first` is named twice, and the command is not started

#### Scenario: Keys that differ

- **WHEN** a run names `first --then other`, and `other` has another host than `first`, or another path, or another scheme
- **THEN** the run ends with 1, its message says that the keys of a run have one address and one scheme, and the command is not started

#### Scenario: A `--then` without a name

- **WHEN** `vault key run first --then -- <command>` is started
- **THEN** the run ends with 2 and the command is not started

### Requirement: A run ends a process from before the environments and the levels and goes on

A process that holds the keys and was started by a `vault-key` from before the environments and the levels of keys knows a key by its name alone and asks for no approval, so it serves no run and no standing address of this `vault-key`. `vault key run` and `vault key stand` that meet such a process, whether a presence or a code opened it, end it as `vault key lock` does and wait until it has ended. They say in one line on their standard error that the keys were closed because `vault-key` was updated, and go on as they do when no process holds the keys. They end no process of this `vault-key`, also when another run started it in the meantime.

#### Scenario: A process from before this change

- **WHEN** `vault key run first --then second ADDRESS TOKEN -- <command>` is started while a process that answers a run with the name `first` alone, and no other kind of run, holds the keys, and the person gives their presence
- **THEN** that process has ended, the standard error of the run holds one line that says that the keys were closed because `vault-key` was updated, presence was asked once with a reason that holds `first`, and the command is started after it

#### Scenario: A run with one name and a process from before this change

- **WHEN** `vault key run first ADDRESS TOKEN -- <command>` is started while such a process holds the keys, and the person gives their presence
- **THEN** that process has ended, the run says so in the same line, presence was asked once, and the command is started after it

#### Scenario: A process that knows the names after `--then` and the standing address

- **WHEN** `vault key run first --environment production ADDRESS TOKEN -- <command>` is started while a process that answers a run with one name, a run with more names and a standing address, and knows no environment, holds the keys, a run that it serves is going on, and the person gives their presence
- **THEN** that process has ended, a request of the run that it served gets no answer, presence was asked once with a reason that holds `first` and `production`, and the command is started after it

#### Scenario: A standing address

- **WHEN** `vault key stand first` is started while such a process holds the keys, and the person gives their presence
- **THEN** that process has ended, the standard error of `vault key stand` holds that line, presence was asked once, and a request to the standing address is sent on

#### Scenario: A process that a code opened

- **WHEN** a run is started while a process from before the environments and the levels, which `vault-key hold` started, holds the keys, on a Mac whose presence file holds the id of the vault in use, and the person gives their presence
- **THEN** that process has ended, the run says so in that line, presence was asked once, and the command is started after it

#### Scenario: The person refuses after the update

- **WHEN** a run is started while such a process holds the keys, and the person cancels the prompt
- **THEN** that process has ended, the run ends with 1 after that line, its message says that the keys were not opened, and the command is not started

#### Scenario: Two runs at one time

- **WHEN** two runs are started at one time while such a process holds the keys, and the person gives their presence
- **THEN** presence was asked once, and the command of each is started

### Requirement: A request that is answered with 429 is sent again with the next key of the run

A run has a current key, which is at its start the key named first. A request is sent with the current key. When the service answers 429, `vault-key` sends the same request at once, without waiting for a time that the answer names, with the same method, path, query, headers and body, with the key that follows in the order of the run, the first following the last, until an answer is not 429 or each key of the run was tried once for that request. The command receives the last answer alone, and no part of an answer before it. The key of an answer that is not 429 becomes the current key when that request found the current key full, and not when another request moved the run on in the meantime. When each key was answered with 429, the current key stays as it was. When the service gives no answer to a try, no further key is tried, the command receives 502 as it does for a request of a run with one key, and the current key stays as it was. When the keys were closed after a try, by the end of the window or by `vault key lock`, no further key is tried, and the command receives no part of the 429: after the end of the window it receives 403 as a request that is sent after it does, and after `vault key lock` its connection is ended as each connection of a run is. When the keys are open and an approval of an asked key of the run ended after a try, so that the run is served no longer, no further key is tried, and the command receives the 429 as the service gave it.

#### Scenario: The first key is full

- **WHEN** the command of a run of `first --then second` sends `POST /v1/messages?beta=true` with a body, and the service answers 429 to the value of `first` and 200 to the value of `second`
- **THEN** the service received `POST /v1/messages?beta=true` twice with the same body and headers other than the value, once with each value, and the command receives the 200 and its body and no byte of the 429

#### Scenario: The run goes on with the key that was answered

- **WHEN** the first request of a run of `first --then second` was answered 429 for `first` and 200 for `second`, and the command sends a second request
- **THEN** the service receives the second request once, with the value of `second`

#### Scenario: The order goes round

- **WHEN** the current key of a run of `first --then second --then third` is `second`, and the service answers 429 to the values of `second` and `third` and 200 to the value of `first`
- **THEN** the service received the request with the values of `second`, `third` and `first` in that order, the command receives the 200, and its next request is sent with the value of `first`

#### Scenario: Each key is full

- **WHEN** the command of a run of `first --then second` sends a request, and the service answers 429 to both values, with the header `retry-after: 60` for each
- **THEN** the service received the request once with each value within 5 seconds, the command receives 429 with `retry-after: 60`, and its next request is sent with the value of `first` before any other

#### Scenario: A key that gives no answer after a full one

- **WHEN** the command of a run of `first --then second --then third` sends a request, the service answers 429 to the value of `first`, and the connection of the try with the value of `second` is dropped without an answer
- **THEN** the command receives 502 and no byte of the 429, the service received no request with the value of `third`, and the next request of the command is sent with the value of `first` before any other

#### Scenario: The window ended during a try

- **WHEN** the command of a run of `first --then second` sends a request, and the window ends while the service holds the try with the value of `first`, which it then answers with 429
- **THEN** the service received no request with the value of `second`, and the command receives 403 with a body that says that the keys are closed

#### Scenario: The approval of an asked key ended during a try

- **WHEN** the command of a run of `first --then second`, two asked keys, sends a request, and within the window the approval of `first`, and in another run that of `second`, ends while the service holds the try with the value of `first`, which it then answers with 429 and `retry-after: 60`
- **THEN** each time the service received no request with the value of `second`, and the command receives the 429 with `retry-after: 60`

#### Scenario: The keys were locked during a try

- **WHEN** the command of a run of `first --then second` sends a request, and `vault key lock` is run while the service holds the try with the value of `first`, which it then answers with 429
- **THEN** the service received no request with the value of `second`, and the connection of the command is ended without a byte of the 429

#### Scenario: The current key after each key was full

- **WHEN** the current key of a run of `first --then second` is `second`, the service answers 429 to both values for one request, and the command sends another request
- **THEN** the service receives that other request with the value of `second` before any other

#### Scenario: A slow answer of a key that the run has left

- **WHEN** a request of a run of `first --then second --then third` that was sent with the value of `first` is answered 200 after another request found `first` and `second` full and moved the run to `third`
- **THEN** the next request of the command is sent with the value of `third`

#### Scenario: A run with one key

- **WHEN** the command of a run of one key sends a request and the service answers 429
- **THEN** the service received the request once, and the command receives the 429 as the service gave it

#### Scenario: Another status

- **WHEN** the command of a run of `first --then second` sends a request and the service answers 401, 500 or 529 to the value of `first`
- **THEN** the service received the request once, the command receives that answer, and its next request is sent with the value of `first`

#### Scenario: Two requests at one time

- **WHEN** the command of a run of `first --then second` sends two requests at one time, and the service answers 429 to the value of `first` and 200 to the value of `second`
- **THEN** the command receives 200 for both, and the service received each of the two with the value of `first` once at most

### Requirement: `vault key stand` serves the keys it names at the address of the settings file

`vault key stand <name> --environment <environment> --then <name>` names its keys as a run does, without `--environment` and without names after `--then` too, and refuses what a run refuses of them. Each word after the first name is `--then` or the name that follows one, or `--environment` or the environment that follows it. It ends with 2 for any other word, and for an `--environment` for which a run ends with 2. It starts no command. It serves requests at `http://127.0.0.1:<port>`, with the port that `standing.port` of the settings file gives and with the text of `standing.token` as its token, and each request to that address is judged, sent on and sent again with the next key as a request of a run is. It asks for the presence of a person at its start as a run does when the keys are not open, and ends as a run does when the keys are not opened. It prints the address and never the token.

#### Scenario: A request to the standing address

- **WHEN** the settings file holds `standing` with the port 18100 and a token of 32 characters, `vault key stand first --then second` is started while the keys are open, and a program sends a request to `http://127.0.0.1:18100` with that token in the place of the scheme of `first`
- **THEN** the service receives the request with the value of `first`, and what `vault key stand` printed holds `http://127.0.0.1:18100` and not the token

#### Scenario: A full key at the standing address

- **WHEN** a program sends a request to the standing address of `first --then second` and the service answers 429 to the value of `first` and 200 to the value of `second`
- **THEN** the program receives the 200, and its next request is sent with the value of `second`

#### Scenario: A request without the token of the settings file

- **WHEN** a program sends a request to the standing address with another value in the place of the token, or with none
- **THEN** it receives 403, and the service receives no request

#### Scenario: A request that a run refuses

- **WHEN** a program sends to the standing address of a key whose address is `https://api.anthropic.com/v1/`, with the token, a request with `host: example.com`, or `GET /api/hello`, or `GET /v1/../api/hello`, or a request with `transfer-encoding: chunked`
- **THEN** it receives 403 for the first three and 411 for the last, and the service receives no request

#### Scenario: A name that no key has

- **WHEN** `vault key stand absent` is started and no open key has the title `absent`
- **THEN** it ends with 1, its message names `absent`, and nothing listens at the port

#### Scenario: Names that a run refuses

- **WHEN** `vault key stand` is started with `first` while two open keys have that title, or with `first --then first`, or with `first --then other` while `other` has another host than `first`
- **THEN** it ends with 1 with the message that a run gives for those names, and nothing listens at the port

#### Scenario: The keys are not open at the start

- **WHEN** `vault key stand first` is started, no process holds the keys open, and the person gives their presence
- **THEN** presence was asked once with a reason that holds `first`, and a request to the standing address is sent on after it

#### Scenario: The keys are not opened at the start

- **WHEN** `vault key stand first` is started while no process holds the keys open, and the person cancels the prompt, or no presence file holds the id of the vault in use, or the presence file does not open the vault file
- **THEN** it ends with 1 with the message that a run gives for that, and nothing listens at the port

#### Scenario: Another word after a name

- **WHEN** `vault key stand first second` is started, or `vault key stand first --then`, or `vault key stand first ADDRESS TOKEN -- <command>`
- **THEN** it ends with 2, nothing listens at the port, and no command is started

#### Scenario: The keys of an environment

- **WHEN** the vault holds the keys `first` and `second`, each for `staging` and without an environment, no process holds the keys, `vault key stand first --environment staging --then second` is started, the person gives their presence, and the service answers 429 to the first request to the standing address
- **THEN** presence was asked once with a reason that holds `first` and `staging`, and the service receives the value of `first` of `staging` and then the value of `second` of `staging`

#### Scenario: An environment that the name does not have

- **WHEN** the one open key of the name `records` is of `production`, and `vault key stand records --environment staging` is started, and `vault key stand records`
- **THEN** each ends with 1 with the message that a run gives for that, and nothing listens at the port

#### Scenario: An `--environment` that names no environment

- **WHEN** `vault key stand first --environment` is started, or `vault key stand first --environment staging --environment production`, or `vault key stand first --environment Production`
- **THEN** it ends with 2 without asking for presence, and nothing listens at the port

### Requirement: `vault key stand` starts only with a port and a token of the settings file

`vault key stand` ends with 1 without asking for presence, and with a message that names `standing`, when the settings file holds no `standing`, when `standing.port` is absent or is no number from 1024 to 65535, and when `standing.token` is absent or is no text of 32 characters or more. It ends with 1 without asking for presence, with a message that names the settings file, when another user than its owner can read that file. It ends with 1, with a message that names the port, when another program listens at the port.

#### Scenario: No standing in the settings file

- **WHEN** `vault key stand first` is started with a settings file without `standing`, or without a settings file
- **THEN** it ends with 1 without asking for presence, and its message names `standing`

#### Scenario: A port of another form

- **WHEN** `vault key stand first` is started and `standing` of the settings file holds a token of 32 characters and no `port`, or `port: 80`, or `port: 70000`, or `port: "18100"`
- **THEN** it ends with 1 without asking for presence, and its message names `standing`

#### Scenario: A token of another form

- **WHEN** `vault key stand first` is started and `standing` of the settings file holds the port 18100 and no `token`, or a `token` of 31 characters, or `token: 12345678901234567890123456789012`
- **THEN** it ends with 1 without asking for presence, its message names `standing`, and nothing listens at the port

#### Scenario: A settings file that another user can read

- **WHEN** `vault key stand first` is started and the settings file has the mode 0644, or 0640
- **THEN** it ends with 1 without asking for presence, and its message names the settings file

#### Scenario: The port is in use

- **WHEN** `vault key stand first` is started while another program listens at the port of the settings file
- **THEN** it ends with 1, and its message names the port

### Requirement: A standing address goes on until it is ended, and asks for the keys again when they close

After it began to stand, `vault key stand` ends by itself in one case alone, which is that it can no longer take connections at the port, and then with 1. It holds the port from that moment until it ends, so that no other program listens there in between. When the keys close while it stands, by the end of the window or by `vault key lock`, it asks for the keys again as it does at its start, with the same reason: presence is asked once, however many requests arrive, and after it the address serves again with the same port and the same token. When a process holds the keys closed, as one does while a run of a command goes on after the window, it closes them with what `vault key lock` does before it asks. A process that holds a key which another device gave is not closed for it: it opens the keys for the address and keeps that key. From the closing until that presence no request to the address is sent on, and a program that sends one receives 503 with the header `retry-after` within 5 seconds, while a prompt is shown and between two prompts alike. An answer that is being returned when the keys close is ended within 5 seconds, also when the service has not answered and when the connection to the service is not made yet. At its start it raises the limit of open files of its process, and of the process that holds the keys, to the most that the Mac allows them, and at least 200 requests that the service has not answered go on at once. A connection that cannot be taken for want of an open file is refused alone: it closes no keys and ends neither process. When that prompt ends without a presence, as it does with the status 3 of the program of presence for a cancel by the person and for one by macOS alike, it does not end: it asks again 60 seconds after the prompt ended, and again after each prompt that ends so. When the keys are open again and a run is refused for a key that it names, as for one that is no longer in the vault, it does not end either: it writes the refusal to its standard error, answers as while the keys are closed, and tries again every 60 seconds without a further presence. The vault is read at an opening of the keys, so that a key that is put back serves after a `vault key lock` and a presence. It goes on when nobody reads its standard output or its standard error. A process that it started and that has ended is not left in the table of processes. It ends within 5 seconds when it receives the signal SIGINT or SIGTERM, also while a request has no answer, and nothing listens at the port after that.

#### Scenario: The window ended while it stands

- **WHEN** `vault key stand first` stands, 1441 minutes pass after the presence with `keyMinutes: 1440` in the settings file, a program sends two requests while the prompt is shown, and the person then gives their presence
- **THEN** presence was asked once more and no more, without a new start, with a reason that holds `first`; each of the two requests was not sent on and received 503 with `retry-after` within 5 seconds; and a request that is sent after the presence to the same address with the same token is sent on

#### Scenario: The keys were locked while it stands

- **WHEN** `vault key lock` is run while `vault key stand first` stands, a program sends a request while the prompt is shown, and the person then gives their presence
- **THEN** presence was asked again, the request before the presence was not sent on and received 503 with `retry-after` within 5 seconds, and a request that is sent after it to the same address with the same token is sent on

#### Scenario: Another program wants the port while the keys are closed

- **WHEN** the keys close while `vault key stand first` stands, and another program tries to listen at the port while the prompt is shown, and again in the 60 seconds after a prompt that ended without a presence
- **THEN** that program cannot listen at the port either time, and a request that is sent after the presence is sent on by `vault key stand`

#### Scenario: An answer that the service holds when the keys close

- **WHEN** a program has sent a request through the standing address, the service has not answered it, and `vault key lock` is run, or the window ends
- **THEN** the connection of the program is ended within 5 seconds, presence is asked again, and after it a request to the same address is sent on

#### Scenario: A connection to the service that is not made when the keys close

- **WHEN** a program has sent a request through the standing address for a key whose service takes no connection, and `vault key lock` is run before that connection is made or refused
- **THEN** the connection of the program is ended within 5 seconds, a request that is sent then receives 503 with `retry-after` within 5 seconds, and presence is asked again

#### Scenario: Many connections at once

- **WHEN** `vault key stand first` is started with a limit of 256 open files, and 200 programs, one after another, each send a request through the standing address that the service takes and does not answer
- **THEN** the service holds the 200 requests at once, no program has an answer before the service ends its connection, and each has the 502 of a service that did not answer after that

#### Scenario: More connections than open files

- **WHEN** `vault key stand first` stands and programs open connections to the address until one is refused for want of an open file, and then close them
- **THEN** the keys are not closed, no presence is asked, and a request that is sent after that is sent on

#### Scenario: A process that holds the keys closed

- **WHEN** `vault key stand first` stands, the window ends while the command of a `vault key run` is still going, so that a process still holds the socket of the keys, and the person gives their presence at the prompt
- **THEN** presence was asked, the address of that run is ended as after a `vault key lock`, and a request that is sent to the standing address after the presence is sent on

#### Scenario: A process that holds a key of another device

- **WHEN** `vault key stand first` stands on a connected Mac with no `keyMinutes` in the settings file, another device gave `third`, which the vault file of the Mac does not hold, 100 minutes after the presence, the window ends, the person gives their presence at the prompt, and a run of `third` is started 490 minutes after the first presence
- **THEN** presence was asked once more, a request that is sent to the standing address after it is sent on, and the run of `third` starts its command without an approval of its own

#### Scenario: The prompt ends without a presence

- **WHEN** the keys close while `vault key stand first` stands, the program of presence ends with 3 at the first prompt and at the second, a program sends a request between the first prompt and the second, and the person gives their presence at the third
- **THEN** it did not end, the second prompt was asked 60 seconds after the first ended and the third 60 seconds after the second ended, the request between the prompts received 503 with `retry-after` within 5 seconds, no process that it started and that ended is left in the table of processes, and a request that is sent after the presence is sent on

#### Scenario: A key that is gone after a closing

- **WHEN** `first` is taken out of the vault while `vault key stand first` stands, the keys close, the person gives their presence, a program sends a request, `first` is then put back, and `vault key lock` and a presence follow
- **THEN** it did not end, the request received 503 with `retry-after` within 5 seconds, no presence was asked between the first presence after the closing and the lock, and a request that is sent after the last presence is sent on

#### Scenario: Nobody reads what it writes

- **WHEN** `vault key stand first` stands, the reading ends of its standard output and of its standard error are closed, and the keys close
- **THEN** it does not end, presence is asked, and a request that is sent while the keys are closed receives 503

#### Scenario: A signal

- **WHEN** `vault key stand first` stands and receives SIGTERM, or SIGINT, with no request going on, or with a request that the service has not answered
- **THEN** it ends within 5 seconds, and a connection to the port is refused after that

### Requirement: `vault add` says how a changed level counts at once

When `vault add` changes a key and gives it another level than it had, its last message says that the new level counts from the next opening of the keys, and that `vault key lock` makes it count at once.

#### Scenario: A change of the level

- **WHEN** a person changes a key that has `level: asked` with `--open`, and one that has no `level` with `--asked`
- **THEN** the last message of each command says so and names `vault key lock`

#### Scenario: A change that keeps the level

- **WHEN** a person changes a key that has `level: asked` with `--asked`, and one that has no `level` with neither `--asked` nor `--open`
- **THEN** no message of the two commands names `vault key lock`

### Requirement: A level counts as it was read at the opening of the keys

The process that holds the keys takes the level of each key from the vault file when it opens the keys, and at no other time. A key whose level is changed after that keeps, for each run and each standing address, the level that it had, until the keys are opened again.

#### Scenario: A key that becomes an asked key while the keys are open

- **WHEN** the keys were opened by a presence, the key `first` without a level is given `level: asked` in the vault, a run of `first` is started, `vault key lock` is run, the person gives their presence for a run of `second`, a key that is not asked, and another run of `first` is started
- **THEN** the first run of `first` starts its command without a presence, and the second asks for the presence of a person for `first`

#### Scenario: A key that is no longer an asked key while the keys are open

- **WHEN** the keys are open, the level of an asked key without an approval is taken away in the vault, a run of the key is started and the person cancels the prompt, `vault key lock` is run, the person gives their presence for a run of another key, and a second run of the key is started
- **THEN** the first run of the key ends with 1, and the second starts its command without a presence

#### Scenario: A standing address

- **WHEN** the keys are open, `first` is given `level: asked` in the vault, `vault key stand first` is started, and a program sends a request
- **THEN** no presence is asked, and the request is sent on

### Requirement: A run with `--environment` names the key of that environment

`vault key run <name> --environment <environment> <variable of the address> <variable of the token> -- <command>` names the key that has the name and that environment. `--environment` stands once, after the name and before the variables, and before or after the names that follow `--then`. It holds for each name of the run. A run ends with 2, before a presence is asked, when `--environment` has no word after it, stands twice, or has a word after it that is not of the form of an environment.

#### Scenario: Two environments of one name

- **WHEN** the vault holds the key `records` for `production` and for `staging`, each with a value of its own, and `vault key run records --environment staging ADDRESS TOKEN -- <command>` is started and its command sends a request
- **THEN** the service receives the value of `staging`

#### Scenario: More keys of one environment

- **WHEN** the vault holds the keys `first` and `second`, each for `staging` and without an environment, and a run is started with `first --environment staging --then second`, and another with `first --then second --environment staging`, and the service answers 429 to the first request of each
- **THEN** the service receives, for each run, the value of `first` of `staging` and then the value of `second` of `staging`

#### Scenario: An `--environment` that names no environment

- **WHEN** a run is started with `records --environment -- <command>`, with `records --environment staging --environment production` before its variables, or with `records --environment Production` before its variables
- **THEN** the run ends with 2, no presence is asked, and the command is not started

### Requirement: A run is refused when its name has no key for its environment

When an open key has a name that a run which asks at the Mac gives, and none of the open keys with that name has the environment that the run asks for, the run ends with 1 and its command is not started. For a run without `--environment` that is a name whose keys all have an environment. The message holds that name and each environment that the open keys of that name have, says so when one of them has none, names `--environment` when the run was given none, and names `vault key lock`, after which a key that was just added is among the open keys. No request of any run is sent with the value of another environment.

#### Scenario: An environment that the name does not have

- **WHEN** the open keys of the name `records` are one for `production` and one for `staging`, and a run names `records --environment preview`
- **THEN** the run ends with 1, its message names `records`, `preview`, `production`, `staging` and `vault key lock`, and the command is not started

#### Scenario: No environment is asked for

- **WHEN** the one open key of the name `records` is of `production`, and a run names `records` without `--environment`
- **THEN** the run ends with 1, its message names `records`, `production` and `--environment`, and the command is not started

#### Scenario: A key without an environment

- **WHEN** the one open key of the name `records` has no environment, and a run names `records --environment production`
- **THEN** the run ends with 1, its message says that the key `records` has no environment, and the command is not started

#### Scenario: A later name without the environment

- **WHEN** `first` is an open key of `staging`, the one open key of the name `second` is of `production`, and a run names `first --environment staging --then second`
- **THEN** the run ends with 1, its message names `second` and `production`, and the command is not started

#### Scenario: Another environment on a connected Mac

- **WHEN** `records` of `production` is open on a connected Mac, a run of `records --environment staging` gets its approval, and its command sends a request
- **THEN** the service receives the value of `staging`, and no request with the value of `production`

### Requirement: A run of an asked key asks for the presence of a person for that key

When a run that asks at the Mac names an asked key that has no approval, macOS is made to ask for the presence of a person, with a reason that names the key and its environment, also while the keys are open. The presence is the approval of that key and of no other. A run that names more than one such key asks for each by itself, in the order of the run. The command starts only after each approval was given. A run whose names are refused while the keys are open asks for nothing. The process that holds the keys asks, whichever program speaks to it, and asks for nothing when `vault key run` tells it that the run asks another device.

#### Scenario: An asked key while the keys are open

- **WHEN** the keys were opened by a presence for `measuring-1`, and a run of `records --environment production`, an asked key, is started 10 minutes later and the person gives their presence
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

- **WHEN** the keys are open, and a program other than `vault key run` asks the process that holds the keys for the address and the token of a run of an asked key without an approval
- **THEN** presence is asked for that key, and the program is given an address and a token only after it was given

#### Scenario: A run that asks another device while the keys are open

- **WHEN** a presence opened the keys of a connected Mac, a run of `records --environment production`, an asked key without an approval, is started, and the person approves it on another device
- **THEN** no further presence was asked, and the command is started

### Requirement: Other programs wait while the prompt for an asked key is shown

While macOS shows the prompt for an asked key, the process that holds the keys answers no other program, as while the keys are being opened: a run that names a key that is no added key, a `vault key state` and a `vault key lock` that are started then wait until the prompt has ended. A request of a run that is going on does not wait. A run whose names are each an added key asks that process nothing and does not wait, as the spec `keys-that-a-program-adds` says.

#### Scenario: Commands that are started during the prompt

- **WHEN** the keys are open, the prompt for an asked key is shown, a run of a key that is not asked and `vault key state` are started, and the person gives their presence 10 seconds later
- **THEN** neither the command of that run is started nor `vault key state` ends before the presence, and both go on as they do while the keys are open after it

#### Scenario: A lock during the prompt

- **WHEN** the keys are open, the prompt for an asked key is shown, `vault key lock` is started, and the person gives their presence 10 seconds later
- **THEN** `vault key lock` ends with 0 after the presence and not before, and no process holds the keys after it

#### Scenario: A request of a run that is going on

- **WHEN** the command of a run of a key that is not asked sends a request while the prompt for an asked key is shown
- **THEN** the request is sent on, and the command receives its answer before the prompt has ended

### Requirement: An approval of an asked key holds for `askedMinutes`

An approval holds for 15 minutes, or for the number that `askedMinutes` of the settings file gives, from 1 to 480, counted from the moment at which it was given, on the clock of the day. Its length is the one that the settings file gave at that moment, and a later change of the file does not move its end. It ends before that when the keys close. A run of that key while its approval holds asks for no presence and does not lengthen it. A run after it asks again.

#### Scenario: Within the approval and after it

- **WHEN** an asked key was approved, no `askedMinutes` is in the settings file, and a run of the key is started 14 minutes after the approval and another 16 minutes after it
- **THEN** the first asks for no presence, and the second asks before its command is started

#### Scenario: Minutes from the settings file

- **WHEN** the settings file holds `askedMinutes: 60`, an asked key is approved, the file is then given `askedMinutes: 480`, and a run of the key is started 59 minutes after the approval and another 61 minutes after it
- **THEN** the first asks for no presence, and the second asks before its command is started

#### Scenario: The ends of the range of the minutes

- **WHEN** an asked key is approved with `askedMinutes: 1` in the settings file and a run of it is started 30 seconds after the approval and another 61 seconds after it, and with `askedMinutes: 480` and `keyMinutes: 1440` and a run is started 479 minutes after the approval and another 481 minutes after it
- **THEN** the first of each asks for no presence, and the second asks before its command is started

#### Scenario: The Mac slept within the approval

- **WHEN** the Mac sleeps for 20 minutes after an asked key was approved, with no `askedMinutes` in the settings file, and a run of the key is started when it wakes
- **THEN** presence is asked again before the command is started

#### Scenario: The keys close before the approval ends

- **WHEN** an asked key was approved, `vault key lock` is run, and a run of the key is started 1 minute after the approval; or the settings file holds `keyMinutes: 5`, and a run of an asked key is started 6 minutes after the presence that opened the keys and approved it
- **THEN** each asks for presence before its command is started

### Requirement: An asked key that a code opened is open for `askedMinutes` after the code

A process that `vault-key hold` started asks for no presence until its window has ended. The moment at which it opened the keys is the approval of each asked key of the vault, for the minutes that `askedMinutes` of the settings file gives then. After them a run of an asked key that asks at the Mac ends with 1 without asking for presence, its message says to open the keys with a new code of the authenticator app, and its command is not started, while the keys that are not asked stay open until the window ends. A new code is a new start of `vault-key hold`, and so a new approval of each asked key.

#### Scenario: Within the minutes and after them

- **WHEN** `vault-key hold` opened the keys, with no `keyMinutes` and no `askedMinutes` in the settings file, a run of an asked key is started 14 minutes after its line and another 16 minutes after it, and a run of a key that is not asked is started 16 minutes after it
- **THEN** no presence is asked, the first and the third start their commands, and the second ends with 1, its message says to give a new code, and its command is not started

#### Scenario: Minutes from the settings file for the keys of a code

- **WHEN** the settings file holds `askedMinutes: 60` when `vault-key hold` opens the keys and is given `askedMinutes: 480` after its line, and runs of two asked keys, `first` and `second`, are started 59 minutes after the line and again 61 minutes after it
- **THEN** both runs at 59 minutes start their commands, and both at 61 minutes end with 1 with a message that says to give a new code

#### Scenario: A new code

- **WHEN** the minutes of the asked keys ended, `vault key lock` is run, `vault-key hold` is started again with the key of the vault, and a run of an asked key is started
- **THEN** the command is started and no presence is asked

### Requirement: `vault key stand` refuses an asked key

When an asked key is among the keys that `vault key stand` names, it ends with 1, its message names that key and says to use it with `vault key run`, and nothing listens at the port. It asks for no approval of the key, also when the key has one. The process that holds the keys refuses it, whichever program asks for a standing address. A key that became an asked key while the address stands is refused when the keys are opened again, as a key is that is no longer in the vault.

#### Scenario: The keys are open

- **WHEN** the keys are open, and `vault key stand` is started with an asked key without an approval, with one that was approved 1 minute before, and with `first --then second`, of which `second` alone is an asked key
- **THEN** each ends with 1 without asking for presence, its message names the asked key and `vault key run`, and nothing listens at the port

#### Scenario: The keys are not open

- **WHEN** no process holds the keys, `vault key stand` is started with an asked key, the person gives their presence, and a run of that key is started 1 minute later
- **THEN** presence was asked once before `vault key stand` ended with 1 with that message, nothing listens at the port, and presence is asked again before the command of the run is started

#### Scenario: Another program asks for a standing address

- **WHEN** the keys are open, and a program other than `vault key stand` asks the process that holds the keys for a standing address of an asked key that was approved 1 minute before
- **THEN** the program is given no address, and no presence is asked

#### Scenario: A key that became an asked key while the address stands

- **WHEN** `vault key stand first` stands, `first` is given `level: asked` in the vault, a program sends a request, `vault key lock` is run, the person gives their presence, and the program sends a second request
- **THEN** the first request was sent on, `vault key stand` did not end, it wrote the refusal to its standard error, the second request received 503 with `retry-after`, and no further presence was asked

### Requirement: A run on a Mac without a presence file says to give a new code when it ended an older process

When `vault key run` or `vault key stand` ended a process from before the environments and the levels, and no presence file holds the id of the vault in use, no presence can be asked. It ends with 1, and its message says to open the keys with a new code of the authenticator app, beside what it says of `vault-key enroll`.

#### Scenario: A code opened the keys and no presence can be asked

- **WHEN** a process from before the environments and the levels, which `vault-key hold` started, holds the keys, no presence file holds the id of the vault in use, and a run is started, and in another case `vault key stand first`
- **THEN** each ends with 1 without asking for presence, its message says that the keys were closed because `vault-key` was updated and to give a new code, and names `vault-key enroll`, no command is started, nothing listens at the port of the standing address, and the process has ended

#### Scenario: A new code after the update

- **WHEN** a process from before the environments and the levels, which `vault-key hold` started, holds the keys, `vault key lock` is run, `vault-key hold` is started with the key of the vault, and a run of a key is started
- **THEN** `vault key lock` ends with 0, the command of the run is started, no presence is asked, and the run says nothing of an update

### Requirement: An older process that does not end ends the run

When a process from before the environments and the levels has not ended within 10 seconds after `vault key run`, `vault key stand` or `vault-key hold` told it to close, that command ends with 1 without asking for presence, its message says that the older process still holds the keys and to start again, and no command is started.

#### Scenario: A process that ends late

- **WHEN** a run is started while a process holds the keys that knows no environment and ends 8 seconds after it was told to close, and the person gives their presence
- **THEN** presence was asked after that process had ended, and the command is started

#### Scenario: A process that goes on

- **WHEN** a run, and in other cases `vault key stand first` and `vault-key hold` with the key of the vault, is started while a process holds the keys that knows no environment and goes on after it was told to close
- **THEN** each ends with 1 within 15 seconds, its message says so, no presence was asked, no command is started, and nothing listens at the port of the standing address

### Requirement: A request of an older `vault-key` is served as one without an environment

The process that holds the keys serves a `vault-key` from before the environments and the levels, such as a `vault key stand` that was started before an install and goes on after it, as it serves a run or a standing address that asks for no environment. The level of a key holds for it.

#### Scenario: A run of an older `vault-key`

- **WHEN** a `vault-key` from before the environments asks for a run of `records`, once with one name and once with a further name, while each name has an open key of `production` and one without an environment, and the one of `records` without an environment is an asked key without an approval
- **THEN** presence is asked for `records` once, and each run is given the keys without an environment

#### Scenario: A name whose keys all have an environment

- **WHEN** a `vault-key` from before the environments asks for a run of `records`, whose one open key is of `production`
- **THEN** the run is refused, and it is given no address and no token

#### Scenario: A standing address of an older `vault-key`

- **WHEN** a `vault key stand` from before the environments asks for the keys again, once with a name that has an open key without an environment and once with one whose key is an asked key
- **THEN** the first stands with the key without an environment, and the second is refused

### Requirement: Each run leaves a line in the record file before its first request

The process that holds the keys appends a line to the record file for each run that it lets through and for each run that it refuses, whichever program asked it. The line of a run that asked another device and got no key from it is written by `vault key run`, before it ends. The process writes the line of a run that it lets through before it gives the run its address and its token, and the line of a refused run before it answers the refusal. Each program that writes to the record file holds a lock of it for its write, so that no line which another writes at that time is lost. The record file is `vault-key-record.jsonl` in the folder of the settings file.

#### Scenario: A run that is let through

- **WHEN** a run of a key is started, and its command reads the record file before it sends a request
- **THEN** the command finds one more line than before the run, and that line is the one of this run

#### Scenario: A run that was refused

- **WHEN** a run names `absent` and no open key has that name, and another run is started whose prompt the person cancels
- **THEN** the record file holds one more line when the first has ended, and one more when the second has ended

#### Scenario: A program that speaks to the process itself

- **WHEN** a program other than `vault key run` asks the process for the address and the token of a run of an open key, and receives them
- **THEN** the record file holds one more line than before, without a program

#### Scenario: A run that another device refused

- **WHEN** no process holds the keys of a connected Mac, and the person refuses the approval of a run on another device
- **THEN** the record file holds one more line when the run has ended, and no process holds the keys

#### Scenario: Two programs that write at one time

- **WHEN** the record file of a connected Mac holds 10,000 lines, and while the process that holds the keys lets 100 runs through, 100 further runs end because their question is too long
- **THEN** the record file holds 10,000 lines, and among them the first line of each of the 200 runs

### Requirement: The end of a run leaves a second line

When a run that was let through ends, the process that holds the keys appends a line of its end to the record file. `vault key run` tells the process the status of the run and waits for that line before it ends. A program that closes its connection without telling a status ends its run with that. When the keys are closed by `vault key lock` while a run goes on, it writes the line then, and no further one when the command ends. A process that is killed writes no line of the end.

#### Scenario: A run that was served

- **WHEN** the command of a run ends, and the run with it
- **THEN** the record file holds two lines of the run, and it held one while the command was going

#### Scenario: A run that goes on past the end of the window

- **WHEN** the command of a run sends one request within the window and goes on until 10 minutes after the window ended
- **THEN** the record file holds one line of the run when the window ended, and the line of its end with 1 request when the run has ended

#### Scenario: The keys are locked while a run goes on

- **WHEN** the command of a run sent one request that was sent on, and `vault key lock` is run while the command goes on
- **THEN** the record file holds the line of the end of that run when the process that held the keys has ended, with 1 request and without a status, and no third line of the run after the command ended

#### Scenario: A program that closes its connection

- **WHEN** a program other than `vault key run` was given the address and the token of a run, and closes its connection without telling a status
- **THEN** the record file holds the line of the end of that run within one second, without a status

#### Scenario: The process is killed

- **WHEN** the process that holds the keys receives SIGKILL while a run goes on
- **THEN** the record file holds the first line of the run and no line of its end

### Requirement: A line of an end that cannot be written is told and changes no status

When the line of the end of a run cannot be written, the process that holds the keys tells `vault key run` so. `vault key run` then writes one line to its standard error, which says that the end of the run was not recorded and names the record file, and ends with the status that it ends with when the line is written. For the line of the end of a standing address it tells `vault key stand`, which writes the same line to its standard error, and goes on or ends as it does when the line is written.

#### Scenario: A record file that can no longer be written

- **WHEN** the record file is made one that cannot be written while the command of a run goes, and the command ends with 0, and in another run with 7
- **THEN** the first run ends with 0 and the second with 7, each with one line on its standard error that names the path of the record file

#### Scenario: A record file that can no longer be written while an address stands

- **WHEN** the record file is made one that cannot be written while `vault key stand first` stands, and `vault key lock` is run, and in another case `vault key stand` receives SIGTERM
- **THEN** each time the standard error of `vault key stand` holds one line that says that the end was not recorded and names the path of the record file, and it does not end in the first case and ends within 5 seconds in the second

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

### Requirement: A standing address leaves its two lines for each time that it stood

A standing address is recorded as a run is: its first line is written each time before it begins to serve, and the line of its end each time that it closes or ends, with the requests that were sent on since it last began to serve.

#### Scenario: An address that closed and served again

- **WHEN** `vault key stand first` stands, two requests are sent on, `vault key lock` is run, the person gives their presence, one request is sent on, and `vault key stand` is ended by SIGTERM
- **THEN** the record file holds four more lines, a first line with `stand` and the key `first`, the line of its end with 2 requests and null for `status`, a first line with another `id`, and the line of its end with 1 request and null for `status`

### Requirement: A standing address that is refused again for the same reason adds no line

A refusal of a standing address gets a line. It gets none when the last line of the record file is a refusal of a standing address with the same keys, the same environment and the same reason.

#### Scenario: The same refusal again and again

- **WHEN** the keys close while `vault key stand first` stands, and the person cancels its prompt three times
- **THEN** the record file holds one line with `stand` and `presence-refused` for the three

#### Scenario: Another line between two refusals

- **WHEN** a prompt of `vault key stand first` was cancelled, a run is refused after it, and the next prompt of `vault key stand first` is cancelled
- **THEN** the record file holds a line for each of the three

#### Scenario: Refusals that differ

- **WHEN** no presence file holds the id of the vault in use, and `vault key stand first`, `vault key stand second` and `vault key stand second --environment staging` are started one after another, a presence file is then written, and the prompt of a second `vault key stand second --environment staging` is cancelled
- **THEN** the record file holds four more lines, one for each

### Requirement: A run that could not be recorded is not let through

Before it asks for presence, the process that holds the keys opens the record file for writing, and it gives a run or a standing address its address only after it wrote the first line. When it cannot open the file or cannot write that line, it refuses the run or the standing address, whichever program asks, and its answer names the record file. `vault key run`, and `vault key stand` at its start, then end with 1 with that message, and no command is started.

#### Scenario: A record file that cannot be opened

- **WHEN** a folder has the name of the record file, or the record file cannot be written, and a run and a `vault key stand` are started, once while the keys are open and once while no process holds them
- **THEN** each ends with 1 without asking for presence, its message names the path of the record file, no command is started, and nothing listens at the port of the standing address

#### Scenario: A line that cannot be written

- **WHEN** the record file can be opened for writing and the disk that holds it is full, and a run of an open key is started
- **THEN** the run ends with 1, its message names the path of the record file, and the command is not started

#### Scenario: Another program asks for a run that cannot be recorded

- **WHEN** the keys are open, the record file cannot be written, and a program other than `vault key run` asks the process for the address and the token of a run, and for a standing address
- **THEN** each answer is a refusal that names the path of the record file, and holds no address and no token

### Requirement: `vault key record` prints the last lines of the record

`vault key record` writes the last 20 lines of the record file to its standard output, as they stand in the file and in their order, and ends with 0. `vault key record --last <count>` writes as many as the count says, from 1 to 10,000, or each line when the file holds fewer. When the file does not exist or is empty, it writes nothing to its standard output, says on its standard error that no run is recorded, and ends with 0. When the file exists and cannot be read, it writes nothing to its standard output, names the file on its standard error, and ends with 1. For any other word after `record`, and for a count of another form, it ends with 2. It starts no process and asks for no presence.

#### Scenario: Without a count

- **WHEN** the record file holds 30 lines, and `vault key record` is run while no process holds the keys
- **THEN** it ends with 0, its standard output holds the last 20 lines of the file in their order, no process holds the keys after it, and no presence was asked

#### Scenario: With a count

- **WHEN** the record file holds 30 lines, and `vault key record --last 1`, `vault key record --last 25` and `vault key record --last 10000` are run
- **THEN** the first writes the last line, the second the last 25 lines, and the third the 30

#### Scenario: No record

- **WHEN** no record file exists, or it is empty, and `vault key record` is run
- **THEN** it ends with 0, its standard output is empty, and its standard error says that no run is recorded

#### Scenario: A record file that cannot be read

- **WHEN** the record file has the mode 0000, or a folder has its name, and `vault key record` is run
- **THEN** it ends with 1, its standard output is empty, and its standard error holds the path of the record file and does not say that no run is recorded

#### Scenario: Another word

- **WHEN** `vault key record` is run with `--last`, with `--last 0`, with `--last 10001`, with `--last many`, or with `records`
- **THEN** it ends with 2, shows how it is used, and writes no line of the record

### Requirement: A maker is given to no command

A maker is a key with which the vault makes other keys of the same service. No run, no standing address and no approval SHALL get its value: `vault-key` SHALL take the entry as no key, and a device that is asked for it SHALL answer as for a name that no key of its vault has.

#### Scenario: A run that names a maker

- **WHEN** a vault holds the key `records` and the maker `records-maker`, a run names `records-maker`, and `vault key stand` names it
- **THEN** each ends with 1, its message names `records-maker`, no command is started, and no address stands

#### Scenario: An approval that names a maker

- **WHEN** an approval of a run for `records-maker` waits, and a person opens the popup of a device whose vault holds that maker and no other entry of the name
- **THEN** the card says that the vault of the device has no such key, and the answer that the person sends holds no value

## ADDED Requirements

### Requirement: `vault key` hands its words to `vault-key` and takes its place

On macOS and on Linux, `vault key <act>`, for the acts `add`, `list`, `remove`, `run`, `stand`, `record`, `state` and `lock`, SHALL replace itself by the file `vault-key` of the folder that holds the file of the program `vault`, after each link to that file was followed. It SHALL give it the words `part`, the act, and each word that follows the act as it was given, byte for byte and in their order. It SHALL read none of the words that follow the act, other than a first one that asks for the help, and SHALL write nothing and read nothing of its streams. `vault-key` then is the process that `vault` was, with its parent, its environment, its working folder, its terminal and its streams, and what started `vault` gets the status or the signal that `vault-key` ends with.

#### Scenario: The words of a run

- **WHEN** `vault key run records --environment production ADDRESS TOKEN -- sh -c 'echo "a b"' ''` is run
- **THEN** the file `vault-key` beside `vault` is started with the words `part`, `run`, `records`, `--environment`, `production`, `ADDRESS`, `TOKEN`, `--`, `sh`, `-c`, `echo "a b"` and an empty word, in that order

#### Scenario: A word that is no UTF-8

- **WHEN** `vault key run records ADDRESS TOKEN -- printf` is run with one more word that is the one byte `0xff`
- **THEN** the last word that `vault-key` gets is that byte

#### Scenario: Each act

- **WHEN** `vault key add`, `vault key list`, `vault key remove`, `vault key run`, `vault key stand`, `vault key record`, `vault key state` and `vault key lock` are run, each with the word `x` after it
- **THEN** `vault-key` is started each time with `part`, that act and `x`

#### Scenario: A word of the help that is not the first

- **WHEN** `vault key remove records --help` and `vault key remove records -h` are run
- **THEN** `vault-key` is started with `part`, `remove`, `records` and that last word, and `vault` prints nothing

#### Scenario: A word of the help that is the first

- **WHEN** `vault key run --help` and `vault key run -h x` are run
- **THEN** `vault-key` is not started

#### Scenario: The status of `vault-key`

- **WHEN** `vault key state` is run and the `vault-key` beside `vault` ends with 3
- **THEN** what started `vault` gets the status 3

#### Scenario: A signal that ends `vault-key`

- **WHEN** `vault key stand records` is run and the `vault-key` beside `vault` is ended by the signal 15
- **THEN** what started `vault` gets a process that the signal 15 ended

#### Scenario: A value on the standard input

- **WHEN** `vault key add records --scheme bearer --url https://example.com` is run with a value piped into it
- **THEN** `vault-key` reads that value from its standard input, and `vault` wrote nothing on the standard output and on the standard error

#### Scenario: What `vault-key` has of `vault`

- **WHEN** `vault key record` is run in a terminal, in a folder that is not the folder of `vault`, with a variable `MARK` that holds `1`, and with its standard output and its standard error each sent to a file
- **THEN** `vault-key` runs in that folder, has `MARK` with `1`, has that terminal as its controlling terminal, and what it writes on its standard output and on its standard error is in those two files

#### Scenario: The process and its parent

- **WHEN** a program starts `vault key list`
- **THEN** `vault-key` runs with the process id that `vault` was started with, and its parent is that program

#### Scenario: Another `vault-key` on the `PATH`

- **WHEN** `vault` is started through a link to a link in another folder, and a program `vault-key` is in that folder and first on the `PATH`
- **THEN** the `vault-key` of the folder that holds the file of `vault` is started, and the other one is not

### Requirement: `vault key` refuses a word that is no act

`vault key` with a first word that is none of the eight acts, and neither `--help` nor `-h`, SHALL write the forms of the eight commands on the standard error, end with 64 and start nothing, whatever words follow, a word of the help among them.

#### Scenario: A word that is no act

- **WHEN** `vault key show`, `vault key added`, `vault key Run`, `vault key ''`, `vault key show records` and `vault key show --help` are run
- **THEN** each writes the forms of the eight commands on the standard error and nothing on the standard output, ends with 64, and `vault-key` is not started

### Requirement: `vault key` is of macOS and of Linux

On Windows, `vault key <act>` SHALL write `vault key 는 macOS 와 Linux 에서 씁니다. Windows 에서는 WSL 안에서 쓰세요.` on the standard error, end with 1 and start nothing. The help of the group is printed on Windows as on each system.

#### Scenario: Windows

- **WHEN** each of the eight acts is run as `vault key <act> records` on Windows, with a file `vault-key.exe` beside `vault`
- **THEN** each writes on the standard error that the command is of macOS and of Linux and names WSL, writes nothing on the standard output, ends with 1, and that file is not started

#### Scenario: The help on Windows

- **WHEN** `vault key`, `vault key --help` and `vault key run --help` are run on Windows
- **THEN** each prints the lines of the group and ends with 0

### Requirement: `vault key` names the install when the file of `vault-key` cannot be started

Where the folder of `vault` holds no file `vault-key`, or a link of that name whose target is gone, `vault key <act>` SHALL end with 1 and write on the standard error `vault-key 가 설치되어 있지 않습니다.` and the script that installs it: `scripts/install.sh` on macOS and `scripts/install-in-wsl.sh` on Linux. Where the file is there and the system does not start it, it SHALL end with 1 and write on the standard error the path of the file and the reason that the system gives. It SHALL write nothing on the standard output then.

#### Scenario: No file on macOS

- **WHEN** each of the eight acts is run as `vault key <act> records` on macOS and no file `vault-key` is beside `vault`
- **THEN** each ends with 1, writes nothing on the standard output, and its message on the standard error says `vault-key 가 설치되어 있지 않습니다.` and names `scripts/install.sh`

#### Scenario: No file on Linux

- **WHEN** `vault key list` is run on Linux, once with no file `vault-key` beside `vault` and once with a link of that name whose target is gone
- **THEN** each ends with 1, and its message on the standard error says `vault-key 가 설치되어 있지 않습니다.` and names `scripts/install-in-wsl.sh`

#### Scenario: A file that may not be run

- **WHEN** the file `vault-key` beside `vault` has the mode 644
- **THEN** `vault key list` ends with 1, writes nothing on the standard output, and its message on the standard error holds the path of that file and the words of the system for a file that may not be run

### Requirement: The refusals of `vault key` come in one order

Where more than one refusal of `vault key` holds, it gives the first of these: the word that is no act, the system that is Windows, the file of `vault-key` that cannot be started.

#### Scenario: Two refusals at once

- **WHEN** `vault key show` is run on Windows, `vault key show` on macOS without the file of `vault-key`, and `vault key list` on Windows without that file
- **THEN** the first and the second end with 64, and the third ends with 1 and the message of macOS and of Linux

### Requirement: `vault-key part` does the act that `vault key` names

`vault-key part <act>` with the words that follow SHALL do, for each of the eight acts, what the requirements say of `vault key <act>` with those words. `vault-key part` with no word after it, or with a word that is none of the eight acts, SHALL do nothing, write the forms of `vault key` on the standard error and end with 2.

#### Scenario: Each act behind `part`

- **WHEN** on a computer whose keys are not open, `vault-key part add records --scheme variable` with a value piped into it, `vault-key part list`, `vault-key part run records VALUE -- true`, `vault-key part record`, `vault-key part state`, `vault-key part lock`, `vault-key part stand records` and `vault-key part remove records` are run in that order, and then `vault-key part list`
- **THEN** the add ends with 0, the list names `records`, the run ends with 0, the record holds the line of the add and the line of the run, the state ends with 3, the lock ends with 0, the standing address ends with 2 as `vault key stand` does for a key of the scheme `variable`, the removal ends with 0, and the last list names no key

#### Scenario: A word that is no act behind `part`

- **WHEN** `vault-key part`, `vault-key part hold`, `vault-key part agent`, `vault-key part enroll` and `vault-key part added` are run
- **THEN** each ends with 2, writes the forms of `vault key` on the standard error, and starts and opens nothing

### Requirement: `vault-key` takes no word that is no UTF-8

`vault-key` with a word that is no UTF-8, wherever it stands, a word of the command of a run among them, SHALL do nothing, write `UTF-8 이 아닌 단어는 받지 않습니다.` on the standard error and end with 2. After an old word it writes the line of the old word in its place.

#### Scenario: A word of a command that is no UTF-8

- **WHEN** `vault-key part run records ADDRESS TOKEN -- printf` is run with one more word that is the one byte `0xff`
- **THEN** it ends with 2, writes that sentence on the standard error, and starts no command

#### Scenario: An old word before it

- **WHEN** `vault-key run` is run with one more word that is the one byte `0xff`
- **THEN** it ends with 2, and its one line names `vault key run`

### Requirement: An old word of `vault-key` ends with the command of `vault key`

`vault-key` with the first word `add`, `added`, `remove`, `run`, `stand`, `record`, `state` or `lock`, whatever words follow, an old option among them, SHALL do none of the work of that word: it reads nothing of its standard input and no file of the vault, of the settings or of the added keys, writes no file, starts no process and asks for no presence. It SHALL write on the standard error the one line `vault-key <word> 는 vault key <act> 로 바뀌었습니다`, with `list` as the act for `added` and the word itself for each other, write nothing on the standard output, and end with 2.

#### Scenario: Each old word

- **WHEN** `vault-key add`, `vault-key remove`, `vault-key run`, `vault-key stand`, `vault-key record`, `vault-key state` and `vault-key lock` are run, each alone and each with `--help` after it, and `vault-key run records --in production ADDRESS TOKEN -- true`
- **THEN** each ends with 2, writes nothing on the standard output, and writes on the standard error the one line that names `vault key` with the same word, and no line of an old option

#### Scenario: The old word of the list

- **WHEN** `vault-key added` and `vault-key added x` are run on a computer with one added key
- **THEN** each ends with 2, writes nothing on the standard output, and its line names `vault key list`

#### Scenario: A run by the old word

- **WHEN** the keys are not open and `vault-key run records ADDRESS TOKEN -- touch made` is run
- **THEN** it ends with 2, no presence is asked, the file `made` is not there, and the record file has no new line

#### Scenario: An add by the old word

- **WHEN** `vault-key add records --scheme bearer --url https://example.com` is run with its standard input from a pipe that holds a value and that its writer keeps open
- **THEN** it ends with 2 while the pipe is open, `vault key list` names no key `records`, and the record file has no new line

#### Scenario: A removal, a lock and a standing address by the old word

- **WHEN** the keys are open, an added key `records` is there and the settings file holds a port and a token, and `vault-key remove records`, `vault-key lock` and `vault-key stand records` are run
- **THEN** each ends with 2 at once, `vault key list` still names `records`, `vault key state` ends with 0, and nothing listens at the port

### Requirement: An old option of an act ends with the new option

Where the words of `add`, `remove`, `run` or `stand`, before a word `--`, hold `--in` or `--key`, as a word of its own or with `=` and a value after it, the act SHALL do none of its work, write nothing on the standard output, and end with 2. It SHALL write on the standard error the line `--in 은 --environment 로 바뀌었습니다` where the words hold `--in`, and then the line `--key 는 --scheme 으로 바뀌었습니다` where they hold `--key`, and no other line. A word after `--` is a word of the command of the run and is not read.

#### Scenario: The old option of the environment

- **WHEN** `vault key run records --in production ADDRESS TOKEN -- touch made`, `vault key run records --then other --in production ADDRESS TOKEN -- touch made`, `vault key remove records --in production`, `vault key stand records --in production` with a port and a token in the settings file, and `vault key add records --scheme bearer --url https://example.com --in production` with a value piped into it are run
- **THEN** each ends with 2, writes nothing on the standard output and the one line `--in 은 --environment 로 바뀌었습니다` on the standard error, the file `made` is not there, no key was added or taken out, and nothing listens at the port

#### Scenario: The old option of the scheme

- **WHEN** `vault key add records --key bearer --url https://example.com` with a value piped into it, `vault key remove records --key bearer`, `vault key run records --key bearer ADDRESS TOKEN -- touch made` and `vault key stand records --key bearer` are run
- **THEN** each ends with 2 and writes the one line `--key 는 --scheme 으로 바뀌었습니다` on the standard error, no key was added or taken out, and the file `made` is not there

#### Scenario: Both old options

- **WHEN** `vault key add records --key bearer --url https://example.com --in production` is run with a value piped into it
- **THEN** it ends with 2, and writes the line of `--in` and then the line of `--key` on the standard error

#### Scenario: An old option with its value in one word

- **WHEN** `vault key run records --in=production ADDRESS TOKEN -- touch made` and `vault key add records --key=bearer --url https://example.com` with a value piped into it are run
- **THEN** the first ends with 2 and the line of `--in`, the second with 2 and the line of `--key`, and neither does its work

#### Scenario: Old options among the words of the command

- **WHEN** an added key `signer` of the scheme `variable` is there and `vault key run signer VALUE -- sh -c 'echo "$1" "$2"' sh --in --key` is run
- **THEN** the command prints `--in --key`, and the run ends with 0

### Requirement: The help of `vault-key` names `vault key` for the eight acts

`vault-key help`, `vault-key --help` and `vault-key -h` SHALL print a text that holds the line `키를 쓰는 명령은 vault key 로 칩니다. vault key --help 로 볼 수 있습니다.` The text SHALL hold a form for `vault-key enroll`, and SHALL hold no form for `part`, for `agent`, for `hold` or for one of the eight old words.

#### Scenario: The help

- **WHEN** `vault-key help`, `vault-key --help` and `vault-key -h` are run
- **THEN** each ends with 0 and prints that line and `vault-key enroll`, and prints none of `vault-key part`, `vault-key agent`, `vault-key hold`, `vault-key run`, `vault-key stand`, `vault-key add`, `vault-key added`, `vault-key remove`, `vault-key record`, `vault-key state` and `vault-key lock`

### Requirement: What a program of the vault tells a person to type for a key is a command of `vault key`

Where a message of `vault`, of `vault-key`, of `vault-key-code`, of the extension or of a script of the install, or `README.md` or `extension/README.md`, names a command for one of the eight acts, it SHALL name it as `vault key <act>`, with `--environment` for the environment and `--scheme` for the scheme. None of them SHALL hold `vault-key` followed by one of the eight old words, other than the line of an old word.

#### Scenario: The texts of the programs and of the two documents

- **WHEN** the files under `vault/src`, `vault-key/src`, `vault-key-code/src`, `extension/src` and `scripts`, `README.md` and `extension/README.md` are read
- **THEN** none holds `vault-key add`, `vault-key added`, `vault-key remove`, `vault-key run`, `vault-key stand`, `vault-key record`, `vault-key state` or `vault-key lock`, other than the line that `vault-key` writes for an old word, and none holds `--in <` or `--in ` after `vault key`

#### Scenario: The forms of a refusal of `vault-key`

- **WHEN** `vault key run records ADDRESS TOKEN -- true` is run and no key `records` is there, `vault key add records` is run without a scheme and with a value piped into it, and `vault key run records` is run without a command
- **THEN** each message that names a command names it with `vault key`, the forms that the add and the run show hold `--scheme` and `--environment`, and none holds `--key` or `--in`

#### Scenario: A message of `vault` and one of `vault-key-code`

- **WHEN** `vault add` changes the level of a key, and `vault-key-code open` opened the keys
- **THEN** the first message names `vault key lock`, and the second names `vault key state`
