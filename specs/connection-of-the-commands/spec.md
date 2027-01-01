# connection-of-the-commands

## Purpose

States how a person connects the commands of a Mac to their account from the page of the account, which keys the Mac makes for it, what the extension and the Mac hand each other, what the Mac keeps and when it forgets it, and how the page lists the connected Macs and ends one.

An asking device is the identity under which the commands of one Mac ask the devices of a person: an id that the server gave it and two key pairs. It is no device of the account: it holds no key of the account and reads no entry. The key of the questions of an asking device is the one symmetric key that it shares with the devices of the account. The connection of the commands is what `vault` keeps on the Mac of an asking device: the address of the server, the person, the id, the handles of the two private keys and the wrapped key of the questions. A connected Mac is one that holds such a connection.

The host does an act on the connection by starting the file of `vault` itself once more, with the words `part asking-device` that the spec `keys-for-commands` gives. The `vault` that is started so asks the helper for each act that needs a key of the Secure Enclave. The helper is that of the spec `keys-for-commands`, a part of `vault` on macOS.

The server is the one that `docs/requests-of-the-server.md` describes. The server ends the asking devices that a device added when that device ends. The account, the key of the account, the key of the descriptions, a connected device and the page of the account are those of the spec `account-of-a-device`. The host and its messages are those of the spec `host-of-the-extension`, and the settings file and the presence of a person those of the spec `keys-for-commands`.

In the scenarios D1 and D2 are connected devices of one person. D1 is the extension on the Mac M. M is a connected Mac whose asking device is A, and D1 added A, unless a scenario says otherwise.

## Requirements

### Requirement: The host says whether the commands of the Mac can be connected

For `asking-device-status` the host SHALL give `installed` true on macOS, where the helper that makes the keys of a connection is a part of `vault`. On Linux it SHALL give it true when `vault-key-presence` is in the folder that holds the file of `vault` itself, and else false. On Windows it SHALL give it true when the `vault` in WSL answers, and else false. With `installed` true it SHALL give `server`, `person` and `device` as the connection that the Mac holds has them, or null for each without a connection, and with `installed` false null for each.

#### Scenario: A Mac that is connected and one that is not

- **WHEN** the host gets `asking-device-status` on M, on a Mac where `scripts/install.sh` installed `vault` and that holds no connection of the commands, and on such a Mac on which a release was installed
- **THEN** the answers have `installed` true, the first the address of the server, the person and the id of A, and the two others null for each of the three

#### Scenario: A computer whose commands cannot be connected

- **WHEN** the folder of the settings file holds the file `vault-key-connection.json` of a connection, and the host gets `asking-device-status` on Linux without `vault-key-presence` beside `vault`, on Linux with a `vault-key-presence` in a folder of `PATH` alone, and on Windows without `vault\vault-in-wsl.json`, with one that is no JSON, with one whose `start` is empty, with one that names a program that is not there, and with one whose program ends with 1 or writes no JSON
- **THEN** each answer has `installed` false, and null for `server`, `person` and `device`

#### Scenario: A Windows whose `vault` in WSL answers

- **WHEN** the program that `vault\vault-in-wsl.json` names writes a connection, and in another run null for its three values
- **THEN** the first answer has `installed` true with the three values of that connection, and the second `installed` true and null for each

#### Scenario: A connected Mac that lost its `vault-key-presence`

- **WHEN** M was connected by an earlier install with a file `vault-key-presence` beside `vault`, `scripts/install.sh` took that file away, and the host gets `asking-device-status`
- **THEN** the answer has `installed` true, and the address of the server, the person and the id of A

#### Scenario: A `vault` that is started through a link

- **WHEN** the host is started on Linux through a link in a folder that holds no `vault-key-presence` to a `vault` with one beside it, and in another run through a link beside a `vault-key-presence` to a `vault` whose own folder holds none
- **THEN** the first answer to `asking-device-status` has `installed` true, and the second false

### Requirement: The host gives the public keys of a new asking device

For `asking-device-keys` the host SHALL give `encryptionPublicKey` and `signaturePublicKey`, the 65 bytes of the uncompressed points of two new key pairs on P-256, in base64url. Each such request SHALL make two new key pairs in the place of those that wait for a connection, and SHALL leave the connection that the Mac holds as it is.

#### Scenario: Two requests

- **WHEN** the host on M gets `asking-device-keys` twice
- **THEN** the four public keys differ, each is base64url of 65 bytes that start with the byte 4 and are a point of P-256, and the file of the connection has the bytes that it had

#### Scenario: Keys that a further request replaced

- **WHEN** the host gets `asking-device-keys` twice, then `asking-device-connect` with a key of the questions that was wrapped for the first pair, and then with one that was wrapped for the second
- **THEN** the first `asking-device-connect` is answered `bad-request`, and the second has `ok` true

### Requirement: The private keys of an asking device stay in the Secure Enclave of its Mac

The helper SHALL make the two private keys in the Secure Enclave, and nothing SHALL hold more of them than a handle that this Secure Enclave made.

#### Scenario: What the Mac keeps

- **WHEN** M was connected, and each file that `vault` wrote, each output of `vault` and of its parts, the helper among them, each message between the extension and the host, and each item that `vault` put into the keychain is read
- **THEN** none holds a private key that makes a signature of A or opens the wrapped key of the questions without the Secure Enclave of M

#### Scenario: The two handles

- **WHEN** M was connected, and the two handles of its connection are opened on M as keys of the Secure Enclave
- **THEN** each opens, and their public keys are `encryptionPublicKey` and `signaturePublicKey` of A

#### Scenario: The program that makes the keys

- **WHEN** a program of the test that gives two known public keys stands in the place of the helper, as `vault-key-presence` beside a `vault` that is built for the tests, another one that gives two others stands in a folder of `PATH`, and the host gets `asking-device-keys`
- **THEN** the answer holds the public keys of the first

### Requirement: The keys of an asking device are made and used without a presence

The making of the two keys, a signature with the one and an agreement with the other SHALL ask for no presence.

#### Scenario: Keys that a program of Chrome makes and uses

- **WHEN** a person presses `이 컴퓨터의 명령 연결하기` in Chrome, whose host then starts `vault` once more and through it the helper, and a program that this host started has the helper sign a text with the key for signatures
- **THEN** the two keys are made, the wrapped key of the questions is opened with the one for encryption, the signature holds under the public key of the other, and no presence was asked

### Requirement: The keys of an asking device are used while the screen is not locked

A signature and an agreement with the two keys SHALL succeed while a person is logged in to the Mac and its screen is not locked. When the Secure Enclave refuses the use of a key with `errSecInteractionNotAllowed`, as it does while the screen is locked, the helper SHALL end the acts `sign` and `open` with the status 5, SHALL write a message that names the locked screen to its standard error, and SHALL ask for no presence. It SHALL end with 5 for no other failure.

#### Scenario: A locked screen

- **WHEN** a person logged in to M and locked its screen, a program that was started before that has the helper sign a text with the key of A for signatures and open the wrapped key of the questions with its key for encryption, and the same program does both once more after the person unlocked the screen
- **THEN** while the screen was locked each act ended with 5, wrote a message that names the locked screen to its standard error and nothing to its standard output, and no presence was asked, and after the unlock the signature holds under `signaturePublicKey` of A and the wrapped key of the questions opens

#### Scenario: A Mac that was started again

- **WHEN** M was connected and is started again, and its person logs in
- **THEN** a signature with the key of A for signatures holds, the wrapped key of the questions opens, and no presence was asked

#### Scenario: A failure that is no refusal of a locked Mac

- **WHEN** the screen of M is not locked, and the helper is to sign with bytes that are no key of the Secure Enclave of M, and to open a ciphertext that was wrapped for another key
- **THEN** the first ends with 1 and the second with 4, and neither message names a locked screen

### Requirement: The host keeps the connection that the extension gives

For `asking-device-connect` with `server`, `person`, `device` and `questionKey` the host SHALL keep them with the handles of the key pairs that wait, in the place of the connection that the Mac held, and answer `ok` true.

#### Scenario: A first connection and a second one

- **WHEN** the host on a Mac without a connection of the commands gets `asking-device-keys` and `asking-device-connect`, and then both again with another `server`, `person` and `device`
- **THEN** both answers of `asking-device-connect` have `ok` true, `asking-device-status` gives the first `server`, `person` and `device` after the first and the second of each after the second, and with the handles that the Mac keeps then its wrapped key opens and a signature holds under the second `signaturePublicKey`

### Requirement: A connection that could not be used is not kept

The host SHALL answer `asking-device-connect` with `bad-request`, and leave the connection that the Mac held as it was, when `server` is no address of a server as the page of the account takes one, `person` or `device` is no UUID in lower case, no key pairs wait, or `questionKey` does not open with the private key that waits.

#### Scenario: Each fault

- **WHEN** the host on M gets `asking-device-connect` with the server `http://vault.company.example`, with a `person` in upper case and with one that is no UUID, with a `device` in upper case, with a `questionKey` that was wrapped for other key pairs, and, while no key pairs wait, with the values of the connection that M holds
- **THEN** each answer is `bad-request`, and the file of the connection has the bytes that it had

### Requirement: The connection of the commands is read by its owner alone

`vault` SHALL keep the connection, and the handles of the key pairs that wait for one, each in a file of its own in the folder of the settings file, with the mode 0600. The file of the connection SHALL be `vault-key-connection.json`.

#### Scenario: The file of a connection

- **WHEN** M was connected
- **THEN** the file stands in the folder of the settings file and has the mode 0600 and the owner who runs Chrome, and the settings file has the bytes that it had

#### Scenario: The file of the keys that wait

- **WHEN** the host got `asking-device-keys` on a Mac without a connection of the commands, and in another run on M, and no `asking-device-connect` followed yet
- **THEN** each time each file that holds a handle of the two new keys stands in the folder of the settings file and has the mode 0600 and the owner who runs Chrome, and on M the file of the connection has the bytes that it had

#### Scenario: A connection that an earlier install kept

- **WHEN** the folder of the settings file holds the file `vault-key-connection.json` as the `vault-key` of an earlier install wrote it, with the fields `server`, `person`, `device`, `questionKey` and `keys`, and the host gets `asking-device-status`
- **THEN** the answer has `installed` true and the `server`, the `person` and the `device` of that file

### Requirement: No argument, no variable and no file on the way carries a value of the connection

Between the host, the `vault` that it starts and the helper, a value of the connection and a handle of a key SHALL go to a program that is started over its standard input alone, and come from it over its standard output alone.

#### Scenario: What the started programs are given

- **WHEN** the host gets `asking-device-keys`, `asking-device-connect`, `asking-device-status`, `login-ask`, whose login is given, and `asking-device-forget`, in another run on M a `login-ask` that ends with `server-not-reached`, and in one more a `login-ask` that ends with `failed` because the settings file holds no JSON, and starts `vault` once more for each, which starts the helper for the keys, for the wrapped key and for each signature
- **THEN** no argument, no variable and no standard error of one of these programs holds the address of the server, the person, the device, the wrapped key or a handle, and no file holds one of them at any time but those that `vault` keeps, and what it writes in their folder to put them in place

### Requirement: The Mac forgets its connection when the extension says that it ended

For `asking-device-forget` with `device` the host SHALL remove the connection that the Mac holds, with its handles and its wrapped key, when that `device` is its asking device, and leave it as it is when it is another one. It SHALL answer `ok` true in both cases, and also when the Mac holds no connection.

#### Scenario: The connection that is named and another one

- **WHEN** the host on M gets `asking-device-forget` with the id of another asking device, then with that of A, and then with that of A once more
- **THEN** each answer has `ok` true, the file of the connection has the bytes that it had after the first and is gone after the second, and `asking-device-status` then gives `installed` true and null for `device`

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

### Requirement: The page says when ten Macs are connected

For the answer 409 `another-state` to `POST /api/asking-devices` the page SHALL show `명령을 연결한 컴퓨터가 이미 10대예요. 쓰지 않는 컴퓨터의 연결을 끊고 다시 시도해 주세요`, and the host SHALL get no `asking-device-connect`.

#### Scenario: An eleventh Mac

- **WHEN** the person has ten asking devices that have not ended, and presses the button on an eleventh Mac
- **THEN** the page shows the sentence and the button, the host got no `asking-device-connect`, and the Mac holds no connection of the commands

### Requirement: The seal of an asking device is made with a key of its own

`seal` SHALL be the 32 bytes of HMAC-SHA256 over the 65 bytes of `encryptionPublicKey` followed by the 65 bytes of `signaturePublicKey`, with the key of the seals of asking devices, which is 32 bytes of HKDF-SHA256 from the key of the account, with a salt of no byte and the name `pleand-vault/account/asking-seal/v1`.

#### Scenario: The seal of known keys

- **WHEN** the key of the account is the bytes 0 to 31 and the two public keys are two fixed points
- **THEN** the seal equals what another implementation of HKDF-SHA256 and HMAC-SHA256 gives, and differs from the seal that a device with the two public keys has

### Requirement: The description of an asking device is the name of the device that connected it

`description` SHALL be made as the spec `account-of-a-device` gives the description of a device, from the name of the device that the person pressed the button on, with the 65 bytes of `signaturePublicKey` of the asking device as associated data.

#### Scenario: A named device

- **WHEN** the settings of D1 name it `작업실 맥`, and its person connects the commands of M
- **THEN** the description of A opens, with the key of the descriptions and the public key of A for signatures, to that name, and with the public key of D1 for signatures it does not open

#### Scenario: A long name and none

- **WHEN** the name of D1 in its settings has 70 characters, and in another run is empty, and its person connects the commands of M
- **THEN** the description of A opens to the first 64 of them, and in the other run to `Mac`

### Requirement: The key of the questions belongs to one asking device

The key of the questions SHALL be 32 bytes of HKDF-SHA256 from the key of the account, with a salt of no byte and, as the name, the bytes of `pleand-vault/account/question/v1` followed by the 65 bytes of `encryptionPublicKey` and the 65 bytes of `signaturePublicKey` of the asking device.

#### Scenario: Two asking devices of one account

- **WHEN** the key of the account is the bytes 0 to 31, and the key of the questions is made for two asking devices with fixed points
- **THEN** each equals what HKDF-SHA256 of another implementation gives, and the two differ

### Requirement: The key of the questions reaches its Mac wrapped for the asking device

`questionKey` SHALL be the byte 1, the 65 bytes of the public key of a new key pair of ECDH on P-256, 12 random bytes, and the output of AES-256-GCM of the 32 bytes of the key of the questions. The key that wraps SHALL be the 32 bytes of HKDF-SHA256 from the 32 bytes of ECDH between the new private key and `encryptionPublicKey`, with the 65 bytes of the new public key followed by the 65 bytes of `encryptionPublicKey` as the salt and `pleand-vault/approval/question-key/v1` as the info. The associated data SHALL be the UTF-8 bytes of three lines joined by a line feed: `pleand-vault/approval/question-key/v1`, the person and the asking device.

#### Scenario: A wrapped key opened outside the vault

- **WHEN** a key of the questions is wrapped for a key pair of the test, and opened by a computation outside the extension with its private key, once with the asking device of the wrapping in the associated data and once with another
- **THEN** it has 126 bytes and starts with the byte 1, the first opens to the key of the questions, and the second does not open

#### Scenario: Two wrappings of one key

- **WHEN** one key of the questions is wrapped twice for one asking device
- **THEN** the public keys of the two wrappings differ, and so do their 12 bytes after the public key

#### Scenario: What the host sees

- **WHEN** a person connects the commands of M, and each message between the extension and the host is read
- **THEN** none holds the key of the questions or the key of the account

### Requirement: The key of the questions stands in clear nowhere on the Mac

Nothing that `vault` prints or writes into a file SHALL hold the key of the questions, other than the answer of the helper on its standard output, which goes to the `vault` that started it alone. The helper SHALL write no file. The extension SHALL make the key from the key of the account whenever it needs it, and keep it in none of its storages.

#### Scenario: The files and the output of a connection

- **WHEN** a person connects the commands of M, and in another run the host gets a `questionKey` that opens and a `person` that is no UUID, and each file and each output of `vault` and of its parts is read
- **THEN** none but the answer of the helper to `open` holds the 32 bytes of the key of the questions, or a part of 8 characters or more of it in base64, base64url or hexadecimal, and the standard output of the helper is a pipe that the `vault` that started it reads and no other program

#### Scenario: The key at each use

- **WHEN** a person connects the commands of M, the extension of D1 then opens the question of an approval of A twice, and each derivation from the key of the account is counted
- **THEN** the key of the questions was derived once for the connection and once more for each of the two openings

#### Scenario: The storages of the extension and the files of `vault-key-presence`

- **WHEN** a person connects the commands of M, and each storage of the extension of D1 is read, and each file that the helper opened for writing is listed
- **THEN** no storage holds the key of the questions in base64, base64url or hexadecimal, or as bytes, and the list is empty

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

### Requirement: The page shows what the server lists after an end that was not answered with 200

After an answer other than 200 to `POST /api/asking-devices/<id>:end` of a person, and after none, the page SHALL read the list again and show it. It SHALL show `지금 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요` only when that list holds the asking device as one that has not ended, or could not be read.

#### Scenario: An asking device that is gone

- **WHEN** the person of D2 confirms the end of A, the server answers it with 404, and in another run took it and its answer was lost, and the list that is read after it holds A as ended or not at all
- **THEN** each time one end was sent, and the page shows the list without A, and no sentence of a failure

#### Scenario: An end that did not happen

- **WHEN** the person of D2 confirms the end of A, the server answers it with 503, and the list that is read after it holds A as not ended, and in another run is answered 503 too
- **THEN** each time the page shows the sentence, and in the first run A in the list

### Requirement: The page has its Mac forget a connection that ended

The device SHALL send its host `asking-device-forget` with the id of the asking device that its Mac holds when that asking device was ended on the page of the device, by itself or with the device that added it, and when a list that the page read from the server holds it as ended.

#### Scenario: An end on the page of the Mac

- **WHEN** the person of D1 ends A on the page on M, and in another run ends D1 there
- **THEN** each time M holds no connection of the commands after the answer 200 of the server

#### Scenario: An end elsewhere

- **WHEN** A was ended on D2, and the page of D1 is opened on M
- **THEN** M holds no connection of the commands, and the page shows the button to connect them

#### Scenario: A connection that did not end

- **WHEN** the page of D1 is opened on M while the list holds A as not ended, while the list cannot be read, and while M is connected to another account, whose asking device the list does not hold
- **THEN** each time the host gets no `asking-device-forget`

#### Scenario: A host that did not forget

- **WHEN** the person of D1 ends A on the page on M, the host gives no answer to `asking-device-forget`, and the page is opened again
- **THEN** the host gets `asking-device-forget` with the id of A once more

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

### Requirement: The new parts of the page fit a narrow window

The page SHALL show the button to connect the commands, the list of the Macs, its questions and its messages without sideways scrolling at a width of 320 CSS pixels.

#### Scenario: A narrow window for the Macs

- **WHEN** the button, the list with a Mac whose name has 64 characters, the question at that Mac, the question before another account, and each message of this spec on the page are shown at a width of 320 CSS pixels
- **THEN** none scrolls sideways

### Requirement: The commands of a Mac have a connection for each account

What this spec says of the connection that the Mac holds and of the key pairs that wait for one SHALL hold for each account of the Mac by itself. `asking-device-status`, `asking-device-keys`, `asking-device-connect`, `asking-device-settings` and `asking-device-forget` SHALL be about the further account whose file has the identifier `furtherVault`, whether or not a file with that identifier is there, and about the first account when the message has no `furtherVault` or null. The first account and a further one are those of the spec `accounts-of-a-vault`. No message SHALL change the connection, the key pairs that wait or the copy of the settings of another account.

#### Scenario: Two connections

- **WHEN** M is connected to the first account and holds a copy of its settings, and the host gets `asking-device-keys` and `asking-device-connect` with the `furtherVault` of the further account, its server, its person and another asking device, and then `asking-device-status` without `furtherVault`, with null and with that of the further account
- **THEN** the first two answers of `asking-device-status` give the server, the person and the asking device of the first account, the third those of the further one, and the files of the connection and of the copy of the first account have the bytes that they had

#### Scenario: The first account is connected again

- **WHEN** M is connected to both accounts and holds a copy of the settings of each, and the host gets `asking-device-keys` and `asking-device-connect` without `furtherVault` and with another asking device
- **THEN** the files of the connection and of the copy of the further account have the bytes that they had

#### Scenario: Keys that wait for two accounts

- **WHEN** the host gets `asking-device-keys` without `furtherVault` and then with it, and then `asking-device-connect` for each of the two accounts with a key of the questions that was wrapped for its own pair
- **THEN** both answers of `asking-device-connect` have `ok` true

#### Scenario: The settings of a further account

- **WHEN** M is connected to both accounts and holds a copy of the settings of the first one, and the host gets `asking-device-settings` with the `furtherVault`, the asking device and a copy of the further account, and in another run with the asking device of the first account beside that `furtherVault`
- **THEN** the first answer has `ok` true and the second is `bad-request`, and each time the copy of the first account has the bytes that it had

#### Scenario: The settings of the first account beside a further one

- **WHEN** M is connected to both accounts and holds a copy of the settings of the further one, and the host gets `asking-device-settings` with the asking device and a copy of the first account, without `furtherVault` and in another run with null
- **THEN** each answer has `ok` true, and the copy of the further account has the bytes that it had

#### Scenario: The end of one connection

- **WHEN** M is connected to both accounts and holds a copy of the settings of each, and the host gets `asking-device-forget` with the `furtherVault` and the asking device of the further account, in another run with the asking device of the further account alone, and in a third with that of the first account alone
- **THEN** M holds the connection and the copy of the first account alone in the first run, those of both in the second, and those of the further account alone in the third

#### Scenario: Three accounts

- **WHEN** M is connected to the first account and to two further ones, and the host gets `asking-device-forget` for one of the further ones
- **THEN** M holds the connections of the two others

#### Scenario: A further file that is not there

- **WHEN** no further file has the identifier `furtherVault`, and the host gets `asking-device-keys`, `asking-device-connect` and `asking-device-status` with it
- **THEN** the answer of `asking-device-status` gives the asking device of that connection

#### Scenario: What is no identifier

- **WHEN** the host gets each of the five messages with the `furtherVault` of no byte, with one of 15 bytes, and with one that is no base64
- **THEN** each answer is `bad-request`, and the folder of the settings file holds the files that it held

### Requirement: The connection of a further account holds the address of its person

For `asking-device-connect` with `furtherVault` the host SHALL keep `account`, the address of the person, with the connection. It SHALL answer `bad-request`, and leave the connection that the Mac held as it was, when `account` is missing or is no text with one `@`, a character before it and one after it, or holds a blank or a control character. For the first account it SHALL keep no `account`.

#### Scenario: An address

- **WHEN** the host gets `asking-device-connect` for the further account with the `account` `name@home.example`, and a run then waits for an approval of that account
- **THEN** the line of the run begins with `name@home.example`

#### Scenario: What is no address

- **WHEN** M is connected to the further account, and the host gets `asking-device-connect` for it with keys that wait and a key of the questions that opens, without `account`, with null, with the number 7, and with each of the texts of no character, `name`, `@home.example`, `name@`, `name@home@example`, `na me@home.example`, and `name@home.example` with a line feed and with an escape character in it
- **THEN** each answer is `bad-request`, and the file of the connection has the bytes that it had

#### Scenario: An address for the first account

- **WHEN** the host gets `asking-device-connect` for the first account with the `account` `name@company.example`
- **THEN** the answer has `ok` true, and the file of the connection does not hold the address

### Requirement: The files of a further connection stand in a folder of their own

`vault` SHALL keep the connection of a further account, the key pairs that wait for it and the copy of its settings under the names that the files of the first account have, each with the mode 0600, in the folder `vault-key-accounts/<the identifier in lower-case hexadecimal>` in the folder of the settings file. Each folder that it makes for them SHALL have the mode 0700. A file in a folder with a name of another form SHALL be no connection.

#### Scenario: The files of a further account

- **WHEN** the host gets `asking-device-keys` for the further account, and in another run M is connected to it and got its settings
- **THEN** each file that `vault` wrote stands in that folder under the name that it has for the first account and has the mode 0600, both folders have the mode 0700, and the folder of the settings file holds no file more

#### Scenario: A folder with another name

- **WHEN** the file of the connection of the further account is copied into the folders `vault-key-accounts/old` and `vault-key-accounts/<the identifier in upper-case hexadecimal of another further account>`, the folder of the further account is taken away, and a run of `first` is started
- **THEN** the run sends no request to a server and asks at the Mac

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
