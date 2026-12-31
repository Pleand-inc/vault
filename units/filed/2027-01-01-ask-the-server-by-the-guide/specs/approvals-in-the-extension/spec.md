## MODIFIED Requirements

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

### Requirement: The card offers to end the connection of the Mac that asks

Each card SHALL have the button `명령 연결 끊기`. On a press the card SHALL ask what the page of the account asks before the end of the connection of that Mac, with its two buttons, and its `연결 끊기` SHALL send `POST /api/asking-devices/<id>:end`. After the answer 200 the card SHALL show the sentence of the page for that end, and each card of that Mac SHALL be without a button to answer it.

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

After each answer to `POST /api/asking-devices/<id>:end` the popup SHALL have the background script send `GET /api/approvals` and `GET /api/asking-devices` at once, and show the cards as their answers have them. The card SHALL show the sentence of a request that failed when the end got no answer or the answer 503, and when it got another answer than 200, 401 and 404 and the list of the asking devices that is read after it holds the Mac as one that has not ended, or could not be read. After 404 it SHALL not show it.

#### Scenario: A Mac that is disconnected already

- **WHEN** D1 ended the connection of A, the person confirms `연결 끊기` at the card of A that D2 still shows, and the server answers 404
- **THEN** D2 sent `GET /api/approvals` and `GET /api/asking-devices` after it, and the card shows `이미 끝난 요청이에요`, no button and no sentence of a failure

#### Scenario: An end that the server answers in another way

- **WHEN** the person confirms `연결 끊기` at the card of A, the server answers 500, and the list that is read after it holds A as not ended, in another run is answered 503, and in a third holds A as ended while the approval waits no longer
- **THEN** in the first two the card shows `지금 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요` and its buttons, and in the third `이미 끝난 요청이에요`, no button and no sentence of a failure
