## MODIFIED Requirements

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
