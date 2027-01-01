# account-of-a-device

## Purpose

States how a person connects the Chrome extension to the server of a company, how the extension connects a device to the account of its person there, what the device makes and keeps for it, what it sends, how it signs, and how a person lists and ends the devices of the account.

A server is one that `docs/requests-of-the-server.md` describes. The settings of a server are what it answers to `GET /api/settings`: its address, its name, its domain of the mail and its domain of the passkeys. A server that answers at more than one address gives at each that address, and checks a signature against the address at which the request came. The step of the server is the one at which a person types the address of the server of their company. The account of a person is what the server keeps for that person. The key of the account is 32 random bytes that the devices of the person hold and the server never gets. The connection key is a key of 20 bytes that the person keeps, written as a recovery key of the vault is written, in 8 groups of 4 characters. The key of the file is the key that the file of the vault on a device is encrypted with. The page of the account is the page `account/account.html` of the extension.

The connection of a device is what it keeps of an account: the server of the connection, the address of the person, the key of the account, its own two key pairs, and, once the server took the device, the identifiers of the person and of the device. The server of a connection is the address, the name and the domain of the passkeys of the settings that the person connected to. A connection waits while the device has not learned that the server took it. A device is connected when its connection holds a server and the two identifiers and has not ended.

A connection without a server is one that an earlier version of the extension made, in which the address of the server was a value of the build. The address of a build is what `VAULT_SERVER_ADDRESS` gave the build. It serves such a connection alone.

The storages of the extension are `chrome.storage.local`, `chrome.storage.session`, and `localStorage`, `sessionStorage` and IndexedDB of its origin. Bytes go to the server and come from it as base64url without padding.

In the scenarios the server stands at `https://vault.company.example`, has the name `보기 회사`, the domain of the mail `company.example` and the domain of the passkeys `passkeys.company.example`, and is the one whose address the person sent on the page and that each connection holds, and the build has no address, where a scenario does not say otherwise.

## Requirements

### Requirement: The extension asks the server from the page of the account, from the options page for a passkey, and for a match of the entries and the approvals alone

The extension SHALL send a request to the server from the page of the account, from the options page for the settings of the server that a person names at `패스키로 금고 만들기` and for a passkey that a connected device adds, opens the vault with or takes out, as the spec `passkey-of-a-vault` gives the two, and from its background script for a match of the entries as the spec `entries-of-an-account` gives it, for the company matches that follow it as the spec `entries-of-a-company` gives them, for the words of the shops as the spec `passwords-that-the-vault-changes` gives them, for the approvals and the asking devices as the spec `approvals-in-the-extension` gives them, for the settings of the keys as the spec `settings-of-the-keys` gives them, for the keys that are allowed to a Mac as the spec `permissions-of-the-extension` gives them, for the keys that a computer offers as the spec `keys-offered-by-a-computer` gives them, for the uses at the computers as the spec `uses-of-keys` gives them, and for the server of a connection without one, and from no other part of it. On a device that is not connected, no part but the page of the account SHALL send one, except the request for the settings at `패스키로 금고 만들기` and the one for the server of a connection without one.

#### Scenario: A vault that a passkey makes

- **WHEN** a person makes a vault with `패스키로 금고 만들기`, locks it and opens it with the passkey
- **THEN** one request went to the address of the server, the `GET /api/settings` of the options page after `서버 찾기`

#### Scenario: A vault that is not connected

- **WHEN** a vault is made with a master password, unlocked, filled into a form, changed, shared with a paired device and locked, and the options page, the popup and the record of the uses of a key that the vault holds are opened, on a device that holds no connection, and a passkey is added, opens the vault and is taken out on one whose connection waits
- **THEN** no request went to the address of the server

#### Scenario: A connected device away from the page

- **WHEN** a vault is unlocked with the master password, filled into a form, changed, shared with a paired device and locked, and the options page and the popup are opened, on a connected device whose page of the account is closed and whose person is in no company
- **THEN** each request that went to the address of the server came from the background script, to `/api/entries`, to a path below it, to `/api/companies`, to `/api/words-of-the-shops`, to `/api/offered-keys` or to `/api/approvals`, and none came from the popup, from the options page or from a script of a web page

#### Scenario: An approval that is answered in the popup

- **WHEN** two approvals wait, and the person opens the popup, presses `승인` at the one and ends the connection of the Mac at the other, on a connected device whose page of the account is closed
- **THEN** the requests to `/api/approvals`, to `/api/asking-devices`, to a path below one of the two and to `/api/key-confirmation` came from the background script, and none came from the popup

#### Scenario: A setting of the keys that is confirmed

- **WHEN** a looser setting of the keys waits on a connected device whose page of the account is closed, and the person confirms it on the options page
- **THEN** the options page sent no request to the server

#### Scenario: Connections without a server

- **WHEN** in a build with the address of a server the vault is opened on a connected device whose connection holds no server, and on one whose connection without a server waits, each with its page of the account closed
- **THEN** the first request of each is a `GET /api/settings` of the background script, and the second device sends no other

#### Scenario: A member of a company away from the page

- **WHEN** an entry of a company is added in the popup and matched, on a connected device that shares the entries of that company and whose page of the account is closed
- **THEN** each request that went to the address of the server came from the background script, to `/api/entries`, to `/api/companies`, to a path below one of the two, to `/api/devices`, to `/api/words-of-the-shops`, to `/api/offered-keys` or to `/api/approvals`

#### Scenario: A passkey on a connected device away from the page

- **WHEN** a passkey is added, opens the vault and is taken out on a connected device whose page of the account is closed and whose person is in no company
- **THEN** each request that went to the address of the server came from the options page, to `/api/keys` or to a path below it, or from the background script, to `/api/entries`, to a path below it, to `/api/companies`, to `/api/words-of-the-shops`, to `/api/offered-keys` or to `/api/approvals`

#### Scenario: A vault that holds a key, away from the page

- **WHEN** a key of the person is changed and matched, on a connected device whose page of the account is closed and whose person is in no company, and the key is allowed to a Mac
- **THEN** the requests to `/api/allowed-keys`, to a path below it, to `/api/key-confirmation` and to `/api/asking-devices` came from the background script, and none came from the popup or from the options page

#### Scenario: The uses of the keys, away from the page

- **WHEN** a person opens the popup and presses `사용 기록`, on a connected device whose page of the account is closed and whose vault holds a key that a computer used
- **THEN** the requests to `/api/allowed-key-uses` and to `/api/asking-devices` came from the background script, and none came from the popup

#### Scenario: An offered key, away from the page

- **WHEN** a Mac offered a key, and a connected device whose page of the account is closed and whose person is in no company takes it into the vault and allows it to that Mac
- **THEN** the requests to `/api/offered-keys`, to a path below it, to `/api/asking-devices`, to `/api/key-confirmation`, to `/api/allowed-keys/<id>` and to `/api/entries` came from the background script, and none came from the popup or from the options page

### Requirement: The page asks nothing before its person asks on a device that is not connected

On a device that is not connected, the page SHALL send no request before its person pressed a button of the page.

#### Scenario: The page is opened and left

- **WHEN** the page is opened on a device that holds no connection, and on one whose connection waits, and nothing is pressed
- **THEN** no request went to the server

### Requirement: A connection changes nothing of the file of the vault

The extension SHALL write nothing to the file of the vault for a connection but the field `connectedAt` of the spec `passwords-that-the-vault-changes`, and that one only into a file that does not hold it.

#### Scenario: The file of the vault

- **WHEN** a device whose file holds `connectedAt` is connected, lists the devices, draws a new connection key and is ended
- **THEN** the host got no message that writes, and the file of the vault has the bytes that it had before

### Requirement: The page asks the server for a code for an address of the company

At the step of the address of a device that holds no connection, when the settings of the server hold `mailDomain`, the page SHALL show one field with the label `회사 메일` and the description `@<domain> 메일로 코드를 보내요`, with that domain, and the button `코드 받기`. A send with an address of that domain, without regard to case and to spaces around it, SHALL send `POST /api/codes` with that address, and on the answer 202 SHALL show the step of the code. An address of another domain, or none, SHALL send nothing and show `@<domain> 메일을 입력해 주세요` at the field.

#### Scenario: The step of the address

- **WHEN** the person sent the address of the server on a device that holds no connection
- **THEN** the page shows the heading `회사 계정에 연결`, the field with the label `회사 메일` and the description `@company.example 메일로 코드를 보내요`, and the button `코드 받기`

#### Scenario: An address of the company

- **WHEN** a person types ` Name@Company.example ` and presses `코드 받기`
- **THEN** one `POST /api/codes` holds `name@company.example`, and the page shows `name@company.example로 코드를 보냈어요`, the field `메일로 온 코드`, and the buttons `연결`, `코드 다시 받기` and `메일 주소 바꾸기`

#### Scenario: Another address

- **WHEN** a person sends `name@example.com`, and then nothing
- **THEN** no request went to the server, and the field keeps what was typed and shows the message `@company.example 메일을 입력해 주세요`

### Requirement: A device that holds a key of an account asks for a code for the address of that account alone

On a device whose connection holds a server and waits or ended, the step of the address SHALL show the name and the address of the server of the connection, the address of the connection as text, with the sentence `<address>로 코드를 보내요`, and the buttons `코드 받기` and `서버 주소 바꾸기`, and no field, and the step of the code SHALL have no button `메일 주소 바꾸기`.

#### Scenario: A connection that waits, and one that ended

- **WHEN** the page of a device whose connection for `name@company.example` waits is at the step of the address, and that of a device whose connection for that address ended is at it after `다시 연결`
- **THEN** each shows `보기 회사`, `https://vault.company.example`, `name@company.example로 코드를 보내요`, `코드 받기` and `서버 주소 바꾸기`, and no field, `코드 받기` sends `POST /api/codes` with that address to that server and no `GET /api/settings` before it, and the step of the code shows no `메일 주소 바꾸기`

### Requirement: The step of the code gives a new code and goes back to the address

At the step of the code, `코드 다시 받기` SHALL send `POST /api/codes` with the address of the step again, empty the field of the code and show `코드를 다시 보냈어요`. `메일 주소 바꾸기` SHALL show the step of the address with an empty field and send nothing.

#### Scenario: A new code

- **WHEN** a person types `123` and presses `코드 다시 받기` at the step of the code for `name@company.example`
- **THEN** one more `POST /api/codes` holds that address, and the step of the code shows `코드를 다시 보냈어요` and an empty field

#### Scenario: Another address

- **WHEN** a person presses `메일 주소 바꾸기`
- **THEN** the page shows the step of the address with an empty field, and no request is sent

### Requirement: The page shows the state that the device holds each time it is loaded

The page SHALL show, each time it is loaded, the list of the devices on a connected device, the sentence of an ended connection on a device whose connection holds a server and ended, the step of the address on a device whose connection holds a server and waits, and the step of the server otherwise. It SHALL keep the two addresses that were typed, the settings of the server, the code and the step of a flow in its memory alone, and write none of them to a storage of the extension, but the server and the address of the person that a connection holds.

#### Scenario: A reload in the middle of a flow

- **WHEN** the page is loaded again at the step of the code on a device that holds no connection
- **THEN** it shows the step of the server with an empty field, and no storage of the extension holds one of the two addresses that were typed, the name or a domain of the server, or the code

#### Scenario: A reload on a connected device and on one that ended

- **WHEN** the page of a connected device is loaded again, and that of a device whose connection ended
- **THEN** the first shows the list of the devices, and the second `이 기기의 연결이 끊겼어요`

#### Scenario: A reload on a device whose connection waits

- **WHEN** the page of a device whose connection waits is loaded again at the step of the code
- **THEN** it shows the step of the address with the name and the address of the server of the connection, and no request was sent

### Requirement: A press waits for its answer

While a request that a press started has no answer, the page SHALL show `확인하는 중이에요`, and a further press of a button of the page SHALL send nothing.

#### Scenario: Two presses of `연결`

- **WHEN** a person presses `연결` at the step of the code twice before the server answers
- **THEN** one `POST /api/tickets` is sent, and the page shows `확인하는 중이에요` until its answer

### Requirement: A right code gives a ticket that stays in the memory of the page

`연결` at the step of the code SHALL send `POST /api/tickets` with the address and the typed code. The page SHALL keep the ticket of the answer 201 in its memory alone, and SHALL write neither the ticket nor the code to a storage of the extension. With the ticket it SHALL read `GET /api/keys`. While the page holds a ticket for the address of the step, `연결` SHALL send no `POST /api/tickets` and go on with that ticket. On the answer 401 to `POST /api/tickets` the step SHALL stay and show `코드가 맞지 않거나 시간이 지났어요. 코드를 다시 받아 주세요`. With no code typed it SHALL send nothing and show `메일로 온 코드를 입력해 주세요`.

#### Scenario: A right code

- **WHEN** a person types the code that the server mailed and presses `연결`
- **THEN** `POST /api/tickets` holds the address and the code, and the next request is `GET /api/keys` with `authorization: Bearer` and the ticket

#### Scenario: A wrong code

- **WHEN** the server answers `POST /api/tickets` with 401
- **THEN** the step of the code stays with its message, no further request is sent, and the device is not connected

#### Scenario: A further `연결` with a ticket

- **WHEN** the server gave a ticket and answered the `GET /api/keys` after it with 503, and the person presses `연결` again
- **THEN** no second `POST /api/tickets` is sent, and the next request is `GET /api/keys` with the same ticket

#### Scenario: No code

- **WHEN** a person presses `연결` with an empty field
- **THEN** no request is sent, and the field shows `메일로 온 코드를 입력해 주세요`

#### Scenario: The storages after a ticket

- **WHEN** the storages of the extension are read while a further device stands at the step of the connection key with a ticket, and after a device was connected with a ticket
- **THEN** none holds the ticket or the code each time

#### Scenario: A step of another address

- **WHEN** the page holds a ticket for one address, and the person presses `메일 주소 바꾸기`, gets a code for another address and presses `연결`
- **THEN** a `POST /api/tickets` is sent with the other address

### Requirement: A ticket that the server no longer takes sends the person back for a new code

On the answer 401 to a request that carries a ticket, the page SHALL show the step of the address with `코드를 확인한 지 오래됐어요. 코드를 다시 받아 주세요`, SHALL drop that ticket, and SHALL keep a connection that waits.

#### Scenario: A ticket that ran out at the step of the connection key

- **WHEN** the server answers the `GET /api/keys` of the step of the connection key with 401
- **THEN** the page shows the step of the address with the sentence

#### Scenario: A ticket that ran out before the device was added

- **WHEN** the server answers `POST /api/devices` with 401
- **THEN** the page shows the step of the address with the sentence, and the storage holds the connection that waits

#### Scenario: A new code after a ticket ran out

- **WHEN** a ticket ran out at the step of the connection key, and the person gets a new code for the same address in the same page and presses `연결`
- **THEN** one more `POST /api/tickets` is sent, and the page shows the step of the connection key

### Requirement: The first device of an account makes the key of the account

When `GET /api/keys` says that the account has no proof and the device holds no connection, the device SHALL draw 32 random bytes as the key of the account. When the account has a proof, the device SHALL draw no key of the account.

#### Scenario: Two accounts without a proof

- **WHEN** two devices each become the first device of an account
- **THEN** the key of the account that each connection holds has 32 bytes, and the two keys differ

#### Scenario: An account with a proof

- **WHEN** the server says that the account has a proof, on a device that holds no connection
- **THEN** the device draws no key, sends no `POST /api/devices`, and shows the step of the connection key

### Requirement: The proof, the key of the seals and the key of the descriptions come from the key of the account under names of their own

The device SHALL derive each of the three with HKDF-SHA256 from the key of the account, with a salt of no byte, 32 bytes long, under the names `pleand-vault/account/proof/v1`, `pleand-vault/account/seal/v1` and `pleand-vault/account/description/v1`. It SHALL send the first as `proof` and SHALL send neither of the other two.

#### Scenario: The three values of a known key

- **WHEN** the key of the account is the bytes 0 to 31
- **THEN** each of the three equals what HKDF-SHA256 of another implementation gives for its name, and no two of them are equal

#### Scenario: What a connection sends of the three

- **WHEN** a first device connects, draws a connection key and lists the devices
- **THEN** `proof` of its `POST /api/devices` is the first value of the key that its connection holds, and no request holds the second value, the third or the key of the account

### Requirement: A device has two key pairs of its own

For each connection the device SHALL make a new key pair of ECDSA on P-256 and a new key pair of ECDH on P-256, and SHALL send their public keys as the 65 bytes of an uncompressed point, the first as `signaturePublicKey` and the second as `encryptionPublicKey`. It SHALL not use the key with which the device signs when it shares entries.

#### Scenario: The public keys of a device

- **WHEN** a device connects
- **THEN** each public key that it sends has 65 bytes and starts with the byte 4, the two differ, neither is the public key of the sharing of the device, and `signaturePublicKey` checks, as a key of ECDSA, the signature of the next request of the device

#### Scenario: Two connections of one device

- **WHEN** a device connects, is ended, and connects again
- **THEN** the second connection sends two public keys that the first did not send

### Requirement: The seal of a device binds its two public keys to the key of the account

The device SHALL send as `seal` the 32 bytes of HMAC-SHA256, with the key of the seals, over the 65 bytes of `encryptionPublicKey` followed by the 65 bytes of `signaturePublicKey`.

#### Scenario: The seal of known keys

- **WHEN** the key of the account is the bytes 0 to 31 and the two public keys are two fixed points
- **THEN** the seal equals what HMAC-SHA256 of another implementation gives for the key of the seals and the encryption key followed by the signature key

#### Scenario: A seal that holds and seals that do not

- **WHEN** the seal of a device is checked with the key of its account, with the key of another account, and with one byte of a public key changed
- **THEN** the first check holds and the other two do not

### Requirement: The description of a device is its name as a ciphertext that is bound to the device

The device SHALL send as `description` the byte 1, an initialization vector of 12 random bytes, and the ciphertext of AES-256-GCM, with the key of the descriptions, of the JSON `{"name": <name>}`, with the 65 bytes of its `signaturePublicKey` as associated data. The name SHALL be the name of the device of the settings of the extension at the moment of the connection, cut to 64 characters, and when that is empty `Mac` on macOS, `Windows` on Windows and `Chrome` elsewhere. A later change of the name in the settings SHALL send nothing.

#### Scenario: A device with a name

- **WHEN** the settings name the device `재훈의 맥북` and the device connects
- **THEN** its description starts with the byte 1 and opens, with the key of the descriptions and its public key for signatures, to that name

#### Scenario: Two descriptions of one name

- **WHEN** a device connects, is ended and connects again under the same name
- **THEN** the 12 bytes after the first byte differ between its two descriptions

#### Scenario: A long name

- **WHEN** the settings name the device with 80 characters
- **THEN** its description opens to the first 64 of them

#### Scenario: A device without a name

- **WHEN** the settings hold no name, and a device connects on macOS, on Windows and on Linux
- **THEN** the descriptions open to `Mac`, `Windows` and `Chrome`

#### Scenario: A description under another device

- **WHEN** the description of a device is opened with the public key for signatures of another device of the same account, and with the key of another account
- **THEN** it opens in neither case

#### Scenario: A new name after the connection

- **WHEN** the name of a connected device is changed in the settings, and the page is opened
- **THEN** no request went to the server for the change, and the list shows the name that the device connected with

### Requirement: A device keeps what it is about to send before it adds itself

Before it sends `POST /api/devices`, a device SHALL keep the address, the key of the account and its two key pairs as a connection that waits. A device that holds a connection that waits SHALL make no other, and SHALL send the key pairs and the proof of that connection.

#### Scenario: The storage before the request

- **WHEN** a first device, and a further device that opened the key of the account, are each about to send `POST /api/devices`
- **THEN** the storage of each holds a connection that waits before the request is sent, and the proof and the public keys of the request are those of that connection

#### Scenario: A page that was closed while the connection waited

- **WHEN** the server took a first device and a further device, the page of each was closed before the answer came, and the person asks for a code again on each
- **THEN** with the new ticket each sends the two public keys and the proof that it kept, the server answers 200, each is connected, and the further device was shown no step of the connection key

#### Scenario: Two pages of one device

- **WHEN** two pages of one device, each with a ticket of the same account, are about to add the device at once
- **THEN** both send the same two public keys, and the server holds one device

### Requirement: A device adds itself with the proof and holds the connection when the server took it

The device SHALL send `POST /api/devices` with the ticket, the proof, its two public keys, its description and its seal. On the answer 201 or 200 it SHALL keep the identifiers of the person and of the device with the connection, which then no longer waits. When no answer comes, or the answer is 503, it SHALL send the same request once more.

#### Scenario: A device that the server takes

- **WHEN** the server answers 201 with the identifiers of the person and of the device
- **THEN** the request held the ticket as `authorization: Bearer`, a description and a seal that hold under the key of the account of the connection, the device is connected, and its connection holds the two identifiers

#### Scenario: An answer that was lost, and a server that was away

- **WHEN** the first `POST /api/devices` gets no answer, or is answered 503, and the second is answered 200
- **THEN** both requests hold the same body, and the device is connected with the identifiers of the second answer

### Requirement: A device whose public keys the server holds for another device makes new ones once

On the answer 409 to `POST /api/devices` the device SHALL make two new key pairs, with a new seal and a new description, keep them in its connection in place of the old ones, and send the request once more. On a second answer 409 it SHALL show `문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요` and stay not connected.

#### Scenario: Keys of a device that ended

- **WHEN** a connection waits whose device the server took and another device then ended, and the person asks for a code again
- **THEN** the first `POST /api/devices` is answered 409, the second holds two other public keys, a seal and a description that hold for them, and the same proof, and is answered 201, and the next request of the device is signed with the new key

#### Scenario: A second refusal

- **WHEN** the server answers both requests with 409
- **THEN** no third request is sent, the page shows the sentence, and the device is not connected

### Requirement: A device whose proof the server refuses gives up a key that it never connected with

On the answer 403 to `POST /api/devices`, a device whose connection never held the identifiers of the server SHALL drop that connection, read `GET /api/keys` again and show the step of the connection key. When the device had opened the key with a typed connection key, the step SHALL show `이 계정의 연결 키가 아니에요. 연결된 기기에서 연결 키를 새로 만든 뒤에 다시 시도해 주세요`. A device whose connection ended SHALL keep it on that answer and show `문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요`.

#### Scenario: Two first devices at once

- **WHEN** two devices each draw a key for an account without a proof, the server takes the first and answers the second with 403, and the first has put its wrapping
- **THEN** the second holds no connection, reads `GET /api/keys` once more, and is connected by the connection key that the first shows

#### Scenario: A wrapping that is not of the account

- **WHEN** a device opens a wrapping with the typed connection key, and the server answers its `POST /api/devices` with 403
- **THEN** the device holds no connection, and the step of the connection key shows the message

#### Scenario: A connection that ended

- **WHEN** the server answers the `POST /api/devices` of a device whose connection ended with 403
- **THEN** the storage holds its connection with the key of the account, and the page shows the sentence

### Requirement: A device draws a connection key by replacing the wrapping that it read

To draw a connection key, a connected device SHALL read `GET /api/keys`, draw a connection key of 20 random bytes and a salt of 16 random bytes, derive a key of AES-256-GCM from the connection key with HKDF-SHA256, that salt and the name `pleand-vault/account/connection-key/v1`, and send `PUT /api/keys/recovery` with the salt, with `replaces` as the identifier of the wrapping of the kind `recovery` that it read, or null when it read none, and with `wrappedKey` as the byte 1, an initialization vector of 12 random bytes and the ciphertext of the key of the account, with that name as associated data. It SHALL keep the connection key in no storage of the extension.

#### Scenario: The wrapping of a first device

- **WHEN** a first device draws its connection key
- **THEN** its `PUT /api/keys/recovery` holds `replaces` null, a salt of 16 bytes and a wrapped key that starts with the byte 1, and that wrapped key opens to the key of the account with what another implementation derives from the shown key, the salt and the name, with the name as associated data

#### Scenario: A wrapping that takes the place of another

- **WHEN** a device draws a connection key for an account that has a wrapping of the kind `recovery`
- **THEN** `replaces` is the identifier of that wrapping, and the salt differs from the salt of that wrapping

#### Scenario: The storages after a connection key

- **WHEN** a connection key was shown and kept, and the storages of the extension are read
- **THEN** none holds the connection key

### Requirement: A connection key is shown only when the server holds its wrapping

The page SHALL show a connection key only after the answer 200 to its `PUT /api/keys/recovery`. When that request gets no answer or the answer 503, the device SHALL draw once more, from the reading of `GET /api/keys` on, with another connection key. On the answer 409 it SHALL show no key and say `다른 기기에서 연결 키를 먼저 바꿨어요. 다시 시도해 주세요`.

#### Scenario: A wrapping that the server may or may not hold

- **WHEN** the first `PUT /api/keys/recovery` gets no answer, or is answered 503, although the server took it
- **THEN** the page shows no key for it, reads `GET /api/keys`, puts a wrapping with another connection key that replaces what that answer holds, and after its answer 200 shows the key that opens the wrapping of the server

#### Scenario: Two devices that draw at once

- **WHEN** D1 and D2 each read the same wrapping and put a new one, and the server answers D2 with 409
- **THEN** D2 shows its sentence and no key, and the key that D1 shows opens the wrapping of the server

### Requirement: The first device draws a connection key as soon as it is connected

After the server took the first device of an account, the device SHALL draw a connection key without a further press.

#### Scenario: A first device

- **WHEN** the server answers the `POST /api/devices` of a first device with 201
- **THEN** the next requests of the device are `GET /api/keys` and `PUT /api/keys/recovery`, signed, and the page shows a connection key

### Requirement: The page shows a connection key once, with the ways to keep it

The page SHALL show a connection key under the heading `연결 키를 보관해 주세요`, in 8 groups of 4 characters, with the sentence `다른 기기를 연결할 때 이 키를 넣어요. 이 화면을 닫으면 다시 볼 수 없어요`, the buttons `복사` and `파일로 저장`, the checkbox `연결 키를 보관했어요` and the button `완료`. `복사` SHALL put the key on the clipboard and say `연결 키를 복사했어요`, and `파일로 저장` SHALL give a text file with the name `vault-connection-key.txt` that holds the key and nothing else.

#### Scenario: The screen of a connection key

- **WHEN** a first device drew its connection key, and a connected device drew a new one
- **THEN** each time the page shows the heading, a key in 8 groups of 4 characters, the sentence, the two buttons, the checkbox and `완료`

#### Scenario: The file and the clipboard

- **WHEN** a person presses `파일로 저장` and then `복사`
- **THEN** the browser saves a file `vault-connection-key.txt` that holds the connection key that the page shows and a line feed, the clipboard holds that key, and after `복사` the page says `연결 키를 복사했어요`

### Requirement: `완료` takes the connection key from the page once the person says that it is kept

The button `완료` SHALL do nothing while the checkbox `연결 키를 보관했어요` is not checked, and SHALL say so with `연결 키를 보관한 뒤에 눌러 주세요`. With the checkbox checked it SHALL remove the connection key from the page, record with the connection that the key was kept, and show the devices of the account.

#### Scenario: `완료` without the checkbox, and with it

- **WHEN** a person presses `완료`, checks the checkbox and presses `완료` again, and then loads the page again
- **THEN** the first press shows the message and keeps the key on the page, the second shows the devices of the account and no connection key, and the page that is loaded again does not show `연결 키를 아직 보관하지 않았어요`

### Requirement: The page says when the account has no connection key that its person kept

Before it draws a connection key, a device SHALL record with its connection that a key of this device is not kept yet, and with the answer 200 the identifier of the wrapping that it put. Above the list of the devices the page SHALL show `연결 키를 아직 보관하지 않았어요` when `GET /api/keys` holds no wrapping of the kind `recovery`, and when the connection records a key that is not kept yet and the wrapping of that answer is the one that it records or it records none. When the wrapping of the answer is another than the one that the connection records, the device SHALL take that record away. A connection key that left the page SHALL be shown no more.

#### Scenario: A page that was closed before `완료`

- **WHEN** the page is closed while it shows a connection key, and opened again
- **THEN** it shows the sentence above the list and the button `연결 키 새로 만들기`, and no connection key

#### Scenario: A first device that drew no key

- **WHEN** the page of a first device was closed after the server took the device and before a wrapping was put, and is opened again
- **THEN** it shows the list with the sentence

#### Scenario: A wrapping whose answer was lost

- **WHEN** both tries of a device to put a wrapping got no answer although the server took the second, and the page is opened again
- **THEN** it shows the sentence

#### Scenario: Another device drew a key since

- **WHEN** D1 records a key that is not kept yet with the wrapping that it put, D2 then draws a connection key, and the page of D1 is opened
- **THEN** D1 does not show the sentence, and its connection records no key that is not kept

### Requirement: A further device opens the key of the account with the key that the person types

When the account has a proof and the device holds no connection, the page SHALL show the heading `연결 키 입력`, the field `연결 키` with the description `보관한 연결 키나, 연결된 기기에서 만든 일회용 키예요`, and the button `연결`. On `연결` it SHALL read the typed key as a recovery key of the vault is read, without regard to case, to spaces and to hyphens and with `O` as `0` and `I` and `L` as `1`, take a key of 8 groups of 4 characters as a connection key and a key of 4 groups of 4 characters as a one-time key, read `GET /api/keys` again, try a connection key on the wrapping of the kind `recovery` of that answer and a one-time key on each wrapping of the kind `admission` whose first byte is 1, and add the device with the proof of the key that it opened. A typed key that is neither SHALL send no request and show `연결 키가 맞지 않아요. 보관한 키를 다시 확인해 주세요`. A connection key that opens nothing SHALL add no device and show that sentence. A one-time key that opens no wrapping of that answer SHALL add no device and show `일회용 키가 맞지 않거나 시간이 지났어요. 연결된 기기에서 새로 만들어 주세요`. The device counts no time: the server gives a one-time wrapping for ten minutes and until a device of the account is added, and each device that read the wrapping before that is added with it.

#### Scenario: The step of the connection key

- **WHEN** the server says that the account has a proof, on a device that holds no connection
- **THEN** the page shows the heading `연결 키 입력`, the field with the label `연결 키` and the description `보관한 연결 키나, 연결된 기기에서 만든 일회용 키예요`, and the button `연결`

#### Scenario: The right connection key

- **WHEN** a person types the connection key of the account in lower case, with spaces in place of the hyphens
- **THEN** the device sends `POST /api/devices` with the proof that the first device of the account set, and is connected

#### Scenario: A key that is no connection key

- **WHEN** a person types a key of 7 groups, and nothing
- **THEN** no request is sent each time, and the field shows its message

#### Scenario: A key of another account

- **WHEN** a person types the connection key of another account
- **THEN** no `POST /api/devices` is sent, the field shows its message, and the device holds no connection

#### Scenario: A key that was replaced while the step was open

- **WHEN** a connected device draws a new connection key while a further device stands at the step, and the old key is typed there
- **THEN** the further device sends no `POST /api/devices` and shows its message

#### Scenario: The right one-time key

- **WHEN** a connected device shows a one-time key, and a person types it on a further device in lower case, with spaces in place of the hyphens and with `O`, `I` and `L` where the key has `0` and `1`
- **THEN** the further device sends `POST /api/devices` with the proof that the first device of the account set, is connected, and lists both devices, and the connection key that the account had before still connects a third device

#### Scenario: The one-time key of the second of two wrappings

- **WHEN** `GET /api/keys` holds two wrappings of the kind `admission`, and a person types the one-time key of the second
- **THEN** the further device is connected

#### Scenario: A one-time key that opens nothing

- **WHEN** a person types on a further device a one-time key of another account, a one-time key after a device was connected with it, a one-time key for an account whose answer holds no wrapping of the kind `admission`, and the right one-time key for a wrapping of the kind `admission` whose first byte is 2
- **THEN** each time no `POST /api/devices` is sent, the field shows `일회용 키가 맞지 않거나 시간이 지났어요. 연결된 기기에서 새로 만들어 주세요`, and the device holds no connection

#### Scenario: Two devices that read the one-time wrapping before either is added

- **WHEN** the one-time key is typed on two further devices, and each presses `연결` and reads `GET /api/keys` with the wrapping before either sends `POST /api/devices`
- **THEN** both are connected

### Requirement: An account without a wrapping that the device can read says how to get a one-time key

When the account has a proof and the `GET /api/keys` that the step is shown with holds no wrapping of the kind `recovery` or `admission` whose first byte is 1 and none of the kind `passkey` for which the step offers `패스키로 연결`, the page SHALL show, between the heading and the field, `연결된 기기의 계정 페이지에서 '다른 기기 연결하기'를 눌러 일회용 키를 만들어 주세요`, and SHALL keep the field and the button `연결`. With such a wrapping it SHALL not show the sentence.

#### Scenario: An account without a wrapping

- **WHEN** the account has a proof, and `GET /api/keys` holds no wrapping, one of the kind `passkey` for another RP ID than the domain of the passkeys of the server alone, one of the kind `recovery` whose first byte is 2, and one of the kind `admission` whose first byte is 2
- **THEN** each time the page shows the heading, then the sentence, then the field and the button `연결`

#### Scenario: An account with a wrapping

- **WHEN** the account has a proof, and `GET /api/keys` holds a wrapping of the kind `recovery` whose first byte is 1, and one of the kind `admission` whose first byte is 1
- **THEN** each time the page shows the field and the button `연결`, and not the sentence

#### Scenario: An account with a passkey alone

- **WHEN** the account has a proof, and `GET /api/keys` holds one wrapping, of the kind `passkey`, for which the step offers `패스키로 연결`
- **THEN** the page shows the field, `연결` and `패스키로 연결`, and not the sentence

#### Scenario: A one-time key that is made after the step was shown

- **WHEN** the step shows the sentence, a connected device then makes a one-time key, and the person types it
- **THEN** the further device is connected

### Requirement: A device that the server no longer recognizes keeps the key of the account and says that its connection ended

When the server answers a signed request of a connected device with 401, the device SHALL keep its connection, mark it as ended, and show `이 기기의 연결이 끊겼어요` with the button `다시 연결`, which SHALL lead to the step of the address. A device whose connection ended SHALL send no signed request.

#### Scenario: A device that another device ended

- **WHEN** D2 ends D1, and the page of D1 is opened, and then opened again
- **THEN** D1 shows that its connection ended and the button `다시 연결`, its storage still holds its connection, and the second opening sent no request

#### Scenario: `다시 연결`

- **WHEN** the person of D1 presses `다시 연결`
- **THEN** the page shows the step of the address with the address of the connection

### Requirement: A device that kept the key of the account connects again by a code alone

With a ticket, a device whose connection ended SHALL make two new key pairs and add itself with the proof of the key of the account that it kept, and SHALL not ask for the connection key.

#### Scenario: Connecting again

- **WHEN** the person of D1, whose connection ended, presses `다시 연결` and gives the code
- **THEN** D1 is connected under a new identifier with two new public keys, and was shown no step of the connection key

### Requirement: The connection is kept under the key of the file, for the vault that it was made in

The device SHALL keep its connection in `chrome.storage.local`, under a name that holds the identifier of the vault, as one ciphertext of AES-256-GCM under the key of the file with that identifier in the associated data, and SHALL keep the server of the connection, the key of the account and its private keys in no other place of the storages of the extension. A connection that does not open with the key of the file of the vault that is open SHALL count as none. An earlier ciphertext of the connection of the same vault opens, and SHALL count as the connection.

#### Scenario: The storages of a connected device

- **WHEN** the storages of the extension of a connected device are read
- **THEN** none holds the bytes of the key of the account or of a private key of the device, in base64 or in base64url, and none holds the address, the name or the domain of the passkeys of the server in clear

#### Scenario: A new master password

- **WHEN** the master password of the vault of a connected device is changed, and the page is opened
- **THEN** the device is connected as before

#### Scenario: Another vault, and the first one again

- **WHEN** a connected device restores a backup of another vault, connects that one too, and then restores the first vault again
- **THEN** the page shows `회사 계정에 연결` for the other vault before it is connected, and shows the first vault as connected, with its own identifier of the device, after it is restored

#### Scenario: A ciphertext under the name of another vault

- **WHEN** the stored connection of one vault is opened with the key of its file and the identifier of another vault
- **THEN** it does not open

#### Scenario: A connection that another program writes

- **WHEN** the item of the connection is replaced by a connection in clear that holds the address of a second server, and by its own bytes with one byte changed
- **THEN** each time the page shows the step of the server, and neither server got a signed request

#### Scenario: An earlier connection of the same vault

- **WHEN** a device was connected at a first server, ended itself there and was connected at a second one, and another program puts the ciphertext of the first connection back
- **THEN** the first server alone gets a signed request, and its answer 401 marks the connection as ended

### Requirement: The page asks for nothing while the vault is not open

While the vault is locked the page SHALL show `금고가 잠겨 있어요. 금고를 연 뒤에 이 페이지를 다시 열어 주세요` and the link `금고 설정` to the options page, and a page that is loaded while the device has no vault, or while the program of the vault does not answer the extension, SHALL show `금고를 먼저 만들어 주세요` and the same link. In each of these it SHALL show no field and no connection key, and send no request, also when the vault locks while the page is open. The page SHALL not count as a use of the vault that puts off its automatic lock.

#### Scenario: A locked vault and no vault

- **WHEN** the page is opened on a connected device whose vault is locked, and on a device without a vault
- **THEN** each shows its sentence and the link, no field, and no request went to the server

#### Scenario: A program of the vault that does not answer

- **WHEN** the page is opened in a browser whose extension is not connected to the program of the vault
- **THEN** it shows `금고를 먼저 만들어 주세요` and the link `금고 설정`, no field, and no request went to the server

#### Scenario: A vault that locks while the page is open

- **WHEN** the vault locks while the page shows the step of the address, the step of the code, the step of the connection key, the list of the devices with an open question before an act, and a connection key
- **THEN** each time the page shows the sentence of a locked vault and the link `금고 설정`, no field, no question and no connection key, and sends no further request

#### Scenario: The automatic lock

- **WHEN** the code of the page of the account, and of each module that no other part of the extension uses, is read
- **THEN** none records a use of the vault

### Requirement: A page follows what another page did to the connection

When the connection in the storage changes other than by this page, the page SHALL drop its flow and what it shows of a connection key, and show the state that the storage holds.

#### Scenario: Two pages, one of which connects

- **WHEN** two pages of one device stand at the step of the code, and one connects the device
- **THEN** the other shows the list of the devices and sends no `POST /api/devices`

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

### Requirement: A device whose clock is off signs once more with the time of the server

When the server answers a signed request with 401 and a `time` that differs from the `vault-time` of that request by more than 60 seconds, the device SHALL send the request once more, signed with the time of the server, and SHALL sign its later requests of that page with its clock moved by the same difference. An answer 401 to that second request, or with a `time` within 60 seconds of the `vault-time` of its request, SHALL count as the answer of a server that does not recognize the device.

#### Scenario: A clock ten minutes ahead

- **WHEN** the clock of a connected device is ten minutes ahead and the page lists the devices
- **THEN** the second `GET /api/devices` holds the time of the server and is answered 200, the list shows, and a later request of the page is signed with the moved clock

#### Scenario: A right clock and a refusal

- **WHEN** the server answers 401 with a `time` 60 seconds from the clock of the device
- **THEN** the device sends no second request and says that its connection ended

#### Scenario: A clock ten minutes behind

- **WHEN** the clock of a connected device is ten minutes behind and the page lists the devices
- **THEN** the second `GET /api/devices` holds the time of the server and is answered 200, and the list shows

#### Scenario: A time 61 seconds from the clock

- **WHEN** the server answers 401 with a `time` 61 seconds from the clock of the device
- **THEN** the device sends the request once more with that time as `vault-time`

#### Scenario: A second refusal

- **WHEN** the clock of a device is ten minutes ahead, and the server answers the request that is signed with its time with 401 too
- **THEN** the device sends no third request and says that its connection ended

#### Scenario: A refusal after the clock was moved

- **WHEN** the clock of a device is ten minutes ahead, its page listed the devices, and the server answers a later request of that page with 401 and its own time
- **THEN** the device sends no second request for it and says that its connection ended

### Requirement: The page lists the devices of the account that have not ended

On a connected device the page SHALL show the heading `연결된 기기` and, from `GET /api/devices`, one row for each device that has not ended, this device first: its name, the mark `이 기기` for this device, and the time at which it was added, told from now for up to a month and as a date after that. A device whose seal does not hold under the key of the seals, or whose description does not open, SHALL be shown under the name `확인되지 않은 기기`.

#### Scenario: Two devices and one that ended

- **WHEN** the account has D1, D2 and D3, D3 ended, D2 was added three minutes ago and D1 on 7 October 2026, and the pages of D1 and of D2 are opened on 22 December 2026
- **THEN** each page shows the heading `연결된 기기` and not D3, the page of D1 shows D1 first with `이 기기` and `10월 7일`, then D2 with its name and `3분 전`, and the page of D2 shows D2 first with `이 기기`

#### Scenario: A device that the key of the account did not seal

- **WHEN** the list of the server holds a device whose seal was made with another key, and one whose description is no ciphertext
- **THEN** each is shown as `확인되지 않은 기기`, and what the server sent as its description is shown nowhere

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

### Requirement: The last device of an account that has no kept connection key is warned before it ends itself

When the list holds no other device that has not ended, and the page shows `연결 키를 아직 보관하지 않았어요`, the page SHALL read `GET /api/keys` before the question about the end of this device. When that answer holds a wrapping of the kind `passkey` for which the step of the connection key offers `패스키로 연결`, the question SHALL read `이 기기의 연결을 끊을까요? 다시 쓰려면 패스키로 새로 연결해야 해요`. Without such a wrapping, and for an answer other than 200 and 401 and for none, it SHALL read `이 기기의 연결을 끊을까요? 보관한 연결 키가 없어서, 끊으면 이 계정에 다시 연결할 수 없어요`. After either text the question SHALL hold the sentences that the spec `entries-of-a-company` gives for a device that a company needs.

#### Scenario: The only device, without a kept key

- **WHEN** the person of the only device of an account, whose connection key was not kept, presses `연결 끊기` at it
- **THEN** the question reads `이 기기의 연결을 끊을까요? 보관한 연결 키가 없어서, 끊으면 이 계정에 다시 연결할 수 없어요`

#### Scenario: The only device, without a kept key and with a passkey of the account

- **WHEN** the person of the only device of an account, whose connection key was not kept and whose passkey has a wrapping on the account, presses `연결 끊기` at it, confirms the question, and connects the device again with `패스키로 연결`
- **THEN** the question reads `이 기기의 연결을 끊을까요? 다시 쓰려면 패스키로 새로 연결해야 해요`, and the device is connected

#### Scenario: A passkey that the server does not tell of

- **WHEN** the same person presses `연결 끊기`, and the `GET /api/keys` before the question is answered 503, and gets no answer, and when the only wrapping of the kind `passkey` is for another RP ID than the domain of the passkeys of the server
- **THEN** each time the question reads `이 기기의 연결을 끊을까요? 보관한 연결 키가 없어서, 끊으면 이 계정에 다시 연결할 수 없어요`

#### Scenario: The only device of an account and of a company

- **WHEN** the only device of an account, whose connection key was not kept, is the only device of a company too, and `연결 끊기` is pressed at it, and when a passkey of the account has a wrapping besides
- **THEN** the first question holds the sentence `보관한 연결 키가 없어서, 끊으면 이 계정에 다시 연결할 수 없어요`, the second `다시 쓰려면 패스키로 새로 연결해야 해요`, and each after it the two sentences for a device that the company needs

#### Scenario: The only device with a kept key, and one of two without

- **WHEN** the only device of an account whose connection key was kept ends itself, and one of two devices of an account without a kept key
- **THEN** each question reads `이 기기의 연결을 끊을까요? 다시 쓰려면 연결 키로 새로 연결해야 해요`

### Requirement: A connected device draws a new connection key after a confirmation

Below the list the page SHALL have the button `연결 키 새로 만들기`. Pressing it SHALL ask `연결 키를 새로 만들까요? 전에 보관한 키는 쓸 수 없게 돼요`, with the buttons `연결 키 새로 만들기` and `취소`. On the confirmation the device SHALL draw a connection key, and on `취소` send nothing.

#### Scenario: A new connection key

- **WHEN** the person of D1 presses the button `연결 키 새로 만들기`, which follows the list, and confirms the question `연결 키를 새로 만들까요? 전에 보관한 키는 쓸 수 없게 돼요`, and a further device then tries the old key and the new one
- **THEN** the old key opens nothing, and the new key connects the device

#### Scenario: An account that had no wrapping

- **WHEN** the person confirms on a device of an account that has no wrapping of the kind `recovery`
- **THEN** `replaces` of the `PUT /api/keys/recovery` is null, and the key that the page shows connects a further device

#### Scenario: `취소`

- **WHEN** the person presses `연결 키 새로 만들기` and then `취소`
- **THEN** no request is sent

### Requirement: A refusal that is not of the person's doing is told as a moment to wait

The page SHALL show `코드를 너무 자주 요청했어요. 잠시 뒤에 다시 시도해 주세요` for the answer 429 to a request other than `PUT /api/keys/admission` and `GET /api/settings`, and `지금 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요` for the answer 503 and for no answer to a request other than `GET /api/settings`, and, after the further try of `POST /api/devices` and of `PUT /api/keys/recovery`, for those requests too. It SHALL keep the step and what the person typed.

#### Scenario: The server asks to wait, is away, and does not answer

- **WHEN** `POST /api/codes` is answered 429, `POST /api/tickets` is answered 503, and `GET /api/devices` gets no answer
- **THEN** each step stays with its sentence, and the field of the first two holds what was typed

#### Scenario: A second try that fails too

- **WHEN** both `POST /api/devices` of a device are answered 503, and both `PUT /api/keys/recovery` of a connected device
- **THEN** each time the page shows `지금 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요`, no third request is sent, and no connection key is shown

#### Scenario: A one-time key that the server asks to wait for

- **WHEN** `PUT /api/keys/admission` is answered 429
- **THEN** the page does not show `코드를 너무 자주 요청했어요. 잠시 뒤에 다시 시도해 주세요`

### Requirement: An answer that the page does not expect changes nothing

The device SHALL take from an answer of the server only what fits the form that `docs/requests-of-the-server.md` gives for it. For an answer that does not fit, such as one without a field, with a field of another type or with a public key of another length, and for an answer with a status for which this spec gives the request no behavior, the status 400 among them, it SHALL show `문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요`, and SHALL change neither its connection nor its step. What the page shows for `GET /api/settings` is given by the requirement "The page takes the settings of a server as a whole or not at all".

#### Scenario: Answers that do not fit

- **WHEN** `POST /api/tickets` is answered 201 without a ticket, `GET /api/keys` with a wrapped key that is a number, `POST /api/devices` with 201 and no identifier of a device, and `GET /api/devices` with a device whose `signaturePublicKey` has 64 bytes
- **THEN** each time the page shows the sentence, the step stays, and the connection in the storage is what it was

#### Scenario: A status without a behavior

- **WHEN** `POST /api/codes` is answered 400, and `GET /api/devices` 418
- **THEN** each time the page shows the sentence, and the step stays

### Requirement: A field of the page tells the browser what it takes

Each field of the page SHALL have a visible label that is tied to it and text of 1rem or more. The field of the server SHALL have the type `url`, no autocomplete, and neither the correction nor the capitalization of the browser, the field of the address the type `email` and the autocomplete `email`, the field of the code the autocomplete `one-time-code` and the numeric keyboard, and the field of the connection key SHALL turn off the autocomplete, the correction and the capitalization of the browser.

#### Scenario: The four fields

- **WHEN** the steps of the server, of the address, of the code and of the connection key are shown
- **THEN** each field has its label, its type and its hints as the requirement gives them, and a text size of 1rem or more

### Requirement: A message is told where its cause is

A message about what was typed into a field SHALL mark the field as not valid, be named as the description of the field, and move the focus to the field. Another message of a step SHALL stand at the top of the step as an alert that takes the focus. A step without a message SHALL mark no field and show no alert.

#### Scenario: A message of a field

- **WHEN** the step of the code is shown with the message of a wrong code
- **THEN** the field has the focus, is marked as not valid, and names the message as its description

#### Scenario: A message of the step

- **WHEN** the list of the devices is shown with the sentence of a moment to wait
- **THEN** the sentence stands above the list in an element with the role `alert`, which has the focus

#### Scenario: A step without a message

- **WHEN** the step of the code is shown after a code was sent
- **THEN** the field is not marked as not valid, and the step holds no alert

### Requirement: A question before an act keeps the focus until it is answered

A question before an act SHALL be a dialog that takes the focus when it opens, keeps the focus inside it, closes with Escape as with `취소`, and gives the focus back to the button that opened it.

#### Scenario: The question before an end

- **WHEN** the person presses `연결 끊기` at D2 with the keyboard, presses Tab four times and then Escape
- **THEN** the focus stayed inside the dialog, the dialog closed without a request, and the focus is on the button `연결 끊기` of D2

### Requirement: No screen of the page scrolls sideways in a narrow window

The page SHALL show each of its screens without sideways scrolling at a width of 320 CSS pixels.

#### Scenario: A narrow window

- **WHEN** each of these is shown at a width of 320 CSS pixels: the steps of the server, of the address, of the code and of the connection key, the step of the address with a server whose name has 64 characters and whose address has 100, that step of a connection that waits, the step of the server with each of its two messages, the step of the server and the button `이 서버에 연결` of a connection without a server, the step of the connection key with the sentence of an account without a wrapping and with `패스키로 연결`, the account without a connection key, the connection key to keep, the one-time key, the list with a device whose name has 64 characters and with the sentence of a key that is not kept, the ended connection, the locked vault, no vault, and the three questions before an act
- **THEN** none scrolls sideways

### Requirement: The options page leads to the page of the account

The options page SHALL hold one link with the text `회사 계정` to the page of the account, whether or not there is a vault, whether it is open, and whether or not the device holds a connection. The build SHALL put the page and its files into the built extension.

#### Scenario: The link and the built page

- **WHEN** the extension is built without `VAULT_SERVER_ADDRESS`, and the options page is opened where there is no vault, on a locked vault and on an open one of a device that holds no connection, and on an open one of a connected device
- **THEN** the built folder holds `account/account.html`, `account/account.css` and `account/account.js`, and each time the options page shows a link `회사 계정` to `account/account.html`

### Requirement: A connected device makes a one-time key on a press

Below the list of the devices, before the button `연결 키 새로 만들기`, the page SHALL have the button `다른 기기 연결하기`. On a press the device SHALL draw a one-time key of 10 random bytes and a salt of 16 random bytes, derive a key of AES-256-GCM from the one-time key with HKDF-SHA256, that salt and the name `pleand-vault/account/one-time-key/v1`, and send `PUT /api/keys/admission` with the salt and with `wrappedKey` as the byte 1, an initialization vector of 12 random bytes and the ciphertext of the key of the account, with that name as associated data. It SHALL send no request for the keys of the account and none that changes a wrapping of the kind `recovery`, and SHALL keep the one-time key in no storage of the extension.

#### Scenario: The place of the button

- **WHEN** a connected device shows the page of the account
- **THEN** the button `다른 기기 연결하기` stands after the list of the devices and before the button `연결 키 새로 만들기`

#### Scenario: The wrapping of a one-time key

- **WHEN** the person of a connected device presses `다른 기기 연결하기`
- **THEN** the device sends one `PUT /api/keys/admission` with a salt of 16 bytes and a wrapped key that starts with the byte 1 and goes on with an initialization vector of 12 bytes, the shown key is 10 bytes, that wrapped key opens to the key of the account with what another implementation derives from the shown key, the salt and the name, with the name as associated data, and no `GET /api/keys` and no `PUT /api/keys/recovery` is sent

#### Scenario: Two one-time keys

- **WHEN** the person makes a one-time key, closes it and makes another
- **THEN** the two keys, the two salts and the two initialization vectors each differ

#### Scenario: The storages after a one-time key

- **WHEN** a one-time key was shown, and the storages of the extension are read
- **THEN** none holds the one-time key

### Requirement: A one-time key is shown only when the server holds its wrapping

After the answer 200 to its `PUT /api/keys/admission` the page SHALL show, in place of the list, the heading `일회용 키`, the one-time key in 4 groups of 4 characters, written as a connection key is written, in the capital letters and digits of a recovery key with a hyphen between the groups, the sentence `새 기기의 연결 키 칸에 이 키를 넣어 주세요. 10분 동안 한 번 쓸 수 있어요`, and the buttons `복사` and `닫기`. `복사` SHALL put the key on the clipboard and say `일회용 키를 복사했어요`. For an answer 503 and for no answer the page SHALL show no key, keep the list and say `지금 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요`. For every other answer, that of a server that does not have the request among them, it SHALL show no key, keep the list and say `문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요`. It SHALL not send the request again by itself.

#### Scenario: The screen of a one-time key

- **WHEN** the server answers the `PUT /api/keys/admission` of a device with 200
- **THEN** the page shows the heading `일회용 키`, a key of 4 groups of 4 capital letters and digits with a hyphen between the groups, the sentence and the buttons `복사` and `닫기`, and neither the list of the devices nor a connection key

#### Scenario: `복사`

- **WHEN** the person presses `복사`
- **THEN** the clipboard holds the key that the page shows, and the page says `일회용 키를 복사했어요`

#### Scenario: A server that is away

- **WHEN** `PUT /api/keys/admission` is answered 503, and gets no answer
- **THEN** each time the page shows `지금 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요`, the list of the devices and no key, and no second `PUT /api/keys/admission` is sent

#### Scenario: A server that does not take the wrapping

- **WHEN** `PUT /api/keys/admission` is answered 400, 404, 409 and 429
- **THEN** each time the page shows `문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요`, the list of the devices and no key, and no second `PUT /api/keys/admission` is sent

### Requirement: A one-time key leaves the page after ten minutes

Ten minutes after the answer 200, counted on the clock of the page, the page SHALL remove the one-time key, read `GET /api/devices` and show the list of the devices, and SHALL send no `DELETE /api/keys/admission`. The page does not learn that a device was connected with the key: until then, and until `닫기`, it SHALL go on showing the key.

#### Scenario: Ten minutes

- **WHEN** a page shows a one-time key for nine minutes and fifty-nine seconds, and then for ten minutes
- **THEN** it shows the key the first time, and the second time the list of the devices as the server gives it then and no key, and it sent no `DELETE /api/keys/admission`

#### Scenario: A device that was connected while the key is shown

- **WHEN** a further device is connected with the one-time key that a page shows
- **THEN** the page goes on showing the key

### Requirement: `닫기` takes the one-time key from the page and from the server

The button `닫기` SHALL send `DELETE /api/keys/admission`, remove the one-time key from the page, read `GET /api/devices` and show the list of the devices, also when the `DELETE` is answered with a status other than 200 or gets no answer. A page that is loaded again while a one-time key is shown SHALL show the list of the devices and no key. The page SHALL sign each `PUT /api/keys/admission` and each `DELETE /api/keys/admission` at a time, in whole seconds, that is later than the time of the last of those requests that it signed, because the server changes nothing for a request that is not later than the last that it carried out.

#### Scenario: `닫기` in the second of the press

- **WHEN** the person presses `다른 기기 연결하기` and `닫기` while the clock of the device stays at one second, against a server that changes nothing for a request that is not later than the last
- **THEN** the `DELETE /api/keys/admission` carries a time one second after that of the `PUT`, and `GET /api/keys` holds no wrapping of the kind `admission`

#### Scenario: `닫기`

- **WHEN** the person presses `닫기`, and a further device then types the one-time key
- **THEN** the page of the first device shows the list of the devices and no key, one `DELETE /api/keys/admission` was sent, and the further device is not connected

#### Scenario: `닫기` after a device was connected

- **WHEN** a further device is connected with the one-time key, and the person then presses `닫기`
- **THEN** the page shows the list with the row of the further device

#### Scenario: `닫기` while the server does not take it

- **WHEN** the person presses `닫기`, and `DELETE /api/keys/admission` is answered 404, 503, and gets no answer
- **THEN** each time the page shows no key

#### Scenario: A page that is loaded again

- **WHEN** the page is loaded again while it shows a one-time key
- **THEN** it shows the list of the devices and no key, and sent no `DELETE /api/keys/admission`

### Requirement: Each device has a one-time key of its own

The server keeps one one-time wrapping for each device. A one-time key that a device makes, and `닫기` on a device, SHALL leave the one-time key of another device of the account as it is.

#### Scenario: Two devices that each show a one-time key

- **WHEN** two connected devices of an account each show a one-time key, the person presses `닫기` on the second, and types the key of the first on a further device
- **THEN** the further device is connected

### Requirement: A device without a connection sends no request over the network

On a device that holds no connection, and in a build without an address on one whose connection holds no server, the background script, the popup, the options page and the content scripts SHALL send no request over the network but the one of the options page for the settings of the server that a person names at `패스키로 금고 만들기`.

#### Scenario: A vault on one device

- **WHEN** a vault is made with a master password, unlocked, filled into a form, changed and locked, the options page and the popup are opened, and the alarm of a match comes, on a device that holds no connection, in a build without an address and in one with an address
- **THEN** each time none of the four sent a request but to a file of the extension itself

#### Scenario: A connection of an earlier build

- **WHEN** a device was connected by the version `1.0.45` and shared the entries of a company, its extension is replaced by one of a build without an address, its vault is unlocked, the popup and the options page are opened, and the alarm of a match comes
- **THEN** none of the four sent a request but to a file of the extension itself

#### Scenario: A page with a login form

- **WHEN** a page with a login form for which the vault holds a login is loaded in a browser whose device holds no connection, and in a second run a connection without a server
- **THEN** each time the only requests over the network are those that the page makes in a browser without the extension

### Requirement: A connection without a server stays as it is

Until a server is written into it, the extension SHALL change nothing of a connection without a server, nor of what stands beside it for the entries and the companies but the agreements that a restore removes, and SHALL offer no company as the place of a new entry. The entries of the file SHALL stay.

#### Scenario: Entries while there is no server

- **WHEN** a device was connected by the version `1.0.45` and shared the entries of a company, its extension is replaced by one of a build without an address, the vault is unlocked, the alarm of a match comes, and a new entry is added in the popup
- **THEN** the screen of the new entry showed no `보관할 곳`, the file holds each entry that it held and the new one, and `chrome.storage.local` holds the connection, the agreements of the entries, the agreements of the companies, and the roots and the keys of the companies, each with the bytes that it had

#### Scenario: A server again

- **WHEN** the person of that device then gives the address of its server on the page, and in a second run its extension is replaced by one of a build with that address and the vault is unlocked
- **THEN** each time the device is connected without a code and a key, and the match sends the new entry

### Requirement: A restore removes the agreements of a connection without a server too

When a backup is restored on a device whose connection holds no server, the device SHALL remove the agreements of the entries and of the companies that it holds for the vault of that backup, as the specs `entries-of-an-account` and `entries-of-a-company` say it for a restore, and keep the connection, the roots and the keys.

#### Scenario: An older backup while there is no server

- **WHEN** a device was connected by the version `1.0.45` and shared the entries of a company, saved a backup of its vault and then matched a further entry of its person and one of the company, its extension is replaced by one of a build without an address, the backup is restored, and its person then gives the address of the server on the page and the device matches
- **THEN** after the restore `chrome.storage.local` held no agreement of the entries or of the companies for that vault, and the connection, the roots and the keys with the bytes that they had, and after the match the file holds the two further entries, and neither the account nor the company lists an entry as deleted

### Requirement: The page asks for the address of the server of the company

On a device that holds no connection, with the vault unlocked, the page SHALL show the step of the server: the heading `회사 계정에 연결`, one field with the label `회사 서버 주소` and the description `회사 금고 사이트의 주소를 넣어 주세요`, and the button `서버 찾기`. The step SHALL have the same field with the same description on a device whose connection holds no server.

#### Scenario: The step of the server

- **WHEN** the page is opened on a device that holds no connection
- **THEN** it shows the heading `회사 계정에 연결`, the field `회사 서버 주소`, empty and with the description `회사 금고 사이트의 주소를 넣어 주세요`, and the button `서버 찾기`, and no other field, such as one for a mail address

#### Scenario: The step on a device whose connection holds no server

- **WHEN** the page is opened on a device whose connection holds no server
- **THEN** it shows the field `회사 서버 주소`, empty and with the description `회사 금고 사이트의 주소를 넣어 주세요`

### Requirement: The link of an options page that made a vault with a passkey carries the address of the server

After the options page made a vault with `패스키로 금고 만들기`, and until it is loaded again, its link `회사 계정` SHALL hold the address of the server that the person named there after `#`. On a device that holds no connection, the page SHALL show the step of the server with the text after the `#` of its own address in the field, and SHALL send nothing before `서버 찾기`. On any other device it SHALL use that text for nothing.

#### Scenario: The way from the new vault to the page

- **WHEN** a person makes a vault with `패스키로 금고 만들기` and the server at `vault.company.example`, and presses `회사 계정` on that options page
- **THEN** the page shows the step of the server with `https://vault.company.example` in the field and sent nothing, and `서버 찾기` sends `GET /api/settings` there

#### Scenario: An options page that is loaded again

- **WHEN** that options page is loaded again, and `회사 계정` is pressed on it
- **THEN** the link holds nothing after `account/account.html`, and the page shows the step of the server with an empty field

#### Scenario: A link that names another server on a device with a connection

- **WHEN** the page is opened with the address of a second server after `#` on a connected device, on one whose connection waits, on one whose connection ended, and on one whose connection holds no server
- **THEN** each shows what it shows without that text, the field of the last one empty among it, the second server got no request, and each connection has the bytes that it had

### Requirement: The page asks for the settings of the server at the address that the person sent

A send at the step of the server SHALL read the typed text without the spaces around it, and with `https://` before it when it names no scheme. When the text is then an `https` address, or an `http` address of `127.0.0.1`, that names no user, the page SHALL send `GET /api/settings` to the origin of that address, whatever path, query and fragment the text holds, and SHALL send none of the three. For another text it SHALL send nothing and show `주소를 확인해 주세요. 예: vault.example.com` at the field.

#### Scenario: Forms of one address

- **WHEN** a person sends `https://vault.company.example`, ` Vault.Company.example/ ` and `vault.company.example`, and then `http://127.0.0.1:4010` and `vault.company.example:8443`
- **THEN** each of the first three sends one `GET /api/settings` to `https://vault.company.example`, the fourth one to `http://127.0.0.1:4010`, and the fifth one to `https://vault.company.example:8443`

#### Scenario: The address of a page of the server

- **WHEN** a person sends `https://vault.company.example/install`, `vault.company.example/devices?settings=account` and `https://vault.company.example/#how-to-begin`, and then `http://127.0.0.1:4010/install`
- **THEN** each of the first three sends one `GET /api/settings` to `https://vault.company.example` and the page shows `https://vault.company.example` as the address of the server, the fourth one sends it to `http://127.0.0.1:4010`, and no request holds `install`, `devices`, `account` or `how-to-begin`

#### Scenario: Texts that are no address of a server

- **WHEN** a person sends nothing, `http://vault.company.example`, `http://vault.company.example/install`, `https://name@vault.company.example`, `name@company.example`, `https://name@vault.company.example/install` and `ftp://vault.company.example`
- **THEN** no request is sent, and each time the field keeps what was typed and shows `주소를 확인해 주세요. 예: vault.example.com`

### Requirement: The request for the settings of a server names nobody

A `GET /api/settings` SHALL carry no header and no value that names the person, the device or the vault, whichever part of the extension sends it.

#### Scenario: What the request holds

- **WHEN** `GET /api/settings` is sent from the page, from the options page at `패스키로 금고 만들기`, and from the background script for a connection without a server, after the server set a cookie
- **THEN** none holds a cookie, an `authorization` or a header that starts with `vault-`, and none has a query or a body

### Requirement: The page takes the settings of a server as a whole or not at all

The page SHALL go on from the step of the server only with an answer 200 that holds `address`, equal to the origin that was asked, `name`, a text of 1 to 64 characters without a space at its ends and without a control character, a format character or a separator of lines or paragraphs of Unicode, and `passkeyDomain`, a domain name in lower case and no IP address, and that either holds a `mailDomain` which is such a domain name too, or holds none. Neither domain has to belong to the host of the address. For each other answer, a redirect, which it SHALL not follow, and none among them, it SHALL keep the step and what was typed, and show `이 주소에서 회사 서버를 찾지 못했어요. 주소를 확인하거나 잠시 뒤에 다시 시도해 주세요` at the field.

#### Scenario: An address without a server of a vault

- **WHEN** `GET /api/settings` is answered with 404, with 429, with 503, with 200 and the HTML of another site, with 302 to a server that answers it, and gets no answer
- **THEN** each time the step stays with the typed text and that message, and the address of the redirect got no request

#### Scenario: Settings that fit

- **WHEN** the answer holds a name of one character, one of 64, and the domains `mail.example` and `passkeys.other.example`, which are not those of the address
- **THEN** each time the page shows the name with the address that was asked

#### Scenario: Settings without a domain of the mail

- **WHEN** the answer holds `address`, `name` and `passkeyDomain` that fit, and no `mailDomain`
- **THEN** the page shows the name with the address that was asked

#### Scenario: Settings that do not fit

- **WHEN** the answer 200 lacks `address`, `name` or `passkeyDomain`, names another address than the one that was asked, holds an empty name, one of spaces, one with a space at one end, one of 65 characters, one with a line feed, one with U+202E, one with U+2028, one with U+2029 or a number as the name, holds `Company.example`, `https://company.example` or `127.0.0.1` as one of the two domains, or holds `null`, an empty text or `*` as `mailDomain`
- **THEN** each time the step stays with the typed text and that message, and nothing of the answer is shown or kept

### Requirement: The page shows what the person is about to connect to before it asks for the mail

After settings that fit, the page of a device that holds no connection SHALL show the step of the address, with the name of the server as text, below it its address as the page asked it, and below the two the field of the mail and the buttons `코드 받기` and `서버 주소 바꾸기`. Until `코드 받기` it SHALL send nothing more.

#### Scenario: The name and the address of the server

- **WHEN** a person sends `vault.company.example`, and the server answers with its settings
- **THEN** the page shows `보기 회사`, below it `https://vault.company.example`, then the field `회사 메일`, `코드 받기` and `서버 주소 바꾸기`, and one request was sent

#### Scenario: A name that holds markup

- **WHEN** the name of the server is `<b>보기</b>`
- **THEN** the page shows these characters as they are, and no element of the page came from them

### Requirement: `서버 주소 바꾸기` goes back to the step of the server

On `서버 주소 바꾸기` the page SHALL show the step of the server that it showed before, with an empty field, send nothing and leave a connection that the device holds as it was.

#### Scenario: Another server before the code

- **WHEN** the person presses `서버 주소 바꾸기` at the step of the address, sends the address of a second server and asks for a code there
- **THEN** the page showed an empty field, the first server got no request after its settings, and the second got `GET /api/settings` and `POST /api/codes`

#### Scenario: Another server for a connection without one

- **WHEN** the person of a device that holds a connection without a server presses `서버 주소 바꾸기` in place of `이 서버에 연결`
- **THEN** the page shows the step of the server with `회사 서버 주소를 한 번 다시 넣어 주세요. 연결과 항목은 그대로 있어요` and an empty field, and the connection has the bytes that it had

### Requirement: A device that holds the key of an account may connect at another server

On a device whose connection holds a server and waits or ended, after `서버 주소 바꾸기` and settings that fit, the page SHALL show the step of the address with the name and the address of that other server and the address of the connection as text. The device SHALL write the other server into its connection when it keeps the connection that waits before `POST /api/devices`, and not earlier. Before that write it SHALL remove the words of the shops that the server before gave it.

#### Scenario: A wrong server for a connection of an earlier version

- **WHEN** the person of a device that the version `1.0.45` connected gives the address of another server of a vault and presses `이 서버에 연결`, that server answers the first signed request with 401, and the person then presses `다시 연결`, `서버 주소 바꾸기`, gives the address of the server of the company, and gives the code
- **THEN** the device is connected at the server of the company under a new identifier, was shown no step of the connection key, and matches there, and the entries of the person in the file are as they were

#### Scenario: Another server that was not connected to

- **WHEN** the person of a device whose connection waits, and that of one whose connection ended, presses `서버 주소 바꾸기` at the step of the address, sends the address of a second server, asks for a code there, and loads the page again at the step of the code
- **THEN** each step of the address showed the name and the address of the second server and `name@company.example로 코드를 보내요`, each connection has the bytes that it had, and the step of the address of the first, and that of the second after `다시 연결`, shows the first server

#### Scenario: Another server whose answer was lost

- **WHEN** the person of a device whose connection ended, and which held the words of the shops, gives the code of a second server, both `POST /api/devices` get no answer, and the page is loaded again
- **THEN** the page shows the step of the address with the second server, and `chrome.storage.local` holds no words of the shops for the vault

### Requirement: A device takes the address of its server from its connection alone

A device whose connection holds a server SHALL send each request to the address of that server, as it was when the connection got it. The extension SHALL read an address, a name or a domain of a server from no other item of its storages, and SHALL use the address of a build for nothing but a connection without a server.

#### Scenario: Storages that hold another address

- **WHEN** each storage of the extension of a connected device holds, in clear, under the names `server.json`, `server`, `address`, `name` and `passkeyDomain`, the values of a second server, the build has the address of that second server, and the device lists its devices, matches, adds a passkey, is ended by another device, and its person presses `다시 연결`
- **THEN** the second server got no request, the passkey has the domain of the server of the connection, and the step of the address shows the name and the address of that server

#### Scenario: Two vaults of two companies

- **WHEN** a device connects its vault to one server, restores a backup of another vault, connects that one to a second server, and then restores the first vault again
- **THEN** each signed request of a vault went to the server that the person connected that vault to

#### Scenario: A server that answers at two addresses

- **WHEN** D1 was connected at `https://vault.company.example`, the server then answers at `https://vault-2.company.example` too, D2 of the same person is connected there, and both match
- **THEN** each request of D1 went to the first address and each of D2 to the second, each match went to its end, and the connection of D1 has the bytes that it had

#### Scenario: The page of a build with an address

- **WHEN** the page is opened, in a build with an address, on a device that holds no connection
- **THEN** it shows the step of the server with an empty field, and no request is sent

### Requirement: A build may hold the address of a server for the connections of an earlier version

The build SHALL write `{"address": <the value of VAULT_SERVER_ADDRESS>}` into `server.json` of the built extension, and `null` when the variable is not set. It SHALL fail and name the variable for a value that is no origin of `https`, or of `http` on `127.0.0.1`, an empty one among them. It SHALL read no other value of a server from its environment.

#### Scenario: Builds with and without an address

- **WHEN** the extension is built without the variable, with `https://vault.company.example`, and with `http://127.0.0.1:4010`, each time with `VAULT_MAIL_DOMAIN` and `VAULT_PASSKEY_DOMAIN` as `company.example`
- **THEN** each build ends with 0, and `server.json` holds `null`, and then the address each time as its one field

#### Scenario: Values that are no origin

- **WHEN** the extension is built with `https://company.example/api`, `https://company.example/`, `http://company.example`, `company.example` and an empty text
- **THEN** each build ends with a status other than 0 and names `VAULT_SERVER_ADDRESS`

### Requirement: A connection without a server takes the server at the address of the build once

In a build with an address, the background script SHALL, when the vault is opened and at each alarm of a match while it is open, send `GET /api/settings` to that address when the device holds a connection without a server, whether the connection waits, is that of a device that the server took, or ended. With an answer that fits as the requirement "The page takes the settings of a server as a whole or not at all" says, it SHALL write the server into the connection and leave each other value of the connection as it was. With another answer it SHALL write nothing.

#### Scenario: A device that an earlier version connected

- **WHEN** the extension of a device that the version `1.0.45` connected is replaced by one of a build with the address of its server, and the vault is opened
- **THEN** the device sends `GET /api/settings`, holds the server in its connection with the identifiers, the keys and the address of the person as they were, and matches, without a step of its person

#### Scenario: A connection that waits and one that ended

- **WHEN** the same is done with a connection of `1.0.45` that waits and with one that ended, and the page is opened after it
- **THEN** each connection holds the server, the first page shows the step of the address with `보기 회사` and the address of the person, and the second `이 기기의 연결이 끊겼어요`

#### Scenario: A server that is away at the first opening

- **WHEN** `GET /api/settings` is answered 503 as the vault is opened, gets no answer, is answered with a redirect and with settings that name another address at the next three alarms of a match, and with the settings at the one after them
- **THEN** the connection has the bytes that it had after each of the first four, and holds the server after the last

#### Scenario: Another address in a later build

- **WHEN** a connection holds a server, the extension is replaced by one of a build with another address, and the vault is opened
- **THEN** no request goes to the other address, and the connection has the bytes that it had

### Requirement: A device whose connection holds no server asks its person for the address once

On a device that holds a connection without a server, the page SHALL show the step of the server with the sentence `회사 서버 주소를 한 번 다시 넣어 주세요. 연결과 항목은 그대로 있어요`. After settings that fit it SHALL show the name and the address of the server, the button `이 서버에 연결` and `서버 주소 바꾸기`, and no field.

#### Scenario: The step of the server on a device that was connected

- **WHEN** the extension of a device that the version `1.0.45` connected is replaced by one of a build without an address, the vault is opened, and the person opens the page and sends `vault.company.example`
- **THEN** the page showed the sentence with the field `회사 서버 주소` and `서버 찾기`, and shows `보기 회사`, `https://vault.company.example`, `이 서버에 연결` and `서버 주소 바꾸기`, and no field, and the connection has the bytes that it had

### Requirement: `이 서버에 연결` writes the server into the connection that the device holds

On `이 서버에 연결` the page SHALL write the server into the connection without a server, leave each other value of it as it was, and show the state that the connection holds.

#### Scenario: A device that skipped the build with an address

- **WHEN** the person of that device presses `이 서버에 연결`
- **THEN** the page asked for no code and no key and shows the list of the devices with `이 기기`, the connection holds the server and the identifiers, the keys and the address of the person as they were, and the device matches

### Requirement: The page asks a server that names no domain of the mail for a code for any mail address

At the step of the address of a device that holds no connection, when the settings of the server hold no `mailDomain`, the page SHALL show one field with the label `메일 주소` and the description `이 주소로 코드를 보내요`, and the button `코드 받기`. A send with a mail address of 254 characters or fewer, whatever its domain is, SHALL send `POST /api/codes` with that address in lower case and without the spaces around it, and on the answer 202 SHALL show the step of the code. A mail address is a name, one `@` and a domain that holds a dot, in characters of ASCII and without a space, and its name holds no two dots in a row. A send with another text or with nothing SHALL send nothing, keep what was typed and show `메일 주소를 확인해 주세요` at the field.

#### Scenario: The step of the address at an open server

- **WHEN** a person sends the address of a server whose settings hold no `mailDomain`, on a device that holds no connection
- **THEN** the page shows the field with the label `메일 주소` and the description `이 주소로 코드를 보내요`, and the button `코드 받기`, and `회사 메일` stands nowhere on it

#### Scenario: Addresses of two domains at an open server

- **WHEN** a person of an open server types ` Lee@Other.example ` and presses `코드 받기`, and another one types an address of `company.example` of 254 characters and presses it
- **THEN** one `POST /api/codes` holds `lee@other.example` and one the second address, and each page shows the step of the code for the address that was sent

#### Scenario: A text that is no address at an open server

- **WHEN** a person of an open server sends `other.example`, `lee other@other.example`, `lee@`, `@other.example`, `lee@@other.example`, `lee..kim@other.example`, `lee@other`, `이영희@other.example`, nothing, and an address of `other.example` of 255 characters
- **THEN** no request went to the server, and each time the field keeps what was typed and shows the message `메일 주소를 확인해 주세요`

### Requirement: The extension reads the reason of a refusal in both forms

A refusal of the server SHALL have the same effect in the extension when its body holds `error` with `code` and `message`, when it holds `reason`, and when it holds both, with `code` and `reason` the same word. A value that the server gives beside them, such as `time`, SHALL be read beside each of the three.

#### Scenario: Ten Macs and keys that are taken

- **WHEN** `POST /api/asking-devices` is answered 409 with `another-state`, and in another run with `keys-are-taken`, each in each of the three forms
- **THEN** each time with `another-state` the page shows `명령을 연결한 컴퓨터가 이미 10대예요. 쓰지 않는 컴퓨터의 연결을 끊고 다시 시도해 주세요`, and each time with `keys-are-taken` `이 컴퓨터의 명령을 연결하지 못했어요. 잠시 뒤에 다시 시도해 주세요`

#### Scenario: The time of the server

- **WHEN** `PUT /api/keys/recovery`, `PUT /api/keys/admission`, `DELETE /api/keys/admission` and the end of a device are each answered 401 with a `time` in each of the three forms
- **THEN** each answer is read as a refusal with the status 401 and that `time`
