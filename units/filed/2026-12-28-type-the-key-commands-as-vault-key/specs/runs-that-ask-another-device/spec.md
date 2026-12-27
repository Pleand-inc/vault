## RENAMED Requirements

- FROM: `### Requirement: `vault-key lock` closes the keys of an approval`
- TO: `### Requirement: `vault key lock` closes the keys of an approval`

## MODIFIED Requirements

### Requirement: A run on a connected Mac asks for its keys that are not open

When a key that `vault key run` names on a connected Mac cannot be used without a person, the run SHALL add one approval with `POST /api/approvals`, whose question names each such key of the run in the order of the run, and no other key. A key can be used without a person while it is open, an asked key only while its approval holds.

#### Scenario: No key is open

- **WHEN** `vault key run first --then second ADDRESS TOKEN -- <command>` is started on M
- **THEN** one approval is added whose question names `first` and `second` in this order, without an environment

#### Scenario: One of two keys is open

- **WHEN** `first` is open on M, and a run names `first --then second`
- **THEN** the question names `second` alone

#### Scenario: Every key is open

- **WHEN** `first` is open on M, and a run of `first` is started
- **THEN** no request goes to the server, and the command is started

#### Scenario: An asked key without an approval while the other keys are open

- **WHEN** a code opened the keys of M 16 minutes ago, or a presence for `vault key stand first` opened them, and a run of `records --environment production` is started
- **THEN** each time the question names `records` with `production`

#### Scenario: A key that is not among the open keys

- **WHEN** a presence for `vault key stand first` opened the keys of M, `third` was put into the vault after it, and runs of `third` and of `records --environment staging`, for which the open keys hold `production` alone, are started one after the other
- **THEN** each adds an approval for the key that it names

#### Scenario: An asked key whose approval holds

- **WHEN** the person gave their presence at M for a run of `records --environment production` while the server could not be reached, and another run of it is started 10 minutes later, when the server answers again
- **THEN** no request goes to the server, and the command is started

### Requirement: A question names the program, the keys and their minutes

The plaintext of a question SHALL be a JSON object with these fields:

- `nonce`: 16 random bytes in base64url.
- `askedAt`: the time of the question, in ISO 8601.
- `program`: the file name of the program that the run is to start, as the line of the record file holds it.
- `keyMinutes` and `askedMinutes`: the numbers of the settings file, or their defaults, as whole numbers.
- `keys`: an object for each key, with `name` and `environment`, which is null for a key without one.

#### Scenario: The fields of a question

- **WHEN** a run of `records --environment production` that is to start `/usr/bin/curl` with arguments adds an approval, once with no minutes in the settings file and once with `keyMinutes: 60` and `askedMinutes: 5`
- **THEN** each question holds a `nonce` of 16 bytes, an `askedAt` that is a text in ISO 8601 and gives a time within 5 seconds of the start of the run, the program `curl` without an argument, and one key with the name `records` and the environment `production` and no further field, the first question 480 and 15 as the minutes, and the second 60 and 5

#### Scenario: A key without an environment

- **WHEN** a run of `first` adds an approval
- **THEN** the key of its question holds the name `first` and null for `environment`

#### Scenario: Two questions of one command

- **WHEN** one run is started twice
- **THEN** the 12 bytes after the first byte and the `nonce` differ between the two questions

### Requirement: A run whose asking device ended asks at the Mac

When the server does not recognize the asking device at `POST /api/approvals`, `vault-key` SHALL take the connection of the commands away, write to its standard error `이 Mac의 명령 연결이 끊겨 이 Mac의 인증으로 키를 엽니다. 다시 연결하려면 Chrome 확장의 회사 계정 페이지를 여세요.`, and ask at the Mac. The server does not recognize it when it answers 401 with a `time` within 60 seconds of the `vault-time` of the request, or 401 to the request that the run sent once more with the time of the server.

#### Scenario: A run after the end of its asking device

- **WHEN** the person ended A, a run of `first` is started on M, the person gives their presence, and another run is started after `vault key lock`
- **THEN** the first run wrote that line, presence was asked, and its command is started, and the second run sends no request to the server

#### Scenario: An ended asking device on a Mac whose clock is off

- **WHEN** the person ended A, the clock of M is ten minutes ahead, and a run of `first` is started on M
- **THEN** the run sent two `POST /api/approvals`, the second with the time of the server, wrote that line, and presence was asked, and M is no connected Mac

### Requirement: A run says that it waits for an approval

After the approval was added the run SHALL write one line to its standard error, `<keys>의 승인을 기다립니다. 금고가 열린 기기에서 10분 안에 승인하세요.`, with the names of the keys of the question, each followed by its environment in parentheses when it has one, and joined by a comma and a space. It SHALL write nothing to its standard output.

#### Scenario: The line of a run that waits

- **WHEN** a run of `first --then second`, and later one of `records --environment production`, waits for its approval
- **THEN** the standard error of the first holds `first, second의 승인을 기다립니다. 금고가 열린 기기에서 10분 안에 승인하세요.` once, that of the second begins with `records (production)의 승인을 기다립니다.`, and the standard output of both is empty

#### Scenario: A run of which one key is open

- **WHEN** `first` is open on M, and a run of `first --then second` waits for its approval
- **THEN** its line begins with `second의 승인을 기다립니다.`

### Requirement: The process goes on while a run waits for a device

While a run waits for an approval or for the lock, the process that holds the keys SHALL answer every other program as before.

#### Scenario: Commands beside a run that waits

- **WHEN** `first` is open, a run of `second` waits for its approval and a run of `third` for the lock, and a run of `first`, `vault key state` and `vault key lock` are started one after another
- **THEN** each ends or starts its command before the approval is answered

### Requirement: A given approval opens its keys and starts the command

When the state is `given` and the answer holds each key of the question once and no other, the run SHALL hand the keys to the process that holds the keys, and start that process when there is none. It SHALL then look at each of its keys again, and ask for those that cannot be used without a person as at its start. It SHALL start its command, as a run whose keys are open, only when each of its keys can be used without a person.

#### Scenario: `승인`

- **WHEN** a run of `first` is started on M, and the person presses `승인` on D2
- **THEN** the command is started, and the service receives, for a request of it, the value that `first` has in the vault of D2

#### Scenario: An open key and one of an approval

- **WHEN** `first` is open on M, a run names `first --then second`, the person presses `승인`, and the service answers 429 to the first request of the command
- **THEN** the service receives the value of `first` and then that of `second`

#### Scenario: A process that is there

- **WHEN** a process holds the keys of M open by a code, a run that it serves is going on, and a run of `third`, which it does not hold, gets its approval
- **THEN** the command of the new run is started, and a request of the other run is sent on

#### Scenario: A key that closed while the run waited

- **WHEN** `first` is open on M, a run of `first --then second` waits for its approval, `first` closes by `vault key lock`, and in another run by the end of its minutes, and the person presses `승인` and then `승인` at the next approval that appears
- **THEN** each time the question of the next approval names `first` alone, and the command is started after the second press and not before

### Requirement: A run whose keys the approving device cannot give ends and names them

When the answer holds keys that were not given, the run SHALL end with 1, start no command, and say `키를 열지 못했습니다.`, then `답한 기기의 금고에 없는 키입니다: <keys>. 이름과 환경을 확인하세요.` for those with `no-key`, then `답한 기기의 금고에 여러 개 있는 키입니다: <keys>. 하나만 남기세요.` for those with `two-keys`, and then `그 뒤에 다시 실행하세요.` It SHALL leave out the sentences of a reason that no key has, and write the keys as in the line of a run that waits.

#### Scenario: A mistyped name

- **WHEN** a run of `first --then absent` waits, the person presses `이유 보내기` on D2, and a run of `first --then second` is started at once
- **THEN** the first run ends with 1 with `키를 열지 못했습니다. 답한 기기의 금고에 없는 키입니다: absent. 이름과 환경을 확인하세요. 그 뒤에 다시 실행하세요.`, its command is not started, no key is open, and the second run adds an approval

#### Scenario: Both reasons

- **WHEN** the vault of D2 holds two keys `second` without an environment, a run of `second --then absent` waits, and the person presses `이유 보내기`
- **THEN** the run ends with 1 with `키를 열지 못했습니다. 답한 기기의 금고에 없는 키입니다: absent. 이름과 환경을 확인하세요. 답한 기기의 금고에 여러 개 있는 키입니다: second. 하나만 남기세요. 그 뒤에 다시 실행하세요.`

#### Scenario: Two keys of one reason

- **WHEN** the vault of D2 holds two keys `second` of `staging` and two keys `store` of `staging`, a run of `second --environment staging --then store` waits, and the person presses `이유 보내기`
- **THEN** the run ends with 1 with `키를 열지 못했습니다. 답한 기기의 금고에 여러 개 있는 키입니다: second (staging), store (staging). 하나만 남기세요. 그 뒤에 다시 실행하세요.`

### Requirement: A key of an approval is open for its own minutes

The process SHALL hold a key of an approval open to runs from the moment it was handed over, a key with the level `open` in the answer for the `keyMinutes` of the question and one with the level `asked` for its `askedMinutes`. The minutes SHALL be counted on the clock of the day, so that those in which the Mac sleeps count. A run of the key within its minutes SHALL ask nobody and SHALL not lengthen them.

#### Scenario: A key that is not an asked key

- **WHEN** a run of `first` got its approval, and runs of `first` are started 470 and 481 minutes after it
- **THEN** the first of the two asks nobody, and the second adds an approval

#### Scenario: An asked key

- **WHEN** a run of `records --environment production` got its approval, and runs of it are started 14 and 16 minutes after it
- **THEN** the first of the two asks nobody, and the second adds an approval

#### Scenario: Minutes that change while the run waits

- **WHEN** the settings file holds `keyMinutes: 60` when a run of `first` adds its approval and is given `keyMinutes: 600` before the person presses `승인`, and runs of `first` are started 59 and 61 minutes after the press
- **THEN** the first of the two asks nobody, and the second adds an approval

#### Scenario: Minutes of an asked key that change while the run waits

- **WHEN** the settings file holds `askedMinutes: 5` when a run of `records --environment production` adds its approval and is given `askedMinutes: 60` before the person presses `승인`, and runs of it are started 4 and 6 minutes after the press
- **THEN** the first of the two asks nobody, and the second adds an approval

#### Scenario: A Mac that slept within the minutes

- **WHEN** a run of `first` got its approval and M then sleeps for 9 hours, and in another case a run of `records --environment production` got its approval and M then sleeps for 20 minutes, and a run of the same key is started when M wakes
- **THEN** each of the two later runs adds an approval

### Requirement: An approval opens no other key

The process SHALL hold open, for an approval, the keys of its question alone.

#### Scenario: Another key and another environment

- **WHEN** a run of `records --environment production` got its approval, and runs of `first` and of `records --environment staging` are started
- **THEN** each of the two adds an approval of its own

### Requirement: The minutes of a key of an approval end by themselves

The end of the minutes of one key SHALL close no other key, and no opening or closing of the keys by a presence SHALL move it.

#### Scenario: Two keys of two approvals

- **WHEN** an approval of `first` was given, one of `second` 100 minutes after it, and runs of both are started 481 minutes after the first approval
- **THEN** the run of `first` adds an approval, and that of `second` asks nobody

#### Scenario: A window that ends in between

- **WHEN** a presence for `vault key stand first` opened the keys of M, `third`, which the vault file of M does not hold, was approved 100 minutes after it, and runs of `third` are started 481 minutes after the presence and 481 minutes after the approval
- **THEN** the first of the two asks nobody, and the second adds an approval

#### Scenario: An opening after the approval

- **WHEN** `third`, which the vault file of M does not hold, was approved, a presence for `vault key stand first` opened the keys of M 100 minutes after it, and runs of `third` are started 470 and 481 minutes after the approval
- **THEN** the first of the two asks nobody, and the second adds an approval

### Requirement: `vault key lock` closes the keys of an approval

`vault key lock` SHALL close each key of an approval, as it closes the others. It SHALL end no approval that waits: the keys of one that is given after the lock are open from then on.

#### Scenario: A lock

- **WHEN** an approval of `first` was given, `vault key lock` is run, and a run of `first` is started
- **THEN** the run adds an approval

#### Scenario: A lock while a run waits

- **WHEN** a run of `first` waits for its approval, `vault key lock` is run, the person presses `승인` after it, and another run of `first` is started 470 minutes after the press
- **THEN** the command of the first run is started, and the second run asks nobody

### Requirement: The end of the minutes closes a run of the key that is going on

A run that uses a key of an approval SHALL be served until the first of the minutes of its keys ends, as they stood when the run was given its address. A request after that SHALL be answered with 403 and a body that says that the keys are closed. The answer to a request that was sent on before that SHALL be given to the command to its end.

#### Scenario: A request after the minutes

- **WHEN** the command of a run of `records --environment production` sends a request 16 minutes after its approval, and the command of a run of `first`, whose approval is as old, sends one too
- **THEN** the first receives 403 with a body that says that the keys are closed and its service no request, and the request of the second is sent on

#### Scenario: Two keys whose minutes end at different times

- **WHEN** `first` was approved, `second` 100 minutes after it, a run of `first --then second` was then started, and its command sends a request 481 minutes after the approval of `first`
- **THEN** the command receives 403, and the service receives no request

#### Scenario: A new approval while the run goes on

- **WHEN** the minutes of `first` ended while the command of a run of it goes on, another run of `first` gets its approval, and the commands of both send a request
- **THEN** the first receives 403, and the request of the second is sent on

#### Scenario: An answer that goes on when the minutes end

- **WHEN** the minutes of the key of a run end while the service sends the answer to a request of its command, and, for another request, after it was sent on and before the service began its answer
- **THEN** the command receives each answer whole

### Requirement: A key of the vault that is open goes before one of an approval

When the process holds a key open from the vault file and also one of an approval with that name and that environment, a run SHALL use the one of the vault file, and the one of the approval only while the other cannot be used without a person.

#### Scenario: Two values of one key

- **WHEN** an approval gave `first` with another value than the vault file of M holds, a presence for `vault key stand first` then opened the keys, and a run of `first` sends a request
- **THEN** the service receives the value of the vault file of M

#### Scenario: An asked key of the vault file without an approval at the Mac

- **WHEN** a presence for `vault key stand first` opened the keys of M, a device gave `records` of `production`, and a run of it is started
- **THEN** the run asks nobody, and the service receives the value that the device gave

### Requirement: A key of an approval serves runs alone

`vault key stand` SHALL use no key of an approval and add no approval. It SHALL ask for a presence as on a Mac without a connection.

#### Scenario: A standing address on a connected Mac

- **WHEN** an approval of `first` was given on M, `vault key stand first` is started, and the person gives their presence
- **THEN** presence was asked before the address began to serve, and no approval was added

### Requirement: A run on a connected Mac ends a process that takes no key of an approval

A run on a connected Mac that meets a process of a `vault-key` from before this requirement SHALL end it as `vault key lock` does, write the line that a run writes when `vault-key` was updated, and go on as when no process holds the keys. When that process has not ended within 10 seconds after it was told to close, the run SHALL end with 1, add no approval, ask for no presence, start no command, and say `업데이트하기 전의 vault-key 프로세스가 아직 키를 쥐고 있습니다. 잠시 뒤에 다시 실행하세요.`

#### Scenario: A process from before the approvals

- **WHEN** a process that answers five requests holds the keys of M open, and a run of `first` is started on M, and in another case on a Mac without a connection
- **THEN** on M that process has ended, the run says so and adds an approval, and on the other Mac the process goes on and the command is started

#### Scenario: A process from before the approvals that ends late, and one that goes on

- **WHEN** a run of `first` is started on M while a process that answers five requests holds the keys and ends 8 seconds after it was told to close, and in another case goes on
- **THEN** the first run adds an approval after that process ended, and the second ends with 1 within 15 seconds with that message, sent no request to the server, no presence was asked, and its command is not started

### Requirement: A run that got no key from a device leaves a line with the reason

`vault key run` SHALL append the line of a refused run to the record file for a run that asked a device, waited to, or could not because the screen of the Mac was locked, and ended without a key, in the form, with the mode and with the number of lines kept that the spec `keys-for-commands` gives. When it cannot write that line, it SHALL write one more line to its standard error, which says that the run was not recorded and names the record file, and end with the status and the message that it has when the line is written. `refused` SHALL be one of these words:

| The run ended because | Word |
| --- | --- |
| the person refused | `device-refused` |
| the approval ended without an answer | `device-did-not-answer` |
| the approving device could not give a key | `device-cannot-give` |
| the answer was not taken | `answer-not-opened` |
| the server answered 429, the question was too long, or the run waited for the lock for 10 minutes | `device-not-asked` |
| the asking device ended while the run waited | `connection-ended` |
| the run was cut | `withdrawn` |
| the screen of the Mac was locked | `screen-locked` |

#### Scenario: The word of each reason

- **WHEN** runs of `first` on M that are to start `/usr/bin/curl` end, one after another, for each reason of the table in its order
- **THEN** the record file holds one line for each, with the word of the table, the name of its keys, null for `level` and `by`, and the program `curl`

#### Scenario: A screen that is locked when the run starts

- **WHEN** the screen of M is locked, and a run of `first` that is to start `/usr/bin/curl` is started
- **THEN** the record file holds one more line, with `screen-locked`, the name `first` and the program `curl`

#### Scenario: A run that asked at the Mac after all

- **WHEN** a run of `first` is started on M without a network, and the person cancels the prompt
- **THEN** the record file holds one more line, with `presence-refused`

#### Scenario: The fields of the line

- **WHEN** the person refuses the approval of a run of `records --environment production` that is to start `/usr/bin/curl` with arguments, at 09:03:00 UTC on 2026-12-25
- **THEN** its line holds an `id` of 16 hexadecimal digits, the time `2026-12-25T09:03:00Z`, `run`, the environment `production`, one key with the name `records` and null for `level` and `by`, `device-refused` and the program `curl`

#### Scenario: A full record file that others can read

- **WHEN** the record file holds 10,000 lines and has the mode 0644, and the person refuses the approval of a run
- **THEN** it holds 10,000 lines, the first is the one that was the second, the last is the line of that run, and it has the mode 0600

#### Scenario: A record file that can no longer be written

- **WHEN** the record file is made one that cannot be written while a run of `first` waits, and the person presses `거절`
- **THEN** the run ends with 1 with the message of a run whose approval was refused, and its standard error holds one line that says that the run was not recorded and names the path of the record file

### Requirement: `vault-key` gives nothing of an answer away

Nothing that `vault key run` prints or writes into a file, and no answer of the process that holds the keys, SHALL hold the key of the questions, an answer, or the value of a key. The one answer of the process that holds a part of an answer is the one to the request for a login that a device gave, which holds the user name and the password of that login and nothing else of the answer.

#### Scenario: The output, the files and the answers

- **WHEN** a run on M gets its approval, one is refused and one gets an answer that does not open, and the output of each command, each file that `vault-key` wrote, and each answer of the process are read
- **THEN** none holds a part of 8 characters or more of the key of the questions in base64, base64url or hexadecimal, of the bytes of an answer in base64url, or of the value of a key

#### Scenario: The answer with a login

- **WHEN** the process holds a login that a device gave with the address `https://shop.example.com/account`, and a program asks it for the login of `https://shop.example.com`
- **THEN** the answer holds the user name and the password, and neither `/account` nor a part of 8 characters or more of the key of the questions or of the bytes of the answer of the device
