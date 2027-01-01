## MODIFIED Requirements

### Requirement: The box says what an asking waits for

From the press until the asking ends, but for the time in which a page loads in the tab, the box SHALL stand with one of these texts and the button `취소`, and a screen reader SHALL be told each text as it changes:

| While | Text |
| --- | --- |
| no event came yet | `계정을 가져오고 있어요` |
| the last event was `login-waits-for-its-turn` | `이 컴퓨터의 다른 요청이 승인을 기다리고 있어요. 그 요청이 끝나면 이어서 청할게요` |
| the last event was `login-waits-for-an-approval` | `승인을 기다리고 있어요. 금고가 열린 기기에서 10분 안에 승인해 주세요` |

#### Scenario: The texts of one asking

- **WHEN** a run on M waits for its approval, the person presses the icon, the host sends nothing for 2 seconds and then that the asking waits for its turn, and the person gives the approval of the run on D2
- **THEN** the box shows the three texts one after another in the order of the table, each with `취소`

#### Scenario: A screen reader

- **WHEN** the text of the box changes while an asking waits
- **THEN** the element of the text has the role `status`, and the focus stays where it was

### Requirement: The box says why an asking ended

When the host answers `login-ask` with `ok` false, the box SHALL show the `message` of the answer and the button `닫기`, until the person presses it or the icon, or the tab leaves the page. For these it SHALL show this text in that place:

| The answer | Text |
| --- | --- |
| the `error` `unknown-type` or `bad-request` | `이 컴퓨터에 설치된 vault가 이전 버전이에요. 새 버전을 설치하거나 금고를 잠금 해제해 주세요` |
| none, because the port was disconnected | `계정을 받지 못했어요. 다시 눌러 주세요` |

#### Scenario: A refusal

- **WHEN** an asking waits, and the person presses `거절` on D2
- **THEN** the box shows `승인이 거절됐어요` and `닫기` and no `취소`, and no field is filled

#### Scenario: A reason that nobody has read yet

- **WHEN** the box says why an asking ended, for 10 minutes nobody presses anything on the page, and the tab then goes to another sign-in form of `https://shop.example.com`
- **THEN** the box shows that text and `닫기` until the tab leaves the page, and the new page shows no box

#### Scenario: A press after the end

- **WHEN** the box says that nobody answered in 10 minutes, and the person presses the icon
- **THEN** the box shows the text of an asking that goes on, and the host gets one more `login-ask`

#### Scenario: `닫기`

- **WHEN** the box says why an asking ended, and the person presses `닫기`
- **THEN** the box is gone, and the host gets no `login-ask`

#### Scenario: Programs from before this requirement

- **WHEN** the host answers `login-ask` with `unknown-type`, and in another run with `bad-request`
- **THEN** each time the box shows the text of the first row

#### Scenario: A host that ended

- **WHEN** the host of an asking that waits is ended by a signal
- **THEN** the box shows the text of the second row

### Requirement: Askings and runs of a Mac take turns

An asking SHALL hold the lock with which the runs of a Mac ask one after another, from before its `POST /api/approvals` until its approval waits no longer and its login is held. When it has waited for the lock for 10 minutes, it SHALL end with `device-not-asked` and send no request.

#### Scenario: A press beside a run

- **WHEN** a run of a key waits for its approval, the person presses the icon, and gives the approval of the run and then that of the login
- **THEN** the approval of the login was added after that of the run was given, the command of the run is started, and the form is filled

#### Scenario: A turn that does not come

- **WHEN** other requests hold the lock for longer than 10 minutes after an asking began to wait for it
- **THEN** the asking ended 10 minutes after it began to wait with `device-not-asked` and `이 컴퓨터의 다른 요청이 아직 승인을 기다리고 있어요. 그 요청이 끝난 뒤 다시 눌러 주세요`, and sent no request

### Requirement: An asking that ended says why

An asking that ends without a login SHALL give this `error` and this `message`, and for `failed` write the fault to its standard error, on a line that names no program `vault-key`:

| The asking ended because | `error` | `message` |
| --- | --- | --- |
| the Mac holds no connection, or the server does not recognize the asking device at `POST /api/approvals` | `not-connected` | `이 컴퓨터의 명령 연결이 끊겼어요. 금고를 잠금 해제해 채워 주세요` |
| a run would ask at the Mac because it cannot ask its server | `server-not-reached` | `승인을 청할 서버에 연결하지 못했어요. 금고를 잠금 해제해 채워 주세요` |
| the person refused | `device-refused` | `승인이 거절됐어요` |
| the approval ended without an answer | `device-did-not-answer` | `10분 안에 승인을 받지 못했어요. 확장을 열어 둔 뒤 다시 눌러 주세요` |
| the answer holds `notGiven` with `no-login` | `device-cannot-give` | `답한 기기의 금고에 이 사이트의 계정이 없어요` |
| the answer was not taken | `answer-not-opened` | `받은 승인을 열 수 없어요. 다시 눌러 승인을 청해 주세요` |
| the server answered `POST /api/approvals` with 429 | `device-not-asked` | `승인은 한 시간에 30번까지, 거절된 뒤에는 10분이 지나야 청할 수 있어요` |
| it waited for the lock for 10 minutes | `device-not-asked` | `이 컴퓨터의 다른 요청이 아직 승인을 기다리고 있어요. 그 요청이 끝난 뒤 다시 눌러 주세요` |
| the server does not recognize the asking device while the asking waits | `connection-ended` | `이 컴퓨터의 명령 연결이 끊겼어요. 다시 연결하려면 확장의 회사 계정 페이지를 열어 주세요` |
| the screen of the Mac is locked | `screen-locked` | `이 컴퓨터의 화면이 잠겨 있어 다른 기기에 승인을 청하지 못했어요. 화면 잠금을 풀고 다시 눌러 주세요` |
| `loginMinutes` is out of range | `minutes-out-of-range` | `설정 파일의 loginMinutes에 1에서 480 사이의 정수를 적어 주세요: <the path of the settings file>` |
| a process from before this spec holds an open key, serves a run or goes on | `older-process` | `업데이트하기 전의 vault가 아직 키를 열어 두고 있어요. 터미널에서 vault key lock을 실행해 키를 닫은 뒤 다시 눌러 주세요` |
| the record file could not be written | `not-recorded` | `기록 파일에 쓰지 못해 계정을 받지 않았어요: <the path of the record file>` |
| any other fault | `failed` | `계정을 받지 못했어요. 다시 눌러 주세요` |

#### Scenario: Each reason

- **WHEN** askings end, one after another, for each reason of the table but the last
- **THEN** the last line of each holds the `error` and the `message` of its row

#### Scenario: Another fault

- **WHEN** the settings file of M holds no JSON, and `vault part login ask` gets a page
- **THEN** the last line holds `failed` and its message, the standard error is one line that names the settings file and holds no `vault-key` outside the path of that file, and the server got no request
