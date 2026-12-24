## Purpose

States how a person connects the Chrome extension to the server of a company, how the extension connects a device to the account of its person there, what the device makes and keeps for it, what it sends, how it signs, and how a person lists and ends the devices of the account.

A server is one that `docs/requests-of-the-server.md` describes. The settings of a server are what it answers to `GET /api/settings`: its address, its name, its domain of the mail and its domain of the passkeys. A server that answers at more than one address gives at each that address, and checks a signature against the address at which the request came. The step of the server is the one at which a person types the address of the server of their company. The account of a person is what the server keeps for that person. The key of the account is 32 random bytes that the devices of the person hold and the server never gets. The connection key is a key of 20 bytes that the person keeps, written as a recovery key of the vault is written, in 8 groups of 4 characters. The key of the file is the key that the file of the vault on a device is encrypted with. The page of the account is the page `account/account.html` of the extension.

The connection of a device is what it keeps of an account: the server of the connection, the address of the person, the key of the account, its own two key pairs, and, once the server took the device, the identifiers of the person and of the device. The server of a connection is the address, the name and the domain of the passkeys of the settings that the person connected to. A connection waits while the device has not learned that the server took it. A device is connected when its connection holds a server and the two identifiers and has not ended.

A connection without a server is one that an earlier version of the extension made, in which the address of the server was a value of the build. The address of a build is what `VAULT_SERVER_ADDRESS` gave the build. It serves such a connection alone.

The storages of the extension are `chrome.storage.local`, `chrome.storage.session`, and `localStorage`, `sessionStorage` and IndexedDB of its origin. Bytes go to the server and come from it as base64url without padding.

In the scenarios the server stands at `https://vault.company.example`, has the name `보기 회사`, the domain of the mail `company.example` and the domain of the passkeys `passkeys.company.example`, and is the one whose address the person sent on the page and that each connection holds, and the build has no address, where a scenario does not say otherwise.

## RENAMED Requirements

- FROM: `### Requirement: An extension without a server sends no request over the network`
- TO: `### Requirement: A device without a connection sends no request over the network`
- FROM: `### Requirement: An extension without a server leaves a connection as it is`
- TO: `### Requirement: A connection without a server stays as it is`
- FROM: `### Requirement: A restore removes the agreements without a server too`
- TO: `### Requirement: A restore removes the agreements of a connection without a server too`

## REMOVED Requirements

### Requirement: The address of the server and the domain of the mail are values of the build

### Requirement: The values of a server are given to a build together or not at all

### Requirement: An extension without a server shows no page of the account

## ADDED Requirements

### Requirement: The page asks for the address of the server of the company

On a device that holds no connection, with the vault unlocked, the page SHALL show the step of the server: the heading `회사 계정에 연결`, one field with the label `회사 서버 주소` and the description `회사에서 받은 주소를 넣어 주세요`, and the button `서버 찾기`.

#### Scenario: The step of the server

- **WHEN** the page is opened on a device that holds no connection
- **THEN** it shows the heading `회사 계정에 연결`, the field `회사 서버 주소`, empty and with the description `회사에서 받은 주소를 넣어 주세요`, and the button `서버 찾기`, and no field for a mail address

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

A send at the step of the server SHALL read the typed text without the spaces around it, and with `https://` before it when it names no scheme. When the text is then an `https` address, or an `http` address of `127.0.0.1`, with no path but `/`, no user, no query and no fragment, the page SHALL send `GET /api/settings` to the origin of that address. For another text it SHALL send nothing and show `주소를 확인해 주세요. 예: vault.example.com` at the field.

#### Scenario: Forms of one address

- **WHEN** a person sends `https://vault.company.example`, ` Vault.Company.example/ ` and `vault.company.example`, and then `http://127.0.0.1:4010`
- **THEN** each of the first three sends one `GET /api/settings` to `https://vault.company.example`, and the fourth one to `http://127.0.0.1:4010`

#### Scenario: Texts that are no address of a server

- **WHEN** a person sends nothing, `http://vault.company.example`, `https://vault.company.example/api`, `https://vault.company.example/?a=1`, `https://vault.company.example/#a`, `https://name@vault.company.example` and `ftp://vault.company.example`
- **THEN** no request is sent, and each time the field keeps what was typed and shows `주소를 확인해 주세요. 예: vault.example.com`

### Requirement: The request for the settings of a server names nobody

A `GET /api/settings` SHALL carry no header and no value that names the person, the device or the vault, whichever part of the extension sends it.

#### Scenario: What the request holds

- **WHEN** `GET /api/settings` is sent from the page, from the options page at `패스키로 금고 만들기`, and from the background script for a connection without a server, after the server set a cookie
- **THEN** none holds a cookie, an `authorization` or a header that starts with `vault-`, and none has a query or a body

### Requirement: The page takes the settings of a server as a whole or not at all

The page SHALL go on from the step of the server only with an answer 200 that holds `address`, equal to the origin that was asked, `name`, a text of 1 to 64 characters without a space at its ends and without a control character, a format character or a separator of lines or paragraphs of Unicode, and `mailDomain` and `passkeyDomain`, each a domain name in lower case and no IP address. Neither domain has to belong to the host of the address. For each other answer, a redirect, which it SHALL not follow, and none among them, it SHALL keep the step and what was typed, and show `이 주소에서 회사 서버를 찾지 못했어요. 주소를 확인하거나 잠시 뒤에 다시 시도해 주세요` at the field.

#### Scenario: An address without a server of a vault

- **WHEN** `GET /api/settings` is answered with 404, with 429, with 503, with 200 and the HTML of another site, with 302 to a server that answers it, and gets no answer
- **THEN** each time the step stays with the typed text and that message, and the address of the redirect got no request

#### Scenario: Settings that fit

- **WHEN** the answer holds a name of one character, one of 64, and the domains `mail.example` and `passkeys.other.example`, which are not those of the address
- **THEN** each time the page shows the name with the address that was asked

#### Scenario: Settings that do not fit

- **WHEN** the answer 200 lacks one of the four values, names another address than the one that was asked, holds an empty name, one of spaces, one of 65 characters, one with a line feed, one with U+202E or one with U+2028, or holds `Company.example`, `https://company.example` or `127.0.0.1` as one of the two domains
- **THEN** each time the step stays with that message, and nothing of the answer is shown or kept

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

## MODIFIED Requirements

### Requirement: The extension asks the server from the page of the account, from the options page for a passkey and for a match of the entries alone

The extension SHALL send a request to the server from the page of the account, from the options page for the settings of the server that a person names at `패스키로 금고 만들기` and for a passkey that a connected device adds, opens the vault with or takes out, as the spec `passkey-of-a-vault` gives the two, and from its background script for a match of the entries as the spec `entries-of-an-account` gives it, for the company matches that follow it as the spec `entries-of-a-company` gives them, for the words of the shops as the spec `passwords-that-the-vault-changes` gives them, and for the server of a connection without one, and from no other part of it. On a device that is not connected, no part but the page of the account SHALL send one, except the request for the settings at `패스키로 금고 만들기` and the one for the server of a connection without one.

#### Scenario: A vault that a passkey makes

- **WHEN** a person makes a vault with `패스키로 금고 만들기`, locks it and opens it with the passkey
- **THEN** one request went to the address of the server, the `GET /api/settings` of the options page after `서버 찾기`

#### Scenario: A vault that is not connected

- **WHEN** a vault is made with a master password, unlocked, filled into a form, changed, shared with a paired device and locked, and the options page and the popup are opened, on a device that holds no connection, and a passkey is added, opens the vault and is taken out on one whose connection waits
- **THEN** no request went to the address of the server

#### Scenario: A connected device away from the page

- **WHEN** a vault is unlocked with the master password, filled into a form, changed, shared with a paired device and locked, and the options page and the popup are opened, on a connected device whose page of the account is closed and whose person is in no company
- **THEN** each request that went to the address of the server came from the background script, to `/api/entries`, to a path below it, to `/api/companies` or to `/api/words-of-the-shops`, and none came from the popup, from the options page or from a script of a web page

#### Scenario: A member of a company away from the page

- **WHEN** an entry of a company is added in the popup and matched, on a connected device that shares the entries of that company and whose page of the account is closed
- **THEN** each request that went to the address of the server came from the background script, to `/api/entries`, to `/api/companies`, to a path below one of the two, to `/api/devices` or to `/api/words-of-the-shops`

#### Scenario: A passkey on a connected device away from the page

- **WHEN** a passkey is added, opens the vault and is taken out on a connected device whose page of the account is closed and whose person is in no company
- **THEN** each request that went to the address of the server came from the options page, to `/api/keys` or to a path below it, or from the background script, to `/api/entries`, to a path below it, to `/api/companies` or to `/api/words-of-the-shops`

### Requirement: The page asks the server for a code for an address of the company

At the step of the address of a device that holds no connection, the page SHALL show one field with the label `회사 메일` and the description `@<domain> 메일로 코드를 보내요`, with the domain of the mail of the settings, and the button `코드 받기`. A send with an address of that domain, without regard to case and to spaces around it, SHALL send `POST /api/codes` with that address, and on the answer 202 SHALL show the step of the code. An address of another domain, or none, SHALL send nothing and show `@<domain> 메일을 입력해 주세요` at the field.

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

### Requirement: A connected device signs each of its requests

A connected device SHALL send each request that is not made with a ticket with the headers `vault-person` and `vault-device`, which hold the identifiers that the server gave it, `vault-time` and `vault-signature`. The signature SHALL be the 64 bytes `r ‖ s` of ECDSA on P-256 with SHA-256, by its key for signatures, over five lines joined by a line feed: the address of the server of its connection, the method, the path with its query, the value of `vault-time`, and the SHA-256 of the bytes of the body, of no byte when there is no body, in base64url.

#### Scenario: A request without a body and one with a body

- **WHEN** a connected device sends `GET /api/devices`, and `PUT /api/keys/recovery` with a body
- **THEN** `vault-person` and `vault-device` of each are the identifiers of the answer that connected the device, the signature of each holds, under the public key that the device sent as `signaturePublicKey`, over the five lines of that request, and the fifth line of the first is the SHA-256 of no byte

#### Scenario: A path with a query

- **WHEN** a signed request goes to a path with a query
- **THEN** the third line is the path with the question mark and the query, as the request line holds them

### Requirement: A device that ends itself forgets the account

`연결 끊기` at this device SHALL ask `이 기기의 연결을 끊을까요? 다시 쓰려면 연결 키로 새로 연결해야 해요`, followed by the sentences that the spec `entries-of-a-company` gives for a device that a company needs, with the buttons `연결 끊기` and `취소`. On the confirmation the device SHALL record with its connection that its person ended it, and then send its own end. After the answer 200, and after an answer 401 to a request of a connection that holds that record, it SHALL remove the entries of each company, or keep them as entries of the person, as the spec `entries-of-a-company` says, then its connection, the server and the key of the account with it, and show the step of the server. On another answer it SHALL keep its connection, and SHALL send its own end again when the page is loaded.

#### Scenario: This device

- **WHEN** the person of D1 presses `연결 끊기` at D1, and confirms
- **THEN** the question reads `이 기기의 연결을 끊을까요? 다시 쓰려면 연결 키로 새로 연결해야 해요`, and after the answer 200 the storage of D1 holds neither the connection nor the key of the account and the page shows the step of the server with an empty field

#### Scenario: `취소` at the question

- **WHEN** the person of D1 presses `연결 끊기` at D1, and then `취소`
- **THEN** no end was sent, the connection has the bytes that it had, and the page shows the list of the devices

#### Scenario: This device in a company

- **WHEN** D1 is the only device of a company `플리앤드`, its file holds an entry of the company that was sent and one of its person, and the person presses `연결 끊기` at D1 and confirms
- **THEN** the question reads `이 기기의 연결을 끊을까요? 다시 쓰려면 연결 키로 새로 연결해야 해요`, then `플리앤드에서 승인하는 기기가 이 기기뿐이에요. 끊으면 새 기기를 정하고 모두 다시 승인을 받아야 해요`, and then `플리앤드의 항목을 여는 키가 이 기기에만 있어요. 끊으면 이 회사의 항목을 아무도 열 수 없어요`, and after the answer 200 the file was written without the entry of the company before the connection left the storage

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
