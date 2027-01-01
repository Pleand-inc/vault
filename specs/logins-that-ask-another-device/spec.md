# logins-that-ask-another-device

## Purpose

States how the icon that the extension puts into the field of a sign-in form asks, while the vault is locked, another device of the person for the login of that site: when it asks, what it shows, what the host and the `vault` that it starts for an asking hand each other, what bytes the question has, which answer is taken, how long the login is held, and when the form is filled.

A connected Mac, its asking device, the connection of the commands and the requests that begin with `asking-device-` are those of the spec `connection-of-the-commands`. An approval, the card of one, and how a person gives or refuses one are those of the spec `approvals-in-the-extension`. The host, a request, an answer and an event are those of the spec `host-of-the-extension`. The process that holds the keys, the helper, the settings file and the record file are those of the spec `keys-for-commands`, and a run that asks a device is one of the spec `runs-that-ask-another-device`.

The icon is the button that the extension puts into the user name field and the password field of a sign-in form. The box is an element of the extension that stands below the field whose icon was pressed, and at the upper right of the page where that field is gone. An origin is the scheme and the host of an address, with its port when it is not the default one, as a browser writes them. An asking is what follows a press of the icon until the login came, the asking ended with a reason, or it was withdrawn. A login fits an origin when its address has the same scheme and port, and the host of the origin is the host of the address or lies under it. A held login is one that the process holds because a device gave it.

In the scenarios M is a connected Mac, A its asking device, and D2 a connected device of the same person, whose vault is open. The vault of the extension on M is locked, and a tab of its Chrome shows the sign-in form of `https://shop.example.com`. The vault of D2 holds one login that fits that origin, with a user name and a password. No process holds the keys of M open, no login is held on M, and the settings file of M holds no `loginMinutes`. All of this holds unless a scenario says otherwise.

## Requirements

### Requirement: The icon of a locked vault offers a login of another device on a Mac with connected commands

While the vault is locked and the host answers `asking-device-status` for the first account or for a further one with `installed` true and a `device`, the icon SHALL have the title and the label `vault: 눌러서 다른 기기의 계정으로 채우기`. For other answers of the host, and for none, it SHALL have the title and the label `vault: 눌러서 잠금 해제`, and a press SHALL open the popup and ask no device.

#### Scenario: A connected Mac

- **WHEN** the page is opened on M
- **THEN** the title and the label of the icon are `vault: 눌러서 다른 기기의 계정으로 채우기`

#### Scenario: A computer without connected commands

- **WHEN** the vault is locked, the host answers `installed` false, in a second run `device` null, and in a third nothing, and the person presses the icon
- **THEN** each time the title and the label of the icon were `vault: 눌러서 잠금 해제`, the popup is open, and the host got no `login-ask`

#### Scenario: An open vault

- **WHEN** the vault of the extension on M is open and holds a login that fits the page, and the person presses the icon
- **THEN** the icon had the title `vault: 눌러서 채우기`, the form is filled from that vault, and the host got no `login-ask`

#### Scenario: A Mac that is connected to a further account alone

- **WHEN** the vault is locked, the host answers for the first account and for one further account with `device` null and for another further one with a `device`, and the person presses the icon
- **THEN** the title and the label of the icon were `vault: 눌러서 다른 기기의 계정으로 채우기`, and the host got one `login-ask`

#### Scenario: Further accounts without connected commands

- **WHEN** the vault is locked, the host answers for the first account and for each further one with `device` null, and in another run does not know the message for the list of further files
- **THEN** each time the title and the label of the icon are `vault: 눌러서 잠금 해제`

### Requirement: A press of the icon asks for the login of its page

When a person presses the icon that offers a login of another device, the extension SHALL open a port of its own to the host and send `login-ask` with `page`, the origin of the address that Chrome gives for the page of the icon. It SHALL take no origin from a message, and SHALL send no request to a server. A press that a script made SHALL ask nothing.

#### Scenario: A press

- **WHEN** the tab shows `https://shop.example.com/login?next=/orders`, and the person presses the icon
- **THEN** the host gets one `login-ask` whose `page` is `https://shop.example.com`, and the server gets no request from the extension

#### Scenario: A message that names another origin

- **WHEN** the message with which the page of the icon asks holds the `page` `https://bank.example.com`
- **THEN** the host gets a `login-ask` whose `page` is `https://shop.example.com`

#### Scenario: A press that a script made

- **WHEN** a script of the page calls `click()` on the element of the icon
- **THEN** the host gets no `login-ask`

#### Scenario: A port for each asking

- **WHEN** the person presses the icon in two tabs, and then `취소` in the first
- **THEN** each press opened a port of its own, the port of the first is disconnected, and the asking of the second goes on

### Requirement: The box says what an asking waits for

From the press until the asking ends, but for the time in which a page loads in the tab, the box SHALL stand with one of these texts and the button `취소`, and a screen reader SHALL be told each text as it changes:

| While | Text |
| --- | --- |
| no event came yet | `계정을 가져오고 있어요` |
| the last event was `login-waits-for-its-turn` | `이 Mac의 다른 요청이 승인을 기다리고 있어요. 그 요청이 끝나면 이어서 청할게요` |
| the last event was `login-waits-for-an-approval` | `승인을 기다리고 있어요. 금고가 열린 기기에서 10분 안에 승인해 주세요` |

#### Scenario: The texts of one asking

- **WHEN** a run on M waits for its approval, the person presses the icon, the host sends nothing for 2 seconds and then that the asking waits for its turn, and the person gives the approval of the run on D2
- **THEN** the box shows the three texts one after another in the order of the table, each with `취소`

#### Scenario: A screen reader

- **WHEN** the text of the box changes while an asking waits
- **THEN** the element of the text has the role `status`, and the focus stays where it was

### Requirement: The box is worked with the keyboard

When the icon was pressed with the keyboard, the focus SHALL go to the button of the box, and SHALL go back to the field when the box goes away. When `닫기` takes the place of `취소` while the focus is on `취소`, the focus SHALL be on `닫기`. When the icon was pressed with a pointer, the box SHALL take no focus.

#### Scenario: The keyboard

- **WHEN** the person presses the icon with the space key, and then `취소` with the return key
- **THEN** the focus was on `취소` after the first press, and is in the field after the second

#### Scenario: An asking that ends while the focus is on `취소`

- **WHEN** the person presses the icon with the space key, `거절` is pressed on D2, and the person presses the return key on M
- **THEN** the focus was on `닫기` after `거절`, and after the return key the box is gone and the focus is in the field

#### Scenario: A pointer

- **WHEN** the focus is in the field, and the person presses the icon with a pointer
- **THEN** the focus stays in the field

### Requirement: A tab has one asking at a time

A press of an icon in a tab whose asking goes on SHALL start no further asking.

#### Scenario: A second press

- **WHEN** an asking waits for its approval, and the person presses the icon of the user name field and then that of the password field of the same page
- **THEN** the host gets no further `login-ask`, and the box stands with its text

#### Scenario: Two tabs

- **WHEN** an asking of one tab waits for its approval, and the person presses the icon in a tab of `https://mail.example.com`
- **THEN** a second asking goes on beside the first, and its box says that another request waits

### Requirement: `취소` withdraws an asking

On a press of `취소` the extension SHALL disconnect the port of the asking, and the box SHALL go away. The form SHALL not be filled.

#### Scenario: A person who does not want to wait

- **WHEN** an asking waits for its approval, and the person presses `취소`
- **THEN** the box is gone, the approval waits no longer within 5 seconds, and the fields hold what they held before

### Requirement: The login that came fills the form of the tab that asked

When the host answers `login-ask` with a login, the extension SHALL fill the form of the page with it as it fills one from an open vault, the box SHALL go away, and the vault SHALL stay locked.

#### Scenario: `승인`

- **WHEN** the person presses the icon, and then `승인` on D2
- **THEN** the two fields hold the user name and the password of the login of D2, the box is gone, and the vault of the extension on M is locked

#### Scenario: A person who answers late

- **WHEN** the person presses `승인` on D2 9 minutes after the press of the icon, and no other part of the extension was used in between
- **THEN** the form is filled

#### Scenario: A form of two pages

- **WHEN** the first page of a sign-in holds the user name field alone, it is filled after `승인`, the second page of the same origin holds the password field, and the person presses the icon there
- **THEN** the password field is filled, and the person of D2 saw one card

#### Scenario: A login without a user name

- **WHEN** the answer to `login-ask` holds a `username` that is null, and the page holds both fields
- **THEN** the password field is filled, and the user name field holds what it held before

### Requirement: A login fills a page of the asked origin alone

The code that fills SHALL compare the origin of the page that it runs in with the origin that was asked, and fill nothing on a page of another one.

#### Scenario: A page that changed at the fill

- **WHEN** the login came for `https://shop.example.com`, and the tab shows `https://shop.example.com:8443`, `https://www.shop.example.com` or `https://other.example.com` when the code that fills runs
- **THEN** no field is filled, and the extension holds the login no longer

### Requirement: An asking goes on over the pages of its origin

An asking SHALL belong to its tab. When the page is loaded again or another page of the asked origin is opened in the tab, and that page holds a sign-in form when it has loaded, the asking SHALL go on. The box SHALL then stand on that page, and the login SHALL fill it.

#### Scenario: A page that is loaded again

- **WHEN** an asking waits for its approval, the person loads the page again, and `승인` is pressed on D2 after it
- **THEN** the box stood on the new page with the text of an asking that waits for an approval, its form is filled, and the server got one `POST /api/approvals`

#### Scenario: Another page of the origin

- **WHEN** an asking waits for its approval, the tab opens `https://shop.example.com/member/login`, which holds a sign-in form, and `승인` is pressed on D2 after it
- **THEN** the box stood on that page with the text of an asking that waits for an approval, its form is filled, and the server got one `POST /api/approvals`

### Requirement: An asking ends with the page that it is for

When the tab of an asking is closed, shows a page of another origin or one whose address Chrome does not give, or has loaded a page of the asked origin that holds no sign-in form, the extension SHALL disconnect the port of the asking. A page that the tab shows again as it stood SHALL show a box only for an asking that still goes on.

#### Scenario: A tab that left

- **WHEN** an asking waits for its approval, a run on M waits for its turn, and the tab is closed, in a second run opens `https://other.example.com`, and in a third `chrome://settings`
- **THEN** each time the approval waits no longer within 5 seconds, no form is filled, and the run adds its approval

#### Scenario: A page of the origin without a sign-in form

- **WHEN** an asking waits for its approval, a run on M waits for its turn, and the tab opens `https://shop.example.com/orders`, which holds no sign-in form
- **THEN** the approval waits no longer within 5 seconds, the page shows no box, and the run adds its approval

#### Scenario: A page that is shown again

- **WHEN** an asking waits for its approval, and in another run the box says why it ended, the tab opens `https://other.example.com`, and the person goes back, so that Chrome shows the first page as it stood
- **THEN** each time the page shows no box, and no approval of A waits

### Requirement: An asking ends when the vault of its extension opens

When the vault of the extension opens while an asking goes on, the extension SHALL disconnect the port of the asking, and the box SHALL go away.

#### Scenario: A person who opens the vault after all

- **WHEN** an asking waits for its approval, and the person opens the vault of the extension on M
- **THEN** the approval waits no longer within 5 seconds, the box is gone, and a press of the icon fills from the vault of M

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

### Requirement: The popup opens where a run would ask at the Mac

When an asking ends with `not-connected`, `server-not-reached`, `unknown-type` or `bad-request`, or with `device-cannot-give` while the commands are not connected to the first account, the extension SHALL also open the popup, as at a press of the icon of a locked vault without connected commands. For every other end of an asking it SHALL not open it.

#### Scenario: A server that cannot be reached

- **WHEN** M has no network, and the person presses the icon
- **THEN** the popup of the locked vault opens, and the box shows `승인을 청할 서버에 연결하지 못했어요. 금고를 잠금 해제해 채워 주세요`

#### Scenario: The other ends that open it

- **WHEN** askings end with `not-connected`, `unknown-type` and `bad-request`
- **THEN** each time the popup of the locked vault opens, and the box shows the text of that end

#### Scenario: Every other end

- **WHEN** askings end for each reason of the requirement "An asking that ended says why" but `not-connected` and `server-not-reached`, and one because its host is ended by a signal
- **THEN** no popup opens on M

#### Scenario: A further account alone that has no login

- **WHEN** M is connected to a further account alone, and the asking ends with `device-cannot-give`
- **THEN** the popup of the locked vault opens, and the box shows `답한 기기의 금고에 이 사이트의 계정이 없어요`

### Requirement: The box says when the page has nothing to fill

When the login came and the page of the asked origin holds no field that it fills, the box SHALL show `이 페이지에 채울 입력창이 없어요. 로그인 화면에서 다시 눌러 주세요` and `닫기`.

#### Scenario: A form that went away

- **WHEN** an asking waits, the page takes its form away and shows a text alone, `승인` is pressed on D2, the page shows its form again, and the person presses the icon
- **THEN** the box showed that text and `닫기` after `승인`, and the form is filled after the press without a further card on D2

### Requirement: The extension does not reload itself while an asking goes on

While an asking goes on, the extension SHALL not reload itself for an installed update, and SHALL do so at the first check after no asking goes on.

#### Scenario: An update that was installed

- **WHEN** the installed manifest has another version than the loaded one, an asking waits, and the page of another tab asks for the state of its icon, once while the asking waits and once after it ended
- **THEN** the extension is not reloaded at the first and is reloaded at the second

### Requirement: The extension keeps no login that a device gave

The extension SHALL write the user name and the password of a login that a device gave into no storage and into no message to a page or to another part of the extension. It SHALL hand them to the code that fills alone, and hold them no longer than until that code ended.

#### Scenario: What is left after a fill

- **WHEN** a form was filled after `승인`, the code that fills ended, and each storage of the extension, each message that its background script sent and each value that the background script still holds are read
- **THEN** none holds the user name or the password of the login

### Requirement: The host hands on what an asking says

For `login-ask` with a `page` the host SHALL start its own file with `part login ask`, and hand it the page on its standard input. On Windows it SHALL start the `vault` in WSL with these words in the place of its own file, in the way that `connection-of-the-commands` gives for the acts on a connection. It SHALL send the event `login-waits-for-its-turn` or `login-waits-for-an-approval` when that process says so, and answer when it gave its last line: with `ok` true, `username` and `password`, or with `ok` false and the `error` and the `message` of that line. It SHALL answer `bad-request` when the `page` is missing or no text, and when the process ends with the status 2 and wrote no line to its standard output, as it does for a page that it refuses. When the process cannot be started, or ends in another way without a last line, it SHALL answer with the `error` `failed` and the `message` `계정을 받지 못했어요. 다시 눌러 주세요`.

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

#### Scenario: An asking on Windows

- **WHEN** the program that `vault\vault-in-wsl.json` names says that it waits for an approval and then gives a login, in another run ends with 2 and writes nothing, and in another the file is not there, and each time the host on Windows gets `login-ask` with the id 7 and the page `https://shop.example.com`
- **THEN** the program got the words of the file, `part login ask` and the page on its standard input, and the host gives the event and the login with the id 7 in the first run, `bad-request` in the second and the `error` `failed` in the third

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

### Requirement: A question of a login names its page and its minutes

The question of a login SHALL be sealed as that of a run is, and its plaintext SHALL be a JSON object with these fields and no other: `nonce` and `askedAt` as in the question of a run, `kind` with the text `login`, `page` with the origin of the asking, and `minutes`, for how long the login is held.

#### Scenario: The plaintext of a question

- **WHEN** an asking for `https://shop.example.com` waits, and its question is opened with the key of the questions of A
- **THEN** it holds these five fields alone, with a `nonce` and an `askedAt` of the form of a run, `login`, `https://shop.example.com` and 15

#### Scenario: Two askings

- **WHEN** an asking for one page is withdrawn and a second is started for the same page
- **THEN** the questions have different `nonce`s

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

### Requirement: Askings and runs of a Mac take turns

An asking SHALL hold the lock with which the runs of a Mac ask one after another, from before its `POST /api/approvals` until its approval waits no longer and its login is held. When it has waited for the lock for 10 minutes, it SHALL end with `device-not-asked` and send no request.

#### Scenario: A press beside a run

- **WHEN** a run of a key waits for its approval, the person presses the icon, and gives the approval of the run and then that of the login
- **THEN** the approval of the login was added after that of the run was given, the command of the run is started, and the form is filled

#### Scenario: A turn that does not come

- **WHEN** other requests hold the lock for longer than 10 minutes after an asking began to wait for it
- **THEN** the asking ended 10 minutes after it began to wait with `device-not-asked` and `이 Mac의 다른 요청이 아직 승인을 기다리고 있어요. 그 요청이 끝난 뒤 다시 눌러 주세요`, and sent no request

### Requirement: An asking looks at what is held before it asks

An asking SHALL look for a held login of its page before it waits for the lock and again when it got the lock, and add no approval when there is one. When it got the lock, it SHALL also look again whether the Mac is still connected.

#### Scenario: Two tabs of one site

- **WHEN** the person presses the icon in two tabs of `https://shop.example.com`, and `승인` on D2 once
- **THEN** the forms of both tabs are filled, and the server got one `POST /api/approvals`

#### Scenario: A held login beside a run that waits

- **WHEN** a login is held, a run waits for its approval, and the person presses the icon on a page of the origin of that login
- **THEN** the form is filled while the approval of the run still waits

#### Scenario: A connection that ended meanwhile

- **WHEN** a run waits for its approval, an asking waits for the lock, and the person ends A on D2
- **THEN** the asking ends with `not-connected` and sent no request

### Requirement: An asking takes a login that fits its page alone

An asking SHALL take an answer that opens and holds `login` alone, with `url`, `username` and `password` alone, when the login of that `url` fits the page. `url` SHALL be a text, `password` a text that is not empty, and `username` a text or null. Every other answer but `notGiven` with `no-login` SHALL end the asking with `answer-not-opened`, and nothing of it SHALL be held or given.

#### Scenario: A page under the host of the login

- **WHEN** an asking for `https://www.shop.example.com` gets a login with the `url` `https://shop.example.com/account`
- **THEN** the login is given

#### Scenario: A login of another site

- **WHEN** an asking for `https://shop.example.com` gets a login with the `url` `https://bank.example.com`, `https://www.shop.example.com`, `https://op.example.com`, `https://shop.example.com:8443`, `http://shop.example.com`, or a text that is no address
- **THEN** each time the asking ends with `answer-not-opened`, no login is held, and the next press adds an approval

#### Scenario: Answers of another form

- **WHEN** the answer opens and holds the keys of an answer to a run, a login without a `url`, without a `username` or without a `password`, one whose `url`, `username` or `password` is the number 7, one with an empty `password`, one with a further field `title`, a login and `notGiven`, `notGiven` with `other`, or no JSON object
- **THEN** each time the asking ends with `answer-not-opened`, and no login is held

#### Scenario: An answer that the server took from elsewhere

- **WHEN** the server gives an asking the answer of an earlier approval for the same page, or an answer with one byte changed
- **THEN** each time the asking ends with `answer-not-opened`, and no login is held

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

When an asking took a login, it SHALL hand it to the process that holds the keys, and start that process when there is none. The process SHALL hold it by the asked origin from that moment for the `minutes` of the question, counted on the clock of the day, so that those in which the Mac sleeps count. An asking for that origin SHALL give the held login without an approval, and SHALL not lengthen its minutes. Before the end of its minutes the login is taken away by `vault key lock`, by a `vault part hold` that opens the keys, and by the end of the connection through which it came, as the requirements on these say.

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

### Requirement: A held login serves the origin that was asked alone

The process SHALL give a held login for the origin with which it was asked, and for no other origin, also when the login fits it.

#### Scenario: Another origin

- **WHEN** a login was given for `https://www.shop.example.com`, and the person presses the icon on pages of `https://shop.example.com`, `https://pay.shop.example.com` and `https://www.shop.example.com:8443`
- **THEN** each of the three adds an approval

### Requirement: A Mac that is no longer connected gives no held login

An asking on a Mac that holds no connection SHALL end with `not-connected`, also when the process holds a login for its page. The process SHALL keep with a held login the asking device that asked for it, and SHALL give the login, whichever program asks for it, only while a connection that the Mac holds is that of this asking device. At the next request that it gets, the process SHALL drop a held login whose asking device the Mac no longer holds.

#### Scenario: A connection that was taken away

- **WHEN** a login is held, the page of the account has M forget its connection, and `vault part login ask` gets the page of that login
- **THEN** it ends with `not-connected`, and its output holds no user name

#### Scenario: A Mac that was connected again

- **WHEN** a login is held, the connection of M is taken away, another person connects the commands of M to their account within the minutes, and the icon is pressed on a page of the origin of that login
- **THEN** no field is filled from the held login, and an approval of the new asking device waits

#### Scenario: A program that asks the process itself after the end

- **WHEN** a login is held, the connection of M is taken away, a program other than `vault part login ask` asks the process for the login of that origin, and in another run whether the keys are open, the file of the connection is put back with the bytes that it had, and the program then asks for the login of that origin
- **THEN** each answer to a request for the login says that no login is held, and none holds the user name or the password

#### Scenario: The logins of two accounts

- **WHEN** M is connected to the first account and to a further one, each gave a login for a page of its own, the connection of the further one is taken away, and the icon is pressed on both pages
- **THEN** the page of the login of the first account is filled without an approval, and for the other one an approval of the first account waits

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

A run that asks at the Mac, `vault key stand` and `vault part hold` SHALL treat a process that holds a login and no key as one that holds a key which another device gave and no other.

#### Scenario: A run that asks at the Mac

- **WHEN** a login is held and no key is open, M loses its network, a run is started, the person gives their presence, and then presses the icon
- **THEN** the command of the run is started, and the form is filled without a device

#### Scenario: A standing address

- **WHEN** a login is held and no key is open, `vault key stand` is started with a key, the person gives their presence, and then presses the icon
- **THEN** the address serves, and the form is filled without a device

#### Scenario: `vault part hold`

- **WHEN** a login is held and no key is open, and `vault part hold` is started with the path of the vault file and the key of the vault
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

### Requirement: A login that cannot be recorded is not given

An asking SHALL open the record file for writing before it asks a device, and its line SHALL be written before the login is held or given. When either cannot be done, it SHALL end with `not-recorded`.

#### Scenario: A record file that cannot be opened

- **WHEN** a folder has the name of the record file, and the person presses the icon, once while no login is held and once while one is
- **THEN** each time the asking ends with `not-recorded`, the server got no request, and no field is filled

#### Scenario: A record file that can no longer be written

- **WHEN** the record file is made one that cannot be written while an asking waits, and the person presses `승인`
- **THEN** the asking ends with `not-recorded`, no field is filled, and no login is held

### Requirement: A given login goes to the form that asked and nowhere else

The user name and the password of a login that a device gave SHALL leave the processes that ask for it and that hold it in two places alone: in the last line of `vault part login ask`, and in the answer of the process that holds the keys to the request for the login that it holds for a page. They SHALL leave the host in the answer to `login-ask` alone. No other output, no file, no argument and no variable of a process of `vault`, the host among them, SHALL hold one of them.

#### Scenario: The output, the files and the arguments

- **WHEN** a login is given and filled, filled again while it is held, and in another run its answer does not fit the page, the host gets `asking-device-status` and the process each other request that it answers while the login is held, and these are read: the arguments and the variables of each process that was started, the standard error of `vault part login ask`, of the process that holds the keys and of the host, each file that they wrote, each line of `vault part login ask` before the last, each other answer of the process, and each event and each other answer of the host
- **THEN** none holds the user name, or a part of 8 characters or more of the password, of the bytes of the answer in base64url or of the key of the questions in base64, base64url or hexadecimal

### Requirement: An asking goes from one account of the Mac to the next

An asking SHALL ask the accounts to which the commands are connected one after another, each with its asking device at its server: the first account, and then the further ones in the order of their identifiers in hexadecimal. It SHALL ask the next one only after an answer that holds `notGiven` with `no-login`, and SHALL end with `device-cannot-give` when each of them gave that answer. For every other end of a question it SHALL ask no other account.

In the scenarios of this requirement and of those that follow it M is connected to a further account too, whose address is `name@home.example`, and D3 is a connected device of that account with an open vault.

#### Scenario: A login of the further account

- **WHEN** the two accounts are at two servers, the vault of D3 alone holds a login that fits the page, the person presses the icon, `이유 보내기` on D2 and then `승인` on D3
- **THEN** the form is filled, and each server got one approval, of the asking device of its account alone, that of the further account after the answer of D2

#### Scenario: Two further accounts

- **WHEN** M is connected to one more further account, whose identifier comes before that of the other, and the person presses the icon and, at each approval, `이유 보내기`
- **THEN** the approvals were added at the first account, at the one with the lower identifier and at the other, in that order

#### Scenario: A question that got no answer of a device

- **WHEN** the server of the first account cannot be reached, and in another run does not recognize its asking device, and the person presses the icon
- **THEN** the first asking ends with `server-not-reached` and the other with `not-connected`, and the server of the further account got no request

#### Scenario: A site that no account has

- **WHEN** neither vault holds a login that fits the page, and the person presses the icon and `이유 보내기` on D2 and on D3
- **THEN** the asking ends with `device-cannot-give` after the second answer

#### Scenario: A refusal

- **WHEN** the person presses the icon and then `거절` on D2
- **THEN** the asking ends with `device-refused`, and no approval of the further account was added

### Requirement: An asking asks first the account that gave a login for the origin the last time

By the newest line of a login in the record file with the origin and `device` as `by`, the asking SHALL ask the account of that line before the others: the further account that the line names, of two with that address the one with the lower identifier, and the first account when the line names none. When the commands are no longer connected to that further account, it SHALL ask as if there were no such line.

#### Scenario: The second time

- **WHEN** the further account gave a login for the origin, `vault key lock` is run, and the person presses the icon on a page of that origin again
- **THEN** an approval of the further account waits, and the server got none of the first account

#### Scenario: A login that was held

- **WHEN** the further account gave a login for the origin, it was given again while it was held, `vault key lock` is run, and the person presses the icon on a page of that origin again
- **THEN** an approval of the further account waits, and the server got none of the first account

#### Scenario: The account that gave it last

- **WHEN** the further account gave a login for the origin and later the first account did, `vault key lock` is run, and the person presses the icon, and in another run the further account alone gave one for another origin
- **THEN** each time an approval of the first account waits

#### Scenario: An account that is no longer connected

- **WHEN** the further account gave a login for the origin, M then forgot the connection of that account, and the person presses the icon
- **THEN** an approval of the first account waits

### Requirement: An asking keeps its turn from one account to the next

An asking SHALL keep its turn from its first question to an account to its last.

#### Scenario: A run between two questions

- **WHEN** an asking waits for the first account, a run of `first` is started, and the person presses `이유 보내기` on D2
- **THEN** the approval of the asking at the further account is added before that of the run

### Requirement: The line of a login names the further account that gave it

The line of the record file for a login that a device of a further account gave SHALL have the field `account` with the address of the person. Each other line of a login SHALL have no such field.

#### Scenario: A login of each account

- **WHEN** D2 gives a login for one page and D3 one for another, and the login of the second page is given again while it is held
- **THEN** the line of the second page with `device` holds the `account` `name@home.example`, and neither that of the first page nor that with `held` holds the field
