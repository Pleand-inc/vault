## MODIFIED Requirements

### Requirement: The keys of an asking device are made and used without a presence

The making of the two keys, a signature with the one and an agreement with the other SHALL ask for no presence.

#### Scenario: Keys that a program of Chrome makes and uses

- **WHEN** a person presses `이 컴퓨터의 명령 연결하기` in Chrome, whose host then starts `vault` once more and through it the helper, and a program that this host started has the helper sign a text with the key for signatures
- **THEN** the two keys are made, the wrapped key of the questions is opened with the one for encryption, the signature holds under the public key of the other, and no presence was asked

### Requirement: The page of the account offers to connect the commands of this Mac

On a connected device the page SHALL show the button `이 컴퓨터의 명령 연결하기` when the host answers `installed` true and the `device` of the answer is null or no asking device of the list that has not ended. For another answer of the host, and for none, it SHALL not show it.

#### Scenario: A Mac that can be connected

- **WHEN** the page of D1 is opened on M before its commands are connected, after they are, and after A was ended on D2
- **THEN** the page shows the button the first and the third time, and not the second

#### Scenario: A device that connects again

- **WHEN** D1 ended, with it A, which it had added, and the extension on M connects again to the same account
- **THEN** the page shows the button, and A not in the list

#### Scenario: A computer whose commands cannot be connected

- **WHEN** the page of a connected device is opened where the host answers `installed` false, where it answers `unknown-type`, and where no host answers
- **THEN** the page does not show the button, and shows the list of the devices as before

### Requirement: A press connects the commands of the Mac

On a press of `이 컴퓨터의 명령 연결하기` the device SHALL ask the host for the two public keys, send one signed `POST /api/asking-devices` with the two, `description` and `seal`, and after the answer 201 hand the host the address of its server, its person, the id of the answer and the wrapped key of the questions. When the host kept them, the page SHALL show `이 컴퓨터의 명령을 연결했어요` and the asking device in its list.

#### Scenario: A press

- **WHEN** the person of D1 presses the button on M, whose commands are not connected
- **THEN** one `POST /api/asking-devices` was sent, signed with the key of D1, with the public keys that the host gave, a seal that holds for the two and a description that opens with the second, the page shows the sentence and A in the list, and the connection that M keeps names the address of the server of D1, the person and A, and its wrapped key opens to the key of the questions of A

### Requirement: A Mac that is connected to another account is connected after a confirmation

When the host gives a `server` or a `person` that is not that of the device, a press of `이 컴퓨터의 명령 연결하기` SHALL ask `이 컴퓨터의 명령을 이 계정에 연결할까요? 지금 연결된 다른 계정에서는 끊겨요`, with the buttons `연결하기` and `취소`, before it does anything else. Only `연결하기` SHALL connect the commands.

#### Scenario: Another person and another server

- **WHEN** M is connected to the account of another person, and in another run to an account at another server, and the person of a device on M presses the button and then `연결하기`
- **THEN** each time the page asked that question before the host got `asking-device-keys`, and the Mac then holds the connection to the account of that device

#### Scenario: `취소` before another account

- **WHEN** M is connected to the account of another person, and the person of a device on M presses the button and then `취소`
- **THEN** no request went to the server for it, the host got no `asking-device-keys`, and M holds the connection that it held

#### Scenario: The same account again

- **WHEN** A was ended, M still holds its connection, and the person of D1 presses the button
- **THEN** the page asks nothing, and connects the commands

### Requirement: A Mac that makes no keys is not connected

When the host answers `asking-device-keys` without the two public keys, or gives no answer, the device SHALL send no `POST /api/asking-devices`, and the page SHALL show `이 컴퓨터의 명령을 연결하지 못했어요. 잠시 뒤에 다시 시도해 주세요`.

#### Scenario: A failure of `vault-key-presence`

- **WHEN** the person presses the button on a Mac where the helper ends with 1, and in another run on one whose host ends without an answer to `asking-device-keys`
- **THEN** each time the page shows the sentence and the button, and no request went to the server for the press

### Requirement: An addition that the server does not take connects nothing

When the server answers `POST /api/asking-devices` with a refusal other than 409 `another-state`, the device SHALL ask the host for no `asking-device-connect`, and the page SHALL show `이 컴퓨터의 명령을 연결하지 못했어요. 잠시 뒤에 다시 시도해 주세요` and the button.

#### Scenario: A server that refuses the addition

- **WHEN** the person presses the button, and the server answers the addition with 503, in another run with 429, and in a third with 409 `keys-are-taken`
- **THEN** each time the page shows the sentence and the button, and the host was asked for no `asking-device-connect`

### Requirement: The page says when ten Macs are connected

For the answer 409 `another-state` to `POST /api/asking-devices` the page SHALL show `명령을 연결한 컴퓨터가 이미 10대예요. 쓰지 않는 컴퓨터의 연결을 끊고 다시 시도해 주세요`, and the host SHALL get no `asking-device-connect`.

#### Scenario: An eleventh Mac

- **WHEN** the person has ten asking devices that have not ended, and presses the button on an eleventh Mac
- **THEN** the page shows the sentence and the button, the host got no `asking-device-connect`, and the Mac holds no connection of the commands

### Requirement: The page lists the Macs whose commands are connected

On a connected device the page SHALL show, from `GET /api/asking-devices`, under the heading `명령을 연결한 컴퓨터` one row for each asking device that has not ended: the name of its description, the mark `이 컴퓨터` for the one whose id the host gives, and the time at which it was added, told as that of a device is. Without such an asking device and without the button to connect the commands it SHALL show no such heading.

#### Scenario: Two Macs and one that ended

- **WHEN** on 25 December the account has A, added three minutes ago, an asking device of another Mac, which a third device added on 7 October of that year, and one that ended, and the pages of D1 and of D2 are opened
- **THEN** each page shows the heading and two rows with the names, A with `3분 전` and the other with `10월 7일`, and `이 컴퓨터` stands at A on D1 and nowhere on D2

#### Scenario: Nothing to connect and nothing connected

- **WHEN** the page is opened on a Windows computer, and the account has no asking device
- **THEN** the page does not show the heading

### Requirement: A server without asking devices leaves the page as it was

For an answer to `GET /api/asking-devices` that does not fit, and for no answer, the page SHALL show neither the heading `명령을 연결한 컴퓨터` nor the button to connect the commands, and the rest as before, but for the question before the end of a device, which holds what the requirement on that question gives.

#### Scenario: A server from before the asking devices

- **WHEN** the page of D1 is opened, and the server answers `GET /api/devices` as before and `GET /api/asking-devices` with 404
- **THEN** the page shows the list of the devices, and neither that heading nor that button

#### Scenario: A list that cannot be read

- **WHEN** the page of D1 is opened, and the server answers `GET /api/devices` as before and `GET /api/asking-devices` with 503, with 200 and a list whose element has no `seal`, and with no answer
- **THEN** each time the page shows the list of the devices with its buttons, and neither that heading nor that button

### Requirement: An asking device that the key of the account did not seal is shown as not confirmed

An asking device whose seal does not hold, or whose description does not open, SHALL be shown in the list under the name `확인되지 않은 컴퓨터`.

#### Scenario: Three asking devices

- **WHEN** the list of the server holds an asking device whose seal was made with another key, one whose seal is that of a device with its two public keys, and one whose description is no ciphertext
- **THEN** each is shown as `확인되지 않은 컴퓨터`, with `연결 끊기`

### Requirement: A person ends the connection of the commands of a Mac after a confirmation

Each row of that list SHALL have the button `연결 끊기`. Pressing it SHALL ask `<name>의 명령 연결을 끊을까요? 다시 쓰려면 그 컴퓨터에서 새로 연결해야 해요`, with the buttons `연결 끊기` and `취소`. Only `연결 끊기` of the question SHALL send `POST /api/asking-devices/<id>:end`. After the answer 200 the page SHALL show the list again with `<name>의 명령 연결을 끊었어요`.

#### Scenario: An end from another device

- **WHEN** the person of D2 presses `연결 끊기` at A, which the list names `작업실 맥`, and confirms
- **THEN** the question reads `작업실 맥의 명령 연결을 끊을까요? 다시 쓰려면 그 컴퓨터에서 새로 연결해야 해요`, one end was sent, and the page shows the list without A and `작업실 맥의 명령 연결을 끊었어요`

#### Scenario: `취소`

- **WHEN** the person presses `연결 끊기` at A and then `취소`
- **THEN** no request is sent, and the list shows A

### Requirement: The question before the end of a device says that the commands it connected end too

When an asking device that has not ended was added by the device that a person is about to end, the question at `연결 끊기` of that device SHALL end with `<name>에서 연결한 컴퓨터의 명령도 함께 끊겨요`, with the name under which the list shows the device, and at this device with `이 기기에서 연결한 컴퓨터의 명령도 함께 끊겨요`. When the list of the asking devices could not be read, it SHALL end with `<name>에서 연결한 컴퓨터가 있으면 그 명령도 함께 끊겨요`, and at this device with `이 기기에서 연결한 컴퓨터가 있으면 그 명령도 함께 끊겨요`. For a device that added none, and for a server that answers `GET /api/asking-devices` with 404, it SHALL hold no such sentence.

#### Scenario: Another device and this one

- **WHEN** the person presses `연결 끊기` at D1, which the list names `작업실 맥`, on the page of D2, and in another run on the page of D1
- **THEN** the first question ends with `작업실 맥에서 연결한 컴퓨터의 명령도 함께 끊겨요`, and the second with `이 기기에서 연결한 컴퓨터의 명령도 함께 끊겨요`

#### Scenario: A device that connected no commands

- **WHEN** the person presses `연결 끊기` at D2, at D1 after A was ended, and at D1 where the server answers `GET /api/asking-devices` with 404
- **THEN** none of the three questions holds such a sentence

#### Scenario: A question without the list of the asking devices

- **WHEN** the server answers `GET /api/asking-devices` with 503, and in another run not at all, and the person presses `연결 끊기` at D1, which the list names `작업실 맥`, on the page of D2, and at D1 on the page of D1
- **THEN** each time the first question ends with `작업실 맥에서 연결한 컴퓨터가 있으면 그 명령도 함께 끊겨요`, and the second with `이 기기에서 연결한 컴퓨터가 있으면 그 명령도 함께 끊겨요`

#### Scenario: The list after the end of a device

- **WHEN** the person ends D1 on the page of D2
- **THEN** the page of D2 shows neither D1 nor A

### Requirement: The page of a further account connects the commands to that account

What this spec says of the page of the account SHALL hold for the page of a further account with the connection of that account: the button, the press, the question before another account, the list and the ends. The page SHALL send each message about the connection with the identifier of its file as `furtherVault`, and `asking-device-connect` also with the address of its person as `account`.

#### Scenario: A press on the page of the further account

- **WHEN** M is connected to the first account, and the person `name@home.example` presses `이 컴퓨터의 명령 연결하기` on the page of the further one
- **THEN** the page asked nothing before it, one `POST /api/asking-devices` went to the server of the further account, signed by its device, the host got `asking-device-connect` with the identifier of the further file as `furtherVault` and `name@home.example` as `account`, the page shows `이 컴퓨터의 명령을 연결했어요` and the Mac with `이 컴퓨터`, and the page of the first account still shows its own

#### Scenario: The first account beside a further connection

- **WHEN** M is connected to the further account alone, and the page of the first account is opened
- **THEN** the page shows the button, no end was sent, and the Mac still holds the connection of the further account

#### Scenario: Each end of the further connection

- **WHEN** M is connected to both accounts, and the person ends the asking device of the further one on its page on M, and in another run on another device before that page is opened on M
- **THEN** each time the host got `asking-device-forget` with the identifier of the further file and none without it, and M holds the connection of the first account alone

#### Scenario: An asking device whose answer was lost

- **WHEN** the server of the further account took `POST /api/asking-devices` of the page and its answer was lost, the person presses the button again, and the page of the further account is opened again while M is connected to the first account too
- **THEN** one end was sent, to the server of the further account and for the asking device of the first press

#### Scenario: A file that went to another account

- **WHEN** M holds the connection of a further file, the file was then connected to the account of another person, and that person presses the button and then `연결하기`
- **THEN** the page asked `이 컴퓨터의 명령을 이 계정에 연결할까요? 지금 연결된 다른 계정에서는 끊겨요` before the host got `asking-device-keys`, and the Mac then holds the connection to the new account for that file

### Requirement: The host on Windows does an act on the connection by the `vault` in WSL

On Windows the host SHALL do each of `asking-device-status`, `asking-device-keys`, `asking-device-connect`, `asking-device-settings` and `asking-device-forget` by a program that it starts with the words of `start` in `vault\vault-in-wsl.json`, which the spec `key-program-under-wsl` describes, then `part`, `asking-device` and the word of the act. It SHALL read that file anew for each request, in the folder that `%LOCALAPPDATA%` names, whatever folder that is, hand the program the same input as it hands its own file on a Mac, and answer from its output and its status as on a Mac. The connection, its keys and its settings stand in the Linux, and the host SHALL keep nothing of them on Windows. The program SHALL get no window.

What this spec says of a connected Mac then holds for the Linux of that `vault`.

#### Scenario: The five acts

- **WHEN** `%LOCALAPPDATA%` names a folder of the test, the file there names a program with two words after it, one of them with a space, and the host on Windows gets `asking-device-status`, and each of the five requests for a further account of the page
- **THEN** each time the program was started once with the two words, `part`, `asking-device` and `status`, `keys`, `connect`, `settings` or `forget`, its standard input held what the request gave, and the answer of the host holds what the program wrote, and no file was written on Windows

#### Scenario: A refusal and a fault

- **WHEN** the program of the file ends with 2 for each of the five requests, and in another run with 1
- **THEN** the host answers each request with `bad-request` in the first run, and in the second `asking-device-status` with `installed` false and each other one with the error `asking-device`, which `asking-device-keys` also gives for a program that ends with 0 and writes no JSON

#### Scenario: An install while the host goes on

- **WHEN** the host on Windows gets `asking-device-status` without the file, again after an install wrote it, `asking-device-forget` after a second install wrote other words, and `asking-device-status` after the file was deleted
- **THEN** the first and the last answer have `installed` false, and the two between them were done with the words of the first and of the second install

#### Scenario: A connection of the commands in WSL

- **WHEN** a person installed `vault` with `scripts/install-in-wsl.sh` on a computer with Windows 11 and a TPM, presses `이 컴퓨터의 명령 연결하기` on the page of their account in Chrome on Windows, allows a key to that computer, and runs `vault key run` with the key in the Linux
- **THEN** the page shows `이 컴퓨터의 명령을 연결했어요`, the command is started without an approval, and no window of a console was shown
