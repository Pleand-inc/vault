## Purpose

States how a passkey opens the file of a vault: what the file holds for it, how a person adds one, opens the vault with it and takes it out, how a person takes the master password out of a vault that has one, how a vault is made without a master password, what the terminal asks for then, and how a passkey connects a further device to the account of its person.

The file of the vault holds the key of the file, wrapped once for each way that opens it. The slot of the master password is its field `password`, the slot of the recovery key its field `recovery`, and the slots of the passkeys are the list `passkeys`. A vault without a master password is one whose file has no field `password`.

The RP ID of a passkey is the domain name that it was made for, which its slot holds in `rpId`. The RP ID of a file is that of the last slot of its list `passkeys`, which is the passkey that was added last. A usable passkey of a file is a slot whose RP ID is that of the file, so that a file with a passkey has a usable one. The output of a passkey for a salt is the 32 bytes that the extension `prf` of WebAuthn gives for that salt. A slot holds two salts: its `salt`, whose output opens the file, and its account salt, the field `accountSalt`, whose output opens the key of the account.

The passkey domain of a device is the domain of the passkeys of the server of its connection, whether the connection waits, is connected or ended. On the page of the account of a device that holds no connection it is that of the settings of the server that the person sent the address of. A device without either has no passkey domain. At `패스키로 금고 만들기`, where there is no connection yet, the domain of the new passkey is that of the settings of the server that the person named there. In the scenarios a device has the passkey domain `passkeys.company.example`, and the passkeys of a file are made for it, where a scenario does not say otherwise.

The options page is the page `options/options.html` of the extension, which opens in a tab. The page of the account, the step of the server, the key of the account, the storages of the extension, the server of a connection, the settings of a server and a connected device are those of the spec `account-of-a-device`. Bytes are in base64 with padding in the file of the vault, and in base64url without padding in a request to the server.

## RENAMED Requirements

- FROM: `### Requirement: `패스키 추가` makes a passkey that belongs to the RP ID of the build`
- TO: `### Requirement: `패스키 추가` makes a passkey for the passkey domain of the device`
- FROM: `### Requirement: The last usable passkey of a vault without a master password stays`
- TO: `### Requirement: The last passkey of a vault without a master password stays`
- FROM: `### Requirement: An extension without an RP ID offers no passkey for the vault`
- TO: `### Requirement: A device without a passkey domain offers no new passkey for the vault`
- FROM: `### Requirement: An extension without an RP ID keeps the passkeys of services`
- TO: `### Requirement: A device without a passkey domain keeps the passkeys of services`
- FROM: `### Requirement: An extension without an RP ID lists the passkeys that a file holds`
- TO: `### Requirement: A device without a passkey domain lists the passkeys that a file holds`

## REMOVED Requirements

### Requirement: The RP ID is a value of the build

## ADDED Requirements

### Requirement: `패스키로 금고 만들기` asks for the server of the company before the passkey

On `패스키로 금고 만들기` the options page SHALL show, in the place of that button, the sentence `회사 서버 주소를 먼저 넣어 주세요. 회사 서버가 없으면 위에서 마스터 비밀번호로 금고를 만들어 주세요` and the step of the server. The field with its description and its hints, `서버 찾기`, what a send asks, which settings are taken, that the name is shown as text, what is shown for another text or answer, and what `서버 주소 바꾸기` does are those that the spec `account-of-a-device` gives for the page of the account. After settings that fit, the page SHALL show the name of the server and below it its address as the page asked it, and the buttons `패스키 만들기` and `서버 주소 바꾸기`. It SHALL ask for no passkey before `패스키 만들기`.

#### Scenario: The press

- **WHEN** the person presses `패스키로 금고 만들기` while there is no file
- **THEN** the page shows below the form of `새 금고 만들기` the sentence, the field `회사 서버 주소` with the description `회사에서 받은 주소를 넣어 주세요`, the type `url` and no autocomplete, and `서버 찾기`, and no `패스키로 금고 만들기`, no request is sent, and no passkey is asked

#### Scenario: A server that was found

- **WHEN** the person then sends `vault.company.example`
- **THEN** one `GET /api/settings` went to `https://vault.company.example`, the page shows `보기 회사`, below it `https://vault.company.example`, `패스키 만들기` and `서버 주소 바꾸기`, and no passkey is asked

#### Scenario: No server at the address

- **WHEN** the person sends `http://vault.company.example`, and then an address whose `GET /api/settings` is answered 404, and one whose settings name another address
- **THEN** the field shows `주소를 확인해 주세요. 예: vault.example.com` and then twice `이 주소에서 회사 서버를 찾지 못했어요. 주소를 확인하거나 잠시 뒤에 다시 시도해 주세요`, and each time it keeps what was typed and the page shows no `패스키 만들기`

#### Scenario: A name that holds markup

- **WHEN** the name of the server that was found is `<b>보기</b>`
- **THEN** the options page shows these characters as they are, and no element of the page came from them

#### Scenario: `서버 주소 바꾸기`

- **WHEN** the person presses `서버 주소 바꾸기`, sends the address of a second server whose domain of the passkeys is `passkeys.other.example`, and presses `패스키 만들기`
- **THEN** the page showed an empty field after the first press, and the creation has the RP ID `passkeys.other.example`

### Requirement: The passkey that opens a vault is asked for with the RP ID of its slot

An ask that opens the vault, takes the master password out or gives a new recovery key SHALL have the RP ID of the file. The popup and the options page SHALL offer and make it whatever the connection, the build and the storages of the extension hold, and on a device that holds no connection too.

#### Scenario: A passkey of an earlier version on a device without a connection

- **WHEN** the version `1.0.45` added a passkey to a vault with a master password on a device that holds no connection, its extension is replaced by one of a build without an address, the person presses `패스키로 열기` in the popup, and then confirms `마스터 비밀번호 없애기` and presses `새 복구 키 발급` on the options page
- **THEN** each of the three asks has the RP ID that the slot holds, and with the passkey the vault opens, the file loses its field `password`, and a new recovery key is shown

#### Scenario: A server that moved

- **WHEN** a passkey was added on a connected device, the device ends itself and connects to a second server with another passkey domain, and the vault is locked
- **THEN** the ask has the RP ID of the slot, and the passkey opens the vault

#### Scenario: Passkeys of two RP IDs in one file

- **WHEN** the file holds a passkey for `passkeys.company.example`, a passkey for `passkeys.other.example` is added after it, the vault is opened, and the second one is taken out and the vault is opened again
- **THEN** the first ask has the RP ID `passkeys.other.example` and allows the second passkey alone, the second ask has `passkeys.company.example` and allows the first, and each opens the vault

#### Scenario: Storages and a build that name another domain

- **WHEN** each storage of the extension of a connected device holds, in clear, `passkeys.other.example` under the names `server.json` and `passkeyDomain`, the build has the address of a second server, the vault is locked, and the person presses `패스키로 열기` in the popup
- **THEN** the ask has the RP ID of the slot, and the passkey opens the vault

#### Scenario: Another RP ID in the file

- **WHEN** another program writes `passkeys.attacker.example` in the place of the RP ID of the only slot of a file with a master password, and the person presses `패스키로 열기` with the authenticator that holds the passkey
- **THEN** no passkey is given, the vault is locked, the page shows `패스키를 확인하지 못해서 금고가 잠겨 있어요. 다시 시도해 주세요`, and the master password opens the vault

### Requirement: A passkey stays while the device cannot tell its server that it goes

On a device whose connection holds the identifiers of the person and of the device and no server, and has not ended, the button `지우기` of the question before a passkey is taken out SHALL leave the file as it is and show `회사 서버 주소를 몰라서 지우지 못했어요. '회사 계정'에서 서버 주소를 넣은 뒤에 다시 지워 주세요`.

#### Scenario: A passkey of the account before the server is known

- **WHEN** a passkey that a device of the version `1.0.45` left with the account is taken out after its extension was replaced by one of a build without an address, and is taken out again after the person gave the address of the server on the page of the account
- **THEN** the file has the bytes that it had and the page shows the sentence after the first, and after the second the file does not hold the slot and the account holds no wrapping of that passkey

## MODIFIED Requirements

### Requirement: A vault without a passkey asks for what it asked before

For a file with a master password and without a passkey, the popup and the options page SHALL ask for the master password and SHALL offer no way to open the vault with a passkey. No program SHALL add a passkey or take the master password out without a press of the person for it.

#### Scenario: The popup of a vault without a passkey

- **WHEN** the popup and the options page are opened on a locked vault whose file has a master password and no passkey, on a connected device and on one that holds no connection
- **THEN** each time the popup and the page show the field of the master password and `잠금 해제`, and no `패스키로 열기`

#### Scenario: A vault that is used without a step for a passkey

- **WHEN** a vault from before the passkeys is unlocked, an entry is added in the popup and one with `vault add`, and the options page is opened and left
- **THEN** its file has the field `password` as it was and no field `passkeys`

### Requirement: The options page lists the passkeys of an open vault

While the vault is open the options page of a device with a passkey domain SHALL show the heading `패스키`, the sentence `지문이나 얼굴, 기기 암호로 금고를 열 수 있어요`, one row for each slot of `passkeys` in the order in which they were added, and the button `패스키 추가`. A row SHALL show the time at which the passkey was added, told from now for up to a month and as a date after that, followed by `추가`, and the button `지우기`. A row whose passkey is not usable SHALL show `나중에 추가한 패스키와 도메인이 달라서 지금은 쓸 수 없어요` too. Without a slot the page SHALL show `추가한 패스키가 없어요`.

#### Scenario: Two passkeys

- **WHEN** the page is opened on 22 December 2026 on an open vault with a passkey that was added on 7 October 2026 and one that was added three minutes ago
- **THEN** it shows the heading, `지문이나 얼굴, 기기 암호로 금고를 열 수 있어요`, `10월 7일 추가` and then `3분 전 추가`, each with the button `지우기`, and the button `패스키 추가`

#### Scenario: Passkeys that were added about a month ago

- **WHEN** the page is opened on 22 December 2026 on an open vault with a passkey that was added on 21 November 2026 and one that was added on 23 November 2026 at the same time of the day
- **THEN** it shows `11월 21일 추가` and then `29일 전 추가`

#### Scenario: A passkey of another RP ID

- **WHEN** the file holds a passkey for `passkeys.other.example` and one for `passkeys.company.example` that was added after it
- **THEN** the row of the first shows `나중에 추가한 패스키와 도메인이 달라서 지금은 쓸 수 없어요` and the button `지우기`, and that of the second the button and not the sentence

#### Scenario: No passkey

- **WHEN** the page is opened on an open vault without a passkey
- **THEN** it shows `추가한 패스키가 없어요` and the button `패스키 추가`

#### Scenario: A locked vault

- **WHEN** the page is opened on a locked vault with a passkey
- **THEN** it shows no row, no `패스키 추가` and no `지우기`

### Requirement: `패스키 추가` makes a passkey for the passkey domain of the device

On `패스키 추가` the options page SHALL call `navigator.credentials.create` with the passkey domain of the device as the RP ID, a resident key and user verification as required, the identifiers of the passkeys of the file that have this RP ID as the credentials to exclude, a user identifier of 32 random bytes that are drawn for this call, `<name of the device> 금고` as the name of the user, and `prf` with the `salt` of the new slot as `eval.first` and its account salt as `eval.second`. The name of the device SHALL be the one that a connection sends.

#### Scenario: The passkey that is made

- **WHEN** a person whose settings name the device `사무실 PC` presses `패스키 추가` in a browser whose authenticator has resident keys, user verification and PRF
- **THEN** the authenticator holds one resident credential with the RP ID `passkeys.company.example` and the user name `사무실 PC 금고`, and the file holds one slot with the identifier of that credential and that RP ID

#### Scenario: What the creation asks for

- **WHEN** the person presses `패스키 추가`
- **THEN** the page calls `navigator.credentials.create` once, with `required` for the resident key and for the user verification, a user identifier of 32 bytes, and `prf` with the `salt` of the slot that is then written as `eval.first` and its `accountSalt` as `eval.second`

#### Scenario: Two passkeys of one device

- **WHEN** the person adds a passkey, takes it out of the file and adds one again
- **THEN** the user identifiers of the two credentials differ, and the authenticator holds both

#### Scenario: A passkey that the file has already

- **WHEN** the person presses `패스키 추가` again with the same authenticator
- **THEN** no second slot is written, and the page shows `이 기기의 패스키는 이미 추가했어요`

#### Scenario: A connection that waits and one that ended

- **WHEN** the person presses `패스키 추가` on a device whose connection waits, and on one whose connection ended
- **THEN** each time the slot has the domain of the passkeys of the server of that connection

### Requirement: The options page asks for a usable passkey

On a locked vault with a usable passkey the options page SHALL show the button `패스키로 열기` under the heading `잠금 해제`. On a press, and once without a press when the page is loaded at `#passkey`, it SHALL call `navigator.credentials.get` with the RP ID of the file, user verification as required, the usable passkeys of the file as the only credentials allowed, and for each of them its own `salt` as `eval.first` and its own account salt as `eval.second`. Every other ask of the options page for a usable passkey SHALL have this form. A page that is loaded at `#passkey` SHALL take the word out of its address before it asks. The page SHALL ask nothing by itself when the vault locks while the page is open.

#### Scenario: A page that the popup opened

- **WHEN** the options page is loaded at `#passkey` on a locked vault with a usable passkey
- **THEN** the page shows the heading `잠금 해제` and under it `패스키로 열기`, and the passkey is asked once without a press on the page, with `required` for the user verification

#### Scenario: A page that is loaded again or restored

- **WHEN** the options page was loaded at `#passkey`, its ask was cancelled, and the page is loaded again, and in a second run the browser ends and restores the tab
- **THEN** the address of the page had no `#passkey` as it asked, and each time no passkey is asked until the person presses `패스키로 열기`

#### Scenario: The other asks of the page

- **WHEN** the file has two usable passkeys and one with another RP ID, and the person confirms `마스터 비밀번호 없애기`, and after that presses `새 복구 키 발급`
- **THEN** each ask has the RP ID of the file, `required` for the user verification, and the two usable passkeys as the only credentials allowed, each with the two salts of its slot

#### Scenario: A page that is opened without the word

- **WHEN** the options page is loaded without `#passkey` on that vault
- **THEN** no passkey is asked until the person presses `패스키로 열기`

#### Scenario: Two passkeys with their salts

- **WHEN** the file has two usable passkeys and one with another RP ID, and the authenticator holds the second usable one alone
- **THEN** the page asks once, the ask allows the two usable ones, each with the two salts of its slot, and the vault opens with the second

#### Scenario: A vault that locks on the page

- **WHEN** the options page was loaded at `#passkey`, the passkey opened the vault, and the vault locks while the page stands open
- **THEN** no passkey is asked, and the page shows `패스키로 열기`

### Requirement: The last passkey of a vault without a master password stays

On a vault without a master password whose file would hold no passkey without the slot, `지우기` at a passkey SHALL ask nothing, change nothing and show `마스터 비밀번호가 없어서 이 패스키는 지울 수 없어요. 마스터 비밀번호를 먼저 만들어 주세요`. The file SHALL be read for this again at the write.

#### Scenario: The last passkey

- **WHEN** the person presses `지우기` at the only passkey of a vault without a master password, on a connected device and on one that holds no connection
- **THEN** each time no question opens, the file has the bytes that it had before, and the page shows the sentence

#### Scenario: A passkey of another RP ID beside a usable one

- **WHEN** an open vault without a master password has a usable passkey and one of another RP ID, and the person takes the second one out
- **THEN** the file holds the usable one alone, and it opens the vault

#### Scenario: The only usable passkey beside one of another RP ID

- **WHEN** the person takes the usable one out of that vault instead
- **THEN** the file holds the other one alone, and it opens the vault

#### Scenario: A further passkey

- **WHEN** the person adds a second passkey to that vault with another authenticator, and takes the first one out
- **THEN** the file holds the second one, and it opens the vault

#### Scenario: Two pages

- **WHEN** two options pages each show the question for another one of the two passkeys of a vault without a master password, and both are confirmed
- **THEN** the file holds one passkey, and the page that confirmed last shows the sentence

### Requirement: The options page offers to take the master password out of a vault with a usable passkey

On an open vault whose file has a master password and a usable passkey, the options page SHALL show the button `마스터 비밀번호 없애기` below the list of the passkeys. On every other vault it SHALL not show it.

#### Scenario: A vault with a usable passkey

- **WHEN** a person adds the first passkey to a vault with a master password
- **THEN** the page shows `마스터 비밀번호 없애기` below the row of the passkey, and the file still has its field `password`

#### Scenario: Vaults without the button

- **WHEN** the page is opened on an open vault without a passkey, on one without a master password, and on a locked vault with a master password and a usable passkey
- **THEN** each time it shows no `마스터 비밀번호 없애기`

### Requirement: The extension asks for no master password on a vault that has none

On a vault without a master password the popup and the options page SHALL show no field that asks for the present master password, no button `잠금 해제`, and the options page no card `마스터 비밀번호 변경`. The popup SHALL show, below `패스키로 열기`, the button `복구 키로 마스터 비밀번호 만들기`, which opens the options page at `#recover`.

#### Scenario: A locked vault without a master password

- **WHEN** the popup and the options page are opened on it, on a connected device and on one that holds no connection
- **THEN** each shows `패스키로 열기`, no field `마스터 비밀번호` and no button `잠금 해제`, and the popup shows `복구 키로 마스터 비밀번호 만들기` below `패스키로 열기`

#### Scenario: `복구 키로 마스터 비밀번호 만들기` in the popup

- **WHEN** the person presses it
- **THEN** a tab is opened at `options/options.html#recover`, which shows the card with that heading

#### Scenario: An open vault without a master password

- **WHEN** the options page is opened on it
- **THEN** it shows no field for the present master password and no card `마스터 비밀번호 변경`

### Requirement: A backup without a master password is restored with its recovery key

The options page SHALL restore a backup without a master password when the recovery key of that backup is typed, and SHALL refuse every other text with `이 백업의 복구 키가 아니에요`. After the restore it SHALL show `백업을 복원했어요. 패스키나 복구 키로 금고를 열어 주세요`.

#### Scenario: The recovery key of the backup

- **WHEN** a backup of a vault without a master password is chosen and its recovery key is typed
- **THEN** the file is that backup, the vault is locked, the page shows the sentence, and the passkey of the backup opens the vault

#### Scenario: Another text

- **WHEN** a master password that the vault had before is typed for that backup
- **THEN** the page shows `이 백업의 복구 키가 아니에요`, and the file has the bytes that it had before

#### Scenario: A device without a connection

- **WHEN** a backup of a vault without a master password is chosen on a device that holds no connection, and its recovery key is typed
- **THEN** the file is that backup, the vault is locked, the page shows the sentence and `패스키로 열기`, and the recovery key with a new master password opens the vault

### Requirement: The options page makes a vault with a passkey and no master password

While there is no file of a vault, the options page SHALL show the button `패스키로 금고 만들기` below the form of `새 금고 만들기`. On `패스키 만들기`, after the person named the server, it SHALL make a passkey as `패스키 추가` does, with the domain of the passkeys of the settings of that server as the RP ID, draw a new key of the file and a recovery key, and show the recovery key as it does for a vault with a master password, with the sentence `패스키를 쓸 수 없을 때 금고를 여는 유일한 방법이에요. 완료를 눌러야 금고가 만들어져요`. On `완료` it SHALL write a file without the field `password`, with one passkey and no entry, open the vault and show `금고를 만들었어요. 도구 모음의 Chrome Vault 아이콘을 눌러 계정을 추가해 주세요`. Before `완료` it SHALL write no file. When there is a file at `완료`, it SHALL keep that file, show the recovery key no more, show the vault as locked, and show `이미 금고가 있어서 새로 만들지 않았어요` in place of the sentence of a vault that was made.

#### Scenario: The page before a vault is there

- **WHEN** the options page is opened while there is no file, and the person presses `패스키로 금고 만들기`, sends the address of the server, presses `패스키 만들기` and gives the passkey
- **THEN** the button `패스키로 금고 만들기` stood below the form of `새 금고 만들기`, and the page shows a recovery key with `패스키를 쓸 수 없을 때 금고를 여는 유일한 방법이에요. 완료를 눌러야 금고가 만들어져요`

#### Scenario: A vault by a passkey alone

- **WHEN** the person does the same, says that the recovery key is kept and presses `완료`
- **THEN** no file was there before `완료`, the file then has one passkey with the RP ID `passkeys.company.example`, a field `recovery`, no field `password` and no entry, the page shows `금고를 만들었어요. 도구 모음의 Chrome Vault 아이콘을 눌러 계정을 추가해 주세요`, the vault is open, and after a lock the passkey opens it, and the recovery key opens it in `vault list`

#### Scenario: Two vaults of one person

- **WHEN** the person makes a vault this way in each of two browsers with a file of its own, with one server and one authenticator
- **THEN** the keys of the two files differ, and the recovery key of the one does not open the other

#### Scenario: `취소` at the recovery key

- **WHEN** the person presses `취소` while the recovery key is shown
- **THEN** no file is written

#### Scenario: A passkey that cannot open a vault

- **WHEN** the authenticator has no PRF, and when it does not verify the person
- **THEN** each time no recovery key is shown and no file is written, and the page shows the sentence that `패스키 추가` shows for it

#### Scenario: A file that was made meanwhile

- **WHEN** `vault init` makes a file while the recovery key is shown, and the person presses `완료`
- **THEN** the file is the one of `vault init`, its vault is locked and `chrome.storage.session` has no `dek`, and the page shows `이미 금고가 있어서 새로 만들지 않았어요`, the heading `잠금 해제`, no recovery key and not `금고를 만들었어요`

### Requirement: A device that is not connected leaves nothing of a passkey with the server

A device that holds no connection, whose connection waits, holds no server or ended SHALL send no request to the server when a passkey is added, opens the vault or is taken out, and when the master password is taken out.

#### Scenario: A device whose connection waits

- **WHEN** a passkey is added, opens the vault and is taken out on a device whose connection waits
- **THEN** no request went to the address of the server

#### Scenario: A device without a connection and one whose connection ended

- **WHEN** on one whose connection ended a passkey is added, opens the vault, takes the master password out, a second one is added, and the first one is taken out, and on one without a connection, whose file holds two passkeys, one opens the vault, takes the master password out, and the other is taken out
- **THEN** no request went to the address of the server

### Requirement: The step of the connection key offers `패스키로 연결` for a passkey of the account

At the step of the connection key the page of the account SHALL show the button `패스키로 연결` beside `연결` when the `GET /api/keys` that the step is shown with holds a wrapping of the kind `passkey` whose `rpId` is the passkey domain of the device, whose `salt` has 32 bytes and whose `wrappedKey` starts with the byte 1. It SHALL ask for no passkey before a press. A wrapping of the kind `passkey` without a `credential` or an `rpId` SHALL count as none.

#### Scenario: An account with a passkey of the domain

- **WHEN** a further device stands at the step for an account whose first device added a passkey
- **THEN** the page shows the field `연결 키`, `연결` and beside it `패스키로 연결`, and no passkey was asked

#### Scenario: Wrappings that the page does not offer

- **WHEN** the account has a wrapping of the kind `passkey` for another RP ID, one whose first byte is 2, one whose salt has 16 bytes, one that names no credential, and one that names no RP ID
- **THEN** each time the page shows no `패스키로 연결`

### Requirement: `패스키로 연결` connects a further device without a key that is typed

On `패스키로 연결` the page SHALL read `GET /api/keys` again and ask, with the passkey domain of the device as the RP ID and user verification as required, for the credentials of the wrappings that the step offers, each with the salt of its wrapping. It SHALL open the key of the account with the output of the passkey that was given and add the device with the proof of that key. It SHALL write nothing to the file of the vault. When this `GET /api/keys` is answered 503 or gets no answer, the page SHALL ask for no passkey, keep the step and show `지금 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요`.

#### Scenario: A further device with the same passkey

- **WHEN** a first device added a passkey, a further device whose authenticator holds that credential stands at the step, and its person presses `패스키로 연결` and gives it
- **THEN** the further device sends `POST /api/devices` with the proof that the first device set, is connected, was given no key by its person, and the file of its vault has the bytes that it had before

#### Scenario: An account with several passkeys

- **WHEN** the account has a wrapping for each of two passkeys of the domain and one for another RP ID, and `패스키로 연결` is pressed on a further device whose authenticator holds the second passkey alone
- **THEN** the page asks once, with `required` for the user verification and the two passkeys of the domain as the only credentials allowed, each with the salt of its own wrapping, and the device is connected

#### Scenario: A server that is away at the press

- **WHEN** `패스키로 연결` is pressed, and the `GET /api/keys` after it is answered 503, and in a second run gets no answer
- **THEN** each time no passkey is asked, the page shows `지금 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요`, and the step stays with `패스키로 연결` and what was typed into its field

#### Scenario: A passkey that was taken out while the step was open

- **WHEN** the first device takes the only passkey out while the further device stands at the step, and `패스키로 연결` is pressed there
- **THEN** no passkey is asked, no `POST /api/devices` is sent, and the page shows the step without `패스키로 연결`, with `이 패스키로는 이 계정에 연결할 수 없어요. 연결 키를 넣어 주세요` at its top

### Requirement: A device without a passkey domain offers no new passkey for the vault

On a device without a passkey domain the options page SHALL show no `패스키 추가`, and no heading `패스키` while the file holds no passkey. It SHALL make no passkey for the vault there but the one of `패스키로 금고 만들기`.

#### Scenario: There is no vault

- **WHEN** the options page is opened while there is no file, and the person makes a vault with the form of `새 금고 만들기`
- **THEN** no passkey was asked, the file holds none, and the master password opens the vault

#### Scenario: An open vault without a passkey

- **WHEN** the options page is opened on an open vault whose file holds no passkey, on a device that holds no connection
- **THEN** it shows no heading `패스키`, no `패스키 추가` and no `마스터 비밀번호 없애기`, and the cards `마스터 비밀번호 변경` and `복구 키 재발급`

#### Scenario: An open vault with a passkey

- **WHEN** the options page is opened on an open vault whose file has a master password and a passkey, on a device that holds no connection, and on one that the version `1.0.45` connected and whose connection holds no server
- **THEN** each time it shows the row of that passkey and `마스터 비밀번호 없애기`, and no `패스키 추가`

#### Scenario: A device that connects

- **WHEN** a device whose vault `패스키로 금고 만들기` made connects to the server that its person named there, and the options page is opened on the open vault
- **THEN** it shows the row of the passkey without a sentence that it cannot be used, and `패스키 추가`, and a passkey that is added has the RP ID of the first one

### Requirement: A device without a passkey domain lists the passkeys that a file holds

While the vault is open and its file holds a passkey, the options page of a device without a passkey domain SHALL show the heading `패스키`, `지문이나 얼굴, 기기 암호로 금고를 열 수 있어요` and the rows as on a device with one. When the last slot was taken out, the heading SHALL go, and the page SHALL show `패스키를 지웠어요` at its top.

#### Scenario: Passkeys of another build

- **WHEN** the options page is opened on an open vault to which the version `1.0.45` added two passkeys, on a device that holds no connection
- **THEN** it shows the heading `패스키`, the sentence on fingers and faces, and two rows, each with the time of the addition and `지우기`, and not `나중에 추가한 패스키와 도메인이 달라서 지금은 쓸 수 없어요`

#### Scenario: The last passkey is taken out

- **WHEN** the file has a master password and one passkey, and the person presses `지우기` and confirms
- **THEN** the file has no field `passkeys`, the page shows no heading `패스키`, `패스키를 지웠어요` stands at its top, and the button `지금 잠그기` has the focus

### Requirement: A device without a passkey domain keeps the passkeys of services

A device without a passkey domain SHALL answer the calls of a page for a passkey of a service as the spec `passkeys-of-services` says it for one with a passkey domain.

#### Scenario: A passkey of a service

- **WHEN** a page at `http://localhost` makes a creation in a browser of a device that holds no connection and whose vault is open, the person presses `금고에 보관`, the page makes a sign-in, and the person presses the button of that passkey
- **THEN** the question is shown each time, the file holds the passkey in an entry, and the service accepts the registration and the assertion
