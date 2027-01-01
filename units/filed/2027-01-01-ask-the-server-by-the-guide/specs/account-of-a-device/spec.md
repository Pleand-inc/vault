## ADDED Requirements

### Requirement: The extension reads the reason of a refusal in both forms

A refusal of the server SHALL have the same effect in the extension when its body holds `error` with `code` and `message`, when it holds `reason`, and when it holds both, with `code` and `reason` the same word. A value that the server gives beside them, such as `time`, SHALL be read beside each of the three.

#### Scenario: Ten Macs and keys that are taken

- **WHEN** `POST /api/asking-devices` is answered 409 with `another-state`, and in another run with `keys-are-taken`, each in each of the three forms
- **THEN** each time with `another-state` the page shows `명령을 연결한 Mac이 이미 10대예요. 쓰지 않는 Mac의 연결을 끊고 다시 시도해 주세요`, and each time with `keys-are-taken` `이 Mac의 명령을 연결하지 못했어요. 잠시 뒤에 다시 시도해 주세요`

#### Scenario: The time of the server

- **WHEN** `PUT /api/keys/recovery`, `PUT /api/keys/admission`, `DELETE /api/keys/admission` and the end of a device are each answered 401 with a `time` in each of the three forms
- **THEN** each answer is read as a refusal with the status 401 and that `time`

## MODIFIED Requirements

### Requirement: A connected device signs each of its requests

A connected device SHALL send each request that is not made with a ticket with the headers `vault-person` and `vault-device`, which hold the identifiers that the server gave it, `vault-time` and `vault-signature`. The signature SHALL be the 64 bytes `r ‖ s` of ECDSA on P-256 with SHA-256, by its key for signatures, over five lines joined by a line feed: the address of the server of its connection, the method, the path with its query, the value of `vault-time`, and the SHA-256 of the bytes of the body, of no byte when there is no body, in base64url.

#### Scenario: A request without a body and one with a body

- **WHEN** a connected device sends `GET /api/devices`, and `PUT /api/keys/recovery` with a body
- **THEN** `vault-person` and `vault-device` of each are the identifiers of the answer that connected the device, the signature of each holds, under the public key that the device sent as `signaturePublicKey`, over the five lines of that request, and the fifth line of the first is the SHA-256 of no byte

#### Scenario: A path with a query

- **WHEN** a signed request goes to a path with a query
- **THEN** the third line is the path with the question mark and the query, as the request line holds them

#### Scenario: A path that ends with an act

- **WHEN** a connected device ends a device whose identifier holds a slash and a space
- **THEN** the second line is `POST`, the third the path with the identifier percent-encoded and then `:end`, as the request line holds it, and the fifth the SHA-256 of no byte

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
- **THEN** the question holds the two sentences on `플리앤드` and then, as its last sentence, `사무실 PC에서 연결한 Mac의 명령도 함께 끊겨요`
