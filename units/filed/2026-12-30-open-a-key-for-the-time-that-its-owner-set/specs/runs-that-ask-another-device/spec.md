## MODIFIED Requirements

### Requirement: A question names the program, the keys and their minutes

The plaintext of a question SHALL be a JSON object with these fields:

- `nonce`: 16 random bytes in base64url.
- `askedAt`: the time of the question, in ISO 8601.
- `program`: the file name of the program that the run is to start, as the line of the record file holds it.
- `keyMinutes` and `askedMinutes`: the numbers of the settings file, or their defaults, as whole numbers.
- `takesOpensFor`: `true`, which says that the run holds a key for the time that `opensFor` of the answer gives.
- `keys`: an object for each key, with `name` and `environment`, which is null for a key without one.

#### Scenario: The fields of a question

- **WHEN** a run of `records --environment production` that is to start `/usr/bin/curl` with arguments adds an approval, once with no minutes in the settings file and once with `keyMinutes: 60` and `askedMinutes: 5`
- **THEN** each question holds a `nonce` of 16 bytes, an `askedAt` that is a text in ISO 8601 and gives a time within 5 seconds of the start of the run, the program `curl` without an argument, `true` as `takesOpensFor`, and one key with the name `records` and the environment `production` and no further field, the first question 480 and 15 as the minutes, and the second 60 and 5

#### Scenario: A key without an environment

- **WHEN** a run of `first` adds an approval
- **THEN** the key of its question holds the name `first` and null for `environment`

#### Scenario: Two questions of one command

- **WHEN** one run is started twice
- **THEN** the 12 bytes after the first byte and the `nonce` differ between the two questions

### Requirement: A run takes no answer but one to its question

When the answer does not open, or opens to neither the keys of the question, each once, each a key as the spec `keys-for-commands` gives one, and each without the field `opensFor` or with one of the form that the spec `approvals-in-the-extension` gives, with a whole number of minutes from 1 to 5,256,000, nor to keys that were not given, at least one, each a key of the question, once, and with a reason that the spec `approvals-in-the-extension` gives, the run SHALL hand no key to the process, start no command, end with 1, and say `키를 열지 못했습니다. 받은 승인을 열 수 없습니다. 다시 실행해 승인을 청하세요.`

#### Scenario: An answer that the server took from elsewhere

- **WHEN** the server gives a run of `first` the answer of an earlier approval of `first`, or an answer with one byte changed
- **THEN** each time the run ends with 1 with that message, its command is not started, and the next run of `first` adds an approval

#### Scenario: Keys that were not asked for

- **WHEN** the answer to a run of `first` opens and holds `first` and `second`, `second` alone, `first` twice, `first` of `staging`, no key, `first` with an address that is no `https` address, `second` as not given, `first` as not given twice, `first` as not given with the reason `other`, or an empty list of keys that were not given
- **THEN** each time the run ends with 1 with that message, its command is not started, and neither `first` nor `second` is open

#### Scenario: A time that no answer gives

- **WHEN** the answer to a run of `first` opens and holds `first` with an `opensFor` of 0, of 5,256,001, of 1.5 and of `"480"` minutes, of `{"each": "day"}`, of `{}`, of null and of the number 480
- **THEN** each time the run ends with 1 with that message, its command is not started, and `first` is not open

#### Scenario: A field that a run does not know

- **WHEN** the answer to a run of `first` opens and holds `first` with a further field `note`
- **THEN** the command is started

#### Scenario: A key without a time

- **WHEN** the answer to a run of `first` opens and holds `first` with its eight other fields and no `opensFor`
- **THEN** the command is started, and `first` is open

#### Scenario: A part of the keys

- **WHEN** the answer to a run of `first --then second` opens and holds `first` alone
- **THEN** the run ends with 1 with that message, its command is not started, and `first` is not open

### Requirement: A key of an approval is open for its own minutes

The process SHALL hold a key of an approval open to runs from the moment it was handed over, for the minutes that `opensFor` of the key gives in the answer, whatever its level and the minutes of the question are. For a key with `{"each": "use"}` there, the requirement "A key for each use is given to the run that asked alone" holds in the place of this one. A key without `opensFor`, as a device of an earlier version gives one, SHALL be open for the `keyMinutes` of the question when its level in the answer is `open`, and for its `askedMinutes` when it is `asked`. The minutes SHALL be counted on the clock of the day, so that those in which the Mac sleeps count. A run of the key within its minutes SHALL ask nobody and SHALL not lengthen them.

#### Scenario: A key that is not an asked key

- **WHEN** a run of `first` got its approval, and runs of `first` are started 470 and 481 minutes after it
- **THEN** the first of the two asks nobody, and the second adds an approval

#### Scenario: An asked key

- **WHEN** a run of `records --environment production` got its approval, and runs of it are started 14 and 16 minutes after it
- **THEN** the first of the two asks nobody, and the second adds an approval

#### Scenario: Minutes that change while the run waits

- **WHEN** D2 is of a version that gives no `opensFor`, the settings file holds `keyMinutes: 60` when a run of `first` adds its approval and is given `keyMinutes: 600` before the person presses `승인`, and runs of `first` are started 59 and 61 minutes after the press
- **THEN** the first of the two asks nobody, and the second adds an approval

#### Scenario: Minutes of an asked key that change while the run waits

- **WHEN** D2 is of a version that gives no `opensFor`, the settings file holds `askedMinutes: 5` when a run of `records --environment production` adds its approval and is given `askedMinutes: 60` before the person presses `승인`, and runs of it are started 4 and 6 minutes after the press
- **THEN** the first of the two asks nobody, and the second adds an approval

#### Scenario: A Mac that slept within the minutes

- **WHEN** a run of `first` got its approval and M then sleeps for 9 hours, and in another case a run of `records --environment production` got its approval and M then sleeps for 20 minutes, and a run of the same key is started when M wakes
- **THEN** each of the two later runs adds an approval

#### Scenario: A time that the settings gave

- **WHEN** D2 follows 30 days as `usual` and 1 hour as `important`, in the sense of the spec `settings-of-the-keys`, the settings file of M holds `keyMinutes: 60` and `askedMinutes: 5`, runs of `first` and of `records --environment production` got their approvals, and runs of `records` are started 59 and 61 minutes and runs of `first` 29 and 31 days after them
- **THEN** the first run of each key asks nobody, and the second adds an approval

#### Scenario: The longest time

- **WHEN** a run of `first` got an approval whose answer gives 5,256,000 minutes, and `vault key state` is run
- **THEN** it says that `first` is open until a time 3650 days after the approval, with its date

#### Scenario: A setting that became stricter

- **WHEN** a run of `first` got its approval with 480 minutes, 1 hour is then set as `usual` on the web, and a run of `first` is started 470 minutes after the approval
- **THEN** the run asks nobody

### Requirement: A run on a connected Mac ends a process that takes no key of an approval

A run on a connected Mac that meets a process from before this requirement SHALL end it as `vault key lock` does, write the line that a run writes when an update closes the keys, and go on as when no process holds the keys. When that process has not ended within 10 seconds after it was told to close, the run SHALL end with 1, add no approval, ask for no presence, start no command, and say `업데이트하기 전의 vault 프로세스가 아직 키를 쥐고 있습니다. 잠시 뒤에 다시 실행하세요.` It SHALL end a process that answers the eight requests of the spec `keys-for-commands`, whichever file started it, in the one case alone that the requirement "A process that does not take the time of a given key is ended for it" gives.

#### Scenario: A process from before the approvals

- **WHEN** a process that answers five requests holds the keys of M open, and a run of `first` is started on M, and in another case on a Mac without a connection
- **THEN** on M that process has ended, the run says so and adds an approval, and on the other Mac the process goes on and the command is started

#### Scenario: A process from before the approvals that ends late, and one that goes on

- **WHEN** a run of `first` is started on M while a process that answers five requests holds the keys and ends 8 seconds after it was told to close, and in another case goes on
- **THEN** the first run adds an approval after that process ended, and the second ends with 1 within 15 seconds with that message, sent no request to the server, no presence was asked, and its command is not started

#### Scenario: A process that another file started

- **WHEN** a process that answers the eight requests and that a file `vault-key` started holds `first` open by a presence, and a run of `first` is started on M
- **THEN** that process goes on, the run adds no approval and asks for no presence, and its command is started

## ADDED Requirements

### Requirement: A key for each use is given to the run that asked alone

A key whose `opensFor` in the answer is `{"each": "use"}` SHALL be given to the run whose approval gave it, and to no other run, one that goes on at the same time among them. That run SHALL use it as an open key and ask for it no second time. Every other run that names it SHALL ask as for a key that is not open.

#### Scenario: A run after it, and one beside it

- **WHEN** the answer to a run of `records --environment production` gives `records` for each use, and another run of it is started while the command of the first goes on, and a third after that command ended
- **THEN** the command of the first was started after one approval, and each of the two others adds an approval of its own

#### Scenario: Two requests of one command

- **WHEN** the answer to a run of `records --environment production` gives `records` for each use, and its command sends one request, and a second one 20 minutes later
- **THEN** the service receives both with the value that `records` has in the vault of D2, and one approval was added

#### Scenario: Three runs at one time

- **WHEN** three runs of `records --environment production` are started on M at one time, D2 gives `records` for each use, and the person presses `승인` at each approval that appears
- **THEN** three approvals were added, one after another, and the command of each run is started

#### Scenario: A key with minutes beside it

- **WHEN** the answer to a run of `first --then second` gives `first` for 480 minutes and `second` for each use, and runs of `first` and of `second` are started after it
- **THEN** the command of the first run was started, the run of `first` asks nobody, and that of `second` adds an approval

#### Scenario: Another key that closed while the run waited

- **WHEN** `first` is open on M, a run of `first --then second` waits for its approval, `first` closes by `vault key lock`, the person presses `승인`, D2 gives `second` for each use, and the person presses `승인` at the next approval that appears
- **THEN** the question of the next approval names `first` alone, and the command is started after the second press

#### Scenario: No process that holds keys

- **WHEN** no process holds the keys of M, and the answer to a run of `records --environment production` gives `records` for each use
- **THEN** the command is started, and the service receives, for a request of it, the value that `records` has in the vault of D2

### Requirement: A run with a key for each use goes on until its command ends

No period SHALL end the use of a key for each use in the run that got it. The run SHALL be served until its command ends, the minutes of another one of its keys end, or the process that holds the keys is ended, as `vault key lock` and `vault part hold` end it.

#### Scenario: A request after the command

- **WHEN** the command of a run that got `records` for each use sends a request, ends, and leaves a program behind that sends a request to the address of the run with its token
- **THEN** the service receives the first request alone

#### Scenario: A command that goes on for a day

- **WHEN** the command of a run that got `records` for each use sends a request 25 hours after its approval
- **THEN** the request is sent on

#### Scenario: The minutes of another key

- **WHEN** a run of `first --then second` got `first` for 480 minutes and `second` for each use, and its command sends a request 481 minutes after the approval
- **THEN** the command receives 403, and the service receives no request

#### Scenario: A lock

- **WHEN** the command of a run that got `records` for each use goes on, `vault key lock` is run, and the command sends a request
- **THEN** the request is not sent on, and the lock ended with 0

### Requirement: `vault key state` names no key for each use

`vault key state` SHALL not name a key that a run holds for each use, and SHALL not count it as an open key.

#### Scenario: A run with a key for each use alone

- **WHEN** no key is open on M, the command of a run that got `records` for each use goes on, and `vault key state` is run
- **THEN** it ends with 3, its output does not hold `records`, and the run goes on

### Requirement: A process that serves a run with a key for each use counts as one that holds a key of a device

While a process serves a run that got a key for each use, `vault key stand` and `vault part hold` SHALL treat it as one that holds a key which another device gave.

#### Scenario: A standing address

- **WHEN** no key is open on M, the command of a run that got `records` for each use goes on, `vault key stand first` is started, the person gives their presence, and the command sends a request
- **THEN** the address serves, and the request of the command is sent on

#### Scenario: `vault part hold`

- **WHEN** no key is open on M, the command of a run that got `records` for each use goes on, and `vault part hold` is started with the path of the vault file and the key of the vault
- **THEN** that process has ended, the keys are open, and a request that the command sends after it is not sent on

### Requirement: A process that does not take the time of a given key is ended for it

When the process that holds the keys is of an earlier version and does not take a key of an answer for the time that `opensFor` gives, the run SHALL end it as `vault key lock` does, write the line that a run writes when an update closes the keys, start a new process and give it the keys, without a further approval for them. When that process has not ended within 10 seconds after it was told to close, the run SHALL end with 1, start no command, and say `업데이트하기 전의 vault 프로세스가 아직 키를 쥐고 있습니다. 잠시 뒤에 다시 실행하세요.` A process of an earlier version that takes each key for its time SHALL go on.

#### Scenario: A time that an earlier process does not take

- **WHEN** a process of the version before this requirement holds `second` open on M by an approval, and the answer to a run of `first` gives `first` for 43,200 minutes, in a second run for each use
- **THEN** each time that process has ended, the run wrote that line, the command of the run is started after one approval, and a run of `second` adds an approval

#### Scenario: A time that an earlier process takes

- **WHEN** a process of the version before this requirement holds `second` open on M by an approval, and the answer to a run of `first` gives `first` for 480 minutes
- **THEN** the command of the run is started, the run wrote no line on an update, and a run of `second` asks nobody

#### Scenario: An earlier process that does not end

- **WHEN** a process of the version before this requirement goes on after it was told to close, and the answer to a run of `first` gives `first` for 43,200 minutes
- **THEN** the run ends with 1 within 15 seconds after the press with that message, and its command is not started

