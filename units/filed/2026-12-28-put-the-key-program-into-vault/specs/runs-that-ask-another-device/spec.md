## RENAMED Requirements

- FROM: `### Requirement: `vault-key` sends the requests of an asking device to its server alone`
- TO: `### Requirement: A run sends the requests of an asking device to its server alone`

- FROM: `### Requirement: `vault-key` gives nothing of an answer away`
- TO: `### Requirement: A run and the process that holds the keys give nothing of an answer away`

## MODIFIED Requirements

### Requirement: A question is sealed for the devices of the account

`question` SHALL be the byte 1, 12 random bytes, and the output of AES-256-GCM under the key of the questions, with the UTF-8 bytes of three lines joined by a line feed as the associated data: `pleand-vault/approval/question/v1`, the person and the asking device.

#### Scenario: A question opened outside the program

- **WHEN** the questions of two runs of `first` are opened by a computation outside `vault` with the key of the questions, the person and A
- **THEN** each starts with the byte 1 and opens to a JSON object, and the 12 bytes after the first byte differ

#### Scenario: A question that was changed or moved

- **WHEN** a question of A is opened with one byte of it changed, and with another asking device in the associated data
- **THEN** it opens in neither case

### Requirement: A run whose asking device ended asks at the Mac

When the server does not recognize the asking device at `POST /api/approvals`, the run SHALL take the connection of the commands away, write to its standard error `이 Mac의 명령 연결이 끊겨 이 Mac의 인증으로 키를 엽니다. 다시 연결하려면 Chrome 확장의 회사 계정 페이지를 여세요.`, and ask at the Mac. The server does not recognize it when it answers 401 with a `time` within 60 seconds of the `vault-time` of the request, or 401 to the request that the run sent once more with the time of the server.

#### Scenario: A run after the end of its asking device

- **WHEN** the person ended A, a run of `first` is started on M, the person gives their presence, and another run is started after `vault key lock`
- **THEN** the first run wrote that line to its standard error, presence was asked, and its command is started, and the second run sends no request to the server

#### Scenario: An ended asking device on a Mac whose clock is off

- **WHEN** the person ended A, the clock of M is ten minutes ahead, and a run of `first` is started on M
- **THEN** the run sent two `POST /api/approvals`, the second with the time of the server, wrote that line to its standard error, and presence was asked, and M is no connected Mac

### Requirement: A run whose asking device ends while it waits ends

When the server does not recognize the asking device at a request for the state of an approval, the run SHALL take the connection of the commands away, end with 1, start no command, ask for no presence, and say `키를 열지 못했습니다. 이 Mac의 명령 연결이 끊겼습니다. 다시 연결하려면 Chrome 확장의 회사 계정 페이지를 여세요.`

#### Scenario: An end from the card of the approval

- **WHEN** a run of `first` waits, and the person ends the connection of M from the card on D2
- **THEN** the run ends with 1 with that message, its command is not started, no presence was asked, and M is no connected Mac

### Requirement: A run sends the requests of an asking device to its server alone

`vault key run` SHALL send the requests of a run, which are `POST /api/approvals`, and `GET` and `DELETE /api/approvals/<id>`, to the address of the server of the connection and to no other. It SHALL follow no redirect, and use no proxy and no certificate that a variable of its environment names.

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

### Requirement: A run on a connected Mac ends a process that takes no key of an approval

A run on a connected Mac that meets a process from before this requirement SHALL end it as `vault key lock` does, write the line that a run writes when an update closes the keys, and go on as when no process holds the keys. When that process has not ended within 10 seconds after it was told to close, the run SHALL end with 1, add no approval, ask for no presence, start no command, and say `업데이트하기 전의 vault 프로세스가 아직 키를 쥐고 있습니다. 잠시 뒤에 다시 실행하세요.` It SHALL end no process that answers the eight requests of the spec `keys-for-commands`, whichever file started it.

#### Scenario: A process from before the approvals

- **WHEN** a process that answers five requests holds the keys of M open, and a run of `first` is started on M, and in another case on a Mac without a connection
- **THEN** on M that process has ended, the run says so and adds an approval, and on the other Mac the process goes on and the command is started

#### Scenario: A process from before the approvals that ends late, and one that goes on

- **WHEN** a run of `first` is started on M while a process that answers five requests holds the keys and ends 8 seconds after it was told to close, and in another case goes on
- **THEN** the first run adds an approval after that process ended, and the second ends with 1 within 15 seconds with that message, sent no request to the server, no presence was asked, and its command is not started

#### Scenario: A process that another file started

- **WHEN** a process that answers the eight requests and that a file `vault-key` started holds `first` open by a presence, and a run of `first` is started on M
- **THEN** that process goes on, the run adds no approval and asks for no presence, and its command is started

### Requirement: A run and the process that holds the keys give nothing of an answer away

Nothing that `vault key run` prints or writes into a file, and no answer of the process that holds the keys, SHALL hold the key of the questions, an answer, or the value of a key. The one answer of the process that holds a part of an answer is the one to the request for a login that a device gave, which holds the user name and the password of that login and nothing else of the answer.

#### Scenario: The output, the files and the answers

- **WHEN** a run on M gets its approval, one is refused and one gets an answer that does not open, and the output of each command, each file that the runs and the process wrote, and each answer of the process are read
- **THEN** none holds a part of 8 characters or more of the key of the questions in base64, base64url or hexadecimal, of the bytes of an answer in base64url, or of the value of a key

#### Scenario: The answer with a login

- **WHEN** the process holds a login that a device gave with the address `https://shop.example.com/account`, and a program asks it for the login of `https://shop.example.com`
- **THEN** the answer holds the user name and the password, and neither `/account` nor a part of 8 characters or more of the key of the questions or of the bytes of the answer of the device

### Requirement: A run on a Mac whose screen is locked asks no device

When the helper of `vault`, which the spec `keys-for-commands` describes, ends with the status 5 at the first use of a key of the connection by a run, the run SHALL send no request, ask for no presence, start no command, leave the connection of the commands as it is, and end with 1 and `키를 열지 못했습니다. 이 Mac의 화면이 잠겨 있어 다른 기기에 승인을 청하지 못합니다. 화면 잠금을 풀고 다시 실행하세요.`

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
