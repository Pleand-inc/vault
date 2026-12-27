## RENAMED Requirements

- FROM: `### Requirement: `vault-key lock` takes the held logins away`
- TO: `### Requirement: `vault key lock` takes the held logins away`

## MODIFIED Requirements

### Requirement: The process holds a given login for its minutes

When an asking took a login, it SHALL hand it to the process that holds the keys, and start that process when there is none. The process SHALL hold it by the asked origin from that moment for the `minutes` of the question, counted on the clock of the day, so that those in which the Mac sleeps count. An asking for that origin SHALL give the held login without an approval, and SHALL not lengthen its minutes. Before the end of its minutes the login is taken away by `vault key lock`, by a `vault-key hold` that opens the keys, and by the end of the connection through which it came, as the requirements on these say.

#### Scenario: Presses within and after the minutes

- **WHEN** a login was given, and the person presses the icon on a page of the same origin 5, 14 and 16 minutes after it
- **THEN** the first two fill the form and no device was asked, and the third adds an approval

#### Scenario: Minutes that change while an asking waits

- **WHEN** the settings file holds `loginMinutes: 5` when an asking adds its approval and is given `loginMinutes: 60` before `승인`, and the person presses the icon 6 minutes after it
- **THEN** the press adds an approval

#### Scenario: A Mac that slept

- **WHEN** a login was given, M sleeps for 20 minutes, and the person presses the icon when it woke
- **THEN** the press adds an approval

#### Scenario: A process that holds keys

- **WHEN** a process holds the keys of M open by a presence, a run that it serves goes on, and an asking gets its login
- **THEN** the form is filled, the run goes on, and the window of the keys ends when it did before

#### Scenario: A screen that was locked after the approval

- **WHEN** a login was given, the screen of M is locked, and an asking for the same origin is started within the minutes
- **THEN** it gives the held login

### Requirement: `vault key lock` takes the held logins away

`vault key lock` SHALL end the holding of each login. It SHALL withdraw no asking: a login that is given after the lock is held from then on.

#### Scenario: A lock

- **WHEN** a login was given, `vault key lock` is run, and the person presses the icon
- **THEN** the press adds an approval

#### Scenario: A lock while an asking waits

- **WHEN** an asking waits for its approval, `vault key lock` is run, the person presses `승인`, and presses the icon again 10 minutes later
- **THEN** both presses filled the form, and the server got one `POST /api/approvals`

### Requirement: A held login opens no key

A held login SHALL count as no open key: a run, `vault key stand` and `vault key state` SHALL give, use and say nothing of it. The process SHALL go on while it holds a login, also when no key is open and no run goes on.

#### Scenario: A run and the state beside a held login

- **WHEN** a login is held and no key is open, and `vault key state`, a run of a key and `vault key stand` with a key are started, each in a case of its own
- **THEN** the first says that the keys are closed and ends with 3, the second adds an approval, the third asks for a presence, and the output of none names the origin or the user name of the login

#### Scenario: A key whose minutes end before those of a login

- **WHEN** the settings file holds `keyMinutes: 5`, a run got its approval and ended, a login was given, and the person presses the icon 10 minutes after both
- **THEN** the form is filled, and no device was asked

### Requirement: A held login does not stand in the way of the keys

A run that asks at the Mac, `vault key stand` and `vault-key hold` SHALL treat a process that holds a login and no key as one that holds a key which another device gave and no other.

#### Scenario: A run that asks at the Mac

- **WHEN** a login is held and no key is open, M loses its network, a run is started, the person gives their presence, and then presses the icon
- **THEN** the command of the run is started, and the form is filled without a device

#### Scenario: A standing address

- **WHEN** a login is held and no key is open, `vault key stand` is started with a key, the person gives their presence, and then presses the icon
- **THEN** the address serves, and the form is filled without a device

#### Scenario: `vault-key hold`

- **WHEN** a login is held and no key is open, and `vault-key hold` is started with the key of the vault
- **THEN** the keys are open, and a press of the icon adds an approval

### Requirement: An asking that ended says why

An asking that ends without a login SHALL give this `error` and this `message`, and for `failed` write the fault to its standard error:

| The asking ended because | `error` | `message` |
| --- | --- | --- |
| the Mac holds no connection, or the server does not recognize the asking device at `POST /api/approvals` | `not-connected` | `이 Mac의 명령 연결이 끊겼어요. 금고를 잠금 해제해 채워 주세요` |
| a run would ask at the Mac because it cannot ask its server | `server-not-reached` | `승인을 청할 서버에 연결하지 못했어요. 금고를 잠금 해제해 채워 주세요` |
| the person refused | `device-refused` | `승인이 거절됐어요` |
| the approval ended without an answer | `device-did-not-answer` | `10분 안에 승인을 받지 못했어요. 확장을 열어 둔 뒤 다시 눌러 주세요` |
| the answer holds `notGiven` with `no-login` | `device-cannot-give` | `답한 기기의 금고에 이 사이트의 계정이 없어요` |
| the answer was not taken | `answer-not-opened` | `받은 승인을 열 수 없어요. 다시 눌러 승인을 청해 주세요` |
| the server answered `POST /api/approvals` with 429 | `device-not-asked` | `승인은 한 시간에 30번까지, 거절된 뒤에는 10분이 지나야 청할 수 있어요` |
| it waited for the lock for 10 minutes | `device-not-asked` | `이 Mac의 다른 요청이 아직 승인을 기다리고 있어요. 그 요청이 끝난 뒤 다시 눌러 주세요` |
| the server does not recognize the asking device while the asking waits | `connection-ended` | `이 Mac의 명령 연결이 끊겼어요. 다시 연결하려면 확장의 회사 계정 페이지를 열어 주세요` |
| the screen of the Mac is locked | `screen-locked` | `이 Mac의 화면이 잠겨 있어 다른 기기에 승인을 청하지 못했어요. 화면 잠금을 풀고 다시 눌러 주세요` |
| `loginMinutes` is out of range | `minutes-out-of-range` | `설정 파일의 loginMinutes에 1에서 480 사이의 정수를 적어 주세요: <the path of the settings file>` |
| a process from before this spec holds an open key, serves a run or goes on | `older-process` | `업데이트하기 전의 vault-key가 아직 키를 열어 두고 있어요. 터미널에서 vault key lock을 실행해 키를 닫은 뒤 다시 눌러 주세요` |
| the record file could not be written | `not-recorded` | `기록 파일에 쓰지 못해 계정을 받지 않았어요: <the path of the record file>` |
| any other fault | `failed` | `계정을 받지 못했어요. 다시 눌러 주세요` |

#### Scenario: Each reason

- **WHEN** askings end, one after another, for each reason of the table but the last
- **THEN** the last line of each holds the `error` and the `message` of its row

#### Scenario: Another fault

- **WHEN** the settings file of M holds no JSON, and `vault-key login ask` gets a page
- **THEN** the last line holds `failed` and its message, the standard error names the settings file, and the server got no request
