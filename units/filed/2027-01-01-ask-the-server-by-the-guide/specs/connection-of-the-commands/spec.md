## MODIFIED Requirements

### Requirement: An asking device that its Mac did not keep is ended

When the host does not answer `asking-device-connect` with `ok` true, the device SHALL end the asking device that it added, and the page SHALL show the sentence of a Mac that makes no keys.

#### Scenario: A host that fails at the second step

- **WHEN** the server answers `POST /api/asking-devices` with 201, and the host then ends without an answer, and in another run answers `bad-request`
- **THEN** each time the device sends `POST /api/asking-devices/<the new id>:end`, and the page shows the sentence, the button, and no new asking device in the list

### Requirement: A device ends the asking devices that it added and that its Mac does not hold

When the page of a connected device is opened and its host answers `asking-device-status` with `installed` true, the device SHALL send `POST /api/asking-devices/<id>:end` for each asking device of the list of the server that it added, that has not ended and whose id is not the `device` of that answer, and show the list as it stands after these ends. For another answer of the host, and for none, it SHALL send no such end.

#### Scenario: An asking device whose answer was lost

- **WHEN** the server took `POST /api/asking-devices` of D1 and its answer was lost, the person presses the button again, which connects M as A, and the page of D1 is opened again
- **THEN** one end was sent, for the asking device of the first press, and the page shows A and not that one

#### Scenario: An end that the server did not take

- **WHEN** the host kept no connection, the server answered the end of the asking device that was not kept with 503, and gives no answer to the one of the next opening of the page, and the page is opened once more
- **THEN** each opening sent the end, and after the last the page shows no such asking device

#### Scenario: A Mac that went to another account

- **WHEN** a device of another account connected the commands of M after D1 had, and the page of D1 is opened on M
- **THEN** D1 sent the end of A, and its list does not show A

#### Scenario: Asking devices that are not of this kind

- **WHEN** the page of D1 is opened while M holds A, D2 added an asking device for another Mac, and D1 added one that has ended
- **THEN** no end is sent

#### Scenario: A host that says nothing of the connection

- **WHEN** the page of D1, which added A, is opened where the host answers `installed` false, where it answers `unknown-type`, and where no host answers
- **THEN** no end is sent, and the list shows A

### Requirement: A person ends the connection of the commands of a Mac after a confirmation

Each row of that list SHALL have the button `연결 끊기`. Pressing it SHALL ask `<name>의 명령 연결을 끊을까요? 다시 쓰려면 그 Mac에서 새로 연결해야 해요`, with the buttons `연결 끊기` and `취소`. Only `연결 끊기` of the question SHALL send `POST /api/asking-devices/<id>:end`. After the answer 200 the page SHALL show the list again with `<name>의 명령 연결을 끊었어요`.

#### Scenario: An end from another device

- **WHEN** the person of D2 presses `연결 끊기` at A, which the list names `작업실 맥`, and confirms
- **THEN** the question reads `작업실 맥의 명령 연결을 끊을까요? 다시 쓰려면 그 Mac에서 새로 연결해야 해요`, one end was sent, and the page shows the list without A and `작업실 맥의 명령 연결을 끊었어요`

#### Scenario: `취소`

- **WHEN** the person presses `연결 끊기` at A and then `취소`
- **THEN** no request is sent, and the list shows A

### Requirement: The page shows what the server lists after an end that was not answered with 200

After an answer other than 200 to `POST /api/asking-devices/<id>:end` of a person, and after none, the page SHALL read the list again and show it. It SHALL show `지금 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요` only when that list holds the asking device as one that has not ended, or could not be read.

#### Scenario: An asking device that is gone

- **WHEN** the person of D2 confirms the end of A, the server answers it with 404, and in another run took it and its answer was lost, and the list that is read after it holds A as ended or not at all
- **THEN** each time one end was sent, and the page shows the list without A, and no sentence of a failure

#### Scenario: An end that did not happen

- **WHEN** the person of D2 confirms the end of A, the server answers it with 503, and the list that is read after it holds A as not ended, and in another run is answered 503 too
- **THEN** each time the page shows the sentence, and in the first run A in the list
