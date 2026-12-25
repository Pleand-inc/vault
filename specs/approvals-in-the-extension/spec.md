# approvals-in-the-extension

## Purpose

States how the extension learns that the commands of a Mac ask for keys, what it shows of what they ask, how a person answers it there, and how an answer is sealed.

An approval is one question of an asking device with its answer. It waits until it is given an answer with its keys or with the reasons why they are not given, is refused, or ends, and the server ends it 10 minutes after it was asked. The card of an approval is what the popup shows of it.

An asking device, its seal, its description, the key of the questions and the list of the connected Macs are those of the spec `connection-of-the-commands`. The question is the one that the spec `runs-that-ask-another-device` gives: its bytes, its form, and what a run does with an answer. The server is the one that `docs/requests-of-the-server.md` describes. The account and a connected device are those of the spec `account-of-a-device`, and a key and an asked key those of the spec `keys-for-commands`.

In the scenarios D1 and D2 are connected devices of one person, and A is an asking device of that person, whose description opens to `작업실 맥`. A asks for a key when an approval of A whose question names it is added on the server. A question gives 480 as `keyMinutes` and 15 as `askedMinutes`. The vault of D2 holds the keys `first` and `second`, which are not asked keys, and the asked key `records` of `production`, none of them of a company. A person presses a button of a card more than 1 second after the card appeared and after its buttons changed. All of this holds unless a scenario says otherwise.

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

- **WHEN** the server recognizes D2 no longer from its `GET /api/asking-devices` on, in another run from a `PUT /api/approvals/<id>` on, and in a third from a `POST /api/asking-devices/<id>/end` on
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

While approvals wait, the icon SHALL show their number, in the place of the number of the received entries. When none waits any more, when the vault locks, and when the connection of the device is marked as ended, it SHALL show the number of the received entries again, or none.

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

### Requirement: The popup shows who asks for which key

For each approval that waits, the popup SHALL show a card above the list of the entries, with the name of the description of the asking device in `<name>의 명령이 키를 쓰려고 해요`, the program, each key of the question with its environment, and the time of `askedAt` of the question, told from now. It SHALL show every one of these as text.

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

### Requirement: The card takes the level of a key from the vault of its device

The card SHALL show `쓸 때마다 묻는 키` at a key of the question that is an asked key in the vault of the device, and at no other.

#### Scenario: An asked key and another one

- **WHEN** A asks for `first`, and for `records` of `production`
- **THEN** the popup of D2 shows `쓸 때마다 묻는 키` at `records` alone

#### Scenario: A level that differs between two devices

- **WHEN** `first` is an asked key in the vault of D1 and none in that of D2, no match took the change to D2, A asks for `first`, and the popup of each is opened
- **THEN** the popup of D1 shows `쓸 때마다 묻는 키` at `first`, and that of D2 does not

### Requirement: The card marks a key of a company

At a key of the question that the vault of the device holds once and that is an entry of a company, the card SHALL show the name of the company, or `알 수 없는 회사`, as the list of the popup does for an entry of a company by the spec `entries-of-a-company`. It SHALL show no such mark at a key of the person.

#### Scenario: A key of a company beside one of the person

- **WHEN** `first` in the vault of D2 is an entry of the company `보기 회사`, and A asks for `first` and `second`
- **THEN** the card shows `보기 회사` at `first` alone

#### Scenario: A company that the device knows no name of

- **WHEN** `first` in the vault of D2 is an entry of a company that D2 knows no name of, and A asks for `first`
- **THEN** the card shows `알 수 없는 회사` at `first`

### Requirement: The card says for how long each key opens

At each key of the question that the vault of the device holds once, the card SHALL show for how long `승인` opens it: `askedMinutes` of the question for an asked key, and `keyMinutes` for another. It SHALL tell the minutes in hours and minutes, in `<length> 동안 열려요`, and leave out a part that is 0.

#### Scenario: The two numbers of a question

- **WHEN** A asks for `first`, and for `records` of `production`
- **THEN** the popup shows `8시간 동안 열려요` at `first` and `15분 동안 열려요` at `records`

#### Scenario: Hours and minutes

- **WHEN** a question for `first` gives 90 as `keyMinutes`
- **THEN** the popup shows `1시간 30분 동안 열려요` at `first`

### Requirement: The popup offers no answer to an asking device that is not confirmed

When the asking device of an approval is not in the list of `GET /api/asking-devices`, its seal does not hold, its description does not open, or the question does not open with its key of the questions to the form of a question, the popup SHALL show `확인할 수 없는 승인 요청이 있어요. 회사 계정 페이지에서 명령을 연결한 Mac을 확인해 주세요` in the place of the card, without a button to answer it, and nothing of the question.

#### Scenario: Each fault of a question

- **WHEN** approvals for `first` for the program `claude` wait whose asking device is not in the list, whose asking device has a seal of another key, whose asking device has a description that is no ciphertext, whose question was sealed for another asking device, whose question opens to a text that is no JSON, and whose question gives 0 as `keyMinutes`
- **THEN** for each the popup shows the sentence, no button to answer it, and neither `claude` nor a key that is asked for

### Requirement: `승인` gives the keys of the question from the vault of the device

On a press of `승인` the device SHALL take each key of the question that the card showed from its vault, by its name and its environment, and send one `PUT /api/approvals/<id>` with the answer that holds them. It SHALL give no other key and no entry that is no key. It SHALL give a key of a company as one of the person, as `vault-key run` uses one by the requirement "The fill, `vault` and `vault-key` use an entry of a company as one of the person" of the spec `entries-of-a-company`. After the answer 200 the card SHALL show `승인했어요`.

#### Scenario: What an answer holds

- **WHEN** the vault of D2 holds `records` for `production` and for `staging` and a login with the title `records`, A asks for `first` and for `records` of `production`, and the person presses `승인`
- **THEN** the answer holds `first` and the key `records` of `production` and nothing else, and the card shows `승인했어요`

#### Scenario: A question that was changed under its id

- **WHEN** the popup shows the question of `first`, the server then gives a question of `second` under the same id, and the person presses `승인`
- **THEN** no answer holds `second`

#### Scenario: A key of a company

- **WHEN** `first` in the vault of D2 is an entry of a company, A asks for `first`, and the person presses `승인`
- **THEN** the answer holds `first` with its value, and the card shows `승인했어요`

### Requirement: The card and the answer pass over the old entry of a move

For what a card shows and for what an answer holds, the device SHALL pass over an entry of its vault that moved, in the cases in which `vault-key` opens no key from it by the requirement "`vault` and `vault-key` pass over the old entry of a move" of the spec `entries-of-a-company`, and count the entry that it moved to alone.

#### Scenario: A key that moved before a match

- **WHEN** `first` in the vault of D2 is moved from the person to the company `보기 회사` with another value, and in another run from that company to the person, no match follows, A asks for `first`, and the person presses `승인`
- **THEN** each time the card had `승인` and no `이 기기의 금고에 first 키가 여러 개예요`, with `보기 회사` at `first` in the first run alone, and the answer holds `first` once, with the new value

#### Scenario: Two keys that name each other

- **WHEN** the vault of D2 holds two keys `first` of which the field `movedTo` of each names the other, and A asks for `first`
- **THEN** the card shows `이 기기의 금고에 first 키가 여러 개예요`

### Requirement: A press rests on the vault as it stands at the press

On a press of `승인` and of `이유 보내기` the device SHALL read its vault anew. When the card would show another thing at a key of the question by that vault than it showed at the press, the device SHALL send nothing, draw the card as the vault now has it, and show `금고가 바뀌어서 아무것도 보내지 않았어요. 키를 확인하고 다시 눌러 주세요` at it.

#### Scenario: A key that can no longer be given

- **WHEN** the card on D2 shows `승인` for `first`, a match then brings a second key `first` into the vault of D2, and in another run takes `first` out of it, and the person presses `승인` before the card was drawn again
- **THEN** each time no `PUT /api/approvals/<id>` was sent, and the card shows the sentence, `이유 보내기` in the place of `승인`, and that `first` is there more than once, and in the other run that it is not there

#### Scenario: A key that can be given by now

- **WHEN** the card on D2 shows `이유 보내기` because `absent` is missing, a match then brings `absent` into the vault of D2, and the person presses `이유 보내기` before the card was drawn again, and then `승인`
- **THEN** no `PUT /api/approvals/<id>` was sent for the first press, the card showed the sentence and `승인` after it, and the answer of the second press holds `absent`

#### Scenario: A value that changed

- **WHEN** the card on D2 shows `승인` for `first`, a match then brings another value of `first` into the vault of D2, and the person presses `승인`
- **THEN** the answer holds the new value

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

The plaintext of the answer of `승인` SHALL be the JSON object `{"keys": [ … ]}` with an object for each key of the question: `name`, which is the title of its entry in the vault, `environment`, `level`, which is `asked` for an asked key and `open` for another, and `kind`, `url`, `scheme`, `username` and `password` as the entry holds them. `environment` and `username` SHALL be null for a key without one.

#### Scenario: The fields of two keys

- **WHEN** the vault of D2 holds a key `store` with the scheme `sigv4` and a user name, and the person presses `승인` at an approval for `store` and for `records` of `production`
- **THEN** the answer opens to two objects, `store` with those eight fields, null for `environment`, `open` and the user name, and `records` with `production`, `asked` and null for `username`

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

A press of `이유 보내기` SHALL send one `PUT /api/approvals/<id>` with an answer whose plaintext is the JSON object `{"notGiven": [ … ]}`, with an object for each key of the question that the vault of the device cannot give, and for no other: `name`, `environment`, which is null for a key without one, and `reason`, which is `no-key` when the vault holds no such key and `two-keys` when it holds more than one. The answer SHALL hold no other field of an entry. After the answer 200 the card SHALL show `이유를 보냈어요`.

#### Scenario: Both reasons in one answer

- **WHEN** the vault of D2 holds two keys `second` without an environment, A asks for `first`, `second` and `records` of `staging`, and the person presses `이유 보내기`
- **THEN** one `PUT /api/approvals/<id>` was sent, its answer opens to `second` with null and `two-keys` and `records` with `staging` and `no-key`, each with these three fields alone, and holds nothing of `first`, and the card shows `이유를 보냈어요`

### Requirement: The card says before `이유 보내기` that it ends the request

`이유 보내기` SHALL end the approval for every device of the person. A card with that button SHALL show `키가 하나씩 있는 다른 기기에서는 승인할 수 있어요. 이유를 보내면 이 요청은 끝나요` before the press, and a card with `승인` SHALL not.

#### Scenario: A key that another device holds

- **WHEN** the vault of D1 holds `third`, that of D2 does not, A asks for `third`, the popup of each is opened, and the person presses `이유 보내기` on D2
- **THEN** the card on D2 showed the sentence before the press and that on D1 did not, and the card on D1 shows `이미 끝난 요청이에요` within 7 seconds after it

### Requirement: `거절` refuses the approval

On a press of `거절` the device SHALL send one `PUT /api/approvals/<id>` with `answer` null, and after the answer 200 the card SHALL show `거절했어요`.

#### Scenario: A refusal

- **WHEN** A asks for `first`, and the person presses `거절` on D2
- **THEN** one `PUT` with `answer` null was sent, and the card shows `거절했어요`

#### Scenario: A refusal for a key that is missing

- **WHEN** A asks for `absent`, and the person presses `거절` on D2
- **THEN** one `PUT` with `answer` null was sent, and none with an answer that names `absent`

### Requirement: The card offers to end the connection of the Mac that asks

Each card SHALL have the button `명령 연결 끊기`. On a press the card SHALL ask what the page of the account asks before the end of the connection of that Mac, with its two buttons, and its `연결 끊기` SHALL send `POST /api/asking-devices/<id>/end`. After the answer 200 the card SHALL show the sentence of the page for that end, and each card of that Mac SHALL be without a button to answer it.

#### Scenario: An end from a card

- **WHEN** A asks for `first`, and the person presses `명령 연결 끊기` and then `연결 끊기` on D2
- **THEN** the card asked `작업실 맥의 명령 연결을 끊을까요? 다시 쓰려면 그 Mac에서 새로 연결해야 해요`, one end was sent, no `PUT /api/approvals/<id>` was, and the card shows `작업실 맥의 명령 연결을 끊었어요`

#### Scenario: An end beside other cards

- **WHEN** the server lists an approval of A for `first`, one of A for `absent` and one of another asking device for `second`, and the person presses `명령 연결 끊기` at the card for `absent`, which has `이유 보내기`, and confirms
- **THEN** neither card of A has `승인`, `이유 보내기` or `거절`, and the card of the other one has its buttons as before

#### Scenario: `취소` at a card

- **WHEN** the person presses `명령 연결 끊기` and then `취소`
- **THEN** no request was sent for it, and the card shows `승인` and `거절` as before

### Requirement: The popup shows what the server says after an end from a card

After each answer to `POST /api/asking-devices/<id>/end` the popup SHALL have the background script send `GET /api/approvals` and `GET /api/asking-devices` at once, and show the cards as their answers have them. The card SHALL show the sentence of a request that failed when the end got no answer or the answer 503, and when it got another answer than 200, 401 and 404 and the list of the asking devices that is read after it holds the Mac as one that has not ended, or could not be read. After 404 it SHALL not show it.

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

No opening of the popup and no change of what it shows SHALL put the focus on a button of a card or take it from where it is for a card. A button of a card SHALL have the focus only after the person moved it there with a press or a key.

#### Scenario: Enter at the opening

- **WHEN** an approval waits, the popup of D2 is opened, and the person presses Enter
- **THEN** no `PUT /api/approvals/<id>` was sent

#### Scenario: Cards that appear and change while the person types

- **WHEN** the popup is open, the person types in its search field, a card with `승인` appears, one with `이유 보내기` appears after it, the first then ends, and the person types on and presses Enter after each of the three
- **THEN** the field had the focus all the time and holds what was typed, and no `PUT /api/approvals/<id>` was sent

### Requirement: The buttons of a card take no press right after the card appeared or its buttons changed

During the first second after a card appeared, and after a button of it came, went or gave its place to another one, no button of it SHALL be pressable.

#### Scenario: A card that appears where an entry stood

- **WHEN** the popup shows no card, the first card appears above the list, and the person presses, less than 1 second after it, at a place where an entry stood and `승인` now stands
- **THEN** no request was sent for the press, and a press of `승인` 2 seconds after the card appeared is answered with `승인했어요`

#### Scenario: A button that changed under a press

- **WHEN** the card on D2 shows `이유 보내기` because `absent` is missing, a match brings `absent` into the vault, the card is drawn again with `승인` in that place, and the person presses there less than 1 second after it, and in another run a card with `승인` for `first` is drawn again with `이유 보내기` after a match took `first` away
- **THEN** each time no request was sent for the press, and the same press 2 seconds after the change is sent

### Requirement: A card keeps its place while the popup is open

A card that appears while the popup is open SHALL stand below those that are shown. The card of an approval that waits no longer SHALL stay in its place until the popup is closed, without its buttons. It SHALL keep the sentence of a press that the server took, and show `이미 끝난 요청이에요` without one, unless an answer of it may have arrived.

#### Scenario: A further approval while the person is about to press

- **WHEN** the popup shows an approval of A, an approval of another asking device comes, and that of A then ends
- **THEN** the card of the other one appears below that of A and stays where it appeared, and the card of A shows `이미 끝난 요청이에요` and no button

#### Scenario: A card that was answered in this popup

- **WHEN** the person presses `승인` at one card, `거절` at a second and `이유 보내기` at a third, the server takes each, and the popup stays open for 15 seconds
- **THEN** the three stay in their places with `승인했어요`, `거절했어요` and `이유를 보냈어요`, without a button

### Requirement: Nothing of a question is kept in a storage

The extension SHALL keep nothing of a question, neither its bytes nor what it opens to, and not the name of the asking device of a card, in one of its storages. It SHALL hold the opened questions in memory alone, and only while the vault is open. Of the approvals, only the number on the icon SHALL outlast them.

#### Scenario: The storages while an approval waits and after a lock

- **WHEN** A asks for `absent` for the program `claude`, the popup of D2 is opened, each storage of the extension is read, the vault of D2 locks, and each storage is read again
- **THEN** none held `absent`, `claude` or `작업실 맥`, in clear, in base64 or in base64url, or the bytes of the question, and D2 shows none of the three until its vault is open again
