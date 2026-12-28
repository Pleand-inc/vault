## Purpose

States how the icon that the extension puts into the field of a sign-in form asks, while the vault is locked, another device of the person for the login of that site: when it asks, what it shows, what the host and the `vault` that it starts for an asking hand each other, what bytes the question has, which answer is taken, how long the login is held, and when the form is filled.

A connected Mac, its asking device, the connection of the commands and the requests that begin with `asking-device-` are those of the spec `connection-of-the-commands`. An approval, the card of one, and how a person gives or refuses one are those of the spec `approvals-in-the-extension`. The host, a request, an answer and an event are those of the spec `host-of-the-extension`. The process that holds the keys, the helper, the settings file and the record file are those of the spec `keys-for-commands`, and a run that asks a device is one of the spec `runs-that-ask-another-device`.

The icon is the button that the extension puts into the user name field and the password field of a sign-in form. The box is an element of the extension that stands below the field whose icon was pressed, and at the upper right of the page where that field is gone. An origin is the scheme and the host of an address, with its port when it is not the default one, as a browser writes them. An asking is what follows a press of the icon until the login came, the asking ended with a reason, or it was withdrawn. A login fits an origin when its address has the same scheme and port, and the host of the origin is the host of the address or lies under it. A held login is one that the process holds because a device gave it.

In the scenarios M is a connected Mac, A its asking device, and D2 a connected device of the same person, whose vault is open. The vault of the extension on M is locked, and a tab of its Chrome shows the sign-in form of `https://shop.example.com`. The vault of D2 holds one login that fits that origin, with a user name and a password. No process holds the keys of M open, no login is held on M, and the settings file of M holds no `loginMinutes`. All of this holds unless a scenario says otherwise.

## RENAMED Requirements

- FROM: `### Requirement: `vault-key login ask` asks for the login of one page`
- TO: `### Requirement: `vault part login ask` asks for the login of one page`

- FROM: `### Requirement: `vault-key login ask` takes an origin alone`
- TO: `### Requirement: `vault part login ask` takes an origin alone`

## MODIFIED Requirements

### Requirement: The box says why an asking ended

When the host answers `login-ask` with `ok` false, the box SHALL show the `message` of the answer and the button `닫기`, until the person presses it or the icon, or the tab leaves the page. For these it SHALL show this text in that place:

| The answer | Text |
| --- | --- |
| the `error` `unknown-type` or `bad-request` | `이 Mac에 설치된 vault가 이전 버전이에요. 새 버전을 설치하거나 금고를 잠금 해제해 주세요` |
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

### Requirement: The host hands on what an asking says

For `login-ask` with a `page` the host SHALL start its own file with `part login ask`, and hand it the page on its standard input. It SHALL send the event `login-waits-for-its-turn` or `login-waits-for-an-approval` when that process says so, and answer when it gave its last line: with `ok` true, `username` and `password`, or with `ok` false and the `error` and the `message` of that line. It SHALL answer `bad-request` when the `page` is missing or no text, and when the process ends with the status 2 and wrote no line to its standard output, as it does for a page that it refuses. When the process cannot be started, or ends in another way without a last line, it SHALL answer with the `error` `failed` and the `message` `계정을 받지 못했어요. 다시 눌러 주세요`.

#### Scenario: An asking that is given

- **WHEN** the host on M gets `login-ask` with the id 7 and the page `https://shop.example.com`, and the person presses `승인` on D2
- **THEN** it started its own file with `part login ask` and no further word, no argument and no variable of that process holds the page, and the question of the approval holds it
- **THEN** it sends the event `login-waits-for-an-approval`, and then an answer that holds the id 7, `ok` true, and the user name and the password of the login, and no other field

#### Scenario: An asking that waits for its turn

- **WHEN** a run on M waits for its approval, the host gets `login-ask`, and the person gives the approval of the run
- **THEN** the host sends the event `login-waits-for-its-turn` before the approval of the run is given, and `login-waits-for-an-approval` after it

#### Scenario: An asking that is refused

- **WHEN** the host gets `login-ask` with the id 7, and the person presses `거절` on D2
- **THEN** its answer holds the id 7, `ok` false, the `error` `device-refused` and the `message` `승인이 거절됐어요`

#### Scenario: Pages that are none

- **WHEN** the host gets `login-ask` without a `page`, with the `page` 7, and with `https://shop.example.com/login`
- **THEN** each is answered with `bad-request`, and the server gets no request

#### Scenario: A process that gives no last line

- **WHEN** the process of an asking is ended by SIGKILL, and in another run the file of `vault` was deleted after the host was started
- **THEN** each time the answer has the `error` `failed` and that `message`

### Requirement: An asking does not outlive the host that asked

When the input of the host ends while an asking goes on, the host SHALL end the standard input of the process that asks and end with 0 without waiting for it.

#### Scenario: A port that is disconnected

- **WHEN** an asking waits for its approval, and the input of the host ends, and in another run the server takes the `DELETE` of the asking and gives no answer to it
- **THEN** each time the host ended with 0 within 1 second, and the approval waits no longer within 5 seconds, and in the other run the process of the asking still went on when the host ended

#### Scenario: A host that is ended

- **WHEN** an asking waits for its approval, and the host is ended by SIGKILL
- **THEN** the approval waits no longer within 5 seconds

### Requirement: `vault part login ask` asks for the login of one page

`vault part login ask` SHALL read one line from its standard input, a JSON object with `page`, and write JSON objects to its standard output, one on a line: `{ "event" }` with the word of each event of the host when it begins to wait for its turn or for an approval, and one last line, which is `{ "ok": true, "username", "password" }` or `{ "ok": false, "error", "message" }`. `username` SHALL be null for a login without one. It SHALL end with 0 after a login and with 1 after an `error`.

#### Scenario: The lines of an asking

- **WHEN** `vault part login ask` gets the page `https://shop.example.com`, and the person presses `승인` on D2
- **THEN** its standard output holds two lines, the event `login-waits-for-an-approval` and the user name and the password of the login, its standard error is empty, and it ends with 0

#### Scenario: The lines of an asking that waits for its turn

- **WHEN** a run waits for its approval, `vault part login ask` gets a page, and the person gives the approval of the run and then that of the login
- **THEN** its standard output holds three lines, the event `login-waits-for-its-turn`, the event `login-waits-for-an-approval` and the last line

#### Scenario: The lines of an asking that is refused

- **WHEN** `vault part login ask` waits for its approval, and the person presses `거절` on D2
- **THEN** the last line holds `ok` false, `device-refused` and `승인이 거절됐어요`, and the command ends with 1

#### Scenario: The line of a login without a user name

- **WHEN** the answer of the device holds a login whose `username` is null
- **THEN** the last line holds `ok` true, null as `username` and the password

### Requirement: `vault part login ask` takes an origin alone

The `page` SHALL be an origin with the scheme `https`, or with `http` and the host `localhost`, `127.0.0.1` or `[::1]`. For anything else on its standard input, and for a word after `ask`, `vault part login ask` SHALL end with 2, write nothing to its standard output, send no request and leave no line in the record file.

#### Scenario: Lines that hold no origin

- **WHEN** `vault part login ask` gets an empty input, a line that is no JSON, no `page`, `https://shop.example.com/`, `https://shop.example.com:443`, `https://SHOP.example.com`, `https://person@shop.example.com`, `http://shop.example.com` and `chrome://settings`
- **THEN** each time it ends with 2, its standard output is empty, its standard error holds no `part`, the record file holds no further line, and the server got no request

#### Scenario: A page of a site

- **WHEN** `vault part login ask` gets `https://shop.example.com` and `https://shop.example.com:8443`
- **THEN** each time it adds an approval whose question holds that page

#### Scenario: A page of the own computer

- **WHEN** `vault part login ask` gets `http://localhost:3000`, `http://127.0.0.1:3000` and `http://[::1]:3000`
- **THEN** each time it adds an approval whose question holds that page

#### Scenario: A page as an argument

- **WHEN** `vault part login ask https://shop.example.com` is run
- **THEN** it ends with 2 and read nothing from its standard input, its standard output is empty, its standard error holds no `part`, the record file holds no further line, and the server got no request

### Requirement: `loginMinutes` of the settings file says for how long a login is held

`minutes` SHALL be the `loginMinutes` of the settings file as it stands when the approval is added, and 15 without it. When `loginMinutes` is no whole number from 1 to 480, the asking SHALL end with `minutes-out-of-range` before it sends a request.

#### Scenario: Minutes of the settings file

- **WHEN** the settings file holds `loginMinutes: 60`, and an asking adds its approval
- **THEN** its question holds the `minutes` 60

#### Scenario: Minutes that change while an asking waits for its turn

- **WHEN** the settings file holds `loginMinutes: 5`, a run waits for its approval, an asking waits for the lock, the settings file is given `loginMinutes: 60`, and the person then gives the approval of the run
- **THEN** the question of the asking holds the `minutes` 60

#### Scenario: Minutes that are out of range

- **WHEN** the settings file holds `loginMinutes` with 0, 481, 1.5 or `"60"`, and `vault part login ask` gets a page
- **THEN** each time the asking ends with `minutes-out-of-range`, and the server got no request

### Requirement: An asking of a login speaks to the server as a run does

What the spec `runs-that-ask-another-device` says of these SHALL hold for an asking of a login as for a run: the server that the requests go to, their signature and the time that they wait for an answer, a clock that is off, a first `POST /api/approvals` without an answer, an approval that was left, how often and how long the state is asked for, and the `DELETE` after a read answer.

#### Scenario: A server that takes the requests and does not answer

- **WHEN** the server takes each `POST /api/approvals` of an asking and answers none
- **THEN** it got two, whose questions have different `nonce`s, and the asking ends with `server-not-reached` 20 to 25 seconds after the first

#### Scenario: Requests of one asking

- **WHEN** an asking waits 60 seconds and is then given
- **THEN** the server of the connection got one `POST`, 28 to 31 `GET` in those 60 seconds and one `DELETE`, each with A in `vault-device` and a signature that holds under `signaturePublicKey` of A

#### Scenario: The server of the connection alone

- **WHEN** an asking is started with `HTTPS_PROXY`, `https_proxy`, `ALL_PROXY` and `all_proxy` set to a proxy of the test, the server answers each `GET` of it for 10 seconds with 307 and the address of a second server, then as before, and the person presses `승인`, and in another run the connection names a server whose certificate `SSL_CERT_FILE` and `SSL_CERT_DIR` alone name
- **THEN** the first asking gives the login, and neither the proxy nor the second server got a request, and in the other run the server got none

#### Scenario: An approval that waits for as long as it is asked for

- **WHEN** the server says of the approval of an asking at each `GET` that it still waits, also after 10 minutes
- **THEN** the asking sent one `GET` after the 10 minutes and none after that one, and ended with `device-did-not-answer`

#### Scenario: A clock that is off

- **WHEN** the clock of M is ten minutes ahead, and the person presses the icon and `승인`
- **THEN** the form is filled, and M is still a connected Mac

#### Scenario: An approval that was left

- **WHEN** `vault part login ask` is ended by SIGKILL while it waits, and the person presses the icon once more
- **THEN** the approval that was left was withdrawn, and the approval of the second asking waits

### Requirement: An asking that ended says why

An asking that ends without a login SHALL give this `error` and this `message`, and for `failed` write the fault to its standard error, on a line that names no program `vault-key`:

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
| a process from before this spec holds an open key, serves a run or goes on | `older-process` | `업데이트하기 전의 vault가 아직 키를 열어 두고 있어요. 터미널에서 vault key lock을 실행해 키를 닫은 뒤 다시 눌러 주세요` |
| the record file could not be written | `not-recorded` | `기록 파일에 쓰지 못해 계정을 받지 않았어요: <the path of the record file>` |
| any other fault | `failed` | `계정을 받지 못했어요. 다시 눌러 주세요` |

#### Scenario: Each reason

- **WHEN** askings end, one after another, for each reason of the table but the last
- **THEN** the last line of each holds the `error` and the `message` of its row

#### Scenario: Another fault

- **WHEN** the settings file of M holds no JSON, and `vault part login ask` gets a page
- **THEN** the last line holds `failed` and its message, the standard error is one line that names the settings file and holds no `vault-key` outside the path of that file, and the server got no request

### Requirement: An asking whose asking device ended takes the connection away

When the server does not recognize the asking device at a `POST /api/approvals` or a request for the state of an asking, in the sense of the spec `runs-that-ask-another-device`, the asking SHALL take the connection of the commands away.

#### Scenario: An end from the card

- **WHEN** an asking waits, and the person ends the connection of M from the card on D2
- **THEN** M is no connected Mac, and after the page is loaded again the icon has the title `vault: 눌러서 잠금 해제`

#### Scenario: An end before the press

- **WHEN** the person ended A on D2, and presses the icon on M
- **THEN** the asking ends with `not-connected`, and M is no connected Mac

### Requirement: A Mac whose screen is locked asks no device for a login

When the helper of `vault` ends with the status 5 at a use of a key of the connection before an asking took its answer, the asking SHALL send no further request, leave the connection as it is, and end with `screen-locked`.

#### Scenario: A press on a locked Mac

- **WHEN** the screen of M is locked, and a program that drives the browser presses the icon
- **THEN** the server got no request, the asking ended with `screen-locked`, and M is still a connected Mac

#### Scenario: A lock while the asking waits

- **WHEN** an asking waits for its approval, and the screen of M is locked
- **THEN** the asking ended with `screen-locked`, the server got no request of M after the lock, and M is still a connected Mac

#### Scenario: A lock before the answer is opened

- **WHEN** the person pressed `승인` on D2, and the screen of M is locked after the asking read the answer and before it opened it
- **THEN** the asking ended with `screen-locked`, the server got no request of M after the lock, no login is held, and M is still a connected Mac

### Requirement: An asking that nobody waits for is withdrawn

When the standard input of `vault part login ask` ends, or it gets SIGINT, SIGTERM or SIGHUP, before it gave its last line, it SHALL do at the server what a run does that is cut at that point, write no last line and end with 1 within 5 seconds.

#### Scenario: An asking that waits for its approval

- **WHEN** askings wait for their approvals, and the standard input of one ends and three others get one of the signals each
- **THEN** each sent one `DELETE` for its approval, wrote no last line, and ended with 1 within 5 seconds

#### Scenario: An asking that waits for the lock

- **WHEN** a run waits for its approval, an asking waits for the lock, and its standard input ends
- **THEN** it ended with 1 within 5 seconds and sent no request, and the approval of the run still waits

#### Scenario: An asking whose approval is not known yet

- **WHEN** the server added the approval of an asking and holds its answer to the `POST` back, and the standard input of the asking ends
- **THEN** it wrote no last line, ended with 1 within 5 seconds and sent no further request, and the approval waits until the next run or asking of M withdraws it

### Requirement: The process holds a given login for its minutes

When an asking took a login, it SHALL hand it to the process that holds the keys, and start that process when there is none. The process SHALL hold it by the asked origin from that moment for the `minutes` of the question, counted on the clock of the day, so that those in which the Mac sleeps count. An asking for that origin SHALL give the held login without an approval, and SHALL not lengthen its minutes. Before the end of its minutes the login is taken away by `vault key lock`, by a `vault-key-code part hold` that opens the keys, and by the end of the connection through which it came, as the requirements on these say.

#### Scenario: Presses within and after the minutes

- **WHEN** a login was given, and the person presses the icon on a page of the same origin 5, 14 and 16 minutes after it, and in another run on a page of `https://www.shop.example.com` 5 minutes after it
- **THEN** the first two fill the form and no device was asked, and the third and the one of the other run each add an approval

#### Scenario: Minutes that change while an asking waits

- **WHEN** the settings file holds `loginMinutes: 5` when an asking adds its approval and is given `loginMinutes: 60` before `승인`, and the person presses the icon 6 minutes after it
- **THEN** the press adds an approval

#### Scenario: A Mac that slept

- **WHEN** a login was given, M sleeps for 20 minutes, and the person presses the icon when it woke
- **THEN** the press adds an approval

#### Scenario: A process that holds keys

- **WHEN** a process holds the keys of M open by a presence, a run that it serves goes on, an asking gets its login, and the person presses the icon once more within the minutes
- **THEN** the form is filled each time, no device was asked at the second press, the run goes on, and the window of the keys ends when it did before

#### Scenario: `vault key lock`

- **WHEN** a login was given, `vault key lock` is run, and the person presses the icon 5 minutes after the login was given
- **THEN** the press adds an approval

#### Scenario: A screen that was locked after the approval

- **WHEN** a login was given, the screen of M is locked, and an asking for the same origin is started within the minutes
- **THEN** it gives the held login

### Requirement: A Mac that is no longer connected gives no held login

An asking on a Mac that holds no connection SHALL end with `not-connected`, also when the process holds a login for its page. The process SHALL keep with a held login the asking device that asked for it, and SHALL give the login, whichever program asks for it, only while the connection that the Mac holds is that of this asking device. At the next request that it gets, the process SHALL drop a held login whose asking device the Mac no longer holds.

#### Scenario: A connection that was taken away

- **WHEN** a login is held, the page of the account has M forget its connection, and `vault part login ask` gets the page of that login
- **THEN** it ends with `not-connected`, and its output holds no user name

#### Scenario: A Mac that was connected again

- **WHEN** a login is held, the connection of M is taken away, another person connects the commands of M to their account within the minutes, and the icon is pressed on a page of the origin of that login
- **THEN** no field is filled from the held login, and an approval of the new asking device waits

#### Scenario: A program that asks the process itself after the end

- **WHEN** a login is held, the connection of M is taken away, a program other than `vault part login ask` asks the process for the login of that origin, and in another run whether the keys are open, the file of the connection is put back with the bytes that it had, and the program then asks for the login of that origin
- **THEN** each answer to a request for the login says that no login is held, and none holds the user name or the password

### Requirement: A held login does not stand in the way of the keys

A run that asks at the Mac, `vault key stand` and `vault-key-code part hold` SHALL treat a process that holds a login and no key as one that holds a key which another device gave and no other.

#### Scenario: A run that asks at the Mac

- **WHEN** a login is held and no key is open, M loses its network, a run is started, the person gives their presence, and then presses the icon
- **THEN** the command of the run is started, and the form is filled without a device

#### Scenario: A standing address

- **WHEN** a login is held and no key is open, `vault key stand` is started with a key, the person gives their presence, and then presses the icon
- **THEN** the address serves, and the form is filled without a device

#### Scenario: `vault-key-code part hold`

- **WHEN** a login is held and no key is open, and `vault-key-code part hold` is started with the key of the vault
- **THEN** the keys are open, and a press of the icon adds an approval

### Requirement: An asking ends a process that takes no login only when nothing uses it

An asking that meets a process from before this spec SHALL end that process only when it holds no open key and serves no run. It SHALL do so before it adds an approval, and then go on as when no process holds the keys. When that process holds an open key or serves a run, and when it has not ended within 10 seconds, the asking SHALL end with `older-process`, add no approval, and leave the keys and the runs of that process as they are. An asking SHALL end no process that answers the eight requests of the spec `keys-for-commands`, whichever file started it.

#### Scenario: A process that nothing uses

- **WHEN** the person presses the icon while a process that answers six requests holds no open key and serves no run, and that process ends 8 seconds after the press, and in another case does not end
- **THEN** the first asking adds an approval after that process ended, and the second ends with `older-process` within 15 seconds and sent no request

#### Scenario: A process that is in use

- **WHEN** the person presses the icon while a process that answers six requests holds a key open that a presence opened, in a second case one that a device gave, and in a third holds no open key and serves a run that goes on after the window
- **THEN** each time the asking ends with `older-process` within 15 seconds and sent no request, the keys that were open are open, and the run goes on

#### Scenario: A process that another file started

- **WHEN** a process that answers the eight requests and that a file `vault-key` started holds a key open that a presence opened, and the person presses the icon and then `승인` on D2
- **THEN** the form is filled, that process goes on, and the key is open until its window ends

### Requirement: Each asking of a login leaves a line in the record file

`vault part login ask` SHALL append one line to the record file for each asking that read an origin, with the mode and the number of lines kept that the spec `keys-for-commands` gives. The process SHALL write the line of each held login that it gives, whichever program asked for it, before it answers, and an asking that got its login so SHALL write no further one. The line SHALL be one JSON object with these fields:

- `id` and `time`: as in the first line of a run.
- `act`: `login`.
- `page`: the origin.
- `by`: `device` when a device was asked and gave the login, `held` when a held login was given, and null when none was given.
- `refused`: null when a login was given, else the `error` of the asking, and `withdrawn` for one that nobody waited for.

#### Scenario: An asking and a fill from a held login

- **WHEN** a login is given for `https://shop.example.com` at 09:00:00 UTC on 2026-12-25, and the person presses the icon there again 5 minutes later
- **THEN** the record file holds two more lines with different `id`s, `login`, that origin and null for `refused`, the first with `2026-12-25T09:00:00Z` and `device`, the second with `2026-12-25T09:05:00Z` and `held`

#### Scenario: A program that asks the process itself

- **WHEN** a login is held for `https://shop.example.com`, and a program other than `vault part login ask` asks the process for the login of that origin, and in another run the record file cannot be written
- **THEN** in the first run the program gets the login, and the record file holds one more line, with `login`, that origin, `held` and null for `refused`, and in the other the answer holds neither the user name nor the password

#### Scenario: Askings that ended without a login

- **WHEN** askings end for each reason of the table of the `error`s but `not-recorded`, and one is withdrawn
- **THEN** the record file holds one line for each, with null for `by` and its word in `refused`

#### Scenario: A full record file that others can read

- **WHEN** the record file holds 10,000 lines and has the mode 0644, and an asking ends
- **THEN** it holds 10,000 lines, the last is the line of the asking, and it has the mode 0600

### Requirement: A given login goes to the form that asked and nowhere else

The user name and the password of a login that a device gave SHALL leave the processes that ask for it and that hold it in two places alone: in the last line of `vault part login ask`, and in the answer of the process that holds the keys to the request for the login that it holds for a page. They SHALL leave the host in the answer to `login-ask` alone. No other output, no file, no argument and no variable of a process of `vault`, the host among them, SHALL hold one of them.

#### Scenario: The output, the files and the arguments

- **WHEN** a login is given and filled, filled again while it is held, and in another run its answer does not fit the page, the host gets `asking-device-status` and the process each other request that it answers while the login is held, and these are read: the arguments and the variables of each process that was started, the standard error of `vault part login ask`, of the process that holds the keys and of the host, each file that they wrote, each line of `vault part login ask` before the last, each other answer of the process, and each event and each other answer of the host
- **THEN** none holds the user name, or a part of 8 characters or more of the password, of the bytes of the answer in base64url or of the key of the questions in base64, base64url or hexadecimal
