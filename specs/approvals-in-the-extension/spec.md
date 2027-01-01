# approvals-in-the-extension

## Purpose

States how the extension learns that a Mac asks for the keys of a command or for a login for its Chrome, what it shows of what is asked, how a person answers it there, and how an answer is sealed.

An approval is one question of an asking device with its answer. It waits until it is given an answer with what was asked or with the reason why that is not given, is refused, or ends, and the server ends it 10 minutes after it was asked. The card of an approval is what the popup shows of it.

An approval of a run is one whose question asks for the keys of a command, and an approval of a login one whose question asks for one login for a page. The question of a run is the one that the spec `runs-that-ask-another-device` gives: its bytes, its form, and what a run does with an answer. The question of a login is sealed as that of a run is, and this spec gives its form. A login is an entry of a vault that is without the kind `key`.

An asking device, its seal, its description, the key of the questions and the list of the connected Macs are those of the spec `connection-of-the-commands`. The server is the one that `docs/requests-of-the-server.md` describes. The account and a connected device are those of the spec `account-of-a-device`, and a key and an asked key those of the spec `keys-for-commands`.

In the scenarios D1 and D2 are connected devices of one person, and A is an asking device of that person, whose description opens to `작업실 맥`. A asks for a key when an approval of A whose question names it is added on the server, and for a login for a page when one whose question names that page is. A question of a run gives 480 as `keyMinutes` and 15 as `askedMinutes`, and a question of a login 15 as `minutes`. The vault of D2 holds the keys `first` and `second`, which are not asked keys, and the asked key `records` of `production`. It holds the login `본점` with the address `https://shop.example` and the user name `main`, and for `https://mail.example` the logins `메일` with the user name `one` and `업무 메일` with `two`. None of them is of a company. A person presses a button or a login of a card more than 1 second after the card appeared and after its buttons or its logins changed. All of this holds unless a scenario says otherwise.

## Requirements

### Requirement: The background script asks for the approvals while the vault is open

On a device on which a match may run, as the spec `entries-of-an-account` gives it, the background script SHALL send `GET /api/approvals` when the vault is unlocked and every 30 seconds after that while it is open. On every other device, one whose vault is locked among them, it SHALL send none.

#### Scenario: An open vault

- **WHEN** the vault of D2 is unlocked, no page of the extension is open, and A asks for `first`
- **THEN** the icon of the extension of D2 shows the approval within 35 seconds

#### Scenario: The requests after an unlock

- **WHEN** the vault of D2 is unlocked, and no page of the extension is open during the 135 seconds after it
- **THEN** D2 sent one `GET /api/approvals` within 5 seconds after the unlock, and four further ones, each 25 to 35 seconds after the one before

#### Scenario: Devices that do not ask

- **WHEN** 2 minutes pass on a connected device whose vault is locked, and on devices whose vault was opened and that hold no connection, whose connection waits, whose connection ended, whose own end the server answered with 503, that have no vault, and whose program of the vault does not answer
- **THEN** none of them sends a `GET /api/approvals`

### Requirement: The popup asks for the approvals when it is opened and while it is open

While the vault is open, the popup SHALL have the background script send `GET /api/approvals` when the popup is opened and every 5 seconds until it is closed.

#### Scenario: An approval that waited before the popup was opened

- **WHEN** A asks for `first` right after a `GET /api/approvals` of D2, and the popup of D2 is opened at once
- **THEN** the popup shows the approval within 2 seconds

#### Scenario: An approval that comes while the popup is open

- **WHEN** the popup of D2 is open, and A asks for `first`
- **THEN** the popup shows it within 7 seconds

#### Scenario: A popup that was closed

- **WHEN** the popup of D2 was open for 20 seconds and is closed
- **THEN** D2 sends no more than two `GET /api/approvals` in the 35 seconds after it

### Requirement: Of the approvals, only a press on a card is a use of the vault

Nothing that the extension does for the approvals without a press of the person SHALL count as a use of the vault that puts off its automatic lock. A press on a button of a card SHALL start the time after which the vault locks by itself again.

#### Scenario: The automatic lock while an approval waits

- **WHEN** the vault of D2 locks by itself 5 minutes after its last use, an approval of A waits during these minutes, and nobody uses the vault, once with the popup closed and once with a popup that stays open from that last use on
- **THEN** each time the vault is locked after the 5 minutes, although D2 sent `GET /api/approvals` and `GET /api/asking-devices` and opened the question

#### Scenario: A press before the automatic lock

- **WHEN** the vault of D2 locks by itself 5 minutes after its last use, and the person presses `거절` at a card 4 minutes after it in the popup that stayed open
- **THEN** the vault is open 4 minutes after the press, and locked 5 minutes after it

### Requirement: A device whose clock is off asks with the time of the server

The device SHALL sign the requests of this spec and follow a clock that is off as the spec `entries-of-an-account` says of a match. The requests of one asking for the approvals, and those that follow one press on a card, SHALL each stand for the requests of one match.

#### Scenario: A clock ten minutes ahead, and one ten minutes behind

- **WHEN** the clock of D2 is ten minutes ahead, and in another run ten minutes behind, an approval of A waits, and the person opens the popup and presses `승인`
- **THEN** each time the second `GET /api/approvals` holds the time of the server, the icon showed 1, the server took the answer, the card shows `승인했어요`, and D2 is still connected

### Requirement: A device whose connection the server refuses asks for no more approvals

When the server answers a request of this spec as it answers a match whose connection it no longer recognizes, by the spec `entries-of-an-account`, the device SHALL mark its connection as ended and send no further request of this spec.

#### Scenario: A device that was ended

- **WHEN** D1 ends D2, and the background script of D2 asks for the approvals
- **THEN** the connection of D2 is marked as ended, and D2 sends no further `GET /api/approvals`

#### Scenario: Each other request of a device that was ended

- **WHEN** the server recognizes D2 no longer from its `GET /api/asking-devices` on, in another run from a `PUT /api/approvals/<id>` on, and in a third from a `POST /api/asking-devices/<id>:end` on
- **THEN** each time the connection of D2 is marked as ended after the answer 401 to that request, and D2 sends no further request of this spec

#### Scenario: A second refusal

- **WHEN** the clock of D2 is ten minutes ahead, and the server answers the `GET /api/approvals` that is signed with its time with 401 too
- **THEN** D2 sends no third one, and its connection is marked as ended

### Requirement: The popup says that the device is no longer connected

When the connection of the device is marked as ended while the popup shows a card, the popup SHALL take away all that it shows of approvals and show `이 기기의 연결이 끊겼어요` in its place.

#### Scenario: A press on a device that was ended

- **WHEN** the popup of D2 shows two approvals, D1 ends D2, and the person presses `승인` at one of them
- **THEN** the popup shows `이 기기의 연결이 끊겼어요`, no card and none of their buttons, and the list of the entries as before

### Requirement: A server without approvals changes nothing of the extension

For an answer to `GET /api/approvals` or to the `GET /api/asking-devices` that follows it which does not fit, and for no answer, the popup SHALL show no message on approvals, leave the cards that it shows as they are, and show none when it shows none. The icon SHALL go on showing what it showed before that answer.

#### Scenario: A server from before the approvals

- **WHEN** D2 holds two received entries that its person did not see, the server answers `GET /api/approvals` with 404, with 503, with a list whose element has no `question`, and not at all, and in two further runs answers `GET /api/asking-devices` with 503 and not at all while an approval waits, each run from an unlock of the vault on, and the popup is opened each time
- **THEN** each time the icon showed 2 before the popup was opened, and the popup shows the entries as before, with no card and no message on approvals

#### Scenario: A server that is away for a while

- **WHEN** the popup of D2 shows the card of an approval of A, the next `GET /api/approvals` is answered 503, the one after it not at all, and after the third the `GET /api/asking-devices` is answered 503, and then the server lists the approval no longer
- **THEN** the card stays as it was with its buttons through the three, without a message, and shows `이미 끝난 요청이에요` after the last

#### Scenario: The icon while the server is away

- **WHEN** D2 has no received entry that its person did not see, its icon shows 1 for an approval of A, the popup is closed, the next `GET /api/approvals` is answered 503 and the one after it not at all, and then the server lists the approval no longer, and in another run the vault of D2 locks instead
- **THEN** the icon shows 1 through the two, and no number after the last answer, and in the other run none after the lock

### Requirement: The icon of the extension shows how many approvals wait

While approvals wait, the icon SHALL show their number, in the place of the number of the received entries. When none waits any more, when the vault locks, and when the connection of the device is marked as ended, it SHALL show the number of the received entries again, or without one that of the keys with a new mark of the spec `uses-of-keys`, or none.

#### Scenario: Two approvals

- **WHEN** an approval of A and one of another asking device wait
- **THEN** the icon of D2 shows 2

#### Scenario: Approvals beside received entries

- **WHEN** D2 received three entries that its person did not see, an approval waits, and it is answered on D1
- **THEN** the icon of D2 shows 1, and 3 within 35 seconds after the answer

#### Scenario: The last approval without received entries

- **WHEN** an approval waits, D2 has no received entry that its person did not see, and the approval is answered on D1
- **THEN** the icon of D2 shows 1, and no number within 35 seconds after the answer

#### Scenario: A lock while an approval waits

- **WHEN** an approval waits, and the vault of D2 locks
- **THEN** the icon shows no number

#### Scenario: A lock beside received entries

- **WHEN** D2 received three entries that its person did not see, an approval waits, and the vault of D2 locks
- **THEN** the icon shows 3

#### Scenario: The end of the connection while an approval waits

- **WHEN** an approval waits, D1 ends D2, and a match of D2 learns of it
- **THEN** the icon of D2 shows no number

#### Scenario: The last approval beside keys with a mark

- **WHEN** two keys got a mark that the person did not see, D2 has no received entry that its person did not see, an approval waits, and it is answered on D1, in another run the vault of D2 locks, and in a third D1 ends D2 and a match of D2 learns of it
- **THEN** the icon of D2 shows 1, and then 2 in each run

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

### Requirement: The card takes the level of a key from the vault of its device

The card SHALL show `중요한 키` at a key of the question that is an asked key in the vault of the device, and at no other. Whether the key is one SHALL be read from the `confirmation`, the `level`, the `type` and the `environment` of its entry there, as the spec `keys-for-commands` says, with the types that are important by the settings that the device follows for the owner of the key, as the spec `settings-of-the-keys` says, and from nothing of the question.

#### Scenario: An asked key and another one

- **WHEN** A asks for `first`, and for `records` of `production`
- **THEN** the popup of D2 shows `중요한 키` at `records` alone

#### Scenario: A level that differs between two devices

- **WHEN** `first` is an asked key in the vault of D1 and none in that of D2, no match took the change to D2, A asks for `first`, and the popup of each is opened
- **THEN** the popup of D1 shows `중요한 키` at `first`, and that of D2 does not

#### Scenario: A key that its type makes an asked key

- **WHEN** the vault of D2 holds the key `panel` with `type: service-management` and without an environment, a `level` and a `confirmation`, and A asks for `first` and for `panel`
- **THEN** the popup of D2 shows `중요한 키` at `panel` alone, `15분 동안 열려요` at `panel` and `8시간 동안 열려요` at `first`

#### Scenario: A key whose own choice is `usual`

- **WHEN** the vault of D2 holds the key `panel` with `type: service-management`, `level: asked` and `confirmation: usual`, and A asks for `panel`
- **THEN** the popup of D2 shows `8시간 동안 열려요` at `panel`, and no `중요한 키`

#### Scenario: A key whose own choice is `important`

- **WHEN** the vault of D2 holds the key `panel` with `confirmation: important` and without a `type` and a `level`, and A asks for `panel`
- **THEN** the popup of D2 shows `중요한 키` and `15분 동안 열려요` at `panel`

#### Scenario: An important type of another environment

- **WHEN** the vault of D2 holds the key `panel` of `staging` with `type: service-management` and neither a `level` nor a `confirmation`, and A asks for `panel` of `staging`
- **THEN** the popup of D2 shows `8시간 동안 열려요` at `panel`, and no `중요한 키`

#### Scenario: Types that the settings make important and not important

- **WHEN** D2 follows settings of the person in which `usage-fees` is an important type and `service-management` is none, the vault of D2 holds, without an environment, a `level` and a `confirmation`, the key `meter` with `type: usage-fees` and the key `panel` with `type: service-management`, and A asks for `meter`, `panel` and `records` of `production`
- **THEN** the popup of D2 shows `중요한 키` at `meter` and at `records`, whose level makes it one, and not at `panel`

#### Scenario: A type that the settings of a company make important

- **WHEN** D2 follows settings of `보기 회사` in which `usage-fees` is an important type and settings of the person in which it is none, the vault of D2 holds, with that type and without an environment, a `level` and a `confirmation`, the key `gauge` of that company and the key `meter` of the person, and A asks for both
- **THEN** the popup of D2 shows `중요한 키` at `gauge` alone

### Requirement: The card marks a key of a company

At a key of the question that the vault of the device holds once and that is an entry of a company, the card SHALL show the name of the company, or `알 수 없는 회사`, as the list of the popup does for an entry of a company by the spec `entries-of-a-company`. It SHALL show no such mark at a key of the person.

#### Scenario: A key of a company beside one of the person

- **WHEN** `first` in the vault of D2 is an entry of the company `보기 회사`, and A asks for `first` and `second`
- **THEN** the card shows `보기 회사` at `first` alone

#### Scenario: A company that the device knows no name of

- **WHEN** `first` in the vault of D2 is an entry of a company that D2 knows no name of, and A asks for `first`
- **THEN** the card shows `알 수 없는 회사` at `first`

### Requirement: The card says for how long each key opens

At each key of the question that the vault of the device holds once, the card SHALL show for how long `승인` opens it by the settings that the device follows for the owner of the key: `important` for an asked key, and `usual` for another. It SHALL tell a period by its count and its unit as they were set, `분`, `시간`, `일`, `개월` or `년`, in `<period> 동안 열려요`, and each use in `이번 명령에만 열려요. 쓸 때마다 물어요`. The requirement "A key that the vault changes by itself opens for 7 days at the most" of the spec `settings-of-the-keys` shortens a period. This requirement holds for a question with `true` as `takesOpensFor`, which the question of A holds in the scenarios of this delta that name a setting, and for each other question the requirement "A card for a Mac that does not take the time of an answer gives the minutes of the question".

#### Scenario: The two numbers of a question

- **WHEN** A asks for `first`, and for `records` of `production`
- **THEN** the popup shows `8시간 동안 열려요` at `first` and `15분 동안 열려요` at `records`

#### Scenario: Hours and minutes

- **WHEN** D2 follows 24 hours as `usual` and 90 minutes as `important`, and A asks for `first`, and for `records` of `production`
- **THEN** the popup shows `24시간 동안 열려요` at `first` and `90분 동안 열려요` at `records`

#### Scenario: Days, months and years

- **WHEN** D2 follows 30 days as `usual`, in a second run 3 months and in a third 1 year, and A asks for `first`
- **THEN** the popup shows `30일 동안 열려요`, `3개월 동안 열려요` and `1년 동안 열려요`

#### Scenario: Each use

- **WHEN** D2 follows each use as `important`, and A asks for `first`, and for `records` of `production`
- **THEN** the popup shows `8시간 동안 열려요` at `first`, and `중요한 키` and `이번 명령에만 열려요. 쓸 때마다 물어요` at `records`

#### Scenario: A key of a company

- **WHEN** D2 follows 1 hour as `usual` for the person, and for `보기 회사` 2 hours as `usual` and each use as `important`, the vault of D2 holds the keys `ledger` and `safe` of that company, `safe` with `confirmation: important`, and A asks for `first`, `ledger` and `safe`
- **THEN** the popup shows `1시간 동안 열려요` at `first`, `2시간 동안 열려요` at `ledger` and `이번 명령에만 열려요. 쓸 때마다 물어요` at `safe`

#### Scenario: A key that is not held once

- **WHEN** the vault of D2 holds two keys `twice` without an environment, and A asks for `twice` and for `absent`, which that vault does not hold
- **THEN** the popup shows at `twice` and at `absent` neither a period nor that each use is asked for

### Requirement: The popup offers no answer to an asking device that is not confirmed

When the asking device of an approval is not in the list of `GET /api/asking-devices`, its seal does not hold, its description does not open, or the question does not open with its key of the questions to the form of a question, the popup SHALL show `확인할 수 없는 승인 요청이 있어요. 회사 계정 페이지에서 명령을 연결한 컴퓨터를 확인해 주세요` in the place of the card, without a button to answer it, and nothing of the question. The form of a question is that of a run, without a field `kind`, or that of a login, without a field beside its five, and no other.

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

On a press of `승인` at an approval of a run the device SHALL take each key of the question that the card showed from its vault, by its name and its environment, and send one `PUT /api/approvals/<id>` with the answer that holds them. It SHALL give no other key and no entry that is no key. It SHALL give a key of a company as one of the person, as `vault key run` uses one by the requirement "The fill and `vault` use an entry of a company as one of the person" of the spec `entries-of-a-company`. After the answer 200 the card SHALL show `승인했어요`.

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

For what a card shows and for what an answer holds, the device SHALL pass over an entry of its vault that moved, in the cases in which `vault` neither lists it nor opens a key from it by the requirement "`vault` passes over the old entry of a move" of the spec `entries-of-a-company`, and count the entry that it moved to alone.

#### Scenario: A key that moved before a match

- **WHEN** `first` in the vault of D2 is moved from the person to the company `보기 회사` with another value, and in another run from that company to the person, no match follows, A asks for `first`, and the person presses `승인`
- **THEN** each time the card had `승인` and no `이 기기의 금고에 first 키가 여러 개예요`, with `보기 회사` at `first` in the first run alone, and the answer holds `first` once, with the new value

#### Scenario: Two keys that name each other

- **WHEN** the vault of D2 holds two keys `first` of which the field `movedTo` of each names the other, and A asks for `first`
- **THEN** the card shows `이 기기의 금고에 first 키가 여러 개예요`

#### Scenario: A mark that names no entry of the vault

- **WHEN** the field `movedTo` of `first` in the vault of D2 names an identifier that no entry has, A asks for `first`, and the person presses `승인`
- **THEN** the card had `승인`, and the answer holds `first` with its value

#### Scenario: A login that moved before a match

- **WHEN** `본점` in the vault of D2 is moved from the person to the company `보기 회사` with another password, and in another run from that company to the person, no match follows, A asks for a login for `https://shop.example`, and the person presses `승인`
- **THEN** each time the card listed `본점` once, without `채울 계정을 골라 주세요` and with `보기 회사` in the first run alone, and the answer holds the new password

#### Scenario: Two logins that name each other

- **WHEN** the vault of D2 holds two logins for `https://pair.example` of which the field `movedTo` of each names the other, and A asks for a login for that page
- **THEN** the card lists both

### Requirement: A press rests on the vault as it stands at the press

On a press of `승인` and of `이유 보내기` the device SHALL read its vault anew, and take the settings that it then follows, on `승인` after the reading that the spec `settings-of-the-keys` gives. When the card would by that vault and those settings show another thing at a key of the question, list other logins, or show another thing at a login than it did at the press, the device SHALL send nothing, draw the card as it now is, and show at it `금고나 키 확인 설정이 바뀌어서 아무것도 보내지 않았어요. 키를 확인하고 다시 눌러 주세요` for an approval of a run, and `금고가 바뀌어서 아무것도 보내지 않았어요. 계정을 확인하고 다시 눌러 주세요` for one of a login.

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
- **THEN** each time no `PUT /api/approvals/<id>` was sent, and the card shows the sentence and `승인`, with `중요한 키` and `15분 동안 열려요` at `first` in the first run, and `보기 회사` in the other

#### Scenario: Settings that changed under the card

- **WHEN** the card on D2 shows `승인` and `15분 동안 열려요` for `records` of `production`, each use is then set as `important` on the web, and the person presses `승인` before the card was drawn again, and then once more
- **THEN** no `PUT /api/approvals/<id>` was sent for the first press, the card showed the sentence, `승인` and `이번 명령에만 열려요. 쓸 때마다 물어요` after it, and the answer of the second press gives `records` for each use

#### Scenario: A looser setting that came under the card

- **WHEN** the card on D2 shows `승인` and `8시간 동안 열려요` for `first`, 30 days are then set as `usual` on the web, and the person presses `승인` before the card was drawn again
- **THEN** the card shows `승인했어요`, and the answer gives 480 minutes for `first`

#### Scenario: Settings that changed at a press of `이유 보내기`

- **WHEN** 30 days as `usual` wait on D2, the card shows `이유 보내기` for `absent`, which the vault of D2 does not hold, and `first` with `8시간 동안 열려요`, the person confirms the 30 days on the options page, and presses `이유 보내기` before the card was drawn again
- **THEN** no `PUT /api/approvals/<id>` was sent, and the card shows the sentence, `30일 동안 열려요` at `first`, and `이유 보내기`

#### Scenario: Logins that changed under the card

- **WHEN** the card on D2 shows `승인` for `본점`, a match then brings a second login for `https://shop.example` into the vault of D2, in another run takes `본점` out of it, in a third gives `본점` the user name `other`, in a fourth gives it the title `지점`, and in a fifth, in which `본점` is an entry of a company that D2 knows no name of, brings the name `보기 회사` of that company, and the person presses `승인` before the card was drawn again
- **THEN** each time no `PUT /api/approvals/<id>` was sent, and the card shows the sentence for a login, with two logins of which none is picked in the first run, `이유 보내기` in the place of `승인` in the second, `other` at `본점` in the third, `지점` in the fourth, and `보기 회사` at `본점` in the fifth

#### Scenario: A login that can be given by now

- **WHEN** the card on D2 shows `이유 보내기` for `https://absent.example`, a match then brings a login for it into the vault of D2, and the person presses `이유 보내기` before the card was drawn again
- **THEN** no `PUT /api/approvals/<id>` was sent, and the card shows the sentence for a login, that login and `승인`

#### Scenario: A password that changed

- **WHEN** the card on D2 shows `승인` for `본점`, a match then brings another password of `본점` into the vault of D2, and the person presses `승인`
- **THEN** the answer holds the new password

### Requirement: An answer is sealed for one question and one asking device

`answer` SHALL be the byte 1, the 65 bytes of the public key of a new key pair of ECDH on P-256, 12 random bytes, and the output of AES-256-GCM without associated data. Its key SHALL be the 32 bytes of HKDF-SHA256 from the 32 bytes of ECDH between the new private key and `encryptionPublicKey` of the asking device, with the key of the questions as the salt and, as the info, the UTF-8 bytes of three lines joined by a line feed: `pleand-vault/approval/answer/v1`, the id of the approval, and the SHA-256 of the bytes of `question` in base64url.

#### Scenario: An answer opened outside the extension

- **WHEN** an answer for an asking device with a key pair of the test is opened by a computation outside the extension with its private key, the key of the questions, the id and the question
- **THEN** it starts with the byte 1 and opens to a JSON object

#### Scenario: Two answers to one asking device

- **WHEN** the person presses `승인` at two approvals of A for `first`, one after the other
- **THEN** the public keys of the two answers differ, and so do their 12 bytes after the public key

#### Scenario: An answer in another place

- **WHEN** an answer is opened with one byte of it changed, with the id of another approval, with another question of the same asking device, with another key of the questions, and with the private key of another asking device
- **THEN** it opens in none of the five

### Requirement: An answer with keys holds what a run needs of each

The plaintext of the answer of `승인` at an approval of a run SHALL be the JSON object `{"keys": [ … ]}` with an object for each key of the question: `name`, which is the title of its entry in the vault, `environment`, `level`, which is `asked` for an asked key and `open` for another, and `kind`, `url`, `scheme`, `username` and `password` as the entry holds them. `environment` and `username` SHALL be null for a key without one. A ninth field, `opensFor`, SHALL say what the card said of the key: `{"minutes": <n>}` with the length of its period in minutes, or `{"each": "use"}`. The answer SHALL hold neither the `type` nor the `confirmation` of a key.

#### Scenario: The fields of two keys

- **WHEN** the vault of D2 holds a key `store` with the scheme `sigv4` and a user name, and the person presses `승인` at an approval for `store` and for `records` of `production`
- **THEN** the answer opens to two objects, `store` with those nine fields, null for `environment`, `open`, the user name and `{"minutes": 480}`, and `records` with `production`, `asked`, null for `username` and `{"minutes": 15}`

#### Scenario: Periods of the settings and each use

- **WHEN** D2 follows 1 day as `usual`, in further runs 1 month and 10 years, and each use as `important`, and the person presses `승인` at an approval for `first` and for `records` of `production`
- **THEN** `opensFor` of `first` is `{"minutes": 1440}`, `{"minutes": 43200}` and `{"minutes": 5256000}`, and that of `records` each time `{"each": "use"}`

#### Scenario: The values of a key

- **WHEN** the vault of D2 holds a key `store` with the address `https://store.example/v1`, the scheme `sigv4`, a user name and a password, and the person presses `승인` at an approval for `store`
- **THEN** the object `store` of the answer holds `key` as `kind`, `https://store.example/v1` as `url`, `sigv4` as `scheme`, and the password of the entry as `password`

#### Scenario: A key with a type and a choice

- **WHEN** the vault of D2 holds, without an environment, the key `panel` with `type: service-management` and neither a `level` nor a `confirmation`, and the key `pages` with `type: service-management`, `level: asked` and `confirmation: usual`, and the person presses `승인` at an approval for both
- **THEN** the object `panel` of the answer holds `asked` as `level` and the object `pages` holds `open`, and each has the nine fields and no other

### Requirement: The card says which key the vault of its device cannot give, and why

At a key of the question whose name and environment no key of the vault of the device has, the card SHALL show `이 기기의 금고에 <key> 키가 없어요`, and at one whose name and environment more than one key has, `이 기기의 금고에 <key> 키가 여러 개예요`. `<key>` SHALL be the name of the key, followed by its environment in parentheses when it has one. The card of such a question SHALL have the button `이유 보내기` in the place of `승인`.

#### Scenario: A key that is missing

- **WHEN** A asks for `first` and `absent`
- **THEN** the card on D2 shows `이 기기의 금고에 absent 키가 없어요`, `이유 보내기` and `거절`, and no `승인`

#### Scenario: An environment that is missing

- **WHEN** A asks for `records` of `staging`
- **THEN** the card shows `이 기기의 금고에 records (staging) 키가 없어요` and `이유 보내기`

#### Scenario: Two keys of one name

- **WHEN** the vault of D2 holds two keys `first` without an environment, and A asks for `first`
- **THEN** the card shows `이 기기의 금고에 first 키가 여러 개예요`, `이유 보내기` and `거절`, and no `승인`

#### Scenario: Two keys of one name and one environment

- **WHEN** the vault of D2 holds two keys `records` of `production`, and A asks for `records` of `production`
- **THEN** the card shows `이 기기의 금고에 records (production) 키가 여러 개예요` and `이유 보내기`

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

### Requirement: `거절` refuses the approval

On a press of `거절` the device SHALL send one `PUT /api/approvals/<id>` with `answer` null, and after the answer 200 the card SHALL show `거절했어요`.

#### Scenario: A refusal

- **WHEN** A asks for `first`, and the person presses `거절` on D2
- **THEN** one `PUT` with `answer` null was sent, and the card shows `거절했어요`

#### Scenario: A refusal for a key that is missing

- **WHEN** A asks for `absent`, and the person presses `거절` on D2
- **THEN** one `PUT` with `answer` null was sent, and none with an answer that names `absent`

### Requirement: The card offers to end the connection of the Mac that asks

Each card SHALL have the button `명령 연결 끊기`. On a press the card SHALL ask what the page of the account asks before the end of the connection of that Mac, with its two buttons, and its `연결 끊기` SHALL send `POST /api/asking-devices/<id>:end`. After the answer 200 the card SHALL show the sentence of the page for that end, and each card of that Mac SHALL be without a button to answer it.

#### Scenario: An end from a card

- **WHEN** A asks for `first`, and the person presses `명령 연결 끊기` and then `연결 끊기` on D2
- **THEN** the card asked `작업실 맥의 명령 연결을 끊을까요? 다시 쓰려면 그 컴퓨터에서 새로 연결해야 해요`, one end was sent, no `PUT /api/approvals/<id>` was, and the card shows `작업실 맥의 명령 연결을 끊었어요`

#### Scenario: An end beside other cards

- **WHEN** the server lists an approval of A for `first`, one of A for `absent` and one of another asking device for `second`, and the person presses `명령 연결 끊기` at the card for `absent`, which has `이유 보내기`, and confirms
- **THEN** neither card of A has `승인`, `이유 보내기` or `거절`, and the card of the other one has its buttons as before

#### Scenario: `취소` at a card

- **WHEN** the person presses `명령 연결 끊기` and then `취소`
- **THEN** no request was sent for it, and the card shows `승인` and `거절` as before

### Requirement: The popup shows what the server says after an end from a card

After each answer to `POST /api/asking-devices/<id>:end` the popup SHALL have the background script send `GET /api/approvals` and `GET /api/asking-devices` at once, and show the cards as their answers have them. The card SHALL show the sentence of a request that failed when the end got no answer or the answer 503, and when it got another answer than 200, 401 and 404 and the list of the asking devices that is read after it holds the Mac as one that has not ended, or could not be read. After 404 it SHALL not show it.

#### Scenario: A Mac that is disconnected already

- **WHEN** D1 ended the connection of A, the person confirms `연결 끊기` at the card of A that D2 still shows, and the server answers 404
- **THEN** D2 sent `GET /api/approvals` and `GET /api/asking-devices` after it, and the card shows `이미 끝난 요청이에요`, no button and no sentence of a failure

#### Scenario: An end that the server answers in another way

- **WHEN** the person confirms `연결 끊기` at the card of A, the server answers 500, and the list that is read after it holds A as not ended, in another run is answered 503, and in a third holds A as ended while the approval waits no longer
- **THEN** in the first two the card shows `지금 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요` and its buttons, and in the third `이미 끝난 요청이에요`, no button and no sentence of a failure

### Requirement: A press on a card waits for its answer

From a press on a card that sends a request until the server answered or 10 seconds passed, no button of that card SHALL be pressable.

#### Scenario: Two presses in a row

- **WHEN** the person presses `승인` twice while the server has not answered
- **THEN** one `PUT /api/approvals/<id>` was sent

#### Scenario: Another button during the wait

- **WHEN** the person presses `승인` at one card, `이유 보내기` at a second and `명령 연결 끊기` with its `연결 끊기` at a third, and then presses every other button of each card while the server has not answered
- **THEN** one request was sent for each card, that of its first press, and none of the later presses opened a question

### Requirement: An answer that comes too late is told

For the answers 409 and 404 to `PUT /api/approvals/<id>` the card SHALL show `이미 끝난 요청이에요`.

#### Scenario: An approval that another device answered

- **WHEN** the popups of D1 and of D2 show an approval, the person presses `거절` on D1, and then `승인` on D2 before D2 asked again
- **THEN** the card on D2 shows `이미 끝난 요청이에요`, and the approval stays refused

#### Scenario: An approval that the server does not know

- **WHEN** the person presses `승인`, and the server answers 404
- **THEN** the card shows `이미 끝난 요청이에요`

### Requirement: A request of a card that failed may be sent again

For no answer to a request of a card, and for an answer for which this spec gives no other behavior, the card SHALL show `지금 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요`, and its buttons SHALL be pressable again.

#### Scenario: A server that is away at the press

- **WHEN** the person presses `승인`, the server answers 503, and the person presses `승인` again and the server answers 200
- **THEN** the card shows the sentence and its buttons after the first press, and `승인했어요` after the second

#### Scenario: An end that failed

- **WHEN** the person confirms `연결 끊기` at a card, and the server gives no answer to it, and in another run 503, and A is still connected
- **THEN** each time the card shows the sentence, `승인`, `거절` and `명령 연결 끊기`

### Requirement: An answer that may have arrived is sent again as it was

After a `PUT /api/approvals/<id>` that got no answer, the card SHALL have, of `승인`, `이유 보내기` and `거절`, the pressed one alone, and a further press of it SHALL send the same bytes again, without the reading of the vault that a first press does. When the answer to that request is 409 or 404, and when the approval waits no longer before it is sent, the card SHALL show `이미 끝난 요청이에요. 앞서 보낸 답이 전해졌을 수 있어요`.

#### Scenario: An `승인` that the server took

- **WHEN** the server takes the `PUT` of `승인`, its answer does not arrive, no `GET /api/approvals` is answered after it, the person presses `승인` again, and the server answers 409
- **THEN** the card had `승인` and `명령 연결 끊기` and no `거절` between the two presses, the second `PUT` holds the bytes of the first, and the card shows `이미 끝난 요청이에요. 앞서 보낸 답이 전해졌을 수 있어요`

#### Scenario: An answer that did not reach the server

- **WHEN** the `PUT` of `승인`, in another run that of `거절` and in a third that of `이유 보내기` does not reach the server, and the person presses the button that is left
- **THEN** each time the card had that button alone of the three, and shows `승인했어요`, `거절했어요` or `이유를 보냈어요` after the second `PUT`

#### Scenario: A list without the approval after a lost answer

- **WHEN** the server takes the `PUT` of `승인`, its answer does not arrive, and the next `GET /api/approvals` does not list the approval
- **THEN** the card shows `이미 끝난 요청이에요. 앞서 보낸 답이 전해졌을 수 있어요` and no button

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

### Requirement: A card keeps its place while the popup is open

A card that appears while the popup is open SHALL stand below those that are shown. The card of an approval that waits no longer SHALL stay in its place until the popup is closed, without its buttons. It SHALL keep the sentence of a press that the server took, and show `이미 끝난 요청이에요` without one, unless an answer of it may have arrived.

#### Scenario: A further approval while the person is about to press

- **WHEN** the popup shows an approval of A, an approval of another asking device comes, and that of A then ends
- **THEN** the card of the other one appears below that of A and stays where it appeared, and the card of A shows `이미 끝난 요청이에요` and no button

#### Scenario: A card that was answered in this popup

- **WHEN** the person presses `승인` at one card, `거절` at a second and `이유 보내기` at a third, the server takes each, and the popup stays open for 15 seconds
- **THEN** the three stay in their places with `승인했어요`, `거절했어요` and `이유를 보냈어요`, without a button

### Requirement: Nothing of a question is kept in a storage

The extension SHALL keep nothing of a question, neither its bytes nor what it opens to, and not the name of the asking device of a card, in one of its storages. It SHALL hold the opened questions in memory alone, and only while the vault is open. Of the approvals it SHALL keep in a storage only how many wait at each account, without the address of the account, and only until the vault locks.

#### Scenario: The storages while an approval waits and after a lock

- **WHEN** A asks for `absent` for the program `claude`, the popup of D2 is opened, each storage of the extension is read, the vault of D2 locks, and each storage is read again
- **THEN** none held `absent`, `claude` or `작업실 맥`, in clear, in base64 or in base64url, or the bytes of the question, and D2 shows none of the three until its vault is open again

#### Scenario: What is kept of the approvals of two accounts

- **WHEN** an approval of A waits and two of an asking device of a further account `name@home.example`, the icon of D2 shows 3, the storage of the session is read, the vault locks, and it is read again
- **THEN** it held 1 and 2 as the numbers of the two accounts, and neither `name@home.example` nor the identifier of an approval or of an asking device, and after the lock no number of an account

#### Scenario: An unlock while the server is away

- **WHEN** the popup of D2 showed a card for `first`, the vault of D2 locks, the server answers no more, the vault is opened again, and the popup is opened
- **THEN** the popup shows no card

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

For each approval of a login that waits, the popup SHALL show a card above the list of the entries, with the name of the description of the asking device in `<name>의 Chrome이 로그인하려고 해요`, the site, `<length> 동안 다시 묻지 않고 채워요` with `minutes` told in hours and minutes without a part that is 0, and the time of `askedAt` of the question, told from now. The site SHALL be the whole host of `page`, with its port where `page` has one, and with `http://` before it for a page of `http`. The card SHALL show every one of these as text.

#### Scenario: An approval of a login

- **WHEN** A asked for a login for `https://shop.example` 2 minutes ago, and the popup of D2 is opened
- **THEN** it shows `작업실 맥의 Chrome이 로그인하려고 해요`, `shop.example`, `15분 동안 다시 묻지 않고 채워요` and `2분 전`, each as text, with `승인`, `거절` and `명령 연결 끊기`

#### Scenario: Two approvals of a login

- **WHEN** A asks for a login for `https://shop.example`, another asking device, whose description opens to `집 맥`, asks for one for `https://mail.example`, and the popup of D2 is opened
- **THEN** it shows two cards, one with `작업실 맥` and `shop.example` and one with `집 맥` and `mail.example`

#### Scenario: Hours and minutes of a login

- **WHEN** A asks for a login for `https://shop.example` with 90 as `minutes`, and in a second run with 60
- **THEN** the card shows `1시간 30분 동안 다시 묻지 않고 채워요`, and in the second run `1시간 동안 다시 묻지 않고 채워요`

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

### Requirement: A card for a Mac that does not take the time of an answer gives the minutes of the question

For a question of a run without `true` as `takesOpensFor`, as a Mac of an earlier version asks, the card SHALL show at each key that the vault of the device holds once, and `opensFor` of the answer SHALL give, `askedMinutes` of the question for an asked key and `keyMinutes` for another, whatever period or each use the settings give. Which key is an asked key SHALL be said as for every other question, by the settings that the device follows for the owner of the key. The card SHALL tell the minutes in hours and minutes without a part that is 0, in `<length> 동안 열려요`.

#### Scenario: A longer period and each use

- **WHEN** D2 follows 30 days as `usual` and each use as `important`, the question of A holds no `takesOpensFor`, A asks for `first` and for `records` of `production`, and the person presses `승인`
- **THEN** the card showed `8시간 동안 열려요` at `first`, and `중요한 키` and `15분 동안 열려요` at `records`, and the answer gives 480 minutes for `first` and 15 for `records`

#### Scenario: Other minutes of the Mac

- **WHEN** the question of A holds no `takesOpensFor` and gives 90 as `keyMinutes` and 60 as `askedMinutes`, and A asks for `first` and for `records` of `production`
- **THEN** the card shows `1시간 30분 동안 열려요` at `first` and `1시간 동안 열려요` at `records`

#### Scenario: A type that the settings make important

- **WHEN** D2 follows settings of the person in which `usage-fees` is an important type, the vault of D2 holds the key `meter` with that type and without an environment, a `level` and a `confirmation`, the question of A holds no `takesOpensFor`, A asks for `meter`, and the person presses `승인`
- **THEN** the card showed `중요한 키` and `15분 동안 열려요`, and the answer gives `asked` as `level` and 15 minutes

#### Scenario: Keys of a company for such a Mac

- **WHEN** D2 follows for `보기 회사` 30 days as `usual`, each use as `important` and `usage-fees` as a further important type, the vault of D2 holds the keys `ledger` without a type and `gauge` with `type: usage-fees` of that company, each without an environment, the question of A holds no `takesOpensFor`, A asks for the two, and the person presses `승인`
- **THEN** the card showed `8시간 동안 열려요` at `ledger`, and `중요한 키` and `15분 동안 열려요` at `gauge`, and the answer gives 480 minutes for `ledger` and 15 for `gauge`

#### Scenario: A key that is not held once, for such a Mac

- **WHEN** the vault of D2 holds two keys `twice` without an environment, the question of A holds no `takesOpensFor`, and A asks for `twice` and for `absent`, which that vault does not hold
- **THEN** the card shows no period at either

#### Scenario: A field of another form

- **WHEN** D2 follows 30 days as `usual`, and A asks for `first` with a question that gives `false`, and in a second run `"yes"`, as `takesOpensFor`
- **THEN** each time the card shows `8시간 동안 열려요` and `승인`
