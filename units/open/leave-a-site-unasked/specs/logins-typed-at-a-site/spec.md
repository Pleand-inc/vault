## MODIFIED Requirements

### Requirement: The question says whose login it is and what a press does

The question to keep a login SHALL say `이 로그인을 금고에 저장할까요?` with the user name and the host of the page of the sign-in, and SHALL have the buttons `이 사이트는 묻지 않기`, `닫기` and `저장`. The question to change one SHALL say `금고에 있는 비밀번호를 이 비밀번호로 바꿀까요?` with the name and the user name of that login, and SHALL have the buttons `닫기` and `바꾸기` alone. It SHALL stand at the top right of the window and SHALL show no password.

#### Scenario: The two questions

- **WHEN** a person signs in as `lee` at `login.example.co.kr`, which leads to a page of `www.example.co.kr`, and in another run as `kim` with a new password, where the vault holds `kim` under the name `쇼핑몰`
- **THEN** the first question says its sentence, `lee` and `login.example.co.kr` with `이 사이트는 묻지 않기`, `닫기` and `저장`, the second one says its sentence, `쇼핑몰` and `kim` with `닫기` and `바꾸기`, each stands at the top right, and neither holds the password

#### Scenario: A question that takes the place of another one

- **WHEN** the page asks to keep `kim` with `two`, another device writes `kim` with `one`, and the person presses `저장`; and in another run the page asks to change `kim` from `one` to `two`, another device deletes that login, and the person presses `바꾸기`
- **THEN** the question whether to change the password of the login of `kim` has the buttons `닫기` and `바꾸기` alone; and the question whether to keep the login has `이 사이트는 묻지 않기`, `닫기` and `저장`

### Requirement: A write that fails can be pressed again

When the write fails, the question SHALL say `저장하지 못했어요. 다시 눌러 주세요` and SHALL keep its buttons.

#### Scenario: A host that does not answer

- **WHEN** the host ends before the press on `저장`, and in another run before one on `바꾸기`, and is there again before a second press
- **THEN** the page says after the first press that it was not saved and has the buttons that it had before, and the second press writes

## ADDED Requirements

### Requirement: `이 사이트는 묻지 않기` ends the questions to keep a login of the site

A press on `이 사이트는 묻지 않기` SHALL write nothing into the vault. From then on the extension SHALL not ask in this browser whether to keep a login of that site, whatever its user name, also after the browser was closed. It SHALL still ask there whether to change the password of a login that the vault holds.

#### Scenario: The next sign-ins

- **WHEN** the person presses `이 사이트는 묻지 않기` at the question for `kim` at `login.example.co.kr`, then signs in at `www.example.co.kr` as `kim`, as `lee` and without a user name, and, after the browser was closed and opened and the vault opened again, as `park`
- **THEN** the file is as before, no page shows a question, and the session storage holds none of the passwords of the later sign-ins at any moment

#### Scenario: A sign-in before the press

- **WHEN** the person signs in as `lee` in another tab of the same site, and presses `이 사이트는 묻지 않기` at the question for `kim` before the page of that tab asks
- **THEN** that tab shows no question

#### Scenario: Another site

- **WHEN** the person pressed `이 사이트는 묻지 않기` at `login.example.co.kr`, and signs in at `other.co.kr`
- **THEN** the question whether to keep the login is shown

#### Scenario: A login of the site that the vault holds

- **WHEN** the vault holds `kim` with `one` for the site, the person pressed `이 사이트는 묻지 않기` at the question for `lee` there, and signs in as `kim` with `two`; and in another run another device deletes the login of `kim` before the person presses `바꾸기`
- **THEN** the question is whether to change the password of the login of `kim`; and after the press on `바꾸기` the question is gone, no other one comes, and the file is as the other device left it

### Requirement: The press says where it is taken back

After the press the question SHALL say `이제 이 사이트에서는 묻지 않아요. 설정에서 바꿀 수 있어요` without a button, and go after four seconds.

#### Scenario: The last words

- **WHEN** the person presses `이 사이트는 묻지 않기`
- **THEN** the page says the sentence and has no button of the question, still says it three seconds later, and shows nothing of it four and a half seconds after the press

### Requirement: The press ends each question to keep a login of that site

The press SHALL end the question to keep a login of the same site in each other tab, and no other question.

#### Scenario: Four tabs

- **WHEN** one tab asks to keep `kim` at `login.example.co.kr`, a second one to keep `lee` at `www.example.co.kr`, a third one to change the password of `park` there, and a fourth one to keep `kim` at `other.co.kr`, and the person presses `이 사이트는 묻지 않기` in the first one
- **THEN** the question of the second tab is gone and its typed password is in no storage, and the third and the fourth tab show their questions as before

### Requirement: The sites that are not asked about stand sealed in this browser

The extension SHALL keep these sites in its local storage, sealed under the key of the vault, and SHALL hand them to no server, to no other device and to no page.

#### Scenario: What the storages show

- **WHEN** the person presses `이 사이트는 묻지 않기` at `login.example.co.kr`
- **THEN** the local storage of the extension is the one that changed for it, no storage of the extension holds `example.co.kr` in clear text, neither a request to a server nor a message to the program of the vault came from the press, and no message to a page names the site

#### Scenario: Another vault

- **WHEN** the person pressed `이 사이트는 묻지 않기`, another vault takes the place of the present one and is opened, and the person signs in at the site
- **THEN** the question whether to keep the login is shown
