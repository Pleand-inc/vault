## MODIFIED Requirements

### Requirement: A person ends a device of the account after a confirmation

Each row of the list SHALL have the button `연결 끊기`. Pressing it at another device SHALL ask `<name>의 연결을 끊을까요? 끊으면 되돌릴 수 없어요`, with the name under which the list shows the device, followed by the sentences that the spec `entries-of-a-company` gives for a device that a company needs, by the sentence that the spec `connection-of-the-commands` gives for a device that connected the commands of a Mac, and the buttons `연결 끊기` and `취소`. Only the button `연결 끊기` of the question SHALL send `POST /api/devices/<identifier>:end`. The end that a device sends of itself SHALL go to the same address with its own identifier. After the answer 200 the page SHALL show the list again with `<name>의 연결을 끊었어요`, and after the answer 404 the list again without a sentence.

#### Scenario: Another device

- **WHEN** the person of D1 presses `연결 끊기` at D2, which the list names `사무실 PC`, and confirms
- **THEN** the question reads `사무실 PC의 연결을 끊을까요? 끊으면 되돌릴 수 없어요`, one `POST /api/devices/<D2>:end` is sent, and the page shows the list without D2 and `사무실 PC의 연결을 끊었어요`

#### Scenario: A device that was not sealed

- **WHEN** the person presses `연결 끊기` at a device that the list shows as `확인되지 않은 기기`, and confirms
- **THEN** the question reads `확인되지 않은 기기의 연결을 끊을까요? 끊으면 되돌릴 수 없어요`, and the sentence after it `확인되지 않은 기기의 연결을 끊었어요`

#### Scenario: `취소`

- **WHEN** the person presses `연결 끊기` at D2 and then `취소`
- **THEN** no request is sent, and the list shows D2

#### Scenario: A device that is gone

- **WHEN** the server answers the end of D2 with 404
- **THEN** the page sends no second end, reads the list again and shows no sentence of an end

#### Scenario: The end of the device itself

- **WHEN** the person of D1 presses `연결 끊기` at D1, and confirms
- **THEN** one `POST /api/devices/<D1>:end` is sent, and no other end

#### Scenario: A device that a company needs

- **WHEN** D1, which the list names `사무실 PC`, is the only device of a company `플리앤드`, and the person presses `연결 끊기` at it on D2, which is not enrolled for the company
- **THEN** the question reads `사무실 PC의 연결을 끊을까요? 끊으면 되돌릴 수 없어요`, then `플리앤드에서 승인하는 기기가 사무실 PC뿐이에요. 끊으면 새 기기를 정하고 모두 다시 승인을 받아야 해요`, and then `플리앤드의 항목을 여는 키가 사무실 PC에만 있어요. 끊으면 이 회사의 항목을 아무도 열 수 없어요`

#### Scenario: A device that a company needs and that connected a Mac

- **WHEN** D1, which the list names `사무실 PC`, is the only device of a company `플리앤드` and connected the commands of a Mac, and the person presses `연결 끊기` at it on D2, which is not enrolled for the company
- **THEN** the question holds the two sentences on `플리앤드` and then, as its last sentence, `사무실 PC에서 연결한 컴퓨터의 명령도 함께 끊겨요`

### Requirement: A device that ends itself forgets the account

`연결 끊기` at this device SHALL ask `이 기기의 연결을 끊을까요? 다시 쓰려면 연결 키로 새로 연결해야 해요`, followed by the sentences that the spec `entries-of-a-company` gives for a device that a company needs and by the sentence that the spec `connection-of-the-commands` gives for a device that connected the commands of a Mac, with the buttons `연결 끊기` and `취소`. On the confirmation the device SHALL record with its connection that its person ended it, and then send its own end. After the answer 200, and after an answer 401 to a request of a connection that holds that record, it SHALL remove the entries of each company, or keep them as entries of the person, as the spec `entries-of-a-company` says, then its connection, the server and the key of the account with it, and show the step of the server. On another answer it SHALL keep its connection, and SHALL send its own end again when the page is loaded.

#### Scenario: This device

- **WHEN** the person of D1 presses `연결 끊기` at D1, and confirms
- **THEN** the question reads `이 기기의 연결을 끊을까요? 다시 쓰려면 연결 키로 새로 연결해야 해요`, and after the answer 200 the storage of D1 holds neither the connection nor the key of the account and the page shows the step of the server with an empty field

#### Scenario: `취소` at the question

- **WHEN** the person of D1 presses `연결 끊기` at D1, and then `취소`
- **THEN** no end was sent, the connection has the bytes that it had, and the page shows the list of the devices

#### Scenario: This device in a company

- **WHEN** D1 is the only device of a company `플리앤드`, its file holds an entry of the company that was sent and one of its person, and the person presses `연결 끊기` at D1 and confirms
- **THEN** the question reads `이 기기의 연결을 끊을까요? 다시 쓰려면 연결 키로 새로 연결해야 해요`, then `플리앤드에서 승인하는 기기가 이 기기뿐이에요. 끊으면 새 기기를 정하고 모두 다시 승인을 받아야 해요`, and then `플리앤드의 항목을 여는 키가 이 기기에만 있어요. 끊으면 이 회사의 항목을 아무도 열 수 없어요`, and after the answer 200 the file was written without the entry of the company before the connection left the storage

#### Scenario: This device in a company, with a Mac that it connected

- **WHEN** D1 is the only device of a company `플리앤드` and connected the commands of a Mac, and the person presses `연결 끊기` at D1
- **THEN** the question holds the two sentences on `플리앤드` and then, as its last sentence, `이 기기에서 연결한 컴퓨터의 명령도 함께 끊겨요`

#### Scenario: An end that the server did not take

- **WHEN** the server answers the end of D1 with 503, and the page is loaded again while the server answers
- **THEN** after the first answer the storage of D1 holds its connection and the page shows the sentence of a moment to wait, and the page that is loaded again sends the end of D1 and, after its answer 200, holds no connection

#### Scenario: An end whose answer was lost

- **WHEN** the server took the end of D1, the answer did not come, and the page is loaded again
- **THEN** the end that the page sends again is answered 401, the storage of D1 holds no connection, and the page shows the step of the server and not `다시 연결`

### Requirement: The extension reads the reason of a refusal in both forms

A refusal of the server SHALL have the same effect in the extension when its body holds `error` with `code` and `message`, when it holds `reason`, and when it holds both, with `code` and `reason` the same word. A value that the server gives beside them, such as `time`, SHALL be read beside each of the three.

#### Scenario: Ten Macs and keys that are taken

- **WHEN** `POST /api/asking-devices` is answered 409 with `another-state`, and in another run with `keys-are-taken`, each in each of the three forms
- **THEN** each time with `another-state` the page shows `명령을 연결한 컴퓨터가 이미 10대예요. 쓰지 않는 컴퓨터의 연결을 끊고 다시 시도해 주세요`, and each time with `keys-are-taken` `이 컴퓨터의 명령을 연결하지 못했어요. 잠시 뒤에 다시 시도해 주세요`

#### Scenario: The time of the server

- **WHEN** `PUT /api/keys/recovery`, `PUT /api/keys/admission`, `DELETE /api/keys/admission` and the end of a device are each answered 401 with a `time` in each of the three forms
- **THEN** each answer is read as a refusal with the status 401 and that `time`
