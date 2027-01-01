## MODIFIED Requirements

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
