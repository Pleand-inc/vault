## Purpose

States how the extension learns that a Mac asks for the keys of a command or for a login for its Chrome, what it shows of what is asked, how a person answers it there, and how an answer is sealed.

An approval is one question of an asking device with its answer. It waits until it is given an answer with what was asked or with the reason why that is not given, is refused, or ends, and the server ends it 10 minutes after it was asked. The card of an approval is what the popup shows of it.

An approval of a run is one whose question asks for the keys of a command, and an approval of a login one whose question asks for one login for a page. The question of a run is the one that the spec `runs-that-ask-another-device` gives: its bytes, its form, and what a run does with an answer. The question of a login is sealed as that of a run is, and this spec gives its form. A login is an entry of a vault that is without the kind `key`.

An asking device, its seal, its description, the key of the questions and the list of the connected Macs are those of the spec `connection-of-the-commands`. The server is the one that `docs/requests-of-the-server.md` describes. The account and a connected device are those of the spec `account-of-a-device`, and a key and an asked key those of the spec `keys-for-commands`.

In the scenarios D1 and D2 are connected devices of one person, and A is an asking device of that person, whose description opens to `작업실 맥`. A asks for a key when an approval of A whose question names it is added on the server, and for a login for a page when one whose question names that page is. A question of a run gives 480 as `keyMinutes` and 15 as `askedMinutes`, and a question of a login 15 as `minutes`. The vault of D2 holds the keys `first` and `second`, which are not asked keys, and the asked key `records` of `production`. It holds the login `본점` with the address `https://shop.example` and the user name `main`, and for `https://mail.example` the logins `메일` with the user name `one` and `업무 메일` with `two`. None of them is of a company. A person presses a button or a login of a card more than 1 second after the card appeared and after its buttons or its logins changed. All of this holds unless a scenario says otherwise.

## ADDED Requirements

### Requirement: A question of a login names the page and the minutes

The device SHALL take a question as one of a login when its plaintext is a JSON object with these fields alone:

- `nonce`: 16 bytes in base64url.
- `askedAt`: the time of the question, in ISO 8601.
- `kind`: the text `login`.
- `page`: the origin of the page whose form is to be filled, with the scheme `https` or `http`, written as a browser writes an origin.
- `minutes`: for how long the asking Mac holds the login, a whole number from 1 to 1440.

#### Scenario: A question of a login sealed outside the extension

- **WHEN** a question with these five fields for `https://shop.example` is sealed by a computation outside the extension under the key of the questions of A, an approval of A with it is added on the server, and the popup of D2 is opened
- **THEN** the popup shows a card with `shop.example`

#### Scenario: The least and the most minutes

- **WHEN** A asks for a login for `https://shop.example` with 1 as `minutes`, and in another run with 1440
- **THEN** the card shows `1분 동안 다시 묻지 않고 채워요`, and in the other run `24시간 동안 다시 묻지 않고 채워요`

### Requirement: The popup shows which Mac asks for a login for which site

For each approval of a login that waits, the popup SHALL show a card above the list of the entries, with the name of the description of the asking device in `<name>의 Chrome이 로그인하려고 해요`, the site, `<length> 동안 다시 묻지 않고 채워요` with `minutes` told as at a key of a run, and the time of `askedAt` of the question, told from now. The site SHALL be the whole host of `page`, with its port where `page` has one, and with `http://` before it for a page of `http`. The card SHALL show every one of these as text.

#### Scenario: An approval of a login

- **WHEN** A asked for a login for `https://shop.example` 2 minutes ago, and the popup of D2 is opened
- **THEN** it shows `작업실 맥의 Chrome이 로그인하려고 해요`, `shop.example`, `15분 동안 다시 묻지 않고 채워요` and `2분 전`, each as text, with `승인`, `거절` and `명령 연결 끊기`

#### Scenario: Two approvals of a login

- **WHEN** A asks for a login for `https://shop.example`, another asking device, whose description opens to `집 맥`, asks for one for `https://mail.example`, and the popup of D2 is opened
- **THEN** it shows two cards, one with `작업실 맥` and `shop.example` and one with `집 맥` and `mail.example`

#### Scenario: Hours and minutes of a login

- **WHEN** A asks for a login for `https://shop.example` with 90 as `minutes`
- **THEN** the card shows `1시간 30분 동안 다시 묻지 않고 채워요`

#### Scenario: A login beside the keys of a run

- **WHEN** A asks for a login for `https://shop.example`, another asking device, whose description opens to `집 맥`, asks for `second`, and the popup of D2 is opened
- **THEN** it shows two cards, one with `작업실 맥` and `shop.example` and one with `집 맥` and `second`, both above the first entry of the list

#### Scenario: A page with a port and a page of `http`

- **WHEN** A asks for a login for `https://shop.example:8443`, and in another run for `http://localhost:3000`
- **THEN** the card shows `shop.example:8443`, and in the other run `http://localhost:3000`

#### Scenario: A host under that of the login

- **WHEN** the vault of D2 holds the login `팀` for `https://team.example`, and A asks for a login for `https://login.team.example`
- **THEN** the card shows `login.team.example` as the site, and lists `팀`

#### Scenario: A host whose letters look like those of another one

- **WHEN** A asks for a login for the page `https://xn--shp-ted.example`, which a browser may write with letters that look like `shop.example`
- **THEN** the card shows `xn--shp-ted.example`

#### Scenario: A name of a Mac that holds markup

- **WHEN** the description of an asking device that asks for a login opens to `<i>맥</i>`
- **THEN** the card shows it as it is written, and holds no such element

### Requirement: The card lists the logins of its device that fit the page

The card of an approval of a login SHALL list, in the order of the list of the popup, each login of the vault of the device that fits the page, and no other entry. A login fits when `채우기` would fill it into the page: its address has the scheme and the port of the page, and as its host the host of the page or one that the host of the page is under. A login without a password, such as one that holds a passkey alone, SHALL not fit, although `채우기` fills its user name. A page of `http` SHALL fit no login, unless its host is `localhost`, `127.0.0.1` or `[::1]`.

#### Scenario: Addresses that fit and addresses that do not

- **WHEN** the vault of D2 holds logins for `https://team.example`, `https://login.team.example`, `https://other.team.example`, `https://team.example:8443`, `http://team.example` and `https://am.example` and a key for `https://team.example`, and A asks for a login for `https://login.team.example`
- **THEN** the card lists the first two alone

#### Scenario: A page that imitates a site

- **WHEN** A asks for a login for `https://shop.example.other.example`, and in another run for `https://my-shop.example`
- **THEN** each time the card lists no login

#### Scenario: Pages of `http`

- **WHEN** the vault of D2 holds logins for `http://plain.example`, `http://localhost:3000`, `http://127.0.0.1:3000` and `http://[::1]:3000`, and A asks for a login for the first address, and in three further runs for each of the others
- **THEN** the card lists no login, and in each further run the login of the address that was asked for alone

#### Scenario: A login without a password

- **WHEN** the vault of D2 holds for `https://key.example` one login, which holds a passkey and no password, and in another run also the login `둘째` with a password, and A asks for a login for that page
- **THEN** the card lists no login and shows `이 기기의 금고에 이 사이트의 계정이 없어요`, and in the other run it lists `둘째` alone

#### Scenario: The order of the logins

- **WHEN** the logins `다 계정`, `가 계정` and `나 계정` for `https://order.example` were added to the vault of D2 in this order, and A asks for a login for that page
- **THEN** the card lists `가 계정`, `나 계정` and `다 계정` in this order, as the list of the popup does

### Requirement: The card shows each login by its name and its user name

At each login that the card lists, it SHALL show the title, or the site of its address where it has no title, and the user name, or `아이디 없음` where it has none. At a login of a company it SHALL show what the card of a run shows at a key of that company. Where these are the same at two or more of the logins, it SHALL show at each of those the site of its address too, and at no other login. It SHALL show every one of these as text. It SHALL show no password, and have no control that shows or copies one.

#### Scenario: Two logins of a site

- **WHEN** `업무 메일` in the vault of D2 is an entry of the company `보기 회사`, and A asks for a login for `https://mail.example`
- **THEN** the card lists `메일` with `one`, and below it `업무 메일` with `two` and `보기 회사`, holds neither password, and has no controls but the two logins, `승인`, `거절` and `명령 연결 끊기`

#### Scenario: Two logins that differ in their address alone

- **WHEN** the vault of D2 holds a login for `https://team.example` and one for `https://login.team.example`, both with the title `팀` and the user name `one`, and A asks for a login for `https://login.team.example`
- **THEN** the card lists both, one with `team.example` and one with `login.team.example`, each as text

#### Scenario: Logins that differ in more than their address

- **WHEN** the vault of D2 holds two logins with the title `팀` for `https://team.example`, one with the user name `one` and one with `two`, and for `https://login.team.example` a third with the title `팀` and the user name `one`, which is an entry of the company `보기 회사`, and A asks for a login for `https://login.team.example`
- **THEN** the card lists the three, and shows a site of an address at none of them

#### Scenario: A login of a company that the device knows no name of

- **WHEN** `본점` in the vault of D2 is an entry of a company that D2 knows no name of, and A asks for a login for `https://shop.example`
- **THEN** the card shows `알 수 없는 회사` at `본점`

#### Scenario: A login without a title and a user name

- **WHEN** the vault of D2 holds a login for `https://bare.example` without a title and without a user name, and A asks for a login for that page
- **THEN** the card lists `bare.example` with `아이디 없음`, both as text

#### Scenario: A login whose names hold markup

- **WHEN** the title of the one login for the page is `<img src=x>`, its user name `<b>one</b>` and the name of its company `<u>회사</u>`
- **THEN** the card shows the three as they are written, and holds no such element

### Requirement: A person picks one of several logins before `승인`

When the card lists more than one login, it SHALL show `채울 계정을 골라 주세요`, have none of them picked until the person picks one with a press or with the keyboard, and let `승인` be pressed only while one is picked. The login that the person picked last SHALL be the picked one, and no other beside it. A card with one login SHALL ask for no pick.

#### Scenario: A press before the pick and one after it

- **WHEN** A asks for a login for `https://mail.example`, and the person presses `승인`, then `업무 메일`, and then `승인`
- **THEN** the card showed `채울 계정을 골라 주세요` before the pick and after it, no request was sent for the first press, and the answer of the second holds the login `업무 메일`

#### Scenario: A second pick

- **WHEN** A asks for a login for `https://mail.example`, and the person presses `메일`, then `업무 메일`, and then `승인`
- **THEN** the card showed `업무 메일` alone as the picked one after the second pick, and the answer holds the login `업무 메일`

#### Scenario: A pick with the keyboard

- **WHEN** A asks for a login for `https://mail.example`, and the person reaches the logins with the Tab key, picks `메일` with the Space key, reaches `승인` with the Tab key and presses Enter
- **THEN** the answer holds the login `메일`

#### Scenario: One login

- **WHEN** A asks for a login for `https://shop.example`, and the person presses `승인`
- **THEN** the card did not show `채울 계정을 골라 주세요`, and the answer holds the login `본점`

### Requirement: A pick stays with its login

While the card lists the login that the person picked, that login SHALL stay the picked one, whatever else of the card changes. When the card lists it no longer, no login SHALL be picked.

#### Scenario: Another login that comes and the picked one that goes

- **WHEN** the person picked `메일` at a card for `https://mail.example`, a match then brings the login `고객 메일` for that page into the vault of D2, and a later match takes `메일` out of it
- **THEN** after the first match the card lists three logins with `메일` picked, and after the second it lists `고객 메일` and `업무 메일`, neither picked, and `승인` cannot be pressed

#### Scenario: Another login that goes and logins that change

- **WHEN** the vault of D2 also holds the login `고객 메일` for `https://mail.example`, `업무 메일` is an entry of a company that D2 knows no name of, the person picked `업무 메일`, and matches then, one after the other, take `고객 메일` out of the vault, give `메일` another title, give `업무 메일` another title and another user name, and bring the name of the company
- **THEN** after each match the card shows what the match brought, with the login that was `업무 메일` as the picked one and no other beside it

### Requirement: The pick stands still while `승인` is sent and once the server took an answer

From a press of `승인` at a card of several logins until the server answered it, the card SHALL show the login that was picked at the press as the picked one, and take no other pick. Once the server took an answer of such a card, no login of it SHALL take a pick, and after `승인` the card SHALL show the login that was given as the picked one.

#### Scenario: A match while the answer is sent

- **WHEN** the person picks `메일` and presses `승인`, the server answers 200 only 8 seconds later, and a match takes `메일` out of the vault of D2 in between
- **THEN** the card shows `메일` as the picked one all the time, and `승인했어요` after the answer

#### Scenario: Another pick after an answer that the server took

- **WHEN** the person picks `메일` and presses `승인`, the server answers 200, and the person presses `업무 메일`, and in another run the person picks nothing, presses `거절`, the server answers 200, and the person presses `업무 메일`
- **THEN** the card shows `승인했어요` with `메일` as the picked one, and in the other run `거절했어요` with no login picked

#### Scenario: Another pick after an answer that was lost

- **WHEN** the person picks `메일` and presses `승인`, the `PUT` gets no answer, and the person presses `업무 메일` and then `승인` again
- **THEN** the card shows `메일` as the picked one all the time, and the second `PUT` holds the bytes of the first

#### Scenario: Another pick after an answer that the server did not take

- **WHEN** the person picks `메일` and presses `승인`, the server answers 503, and the person picks `업무 메일` and presses `승인` again
- **THEN** the answer of the second `PUT` holds the login `업무 메일`

### Requirement: `승인` at an approval of a login gives one login

On a press of `승인` at an approval of a login the device SHALL take from its vault the login that is picked, or the only one that the card lists, and send one `PUT /api/approvals/<id>` with the answer that holds it. It SHALL give no other login and no key. It SHALL give a login of a company as one of the person. After the answer 200 the card SHALL show `승인했어요`.

#### Scenario: The picked login

- **WHEN** A asks for a login for `https://mail.example`, and the person picks `업무 메일` and presses `승인`
- **THEN** one `PUT /api/approvals/<id>` was sent, its answer holds the login `업무 메일` and nothing of `메일`, and the card shows `승인했어요`

#### Scenario: A page that was changed under its approval

- **WHEN** the popup shows the question for `https://shop.example`, the server then gives a question for `https://mail.example` under the same id, and the person presses `승인`
- **THEN** no answer holds a login for `https://mail.example`

#### Scenario: A login of a company

- **WHEN** `본점` in the vault of D2 is an entry of a company, A asks for a login for `https://shop.example`, and the person presses `승인`
- **THEN** the answer holds `본점`, and the card shows `승인했어요`

### Requirement: An answer with a login holds its address, its user name and its password

The plaintext of the answer of `승인` at an approval of a login SHALL be the JSON object `{"login": { … }}` with the fields `url`, `username` and `password` alone: the address of the entry as the vault holds it, its user name, which is null for a login without one, and its password. The password SHALL be the one that `채우기` in the list of the popup fills.

#### Scenario: The fields of a login

- **WHEN** `본점` holds a note, a passkey and the address `https://shop.example/admin`, and the person presses `승인` at an approval for `https://shop.example`
- **THEN** the answer opens to one object `login` with `https://shop.example/admin`, `main` and the password of `본점`, and holds neither its identifier, its title, its note, its times nor its passkey

#### Scenario: A login without a user name

- **WHEN** the person presses `승인` for a login without a user name
- **THEN** the answer holds null for `username`

#### Scenario: A login whose password is unsure

- **WHEN** a change of the password of `본점` was cut, so that `본점` holds its present password and the one that was being set, and the person presses `승인`
- **THEN** the answer holds the present password and not the other one

### Requirement: The card says that the vault of its device holds no login for the site

When no login of the vault of the device fits the page, the card SHALL show `이 기기의 금고에 이 사이트의 계정이 없어요`, and have the button `이유 보내기` in the place of `승인`.

#### Scenario: A site without a login

- **WHEN** A asks for a login for `https://absent.example`
- **THEN** the card on D2 shows `absent.example`, `이 기기의 금고에 이 사이트의 계정이 없어요`, `이유 보내기` and `거절`, and no `승인`

### Requirement: A device answers that it holds no login for the page

A press of `이유 보내기` at an approval of a login SHALL send one `PUT /api/approvals/<id>` with an answer whose plaintext is the JSON object `{"notGiven": "no-login"}`. After the answer 200 the card SHALL show `이유를 보냈어요`.

#### Scenario: The answer to a page that imitates a site

- **WHEN** A asks for a login for `https://shop.example.other.example`, and the person presses `이유 보내기` on D2
- **THEN** one `PUT /api/approvals/<id>` was sent, its answer opens to `notGiven` with `no-login` and to no further field, and the card shows `이유를 보냈어요`

## MODIFIED Requirements

### Requirement: The popup shows who asks for which key

For each approval of a run that waits, the popup SHALL show a card above the list of the entries, with the name of the description of the asking device in `<name>의 명령이 키를 쓰려고 해요`, the program, each key of the question with its environment, and the time of `askedAt` of the question, told from now. It SHALL show every one of these as text.

#### Scenario: An approval of two keys

- **WHEN** A asked for `first` and `second` for the program `claude` 2 minutes ago, and the popup of D2 is opened
- **THEN** it shows `작업실 맥의 명령이 키를 쓰려고 해요`, `claude`, `first`, `second` and `2분 전`, with `승인` and `거절`

#### Scenario: Two approvals above the entries

- **WHEN** A asks for `first`, another asking device, whose description opens to `집 맥`, asks for `second`, and the popup of D2 is opened
- **THEN** it shows two cards, one with `작업실 맥` and `first` and one with `집 맥` and `second`, both above the first entry of the list

#### Scenario: A key with an environment

- **WHEN** A asks for `records` of `production`
- **THEN** the popup shows `records` with `production`

#### Scenario: Names that hold markup

- **WHEN** the description of an asking device opens to `<i>맥</i>`, the program of its question is `<img src=x>` and the name of its key `<b>first</b>`
- **THEN** the popup shows the three as they are written, and holds no such element

#### Scenario: An environment that holds markup

- **WHEN** A asked 2 minutes ago for the key `first` of the environment `<u>production</u>`
- **THEN** the card shows the environment as it is written and `2분 전` as text, and holds no such element

### Requirement: The popup offers no answer to an asking device that is not confirmed

When the asking device of an approval is not in the list of `GET /api/asking-devices`, its seal does not hold, its description does not open, or the question does not open with its key of the questions to the form of a question, the popup SHALL show `확인할 수 없는 승인 요청이 있어요. 회사 계정 페이지에서 명령을 연결한 Mac을 확인해 주세요` in the place of the card, without a button to answer it, and nothing of the question. The form of a question is that of a run, without a field `kind`, or that of a login, without a field beside its five, and no other.

#### Scenario: Each fault of a question

- **WHEN** approvals for `first` for the program `claude` wait whose asking device is not in the list, whose asking device has a seal of another key, whose asking device has a description that is no ciphertext, whose question was sealed for another asking device, whose question opens to a text that is no JSON, and whose question gives 0 as `keyMinutes`
- **THEN** for each the popup shows the sentence, no button to answer it, and neither `claude` nor a key that is asked for

#### Scenario: Each fault of a question of a login

- **WHEN** approvals for a login wait whose question gives as `page` `https://shop.example/admin`, `https://SHOP.example`, `https://shop.example:443`, `ftp://shop.example` and nothing, as `minutes` 0, 1441, 1.5 and nothing, as `nonce` 15 bytes and nothing, and as `askedAt` a text that is no time and nothing
- **THEN** for each the popup shows the sentence, no button to answer it, and neither `shop.example` nor `본점`

#### Scenario: A question of a login with a further field

- **WHEN** an approval waits whose question has the five fields of a question of a login for `https://shop.example`, each as it is to be, and the field `note` with `급해요`
- **THEN** the popup shows the sentence, no button to answer it, and neither `shop.example`, `본점` nor `급해요`

#### Scenario: Each fault of a Mac that asks for a login

- **WHEN** approvals for a login for `https://shop.example`, asked 2 minutes ago, wait whose asking device is not in the list, whose asking device has a seal of another key, whose asking device has a description that is no ciphertext, and whose question was sealed for another asking device
- **THEN** for each the popup shows the sentence, no button to answer it, and neither `shop.example`, `본점`, `2분 전` nor `15분 동안 다시 묻지 않고 채워요`

#### Scenario: A question of another kind

- **WHEN** approvals wait whose question has each field of a question of a run for `first` and `kind` with `other`, each of these fields and `kind` with `login`, and each field of a question of a login but `kind` with `other`
- **THEN** for each the popup shows the sentence, no button to answer it, and neither `first` nor `shop.example`

### Requirement: `승인` gives the keys of the question from the vault of the device

On a press of `승인` at an approval of a run the device SHALL take each key of the question that the card showed from its vault, by its name and its environment, and send one `PUT /api/approvals/<id>` with the answer that holds them. It SHALL give no other key and no entry that is no key. It SHALL give a key of a company as one of the person, as `vault-key run` uses one by the requirement "The fill, `vault` and `vault-key` use an entry of a company as one of the person" of the spec `entries-of-a-company`. After the answer 200 the card SHALL show `승인했어요`.

#### Scenario: What an answer holds

- **WHEN** the vault of D2 holds `records` for `production` and for `staging` and a login with the title `records`, A asks for `first` and for `records` of `production`, and the person presses `승인`
- **THEN** the answer holds `first` and the key `records` of `production` and nothing else, and the card shows `승인했어요`

#### Scenario: A question that was changed under its id

- **WHEN** the popup shows the question of `first`, the server then gives a question of `second` under the same id, and the person presses `승인`
- **THEN** no answer holds `second`

#### Scenario: A key of a company

- **WHEN** `first` in the vault of D2 is an entry of a company, A asks for `first`, and the person presses `승인`
- **THEN** the answer holds `first` with its value, and the card shows `승인했어요`

#### Scenario: One request for two keys

- **WHEN** A asks for `first` and `second`, and the person presses `승인` once
- **THEN** D2 sent one `PUT /api/approvals/<id>` until the popup was closed 15 seconds later, and its answer holds both keys

### Requirement: The card and the answer pass over the old entry of a move

For what a card shows and for what an answer holds, the device SHALL pass over an entry of its vault that moved, in the cases in which `vault` does not list it and `vault-key` opens no key from it by the requirement "`vault` and `vault-key` pass over the old entry of a move" of the spec `entries-of-a-company`, and count the entry that it moved to alone.

#### Scenario: A key that moved before a match

- **WHEN** `first` in the vault of D2 is moved from the person to the company `보기 회사` with another value, and in another run from that company to the person, no match follows, A asks for `first`, and the person presses `승인`
- **THEN** each time the card had `승인` and no `이 기기의 금고에 first 키가 여러 개예요`, with `보기 회사` at `first` in the first run alone, and the answer holds `first` once, with the new value

#### Scenario: Two keys that name each other

- **WHEN** the vault of D2 holds two keys `first` of which the field `movedTo` of each names the other, and A asks for `first`
- **THEN** the card shows `이 기기의 금고에 first 키가 여러 개예요`

#### Scenario: A login that moved before a match

- **WHEN** `본점` in the vault of D2 is moved from the person to the company `보기 회사` with another password, and in another run from that company to the person, no match follows, A asks for a login for `https://shop.example`, and the person presses `승인`
- **THEN** each time the card listed `본점` once, without `채울 계정을 골라 주세요` and with `보기 회사` in the first run alone, and the answer holds the new password

#### Scenario: Two logins that name each other

- **WHEN** the vault of D2 holds two logins for `https://pair.example` of which the field `movedTo` of each names the other, and A asks for a login for that page
- **THEN** the card lists both

### Requirement: A press rests on the vault as it stands at the press

On a press of `승인` and of `이유 보내기` the device SHALL read its vault anew. When the card would by that vault show another thing at a key of the question, list other logins, or show another thing at a login than it did at the press, the device SHALL send nothing, draw the card as the vault now has it, and show at it `금고가 바뀌어서 아무것도 보내지 않았어요. 키를 확인하고 다시 눌러 주세요` for an approval of a run, and `금고가 바뀌어서 아무것도 보내지 않았어요. 계정을 확인하고 다시 눌러 주세요` for one of a login.

#### Scenario: A key that can no longer be given

- **WHEN** the card on D2 shows `승인` for `first`, a match then brings a second key `first` into the vault of D2, and in another run takes `first` out of it, and the person presses `승인` before the card was drawn again
- **THEN** each time no `PUT /api/approvals/<id>` was sent, and the card shows the sentence, `이유 보내기` in the place of `승인`, and that `first` is there more than once, and in the other run that it is not there

#### Scenario: A key that can be given by now

- **WHEN** the card on D2 shows `이유 보내기` because `absent` is missing, a match then brings `absent` into the vault of D2, and the person presses `이유 보내기` before the card was drawn again, and then `승인`
- **THEN** no `PUT /api/approvals/<id>` was sent for the first press, the card showed the sentence and `승인` after it, and the answer of the second press holds `absent`

#### Scenario: A value that changed

- **WHEN** the card on D2 shows `승인` for `first`, a match then brings another value of `first` into the vault of D2, and the person presses `승인`
- **THEN** the answer holds the new value

#### Scenario: What the card shows at a key changed

- **WHEN** the card on D2 shows `승인` for `first`, a match then makes `first` an asked key in the vault of D2, and in another run, in which `first` is an entry of a company that D2 knows no name of, brings the name `보기 회사` of that company, and the person presses `승인` before the card was drawn again
- **THEN** each time no `PUT /api/approvals/<id>` was sent, and the card shows the sentence and `승인`, with `쓸 때마다 묻는 키` and `15분 동안 열려요` at `first` in the first run, and `보기 회사` in the other

#### Scenario: Logins that changed under the card

- **WHEN** the card on D2 shows `승인` for `본점`, a match then brings a second login for `https://shop.example` into the vault of D2, in another run takes `본점` out of it, in a third gives `본점` the user name `other`, in a fourth gives it the title `지점`, and in a fifth, in which `본점` is an entry of a company that D2 knows no name of, brings the name `보기 회사` of that company, and the person presses `승인` before the card was drawn again
- **THEN** each time no `PUT /api/approvals/<id>` was sent, and the card shows the sentence for a login, with two logins of which none is picked in the first run, `이유 보내기` in the place of `승인` in the second, `other` at `본점` in the third, `지점` in the fourth, and `보기 회사` at `본점` in the fifth

#### Scenario: A login that can be given by now

- **WHEN** the card on D2 shows `이유 보내기` for `https://absent.example`, a match then brings a login for it into the vault of D2, and the person presses `이유 보내기` before the card was drawn again
- **THEN** no `PUT /api/approvals/<id>` was sent, and the card shows the sentence for a login, that login and `승인`

#### Scenario: A password that changed

- **WHEN** the card on D2 shows `승인` for `본점`, a match then brings another password of `본점` into the vault of D2, and the person presses `승인`
- **THEN** the answer holds the new password

### Requirement: An answer with keys holds what a run needs of each

The plaintext of the answer of `승인` at an approval of a run SHALL be the JSON object `{"keys": [ … ]}` with an object for each key of the question: `name`, which is the title of its entry in the vault, `environment`, `level`, which is `asked` for an asked key and `open` for another, and `kind`, `url`, `scheme`, `username` and `password` as the entry holds them. `environment` and `username` SHALL be null for a key without one.

#### Scenario: The fields of two keys

- **WHEN** the vault of D2 holds a key `store` with the scheme `sigv4` and a user name, and the person presses `승인` at an approval for `store` and for `records` of `production`
- **THEN** the answer opens to two objects, `store` with those eight fields, null for `environment`, `open` and the user name, and `records` with `production`, `asked` and null for `username`

#### Scenario: The values of a key

- **WHEN** the vault of D2 holds a key `store` with the address `https://store.example/v1`, the scheme `sigv4`, a user name and a password, and the person presses `승인` at an approval for `store`
- **THEN** the object `store` of the answer holds `key` as `kind`, `https://store.example/v1` as `url`, `sigv4` as `scheme`, and the password of the entry as `password`

### Requirement: A device answers which keys it cannot give

A press of `이유 보내기` at an approval of a run SHALL send one `PUT /api/approvals/<id>` with an answer whose plaintext is the JSON object `{"notGiven": [ … ]}`, with an object for each key of the question that the vault of the device cannot give, and for no other: `name`, `environment`, which is null for a key without one, and `reason`, which is `no-key` when the vault holds no such key and `two-keys` when it holds more than one. The answer SHALL hold no other field of an entry. After the answer 200 the card SHALL show `이유를 보냈어요`.

#### Scenario: Both reasons in one answer

- **WHEN** the vault of D2 holds two keys `second` without an environment, A asks for `first`, `second` and `records` of `staging`, and the person presses `이유 보내기`
- **THEN** one `PUT /api/approvals/<id>` was sent, its answer opens to `second` with null and `two-keys` and `records` with `staging` and `no-key`, each with these three fields alone, and holds nothing of `first`, and the card shows `이유를 보냈어요`

### Requirement: The card says before `이유 보내기` that it ends the request

`이유 보내기` SHALL end the approval for every device of the person. Before the press, a card with that button SHALL show `키가 하나씩 있는 다른 기기에서는 승인할 수 있어요. 이유를 보내면 이 요청은 끝나요` for an approval of a run, and `이 사이트의 계정이 있는 다른 기기에서는 승인할 수 있어요. 이유를 보내면 이 요청은 끝나요` for one of a login. A card with `승인` SHALL show neither.

#### Scenario: A key that another device holds

- **WHEN** the vault of D1 holds `third`, that of D2 does not, A asks for `third`, the popup of each is opened, and the person presses `이유 보내기` on D2
- **THEN** the card on D2 showed the sentence before the press and that on D1 did not, and the card on D1 shows `이미 끝난 요청이에요` within 7 seconds after it

#### Scenario: A login that another device holds

- **WHEN** the vault of D1 holds a login for `https://third.example`, that of D2 does not, A asks for a login for that page, the popup of each is opened, and the person presses `이유 보내기` on D2
- **THEN** the card on D2 showed the sentence for a login before the press and that on D1 did not, and the card on D1 shows `이미 끝난 요청이에요` within 7 seconds after it

### Requirement: No card takes the focus by itself

No opening of the popup and no change of what it shows SHALL put the focus on a button or a login of a card or take it from where it is for a card. A button and a login of a card SHALL have the focus only after the person moved it there with a press or a key.

#### Scenario: Enter at the opening

- **WHEN** an approval waits, the popup of D2 is opened, and the person presses Enter
- **THEN** no `PUT /api/approvals/<id>` was sent

#### Scenario: Cards that appear and change while the person types

- **WHEN** the popup is open, the person types in its search field, a card with `승인` appears, one with `이유 보내기` appears after it, the first then ends, and the person types on and presses Enter after each of the three
- **THEN** the field had the focus all the time and holds what was typed, and no `PUT /api/approvals/<id>` was sent

#### Scenario: The focus at the opening beside two logins

- **WHEN** an approval of a login for `https://mail.example` waits, and the popup of D2 is opened
- **THEN** neither a login nor a button of the card has the focus

#### Scenario: A card of two logins that is drawn again

- **WHEN** the person types in the search field while a card for `https://mail.example` appears, then moves the focus with the Tab key to a login of the card, and a match gives the other login another title
- **THEN** the field had the focus until the person moved it, and the login has it after the match

### Requirement: The buttons of a card take no press right after the card appeared or its buttons changed

During the first second after a card appeared, after a button of it came, went or gave its place to another one, and after the logins that it lists or what it shows at one changed, no button of it SHALL be pressable, and no login of it SHALL take a pick. After the count of the logins that a card lists changed, this SHALL hold for every card of the popup.

#### Scenario: A card that appears where an entry stood

- **WHEN** the popup shows no card, the first card appears above the list, and the person presses, less than 1 second after it, at a place where an entry stood and `승인` now stands
- **THEN** no request was sent for the press, and a press of `승인` 2 seconds after the card appeared is answered with `승인했어요`

#### Scenario: A button that changed under a press

- **WHEN** the card on D2 shows `이유 보내기` because `absent` is missing, a match brings `absent` into the vault, the card is drawn again with `승인` in that place, and the person presses there less than 1 second after it, and in another run a card with `승인` for `first` is drawn again with `이유 보내기` after a match took `first` away
- **THEN** each time no request was sent for the press, and the same press 2 seconds after the change is sent

#### Scenario: Logins that changed under a press

- **WHEN** a card for `https://mail.example` is drawn again with the login `고객 메일` above `메일` after a match brought it, and the person presses less than 1 second after it at the place where `메일` stood, and in another run it is drawn again with `메일` alone after a match took `업무 메일` away, and the person presses `승인` less than 1 second after it
- **THEN** the first press picked no login, no request was sent for the second, and each of the same presses 2 seconds after the change counts

#### Scenario: A login that shows another thing under a press

- **WHEN** a card for `https://shop.example` is drawn again after a match gave `본점` another title, in another run another user name, and in a third, in which `본점` is an entry of a company that D2 knows no name of, the name of that company, and the person presses `승인` less than 1 second after it
- **THEN** each time no request was sent for the press, and the same press 2 seconds after the change is sent

#### Scenario: Buttons that go and come without another in their place

- **WHEN** the `PUT` of `승인` at a card for `first` gets no answer, so that `거절` goes, and in another run the list of the asking devices holds A only after the card showed that it cannot confirm the request, so that its buttons come, and the person presses `승인` less than 1 second after it
- **THEN** each time no request was sent for the press, and the same press 2 seconds after the change is sent

#### Scenario: The other buttons in the first second

- **WHEN** a card for `first` appears, and the person presses `거절` less than 1 second after it, and in another run `명령 연결 끊기`
- **THEN** no request was sent for the press and no question was opened, and each of the same presses 2 seconds after the card appeared counts

#### Scenario: A pick in the first second

- **WHEN** a card for `https://mail.example` appears, and in another run a card for `https://absent.example` is drawn again with `승인` in the place of `이유 보내기` and two logins after a match brought them, and the person presses a login of it less than 1 second after it
- **THEN** each time no login is picked, and the same press 2 seconds after it picks the login

#### Scenario: A card below one whose logins came or went

- **WHEN** the popup shows a card for `https://mail.example` and below it one for `first`, a match brings the login `고객 메일` for `https://mail.example`, and in another run takes `업무 메일` away, and the person presses less than 1 second after the upper card was drawn again at the place where `승인` of the lower card now stands
- **THEN** each time no request was sent for the press, and the same press 2 seconds after it is answered with `승인했어요`
