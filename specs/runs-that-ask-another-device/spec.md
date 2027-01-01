# runs-that-ask-another-device

## Purpose

States how `vault key run` on a connected Mac asks the devices of the person for the keys that are not open, what bytes a question has, how the run waits, what it does with each answer, when it asks for a presence at the Mac after all, and how the keys of an answer are held.

A connected Mac, its asking device, the connection of the commands and the key of the questions are those of the spec `connection-of-the-commands`. An approval, the bytes and the two forms of an answer, and how a person gives or refuses one are those of the spec `approvals-in-the-extension`. The server is the one that `docs/requests-of-the-server.md` describes. A key, an asked key, an open key, the presence of a person, the process that holds the keys, the settings file and the record file are those of the spec `keys-for-commands`. The asking of a login, which uses the same asking device and the same lock, is that of the spec `logins-that-ask-another-device`, and an approval that one left counts here as one that a run left.

A run asks at the Mac when it does what the spec `keys-for-commands` says of a run whose keys are not open: it asks for a presence, or ends where none can be asked. A key of an approval is one that the process holds because a device gave it.

In the scenarios M is a connected Mac, A its asking device, and D2 a connected device of the same person, whose vault is open. The vault of D2 holds the keys `first`, `second` and `third`, which are not asked keys and have one address and one scheme, and the asked key `records` of `production`. No process holds the keys of M open, a presence file on M holds the id of the vault in use, and the settings file of M holds neither `keyMinutes` nor `askedMinutes`. All of this holds unless a scenario says otherwise.

## Requirements

### Requirement: A run on a connected Mac asks for its keys that are not open

When a key that `vault key run` names on a connected Mac cannot be used without a person, and is no allowed key of the spec `keys-allowed-to-a-computer`, the run SHALL add an approval with `POST /api/approvals`, whose question names, in the order of the run, each such key for which the run asks the same account, and no other key. A key can be used without a person while it is open, an asked key only while its approval holds.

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

### Requirement: A run that asks a device asks for no presence

Once the server answered a run with 201 and the id of its approval, the run SHALL make macOS ask for no presence for the keys of that approval, whichever way it ends, and whether or not a presence file holds the id of the vault in use. The run SHALL ask for a presence for a key of an approval after all only when each account to which the commands are connected answered with `no-key` for it and the first account is not among them.

#### Scenario: A Mac that is enrolled and one that is not

- **WHEN** a run of `first` is started on M, once with a presence file for the vault in use and once without one, and the person presses `승인` on D2
- **THEN** each time no presence was asked, and the command is started after the press

#### Scenario: Each end of an approval without a key

- **WHEN** a presence file holds the id of the vault in use, and of four runs of `first` the approval is refused, ends, is answered with `first` as not given, and is answered with bytes that do not open
- **THEN** no presence was asked for any of the four, and no command is started

#### Scenario: Each end of an approval of a further account alone

- **WHEN** M is connected to a further account alone, a presence file holds the id of the vault in use, and of three runs of `first` the approval is refused, ends, and is answered with bytes that do not open
- **THEN** no presence was asked for any of the three, and no command is started

### Requirement: A run that would be refused at the Mac asks no device

Before it adds an approval, the run SHALL end with 1, with the message and the word of the record that a run which asks at the Mac has for the same, when `keyMinutes` or `askedMinutes` of the settings file is outside its range, the run names one key twice, two open keys have a name that it gives with its environment, two of its keys that are open differ in their host, their path or their scheme, or the record file cannot be opened for writing.

#### Scenario: Each fault of a run

- **WHEN** a run of `first` is started with `keyMinutes: 0`, one with `askedMinutes: 481`, one names `first --then first`, one names a name that two open keys have, and one is started where a folder has the name of the record file
- **THEN** each ends with 1, no request went to the server, and no command is started; their messages name in that order `keyMinutes` with the range from 1 to 1440, `askedMinutes` with the range from 1 to 480, `first` as named twice, the name as one that two keys have, and the path of the record file; and the lines of the first four hold `minutes-out-of-range`, `minutes-out-of-range`, `named-twice` and `two-keys`

#### Scenario: Open keys that differ

- **WHEN** `first` and `other`, which has another address, are open on M, `third` is not, and a run names `first --then other --then third`
- **THEN** the run ends with 1, its message says that the keys of a run have one address and one scheme, its line holds `keys-differ`, no request went to the server, and the command is not started

### Requirement: A question is sealed for the devices of the account

`question` SHALL be the byte 1, 12 random bytes, and the output of AES-256-GCM under the key of the questions, with the UTF-8 bytes of three lines joined by a line feed as the associated data: `pleand-vault/approval/question/v1`, the person and the asking device.

#### Scenario: A question opened outside the program

- **WHEN** the questions of two runs of `first` are opened by a computation outside `vault` with the key of the questions, the person and A
- **THEN** each starts with the byte 1 and opens to a JSON object, and the 12 bytes after the first byte differ

#### Scenario: A question that was changed or moved

- **WHEN** a question of A is opened with one byte of it changed, and with another asking device in the associated data
- **THEN** it opens in neither case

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

### Requirement: A question that is over 4096 bytes is not sent

When the bytes of the question are more than 4096, the run SHALL send no request, end with 1, and say `키를 열지 못했습니다. 한 번에 청할 수 있는 키보다 많습니다. 키를 나누어 실행하세요.`

#### Scenario: Too many names

- **WHEN** a run names 60 keys, each with a name of 100 letters, and the 60 are not open
- **THEN** the run ends with 1 with that message, and no request went to the server

#### Scenario: The longest question and one byte more

- **WHEN** the names of the keys of a run are so long that its question has 4096 bytes, and those of another run so long that its question has 4097
- **THEN** the first adds its approval, and the second ends with 1 with that message and sends no request

### Requirement: The runs of a Mac ask one after another

A run SHALL hold a lock on the connection of the commands from before its `POST /api/approvals` until its approval waits no longer and the keys of its answer were handed over, or until it asks at the Mac. A run that has to wait for the lock SHALL write once to its standard error `이 컴퓨터의 다른 요청이 승인을 기다리고 있습니다. 그 요청이 끝나면 이어서 진행합니다.` When it got the lock, it SHALL look again which of its keys are open and whether the Mac is still connected, before it sends a request.

#### Scenario: Three runs of one key

- **WHEN** three runs of `first` are started on M at one time, and the person presses `승인` on D2 once
- **THEN** one approval was added, two of the runs wrote that line once each and the third did not write it, and the command of each is started

#### Scenario: Two runs of two keys

- **WHEN** a run of `first` waits, a run of `second` is started, and the person presses `승인` at the approval of `first` and then at the next one that appears
- **THEN** the approval of `second` was added after the first was given, and the command of each run is started

#### Scenario: A connection that ended meanwhile

- **WHEN** a run of `first` waits, a run of `second` is started, and the person ends A on D2
- **THEN** the run of `second` sends no request to the server and asks at the Mac

#### Scenario: A run before it that asks at the Mac

- **WHEN** a run of `second` waits for the lock that a run of `first` holds, the server answers the `POST /api/approvals` of the first with 503 and later ones as before, and the person cancels the prompt of the first 11 minutes after it appeared
- **THEN** the run of `second` was going on until then, and adds its approval after the prompt ended

#### Scenario: The asking of a login before it

- **WHEN** the asking of a login waits for its approval, a run of `first` is started, and the asking is withdrawn
- **THEN** the run wrote that line once, and adds its approval after the withdrawal

### Requirement: A run waits for the other runs of its Mac for 10 minutes at the most

When a run has waited for the lock for 10 minutes, it SHALL end with 1, send no request, start no command, ask for no presence, and say `키를 열지 못했습니다. 이 컴퓨터의 다른 요청이 승인을 기다리고 있습니다. 그 요청이 끝난 뒤 다시 실행하세요.`

#### Scenario: Three runs that nobody answers

- **WHEN** a run of `first` is started, a run of `second` 1 minute and a run of `third` 2 minutes after it, the run of `second` gets the lock before that of `third`, and nobody answers
- **THEN** the run of `third` ends with 1 with that message 10 minutes after it began to wait, sent no request, started no command and made macOS ask for no presence, and the approval of `second` still waits

### Requirement: A run withdraws an approval that a run before it left

When the server answers `POST /api/approvals` with 409 `another-state` and an id, the run SHALL send `DELETE /api/approvals/<that id>` and, after an answer to it, one more `POST /api/approvals`, with a new question. Without an answer to that `DELETE` the run SHALL ask at the Mac, as one that cannot reach its server.

#### Scenario: A run that was killed

- **WHEN** a run of `first` waits and is ended by SIGKILL, and a run of `second` is started on M
- **THEN** the approval of `first` was withdrawn, the approval of `second` waits, its question has another `nonce` than each question before it, and the command of the second run is started after `승인`

#### Scenario: A server that goes away at the withdrawal

- **WHEN** the server answers the `POST /api/approvals` of a run of `first` with 409 `another-state` and an id, and gives no answer to the `DELETE` that follows
- **THEN** within 15 seconds after that `DELETE` the run wrote the line of a run that cannot reach its server and presence was asked, and it sent no further `POST /api/approvals`

### Requirement: A run that cannot ask its server asks at the Mac

When the first `POST /api/approvals` of a run gets no answer, the run SHALL send one more, with a new question. When a later one gets no answer, or any of them an answer for which this spec gives no other behavior, the run SHALL write to its standard error `승인을 청할 서버에 연결하지 못했습니다. 이 컴퓨터의 인증으로 키를 엽니다.` and ask at the Mac. An approval that the server added for such a run waits until its end, or until the next run of the Mac withdraws it.

#### Scenario: A server that cannot be reached

- **WHEN** a run of `first` is started on M without a network, and the person gives their presence
- **THEN** the run wrote that line, presence was asked once with a reason that holds `first`, the command is started, and M is still a connected Mac

#### Scenario: A server that takes the requests and does not answer

- **WHEN** the server takes each `POST /api/approvals` of a run of `first` and answers none
- **THEN** it got two, whose questions have different `nonce`s, and the run wrote that line once, 20 to 25 seconds after the first of them, and presence was asked after it

#### Scenario: A server that answers late

- **WHEN** the server answers the first `POST /api/approvals` of a run of `first` with 201 and an id after 9 seconds
- **THEN** the run sent no second one, waits for that approval, and did not write that line

#### Scenario: A first request or its answer that was lost

- **WHEN** the first `POST /api/approvals` of a run of `first` does not reach the server, and in another run reaches it and its answer is lost, every other request is answered, and the person presses `승인` at the approval that waits
- **THEN** each time one approval of A waited at the press, the command is started, and no presence was asked, and in the second run the approval whose answer was lost was withdrawn

#### Scenario: An approval that no run knows of

- **WHEN** the server added an approval for a run of `first`, no answer of the server reached that run, the person cancelled the prompt at M, and a run of `second` is started, which the server answers
- **THEN** the approval of `first` waited until the run of `second` withdrew it, and the approval of `second` waits

#### Scenario: Answers without a behavior

- **WHEN** the server answers runs of `first` with 503, with 404, with 201 without an id, with 409 `another-state` also to the second request, and with a redirect to another address
- **THEN** each run wrote that line and presence was asked, and the other address got no request

#### Scenario: A Mac where no presence can be asked

- **WHEN** no presence file holds the id of the vault in use, and a run of `first` is started on M without a network
- **THEN** the run wrote that line and ends with 1 with the message that names `vault key enroll`

### Requirement: A run that may not ask yet ends

When the server answers `POST /api/approvals` with 429, the run SHALL end with 1, start no command, ask for no presence, and say `키를 열지 못했습니다. 승인은 한 시간에 30번까지, 거절된 뒤에는 10분이 지나야 청할 수 있습니다.`

#### Scenario: A run right after a refusal

- **WHEN** the person refused an approval of A, and a run of `first` is started 1 minute later
- **THEN** the run ends with 1 with that message, its command is not started, no presence was asked, and the person sees no new approval

### Requirement: A run whose asking device ended asks at the Mac

When the server does not recognize the asking device at a request of the look for the allowed keys, which the spec `keys-allowed-to-a-computer` describes, or at `POST /api/approvals`, the run SHALL take the connection of the commands away, and go on as on a Mac that does not hold it. When the Mac then holds no connection, the run SHALL write to its standard error `이 컴퓨터의 명령 연결이 끊겨 이 컴퓨터의 인증으로 키를 엽니다. 다시 연결하려면 Chrome 확장의 회사 계정 페이지를 여세요.`, and ask at the Mac. When it holds that of another account, the line SHALL be `이 컴퓨터의 명령 연결이 끊겼습니다. 다시 연결하려면 Chrome 확장의 회사 계정 페이지를 여세요.` The server does not recognize it when it answers 401 with a `time` within 60 seconds of the `vault-time` of the request, or 401 to the request that the run sent once more with the time of the server.

#### Scenario: A run after the end of its asking device

- **WHEN** the person ended A, a run of `first` is started on M, the person gives their presence, and another run is started after `vault key lock`
- **THEN** the first run wrote that line to its standard error, presence was asked, and its command is started, and the second run sends no request to the server

#### Scenario: An asking device that ended after the look began

- **WHEN** the person ends A after the server answered the request of a run of `first` for its permissions, and in another run of `first`, which is allowed to A, after the same answer, and the person gives their presence
- **THEN** each time the run wrote that line once, presence was asked, and M is no connected Mac

#### Scenario: An ended asking device on a Mac whose clock is off

- **WHEN** the person ended A, the clock of M is ten minutes ahead, and a run of `first` is started on M
- **THEN** the run sent two requests, both for the permissions of A, the second with the time of the server, wrote that line to its standard error, and presence was asked, and M is no connected Mac

#### Scenario: The first of two connections ended

- **WHEN** M is connected to a further account too, whose vault alone holds `private`, the person ended A, and a run of `private` is started
- **THEN** the run wrote `이 컴퓨터의 명령 연결이 끊겼습니다. 다시 연결하려면 Chrome 확장의 회사 계정 페이지를 여세요.`, no presence was asked, and an approval of the further account waits

#### Scenario: The further one of two connections ended

- **WHEN** M is connected to a further account too, which gave `private` the last time, the person ended the asking device of the further account, and a run of `private` is started
- **THEN** no presence was asked, and an approval of the first account waits

### Requirement: A run whose asking device ends while it waits ends

When the server does not recognize the asking device at a request for the state of an approval, the run SHALL take the connection of the commands away, end with 1, start no command, ask for no presence, and say `키를 열지 못했습니다. 이 컴퓨터의 명령 연결이 끊겼습니다. 다시 연결하려면 Chrome 확장의 회사 계정 페이지를 여세요.`

#### Scenario: An end from the card of the approval

- **WHEN** a run of `first` waits, and the person ends the connection of M from the card on D2
- **THEN** the run ends with 1 with that message, its command is not started, no presence was asked, and M is no connected Mac

### Requirement: A run says that it waits for an approval

After the approval was added the run SHALL write one line to its standard error, `<keys>의 승인을 기다립니다. 금고가 열린 기기에서 10분 안에 승인하세요.`, with the names of the keys of the question, each followed by its environment in parentheses when it has one, and joined by a comma and a space. It SHALL write nothing to its standard output.

#### Scenario: The line of a run that waits

- **WHEN** a run of `first --then second`, and later one of `records --environment production`, waits for its approval
- **THEN** the standard error of the first holds `first, second의 승인을 기다립니다. 금고가 열린 기기에서 10분 안에 승인하세요.` once, that of the second begins with `records (production)의 승인을 기다립니다.`, and the standard output of both is empty

#### Scenario: A run of which one key is open

- **WHEN** `first` is open on M, and a run of `first --then second` waits for its approval
- **THEN** its line begins with `second의 승인을 기다립니다.`

### Requirement: A run waits until its approval waits no longer

The run SHALL send `GET /api/approvals/<id>` every 2 seconds until the server gives a state other than `waits`. An answer 429, 500 or above, one that does not fit, and no answer SHALL count as one that still waits. When 10 minutes have passed since the approval was added, counted on the clock of the day, the run SHALL send one more `GET /api/approvals/<id>`, and take the approval as ended when that one says or counts as one that it still waits.

#### Scenario: How often a run asks

- **WHEN** a run waits for 60 seconds, and the server answers each request at once
- **THEN** the server got 28 to 31 `GET /api/approvals/<id>` of it in that time

#### Scenario: A person who answers later

- **WHEN** a run waits, and the person presses `승인` on D2 9 minutes after it was started
- **THEN** the command is started within 5 seconds after the press

#### Scenario: A server that is away for a while

- **WHEN** a run waits, the server answers nothing for 20 seconds, then 503, then 429, then 200 with the state `unknown` and 200 with a text that is no JSON, then again as before, and the person presses `승인`
- **THEN** the command is started, and no presence was asked

#### Scenario: A server that stays away

- **WHEN** a run waits, and the server answers nothing from then on
- **THEN** the run ends as one whose approval ended, 10 minutes after it was added at the earliest and 25 seconds after that at the latest

#### Scenario: An answer that the last request brings

- **WHEN** the server gives `given` with an answer for the first time to the `GET /api/approvals/<id>` that a run sends after its 10 minutes
- **THEN** the command is started

#### Scenario: A Mac that sleeps while a run waits

- **WHEN** M sleeps from the 5th to the 8th minute of the wait of a run, and in another run from the 5th to the 30th, and each time the person presses `승인` in the 6th
- **THEN** the command of the first is started, and the second asks for the state once more after M woke, and ends as one whose approval ended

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

### Requirement: A run whose keys the approving device cannot give ends and names them

When the answer holds keys that were not given, and one of them has `two-keys` or was asked for in vain in each account, the run SHALL end with 1, start no command, and say `키를 열지 못했습니다.`, then `답한 기기의 금고에 없는 키입니다: <keys>. 이름과 환경을 확인하세요.` for those of the answer with `no-key`, then `답한 기기의 금고에 여러 개 있는 키입니다: <keys>. 하나만 남기세요.` for those with `two-keys`, and then `그 뒤에 다시 실행하세요.` It SHALL leave out the sentences of a reason that no key has, and write the keys as in the line of a run that waits.

#### Scenario: A mistyped name

- **WHEN** a run of `first --then absent` waits, the person presses `이유 보내기` on D2, and a run of `first --then second` is started at once
- **THEN** the first run ends with 1 with `키를 열지 못했습니다. 답한 기기의 금고에 없는 키입니다: absent. 이름과 환경을 확인하세요. 그 뒤에 다시 실행하세요.`, its command is not started, no key is open, and the second run adds an approval

#### Scenario: Both reasons

- **WHEN** the vault of D2 holds two keys `second` without an environment, a run of `second --then absent` waits, and the person presses `이유 보내기`
- **THEN** the run ends with 1 with `키를 열지 못했습니다. 답한 기기의 금고에 없는 키입니다: absent. 이름과 환경을 확인하세요. 답한 기기의 금고에 여러 개 있는 키입니다: second. 하나만 남기세요. 그 뒤에 다시 실행하세요.`

#### Scenario: Two keys of one reason

- **WHEN** the vault of D2 holds two keys `second` of `staging` and two keys `store` of `staging`, a run of `second --environment staging --then store` waits, and the person presses `이유 보내기`
- **THEN** the run ends with 1 with `키를 열지 못했습니다. 답한 기기의 금고에 여러 개 있는 키입니다: second (staging), store (staging). 하나만 남기세요. 그 뒤에 다시 실행하세요.`

#### Scenario: A name that neither account has

- **WHEN** M is connected to a further account too, a run of `first --then absent` waits for an approval of the first account, and the person presses `이유 보내기` there and then at the approval of the further account, whose question names `absent` alone
- **THEN** the run ends with 1 with the message that names `absent`, no command is started, `first` was asked for at no device of the further account, and the first account got one approval

#### Scenario: Two keys of one name in the first of two accounts

- **WHEN** M is connected to a further account too, the vault of D2 holds two keys `second`, a run of `second` waits, and the person presses `이유 보내기` on D2
- **THEN** the run ends with 1 with the message that names `second` as one of several, and the server got no request of the asking device of the further account

### Requirement: A run removes its approval once it read the answer

When the state is `given`, the run SHALL send `DELETE /api/approvals/<id>` after it read the answer, whether the answer opened or not. No answer to that request within 5 seconds, and none of its answers, SHALL change what the run does.

#### Scenario: Answers that are read

- **WHEN** runs of `first` read an answer with the key, one that names `first` as not given, and one that does not open
- **THEN** each sent one `DELETE` for its approval

#### Scenario: A server that is away after the answer

- **WHEN** a run read an answer with its key, and the server answers nothing from then on
- **THEN** the command is started within 7 seconds after the run read the answer

#### Scenario: A removal that the server refuses

- **WHEN** the server answers the `DELETE` of a run that read an answer with its key with 401, and in another run with 503
- **THEN** each time the command is started, and M is still a connected Mac

### Requirement: A run whose approval was refused ends

When the state is `refused`, the run SHALL end with 1, start no command, and say `키를 열지 못했습니다. 승인이 거절됐습니다.`

#### Scenario: `거절`

- **WHEN** a run of `first` waits, and the person presses `거절` on D2
- **THEN** the run ends with 1 with that message, its command is not started, and no key is open

### Requirement: A run whose approval ended without an answer ends

When the state is `ended`, the run SHALL end with 1, start no command, and say `키를 열지 못했습니다. 10분 안에 승인을 받지 못했습니다. 확장을 열어 둔 뒤 다시 실행하세요.`

#### Scenario: Nobody answers

- **WHEN** a run of `first` waits for 10 minutes and nobody answers
- **THEN** the run ends with 1 with that message, and its command is not started

### Requirement: A run that is cut while it waits withdraws its approval

A run that gets SIGINT, SIGTERM or SIGHUP while it waits for its approval SHALL send `DELETE /api/approvals/<id>`, start no command, and end with 1 within 5 seconds, also when the server does not answer. One that waits for the lock SHALL end with 1 and send no request. One that waits for the answer to its `POST /api/approvals` SHALL end with 1 within 5 seconds and send no further request, and an approval that the server added for it waits until its end or until the next run of the Mac withdraws it.

#### Scenario: Each signal

- **WHEN** runs that wait for their approvals get SIGINT, SIGTERM and SIGHUP, one after another
- **THEN** each sent one `DELETE` for its approval, started no command and ended with 1, and the approval waits no longer

#### Scenario: A signal while the server is away

- **WHEN** the server answers nothing any more, and a run that waits for its approval gets SIGINT
- **THEN** the run ends with 1 within 5 seconds

#### Scenario: A signal while another run asks

- **WHEN** a run of `first` waits for its approval, three runs of `second` wait for the lock, and the three get SIGINT, SIGTERM and SIGHUP
- **THEN** each of the three ends with 1, sent no request and started no command, and the approval of `first` still waits

#### Scenario: A signal before the approval is known

- **WHEN** the server added the approval of a run of `first` and holds its answer back, the run gets SIGINT, and a run of `second` is started after it
- **THEN** the first ended with 1 within 5 seconds, sent no `DELETE` and started no command, and the approval of `first` waited until the run of `second` withdrew it

### Requirement: A run sends the requests of an asking device to its server alone

`vault key run` SHALL send the requests of a run, which are `GET /api/asking-devices/<id>/allowed-keys` and `GET /api/asking-devices/<id>/allowed-keys/<key>`, `POST /api/approvals`, and `GET` and `DELETE /api/approvals/<id>`, to the address of the server of the connection and to no other. It SHALL follow no redirect, and use no proxy and no certificate that a variable of its environment names.

#### Scenario: Variables of the environment

- **WHEN** a run is started with `HTTPS_PROXY`, `https_proxy`, `ALL_PROXY` and `all_proxy` set to a proxy of the test, and `SSL_CERT_FILE` and `SSL_CERT_DIR` to a certificate of the test and its folder
- **THEN** the proxy gets no connection, and a server with that certificate gets no request

#### Scenario: The server of the connection

- **WHEN** the connection of M names one of two servers of the test, and a run on M adds its approval, waits, and removes it after `승인`
- **THEN** that server got each request of the run, and the other got none

#### Scenario: Answers that redirect

- **WHEN** the server answers the `GET /api/approvals/<id>` of a run for 10 seconds with 307 and another address, then as before, and after `승인` its `DELETE` with 307 and that address, and in another run the `POST /api/approvals` with 307 and that address, and the person gives their presence
- **THEN** each time that address gets no request, and the command is started

### Requirement: An asking device signs its requests

`vault key run` SHALL send each of these requests with the headers and the signature that the spec `account-of-a-device` gives for a connected device, with the person of the connection in `vault-person`, the asking device in `vault-device`, and the private key of the asking device for signatures.

#### Scenario: A request with a body and one without

- **WHEN** a run on M adds an approval, asks for its state and removes it
- **THEN** each of the three requests holds the person of the connection in `vault-person` and A in `vault-device`, and its signature holds, under `signaturePublicKey` of A, over the five lines of that request

### Requirement: A request of an asking device waits 10 seconds for its answer

A request of a run SHALL count as one without an answer when none came within 10 seconds, or within 5 seconds for a `DELETE` that the run sends after it read an answer or got a signal.

#### Scenario: A request for the state that is not answered

- **WHEN** a run waits, the server takes one `GET /api/approvals/<id>` of it and does not answer it, answers each later one as before, and the person presses `승인`
- **THEN** the run sent the next one 10 to 13 seconds after that one, and the command is started

### Requirement: A run on a Mac whose clock is off signs once more with the time of the server

When the server answers 401 with a `time` that differs from the `vault-time` of the request by more than 60 seconds, the run SHALL send the request once more, signed with the time of the server, and sign its later requests of the same look, or about the same question, with its clock moved by what the time of the server differs from its clock at that answer.

#### Scenario: A clock ten minutes ahead

- **WHEN** the clock of M is ten minutes ahead, a run of `first` is started, and the person presses `승인`
- **THEN** the second `POST /api/approvals` holds the time of the server, no later request is answered 401, and the command is started

#### Scenario: An allowed key on a Mac whose clock is off

- **WHEN** the clock of M is ten minutes ahead, and a run of `first`, which is allowed to M, is started
- **THEN** the server got two requests for the permissions and one for the copy, the last two with its own time, and the command is started

#### Scenario: A request that the Mac signed before it slept

- **WHEN** the clock of M is right, a run of `first` waits, M sleeps for eight minutes between the signing of a `GET /api/approvals/<id>` and its sending, and the person presses `승인`
- **THEN** the command is started, and M is still connected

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

### Requirement: A run and the process that holds the keys give nothing of an answer away

Nothing that `vault key run` prints or writes into a file, and no answer of the process that holds the keys, SHALL hold the key of the questions, an answer, or the value of a key. The one answer of the process that holds a part of an answer is the one to the request for a login that a device gave, which holds the user name and the password of that login and nothing else of the answer.

#### Scenario: The output, the files and the answers

- **WHEN** a run on M gets its approval, one is refused and one gets an answer that does not open, and the output of each command, each file that the runs and the process wrote, and each answer of the process are read
- **THEN** none holds a part of 8 characters or more of the key of the questions in base64, base64url or hexadecimal, of the bytes of an answer in base64url, or of the value of a key

#### Scenario: The answer with a login

- **WHEN** the process holds a login that a device gave with the address `https://shop.example.com/account`, and a program asks it for the login of `https://shop.example.com`
- **THEN** the answer holds the user name and the password, and neither `/account` nor a part of 8 characters or more of the key of the questions or of the bytes of the answer of the device

### Requirement: A run on a Mac whose screen is locked asks no device

When the helper of `vault`, which the spec `keys-for-commands` describes, ends with the status 5 at the first use of a key of the connection by a run, the run SHALL send no request, ask for no presence, start no command, leave the connection of the commands as it is, and end with 1 and `키를 열지 못했습니다. 이 컴퓨터의 화면이 잠겨 있어 다른 기기에 승인을 청하지 못합니다. 화면 잠금을 풀고 다시 실행하세요.`

#### Scenario: A screen that is locked when the run starts

- **WHEN** the screen of M is locked, and a run of `first` is started
- **THEN** the server got no request, no presence was asked, the run ends with 1 with that message, and its command is not started

#### Scenario: A run after the unlock

- **WHEN** a run of `first` ended because the screen of M was locked when it started, the person unlocks the screen, and a run of `first` is started
- **THEN** M is still a connected Mac, an approval of A for `first` waits, and no presence was asked

#### Scenario: Keys that are open

- **WHEN** a run of `first` got its approval, the screen of M is locked after that, and another run of `first` is started within the minutes of the key
- **THEN** the command of the second run is started, and nobody was asked

### Requirement: A run ends when the screen is locked while it waits

When the helper of `vault`, which the spec `keys-for-commands` describes, ends with the status 5 at a later use of a key of the connection, before the run took its answer, the run SHALL send no further request, ask for no presence, start no command, leave the connection of the commands as it is, and end with 1 with the message of a run on a Mac whose screen is locked. A `DELETE` that the run cannot sign after it took its answer SHALL change nothing of what the run does.

#### Scenario: A lock while the run waits

- **WHEN** a run of `first` waits for its approval, and the screen of M is locked
- **THEN** the run ends with 1 with that message, the server got no request of M after the lock, no presence was asked, the approval still waits, and M is still a connected Mac

#### Scenario: A lock before the answer is opened

- **WHEN** the person pressed `승인` on D2, and the screen of M is locked after the run read the answer and before it opened it
- **THEN** the run ends with 1 with that message, its command is not started, and no key is open

#### Scenario: A lock after the answer was taken

- **WHEN** the person pressed `승인` on D2, and the screen of M is locked after the run opened the answer and before it signed the `DELETE` of its approval
- **THEN** the command is started, the run ends with the status of its command, and the server got no `DELETE`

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

### Requirement: A run asks one account of the Mac after another

A connected Mac is one whose commands are connected to one account or more. The run SHALL ask one account at a time, with the asking device of that account at its server. For each key it SHALL ask the accounts to which the commands are connected in this order: the first account, and then the further ones in the order of their identifiers in hexadecimal. It SHALL ask the next account for a key only after an answer with `no-key` for it from each account before.

In the scenarios of this requirement and of those that follow it M is connected to a further account too, whose address is `name@home.example`, D3 is a connected device of that account with an open vault, which holds `private` and another key `first`, and the record file is empty, unless a scenario says otherwise.

#### Scenario: A name that both accounts have

- **WHEN** a run of `first` is started, and the person presses `승인` on D2
- **THEN** the command is started with the value of `first` in the first account, and no approval of the further account was added

#### Scenario: A key of the further account

- **WHEN** the two accounts are at two servers, a run of `private` is started, the person presses `이유 보내기` on D2 and then `승인` on D3
- **THEN** each server got one approval, of the asking device of its account alone, that of the further account after the answer of D2, and the command is started with the value of `private`

#### Scenario: Two further accounts

- **WHEN** M is connected to one more further account, whose identifier comes before that of the other, and a run of `absent` is started, which every device answers with `이유 보내기`
- **THEN** the approvals were added at the first account, at the one with the lower identifier and at the other, in that order, and the run ended after the third

#### Scenario: A refusal

- **WHEN** a run of `private` waits for an approval of the first account, and the person presses `거절` on D2
- **THEN** the run ends with 1, and no approval of the further account was added

### Requirement: A run asks next for a key that an account did not have

After an answer with `no-key` the next question of the run SHALL go to the account that is due for the first key of the run that an account answered with `no-key`. While there is no such key, it SHALL go to the account that is due for the first key of the run that needs a person.

#### Scenario: Keys of both accounts in one run

- **WHEN** a run of `first --then private` is started, the person presses `이유 보내기` on D2, then `승인` on D3 and then `승인` on D2
- **THEN** the questions named `first` and `private`, then, at the further account, `private` alone, and then `first` alone, and the command is started with both keys

#### Scenario: Keys whose accounts are known

- **WHEN** the record says that the further account gave `private` the last time, and a run of `first --then private` is started and gets `승인` at each approval
- **THEN** the first question went to the first account and named `first` alone, and the second to the further account and named `private` alone

### Requirement: A run looks again before each question to an account

Before each question the run SHALL look again which of its keys need a person and to which accounts the commands are connected.

#### Scenario: A further account that was connected meanwhile

- **WHEN** M is connected to the first account alone, a run of `private` waits, the person connects the commands to the further account, and then presses `이유 보내기` on D2
- **THEN** the run asks the further account

#### Scenario: A further account that was taken away meanwhile

- **WHEN** a run of `private` waits for the first account, the page of the further account has M forget its connection, and the person presses `이유 보내기` on D2
- **THEN** the run ends with 1 with the message that names `private`, and the server got no request of the asking device of the further account

#### Scenario: A key that opened meanwhile

- **WHEN** a run of `first --then private` waits for the first account, a code opens the keys of M, and the person presses `이유 보내기` on D2 and `승인` on D3
- **THEN** the first account got one approval alone, and the command is started with both keys

### Requirement: A key that an account gave stays open when the run ends without the others

When a run ends without all its keys after an account gave some of them, each given key SHALL stay open for its minutes.

#### Scenario: A refusal after a key was given

- **WHEN** a run of `first --then private` got `private` from D3, the person presses `거절` at the approval of `first`, and a run of `private` is started at once
- **THEN** the first run ends with 1, and the second starts its command and sends no request to a server

### Requirement: A run that cannot ask one server asks no other account

When a run cannot ask the server of the account that is due, it SHALL ask at the Mac for each of its keys that needs a person, as the requirement "A run that cannot ask its server asks at the Mac" says, and add no approval of another account.

#### Scenario: The server of the first account is away

- **WHEN** the two accounts are at two servers, that of the first one cannot be reached, and a run of `first` is started, and in another run one of `private`, which the further account gave the last time
- **THEN** the first asks for a presence and the server of the further account got no request, and for the second an approval of the further account waits

### Requirement: A run asks first the account that gave the key the last time

For a key that a run let through before had, by the newest line of the record file with a run of the same environment that names the key with `device`, `presence`, `window` or `code` as `by`, the run SHALL ask the account of that line before the others: the further account that the line names, of two with that address the one with the lower identifier, and the first account when the line names none. When the commands are no longer connected to that further account, the run SHALL ask as if there were no such line.

#### Scenario: The second run

- **WHEN** D3 gave `private` to a run after D2 did not have it, `vault key lock` is run, and another run of `private` is started
- **THEN** the approval of the further account is the first request of the run, and the server got none of the asking device of the first account

#### Scenario: A key that went to the first account

- **WHEN** the record says that the further account gave `private`, the vault of D2 holds it now and that of D3 no longer, a run of `private` is started, and the person presses `이유 보내기` on D3 and then `승인` on D2
- **THEN** the command is started, and the next run of `private` after `vault key lock` asks the first account first

#### Scenario: Each way in which the first account gave a key

- **WHEN** the record says that the further account gave `first`, and a newer line of a run that was let through names `first` with `device` and no `account`, in other runs with `presence`, with `window` and with `code`, and a run of `first` is started
- **THEN** each time the run asks the first account first

#### Scenario: Another environment

- **WHEN** the record says that the further account gave `records` for `production`, and a run of `records --environment staging` is started
- **THEN** the run asks the first account first

#### Scenario: Newer lines that say nothing of an account

- **WHEN** the further account gave `private` to a run, the person then refused a second run of `private`, `private` was used as an added key of the Mac in a third one and was taken away again, a standing address of `private` was let through by a presence, and a fourth run of `private` is started after `vault key lock`
- **THEN** the fourth run asks the further account first

#### Scenario: Two further accounts with one address

- **WHEN** M is connected to one more further account, at another server and with the address `name@home.example` too, the record says that the account of that address gave `private`, and a run of `private` is started
- **THEN** the run asks the one with the lower identifier first

#### Scenario: An account that is no longer connected

- **WHEN** the record says that the further account gave `private`, the Mac holds the connection of the first account alone, and a run of `private` is started
- **THEN** the run asks the first account

#### Scenario: A record that is not read

- **WHEN** the record file holds a line that is no JSON after the line which says that the further account gave `private`, and in another run no record file is there, and a run of `private` is started
- **THEN** the first asks the further account first, and the other the first account

### Requirement: A run asks at the Mac last when the first account is not connected

When the commands are connected to further accounts alone, the run SHALL ask at the Mac for each key that each of these accounts answered with `no-key` and for each key that the first account gave the last time, after the further accounts gave the other keys of the run.

#### Scenario: A key of the first account

- **WHEN** M is connected to the further account alone, a run of `second` is started, the person presses `이유 보내기` on D3 and gives their presence at M, `vault key lock` is run, and another run of `second` is started
- **THEN** the command of the first run is started, and the second run sends no request to a server and asks for a presence

#### Scenario: Keys of both accounts

- **WHEN** M is connected to the further account alone, the record says that the further account gave `private` and that `second` was opened by a presence, and a run of `second --then private` is started
- **THEN** the question for the further account names `private` alone, presence is asked after its answer, and the command is started with both keys

### Requirement: A key that left the file of the Mac is asked for at the further accounts

When the commands are connected to further accounts alone, the first account gave a key the last time, and the file of the vault in use does not hold it at the presence, the run SHALL ask the further accounts for it after the presence. When each of them answers with `no-key`, the run SHALL end and ask for no second presence.

#### Scenario: A key that went to the further account

- **WHEN** M is connected to the further account alone, the record says that `private` was opened by a presence, the file of the vault in use holds it no longer, a run of `private` is started, and the person gives their presence and presses `승인` on D3
- **THEN** the command is started

#### Scenario: A key that nobody has any more

- **WHEN** M is connected to the further account alone, the record says that `gone` was opened by a presence, no vault holds it any longer, a run of `gone` is started, and the person gives their presence and presses `이유 보내기` on D3
- **THEN** the run ends with 1 with the message that names `gone`, and presence was asked once

### Requirement: The end of one connection leaves those of the other accounts

When a server does not recognize the asking device of one account, the run or the asking of a login SHALL take the connection of that account away and no other.

#### Scenario: The end of each connection

- **WHEN** the person ended the asking device of the further account, and a run of `private`, which that account gave the last time, is started, in another run the person ends it while a run of `private` waits, in a third it was ended and the asking of a login is started that asks the further account first, and in a fourth A was ended and a run of `first` is started
- **THEN** in the first three M holds the connection of the first account alone, and in the fourth that of the further account alone; the second run ends with 1, and the asking with `not-connected`

#### Scenario: A key of the first account after the end of its connection

- **WHEN** the record says that `first` was given by a device of the first account, the person ended A, a run of `first` is started, and the person gives their presence
- **THEN** the command is started, and the server got no request of the asking device of the further account

### Requirement: The lines of a run about a further account begin with its address

Each line that this spec has a run write about one account SHALL begin with `<address of the person> 계정: ` when that account is a further one, and be as this spec gives it when it is the first one: that it waits for an approval, that it could not reach the server, that the connection ended, that the approval was refused or ended without an answer, that it may not ask yet, that the answer was not taken, and that the answering vault holds several keys of a name. The line that names keys that no account has alone SHALL not begin with an address.

#### Scenario: Each line that goes on

- **WHEN** runs of `private`, which the further account gave the last time, wait for an approval, find no server and find that their asking device ended
- **THEN** their lines are `name@home.example 계정: private의 승인을 기다립니다. 금고가 열린 기기에서 10분 안에 승인하세요.`, `name@home.example 계정: 승인을 청할 서버에 연결하지 못했습니다. 이 컴퓨터의 인증으로 키를 엽니다.` and `name@home.example 계정: 이 컴퓨터의 명령 연결이 끊겼습니다. 다시 연결하려면 Chrome 확장의 회사 계정 페이지를 여세요.`

#### Scenario: Each line of an end

- **WHEN** runs of `private`, which the further account gave the last time, are refused, get no answer, lose their asking device while they wait, are answered with 429, get bytes that do not open, and get `이유 보내기` from a D3 whose vault holds two keys `private`
- **THEN** each ends with 1, and its last line is `name@home.example 계정: ` and the message that this spec gives for that end

#### Scenario: The first account beside a further one

- **WHEN** a run of `first` waits for an approval of the first account, finds no server, finds that its asking device ended, and is refused
- **THEN** none of its lines holds `계정: `

#### Scenario: A name that no account has

- **WHEN** a run of `absent` gets `이유 보내기` on D2 and on D3
- **THEN** its last line begins with `키를 열지 못했습니다.`

### Requirement: The runs of a Mac take turns whatever account they ask

The lock with which the runs of a Mac ask one after another SHALL be one for all accounts of the Mac. A run SHALL take it anew for each question.

#### Scenario: Two runs of two accounts

- **WHEN** a run of `first` waits for the first account, and a run of `private`, which the further account gave the last time, is started
- **THEN** the second run writes `이 컴퓨터의 다른 요청이 승인을 기다리고 있습니다. 그 요청이 끝나면 이어서 진행합니다.`, and its approval is added after the first run got its key

### Requirement: The record names the further account that gave a key

In the first line of a run each key that a device of a further account gave SHALL have the field `account` with the address of the person, whether it stays open or was given for the one run, and so SHALL each allowed key of a further account. Each other key SHALL have no such field.

#### Scenario: Keys of both accounts

- **WHEN** a run of `first --then private` is let through after D2 gave `first` and D3 gave `private`, and in another run D3 gave `private` for each use
- **THEN** each first line holds `private` with `device` and the `account` `name@home.example`, and `first` with `device` and without `account`

#### Scenario: A run of a key that is still open

- **WHEN** D3 gave `private`, and another run of `private` is started within its minutes
- **THEN** its first line holds `private` with the `account` `name@home.example`

#### Scenario: An allowed key of a further account

- **WHEN** `first` is allowed to M in the first account and `private` in the further one, and a run of `first --then private` is let through
- **THEN** its first line holds `private` with `allowed` and the `account` `name@home.example`, and `first` with `allowed` and without `account`

### Requirement: A run reads the reason of a refusal in both forms

A refusal of the server SHALL have the same effect on a run when its body holds `error` with `code` and `message`, when it holds `reason`, and when it holds both, with `code` and `reason` the same word. A value that the server gives beside them, which is `id` or `time`, SHALL be read beside each of the three.

#### Scenario: An approval that waits

- **WHEN** the server answers the first `POST /api/approvals` of a run of `first` with 409 `another-state` and an id, in each of the three forms
- **THEN** each time the run sends `DELETE /api/approvals/<that id>` and one more `POST /api/approvals`, and the command is started after `승인`

#### Scenario: Another reason with an id

- **WHEN** the server answers the first `POST /api/approvals` of a run of `first` with 409, an id and `keys-are-taken`, in each of the three forms
- **THEN** each time the run sends no `DELETE`, writes the line of a run that cannot reach its server, and asks at the Mac

#### Scenario: The time of the server

- **WHEN** the clock of M is ten minutes ahead, and the server refuses the first `POST /api/approvals` of a run of `first` with 401 and its `time`, in each of the three forms
- **THEN** each time the run sends the request once more with the time of the server, and the command is started after `승인`

### Requirement: The look for allowed keys is no asking

Where a requirement of this spec says that a run sends no request, that a server or an account gets none, or that a run asks no account, it SHALL speak of the requests to `/api/approvals`. The requests of the look, which the spec `keys-allowed-to-a-computer` describes, SHALL go out at the start of the run, whether or not the run asks an account later. That spec says which runs do not look.

#### Scenario: An account that is not asked

- **WHEN** M is connected to a further account too, neither account allows `first` to it, a run of `first` is started, and the person presses `승인` on D2
- **THEN** the server of the further account got `GET /api/asking-devices/<id>/allowed-keys` once and no other request, and the command is started

#### Scenario: A question that is too long

- **WHEN** a run names 60 keys, each with a name of 100 letters, and none of them is open or allowed to A
- **THEN** the run ends with 1 with the message of a question that is over 4096 bytes, and the server got `GET /api/asking-devices/<id>/allowed-keys` once and no other request
