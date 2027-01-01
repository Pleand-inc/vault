## MODIFIED Requirements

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

### Requirement: A run whose asking device ended asks at the Mac

When the server does not recognize the asking device at a request of the look for the allowed keys, which the spec `keys-allowed-to-a-computer` describes, or at `POST /api/approvals`, the run SHALL take the connection of the commands away, and go on as on a Mac that does not hold it. When the Mac then holds no connection, the run SHALL write to its standard error `이 Mac의 명령 연결이 끊겨 이 Mac의 인증으로 키를 엽니다. 다시 연결하려면 Chrome 확장의 회사 계정 페이지를 여세요.`, and ask at the Mac. When it holds that of another account, the line SHALL be `이 Mac의 명령 연결이 끊겼습니다. 다시 연결하려면 Chrome 확장의 회사 계정 페이지를 여세요.` The server does not recognize it when it answers 401 with a `time` within 60 seconds of the `vault-time` of the request, or 401 to the request that the run sent once more with the time of the server.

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
- **THEN** the run wrote `이 Mac의 명령 연결이 끊겼습니다. 다시 연결하려면 Chrome 확장의 회사 계정 페이지를 여세요.`, no presence was asked, and an approval of the further account waits

#### Scenario: The further one of two connections ended

- **WHEN** M is connected to a further account too, which gave `private` the last time, the person ended the asking device of the further account, and a run of `private` is started
- **THEN** no presence was asked, and an approval of the first account waits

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

## ADDED Requirements

### Requirement: The look for allowed keys is no asking

Where a requirement of this spec says that a run sends no request, that a server or an account gets none, or that a run asks no account, it SHALL speak of the requests to `/api/approvals`. The requests of the look, which the spec `keys-allowed-to-a-computer` describes, SHALL go out at the start of the run, whether or not the run asks an account later. That spec says which runs do not look.

#### Scenario: An account that is not asked

- **WHEN** M is connected to a further account too, neither account allows `first` to it, a run of `first` is started, and the person presses `승인` on D2
- **THEN** the server of the further account got `GET /api/asking-devices/<id>/allowed-keys` once and no other request, and the command is started

#### Scenario: A question that is too long

- **WHEN** a run names 60 keys, each with a name of 100 letters, and none of them is open or allowed to A
- **THEN** the run ends with 1 with the message of a question that is over 4096 bytes, and the server got `GET /api/asking-devices/<id>/allowed-keys` once and no other request
