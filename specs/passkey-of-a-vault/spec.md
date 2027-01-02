# passkey-of-a-vault

## Purpose

States how a passkey opens the file of a vault: what the file holds for it, how a person adds one, opens the vault with it and takes it out, how a person takes the master password out of a vault that has one, how a vault is made without a master password, what the terminal asks for then, and how a passkey connects a further device to the account of its person.

The file of the vault holds the key of the file, wrapped once for each way that opens it. The slot of the master password is its field `password`, the slot of the recovery key its field `recovery`, and the slots of the passkeys are the list `passkeys`. A vault without a master password is one whose file has no field `password`.

The RP ID of a passkey is the domain name that it was made for, which its slot holds in `rpId`. The RP ID of a file is that of the last slot of its list `passkeys`, which is the passkey that was added last. A usable passkey of a file is a slot whose RP ID is that of the file, so that a file with a passkey has a usable one. The output of a passkey for a salt is the 32 bytes that the extension `prf` of WebAuthn gives for that salt. A slot holds two salts: its `salt`, whose output opens the file, and its account salt, the field `accountSalt`, whose output opens the key of the account.

The passkey domain of a device is the domain of the passkeys of the server of its connection, whether the connection waits, is connected or ended. On the page of the account of a device that holds no connection it is that of the settings of the server that the person sent the address of. A device without either has no passkey domain. At `패스키로 금고 만들기`, where there is no connection yet, the domain of the new passkey is that of the settings of the server that the person named there. In the scenarios a device has the passkey domain `passkeys.company.example`, and the passkeys of a file are made for it, where a scenario does not say otherwise.

The options page is the page `options/options.html` of the extension, which opens in a tab. The page of the account, the step of the server, the key of the account, the storages of the extension, the server of a connection, the settings of a server and a connected device are those of the spec `account-of-a-device`. Bytes are in base64 with padding in the file of the vault, and in base64url without padding in a request to the server.

## Requirements

### Requirement: A slot of a passkey wraps the key of the file under the output of the passkey

A slot of `passkeys` SHALL hold `kdf` with the value `HKDF-SHA256`, `credential` with the identifier of the credential, `rpId` with the RP ID that it was made with, `salt` and `accountSalt` with 32 random bytes each that are drawn for this slot, on a connected device and on every other, `wrapped` with an initialization vector `iv` and a ciphertext `ct`, and `addedAt` with the time at which it was added, in the form of `createdAt` of the file. The key that wraps SHALL be the 32 bytes of HKDF-SHA256 from the output of the passkey for `salt`, with `salt` and the name `chrome-vault/passkey-kek/v1`. `wrapped` SHALL be the key of the file under AES-256-GCM, with `chrome-vault/v1/<identifier of the vault>/dek/passkey` as associated data. The file SHALL keep the format version 1.

#### Scenario: A slot of a known output

- **WHEN** a slot is made for a known output of a passkey
- **THEN** `salt` and `accountSalt` have 32 bytes each and differ, `wrapped` opens to the key of the file with what another implementation derives from the output, `salt` and the name, with the associated data of the requirement, and the file has the version 1

#### Scenario: The fields of a slot

- **WHEN** a person adds a passkey
- **THEN** its slot holds `HKDF-SHA256` as `kdf`, the identifier that the authenticator has for the credential as `credential`, the RP ID that the creation was asked with as `rpId`, and the time of the addition as `addedAt`, written as `createdAt` of the file is

#### Scenario: Two slots

- **WHEN** a passkey is added on a device that is not connected, and another one after the device was connected
- **THEN** the two slots hold four salts of 32 bytes, and each differs from the others

#### Scenario: A slot in the file of another vault

- **WHEN** a slot is opened with the right output and the identifier of another vault in the associated data
- **THEN** it does not open

### Requirement: The vault program and the extension read a file with passkeys and refuse a slot of another form

The vault program and the extension SHALL read a file with the list `passkeys` and a file without it. Each SHALL refuse a file in which `passkeys` is no list, or in which a slot has another `kdf`, an empty `credential` or `rpId`, a `salt` or an `accountSalt` that is not 32 bytes in base64, a `wrapped` without `iv` or `ct`, or no `addedAt`.

#### Scenario: A file that the extension wrote

- **WHEN** the extension writes a file with two passkeys, and `vault login list` is run on it with the master password
- **THEN** it lists the titles of the logins

#### Scenario: A file that the vault program wrote

- **WHEN** `vault login add` writes a file with two passkeys, and the extension reads it
- **THEN** the master password opens it in the popup, and the options page lists the two passkeys

#### Scenario: A file from before the passkeys

- **WHEN** a file without the field `passkeys` is read by the vault program and by the extension
- **THEN** each opens it with the master password and with the recovery key

#### Scenario: A slot of another form

- **WHEN** the vault program and the extension each read a file in which `passkeys` is an object, and one for each fault of a slot that the requirement names
- **THEN** each refuses each file as one that has not the form of a vault, and writes nothing

### Requirement: A file without a master password holds a passkey

The vault program and the extension SHALL read a file without the field `password` when its list `passkeys` holds one slot or more, and SHALL refuse a file that has neither. Each SHALL write a vault without a master password without the field `password`.

#### Scenario: A file with a passkey and no master password

- **WHEN** a file without the field `password` and with one passkey is read by the vault program and by the extension
- **THEN** each opens it with the recovery key

#### Scenario: A file that each of them writes

- **WHEN** an entry is saved in the popup and another one with `vault login add` on a vault without a master password
- **THEN** after each the file has no field `password`, and the passkey opens it

#### Scenario: A file with neither

- **WHEN** a file without the field `password` is read that has no list `passkeys`, and one whose list is empty
- **THEN** the vault program and the extension refuse each

### Requirement: The vault program keeps the passkeys of a file that it writes

When the vault program writes a file that exists, it SHALL write the list `passkeys` with each slot and each field of a slot as it read them, a field that it does not know among them. It SHALL write no field `passkeys` into a file that had none.

#### Scenario: Each command that writes

- **WHEN** `vault login add`, `vault login remove`, `vault key add --vault`, `vault key remove --vault`, `vault master change`, `vault master recovery-key` and `vault master recover` are run on a file with two passkeys, one of which has a field that the program does not know
- **THEN** after each the file holds the two slots with the values that they had before, and each still opens to the key of the file

#### Scenario: A file without passkeys

- **WHEN** `vault login add` is run on a file without the field `passkeys`
- **THEN** the file that it writes has no field `passkeys`

### Requirement: The extension keeps the passkeys of a file that it writes

When the extension writes a file for an entry that is saved or removed, for another master password, for a new recovery key or for a match, it SHALL write the list `passkeys` as the file holds it at the write, with each slot and each field of a slot, a field that it does not know among them. A restore SHALL write the list of the backup in the same way.

#### Scenario: Each write of the extension

- **WHEN** on a file with two passkeys, one of which has a field that the extension does not know, an entry is saved and one is removed in the popup, the master password is changed, a new recovery key is made, the recovery key is used for a new master password, and a match takes an entry in
- **THEN** after each the file holds the two slots with the values that they had before, and each still opens to the key of the file

#### Scenario: A passkey that was added while an entry was written

- **WHEN** the popup shows the form of an entry, the options page adds a passkey, and the entry is then saved
- **THEN** the file holds the entry and the passkey

#### Scenario: A restore

- **WHEN** a backup with two passkeys is restored over the file of the same vault, which has one of them alone
- **THEN** the file holds the two slots with the values that the backup has, and each opens to the key of the file

### Requirement: A vault without a passkey asks for what it asked before

For a file with a master password and without a passkey, the popup and the options page SHALL ask for the master password and SHALL offer no way to open the vault with a passkey. No program SHALL add a passkey or take the master password out without a press of the person for it.

#### Scenario: The popup of a vault without a passkey

- **WHEN** the popup and the options page are opened on a locked vault whose file has a master password and no passkey, on a connected device and on one that holds no connection
- **THEN** each time the popup and the page show the field of the master password and `잠금 해제`, and no `패스키로 열기`

#### Scenario: A vault that is used without a step for a passkey

- **WHEN** a vault from before the passkeys is unlocked, an entry is added in the popup and one with `vault login add`, and the options page is opened and left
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

### Requirement: A new passkey is written into the file after its output was read

When the passkey was made with PRF enabled, the options page SHALL take its outputs for the two salts of the slot from the answer of the creation, or, when that answer does not hold both, from one `navigator.credentials.get` for this credential and the same two salts. With the output for `salt` it SHALL add the slot to the file as it stands at the write, with every other field but `updatedAt` as it was, and then show the passkey in the list and `패스키를 추가했어요`.

#### Scenario: An output at the creation

- **WHEN** the authenticator gives both outputs at the creation, on a vault that has a passkey already
- **THEN** the page makes no second ask, the file holds the new slot after the one that it had, that slot, `password`, `recovery` and the data are as they were, and the page shows the new passkey in the list and `패스키를 추가했어요`

#### Scenario: An output at the ask alone

- **WHEN** the authenticator enables PRF at the creation and gives no output there, and in a second run the output for `salt` alone
- **THEN** each time the page asks once for that credential with `salt` and `accountSalt` of the slot, and the slot that it writes opens with the output of that ask

#### Scenario: A file that changed during the ask

- **WHEN** `vault login add` writes an entry while the page waits for the passkey
- **THEN** the file holds the entry and the slot

### Requirement: A passkey that cannot open the vault is not written

When the creation says that PRF is not enabled, and when the ask after it gives no output, the options page SHALL write nothing and show `이 기기의 패스키로는 금고를 열 수 없어요`.

#### Scenario: An authenticator without PRF

- **WHEN** the person presses `패스키 추가` in a browser whose authenticator has no PRF
- **THEN** the file has the bytes that it had before, and the page shows the sentence

#### Scenario: An ask that gives no output

- **WHEN** the authenticator enables PRF at the creation, and gives no output there and none at the ask after it
- **THEN** no third ask is made, the file has the bytes that it had before, and the page shows the sentence

### Requirement: A passkey that was not given adds nothing

When the creation or the ask after it is cancelled, runs out of time or is refused by the authenticator, the options page SHALL write nothing and show `패스키를 확인하지 못했어요. 다시 시도해 주세요`. For another failure of the browser it SHALL write nothing and show `문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요`.

#### Scenario: A person who is not verified

- **WHEN** the authenticator does not verify the person at `패스키 추가`
- **THEN** the file has the bytes that it had before, and the page shows `패스키를 확인하지 못했어요. 다시 시도해 주세요`

#### Scenario: A creation that is cancelled or runs out of time

- **WHEN** the person cancels the creation of `패스키 추가`, and lets its time run out
- **THEN** each time the file has the bytes that it had before, and the page shows `패스키를 확인하지 못했어요. 다시 시도해 주세요`

#### Scenario: The ask after the creation

- **WHEN** the authenticator gives no output at the creation, and the ask after it is cancelled, runs out of time, and is refused
- **THEN** each time the file has the bytes that it had before, and the page shows `패스키를 확인하지 못했어요. 다시 시도해 주세요`

#### Scenario: Another failure of the browser

- **WHEN** the browser ends the creation of `패스키 추가`, and in a second run the ask after it, with an `UnknownError`
- **THEN** each time the file has the bytes that it had before, and the page shows `문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요`

### Requirement: A vault that locks during the ask gets no passkey

When the vault locks before the passkey is given, the options page SHALL write nothing and show `금고가 잠겨서 패스키를 추가하지 않았어요. 금고를 연 뒤에 다시 시도해 주세요`.

#### Scenario: A lock while the page waits

- **WHEN** the vault locks while the page waits for the passkey, and the passkey is then given
- **THEN** the file has the bytes that it had before, the vault is locked, and the page shows the sentence

### Requirement: A passkey that was made and is not in the file is told as one that may be deleted

When the creation made a passkey and the options page does not write it into a file, the page SHALL show, after the sentence of the cause where there is one, `이 기기에 만들어진 패스키는 금고에서 쓰지 않으니, 기기의 비밀번호 목록에서 지워도 돼요`. This holds for a creation without PRF, for an ask after the creation that is cancelled, runs out of time, is refused, fails or gives no output, for a vault that locks meanwhile, for a write of the file that fails, and for a vault by a passkey alone that is not made. When the creation made no passkey the page SHALL not show the sentence.

#### Scenario: Passkeys that were made and not written

- **WHEN** at `패스키 추가` the authenticator has no PRF, the ask after the creation is cancelled, runs out of time, is refused, ends with an `UnknownError` and gives no output, the vault locks before the passkey is given, and the write of the file fails
- **THEN** each time the authenticator holds the new credential, the file has no slot for it, and the page shows the sentence

#### Scenario: A vault by a passkey alone that is not made

- **WHEN** the person gives the passkey at `패스키로 금고 만들기` and presses `취소` at the recovery key, and in a second run `vault file init` makes a file before `완료`
- **THEN** each time the page shows the sentence

#### Scenario: No passkey was made

- **WHEN** the person cancels the creation of `패스키 추가`, and presses `패스키 추가` with an authenticator whose passkey the file has already
- **THEN** the page does not show the sentence

### Requirement: The popup of a locked vault with a usable passkey offers `패스키로 열기`

On a locked vault whose file has a usable passkey the popup SHALL show the button `패스키로 열기` below the button `잠금 해제`. On a press it SHALL open the options page in a new tab at `#passkey` and close itself. The popup SHALL ask for no passkey itself.

#### Scenario: A vault with a master password and a passkey

- **WHEN** the popup is opened on a locked vault with both
- **THEN** it shows the field `마스터 비밀번호`, the button `잠금 해제` and below it `패스키로 열기`, and the master password still opens the vault

#### Scenario: The press

- **WHEN** the person presses `패스키로 열기`
- **THEN** a new tab is opened at `options/options.html#passkey`, the popup is closed, and it made no ask for a passkey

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

### Requirement: The output of a passkey opens the vault

With the output of the passkey that was given, the options page SHALL open the slot of that passkey, open the vault as the master password does, and show `금고를 열었어요`. It SHALL write nothing to the file.

#### Scenario: The right passkey

- **WHEN** the person gives the passkey of a slot
- **THEN** the vault is open, the page shows `금고를 열었어요`, a popup that is opened after it lists the entries, and the file has the bytes that it had before

#### Scenario: A vault that a passkey opened

- **WHEN** the time of the automatic lock passes after a passkey opened the vault
- **THEN** the vault is locked

### Requirement: An ask that opens nothing leaves the vault locked and says so

When the ask is cancelled, runs out of time or is refused by the authenticator, the options page SHALL leave the vault locked and show `패스키를 확인하지 못해서 금고가 잠겨 있어요. 다시 시도해 주세요`. When a passkey is given that has no output, or whose output does not open its slot, it SHALL leave the vault locked and show `이 패스키로는 금고를 열 수 없어요. 다른 방법으로 열어 주세요`. For another failure of the browser it SHALL leave the vault locked and show `문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요`. The button `패스키로 열기` SHALL stay each time.

#### Scenario: A person who is not verified

- **WHEN** the authenticator does not verify the person at `패스키로 열기`
- **THEN** the vault is locked, and the page shows `패스키를 확인하지 못해서 금고가 잠겨 있어요. 다시 시도해 주세요` and the button

#### Scenario: An ask that is cancelled or runs out of time

- **WHEN** the person cancels the ask of `패스키로 열기`, and lets its time run out
- **THEN** each time the vault is locked, and the page shows `패스키를 확인하지 못해서 금고가 잠겨 있어요. 다시 시도해 주세요` and the button

#### Scenario: Another failure of the browser

- **WHEN** the browser ends the ask of `패스키로 열기` with an `UnknownError`
- **THEN** the vault is locked, and the page shows `문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요` and the button

#### Scenario: A passkey without an output

- **WHEN** the person gives the passkey of a slot, and the answer of the browser holds no output
- **THEN** the vault is locked, and the page shows `이 패스키로는 금고를 열 수 없어요. 다른 방법으로 열어 주세요` and the button

#### Scenario: A slot that does not open

- **WHEN** the ciphertext of the slot was changed in the file, and the person gives its passkey
- **THEN** the vault is locked, and the page shows `이 패스키로는 금고를 열 수 없어요. 다른 방법으로 열어 주세요` and the button

### Requirement: What a passkey gives is kept in no storage

The extension SHALL keep the output of a passkey and each key that it derives from it in the memory of the page that asked, until that ask is dealt with, and SHALL write them to no storage of the extension, to no message of the extension and to no file. The key of the file that a passkey opened SHALL be in `chrome.storage.session` under the name `dek`, where the master password puts it, and in no other storage.

#### Scenario: The storages after each ask

- **WHEN** a passkey was added on a connected device, opened the vault, and connected a further device, and the storages of the extension and the file of the vault are read after each
- **THEN** none holds an output of the passkey or a key that was derived from it, in base64 or in base64url, and `dek` of `chrome.storage.session` alone holds the key of the file

#### Scenario: The messages of the extension

- **WHEN** the same is done, and each message between the parts of the extension and to the native host is read
- **THEN** none holds an output of the passkey or a key that was derived from it, in base64 or in base64url

#### Scenario: An act after an ask that was dealt with

- **WHEN** a passkey opened the vault on the options page, and the person confirms `마스터 비밀번호 없애기` on the same page
- **THEN** the passkey is asked again

#### Scenario: The storages after a lock

- **WHEN** the vault that a passkey opened locks
- **THEN** no storage holds the key of the file

### Requirement: A person takes a passkey out of the vault after a confirmation

`지우기` at a passkey SHALL ask `이 패스키를 지울까요? 지우면 이 패스키로 금고를 열 수 없고, 되돌릴 수 없어요`, in a dialog with the buttons `지우기` and `취소` that takes the focus and closes with Escape as with `취소`. Only the button `지우기` of the question SHALL take that slot out of the file as it stands at the write, with every other field but `updatedAt` as it was. The page SHALL then show the list without it and `패스키를 지웠어요`. The last slot that is taken out SHALL take the field `passkeys` with it.

#### Scenario: One of two passkeys

- **WHEN** the person presses `지우기` at the first of two passkeys and confirms
- **THEN** the file holds the second slot, `recovery` and the data as they were and not the first slot, the page shows the list with the second passkey alone and `패스키를 지웠어요`, the first passkey opens the vault no more, and the second does

#### Scenario: The question

- **WHEN** the person presses `지우기` at a passkey
- **THEN** a dialog reads `이 패스키를 지울까요? 지우면 이 패스키로 금고를 열 수 없고, 되돌릴 수 없어요`, has the buttons `지우기` and `취소`, and has the focus inside it

#### Scenario: A file that changed while the question stood open

- **WHEN** `vault login add` writes an entry while the question of `지우기` stands open, and the question is then confirmed
- **THEN** the file holds the entry and not the slot

#### Scenario: `취소` and Escape

- **WHEN** the person presses `지우기` at a passkey and then `취소`, and then `지우기` and Escape
- **THEN** each time the file has the bytes that it had before

#### Scenario: The only passkey of a vault with a master password

- **WHEN** the person takes out the only passkey of a vault that has a master password
- **THEN** the file has no field `passkeys`, and the master password opens it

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

### Requirement: The master password goes out after a confirmation and a passkey that opens the vault

`마스터 비밀번호 없애기` SHALL ask `마스터 비밀번호를 없앨까요? 금고는 패스키나 복구 키로만 열리고, 터미널에서는 복구 키를 물어요`, in a dialog with the buttons `마스터 비밀번호 없애기` and `취소` that takes the focus and closes with Escape as with `취소`. After the button `마스터 비밀번호 없애기` of the question the page SHALL ask for a usable passkey. Only when the output of that passkey opens its slot in the file as it stands at the write SHALL it take the field `password` out of the file, with every other field but `updatedAt` as it was, and show `마스터 비밀번호를 없앴어요. 전에 받은 백업 파일은 그때의 마스터 비밀번호로 열려요`. Otherwise it SHALL write nothing and show `패스키를 확인하지 못해서 마스터 비밀번호를 그대로 두었어요`.

#### Scenario: The confirmation and the passkey

- **WHEN** the person presses `마스터 비밀번호 없애기`, confirms the question and gives the passkey
- **THEN** the file has no field `password`, its field `recovery`, its passkeys and its data are as they were, the page shows the sentence, and after a lock the passkey opens the vault

#### Scenario: The question

- **WHEN** the person presses `마스터 비밀번호 없애기`
- **THEN** a dialog reads `마스터 비밀번호를 없앨까요? 금고는 패스키나 복구 키로만 열리고, 터미널에서는 복구 키를 물어요`, has the buttons `마스터 비밀번호 없애기` and `취소`, and has the focus inside it

#### Scenario: A passkey that does not open its slot

- **WHEN** the person confirms the question and gives the passkey of a slot whose ciphertext was changed in the file, and in a second run a passkey whose answer holds no output
- **THEN** each time the file has the bytes that it had before, and the page shows `패스키를 확인하지 못해서 마스터 비밀번호를 그대로 두었어요`

#### Scenario: `취소` and Escape

- **WHEN** the person answers the question with `취소`, and with Escape
- **THEN** each time no passkey is asked, and the file has the bytes that it had before

#### Scenario: A passkey that the device no longer has

- **WHEN** the credential was removed from the authenticator after it was added, and the person confirms the question
- **THEN** the file has the bytes that it had before, the page shows `패스키를 확인하지 못해서 마스터 비밀번호를 그대로 두었어요`, and the master password opens the vault

#### Scenario: A passkey that was taken out meanwhile

- **WHEN** another options page takes the only passkey out while this one waits for it, and the passkey is then given
- **THEN** the file still has its field `password`

### Requirement: A lock ends the steps that take a passkey or the master password out

`지우기`, `마스터 비밀번호 없애기` and `새 복구 키 발급` of a vault without a master password SHALL write the file only when the vault is open at the write. When the vault locks while the question of `지우기` or of `마스터 비밀번호 없애기` stands open, or while the options page waits for the passkey that takes the master password out or that gives a new recovery key, the page SHALL close the dialog, write nothing, also when the passkey is given after it, and show the locked vault with no sentence of the step.

#### Scenario: A lock while a question stands open

- **WHEN** the vault locks while the question of `지우기` stands open, and in a second run while that of `마스터 비밀번호 없애기` does
- **THEN** each time the dialog is closed, the file has the bytes that it had before, no passkey was asked, no request went to the server, and the page shows the heading `잠금 해제` and `패스키로 열기`

#### Scenario: A lock while the page waits for the passkey

- **WHEN** the vault locks after the question of `마스터 비밀번호 없애기` was confirmed and before the passkey is given, and the passkey is then given
- **THEN** the file has the bytes that it had before, the vault is locked, and the page shows the heading `잠금 해제` and `패스키로 열기`, and not `패스키를 확인하지 못해서 마스터 비밀번호를 그대로 두었어요`

#### Scenario: A lock while the page waits for the passkey of a new recovery key

- **WHEN** the vault locks after `새 복구 키 발급` was pressed on a vault without a master password and before the passkey is given, and the passkey is then given
- **THEN** no recovery key is shown, the old recovery key opens the file, and the page shows the heading `잠금 해제` and `패스키로 열기`, and not `패스키를 확인하지 못해서 복구 키를 그대로 두었어요`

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

### Requirement: The recovery key gives a vault without a master password one again on the options page

On a vault without a master password the options page SHALL show, locked and open, the card with the recovery key and a new master password under the heading `복구 키로 마스터 비밀번호 만들기`, with the button `마스터 비밀번호 만들기`. It SHALL do what the card `복구 키로 재설정` does for a vault with a master password, and SHALL keep the passkeys of the file.

#### Scenario: The card

- **WHEN** the options page is opened on a vault without a master password, locked and open
- **THEN** each time it shows the heading `복구 키로 마스터 비밀번호 만들기`, under it the field of the recovery key and the two of a new master password, and the button `마스터 비밀번호 만들기`

#### Scenario: The right recovery key

- **WHEN** the person types the recovery key and a new master password twice, presses `마스터 비밀번호 만들기`, keeps the new recovery key and presses `완료`
- **THEN** the file has a field `password`, the new master password, the new recovery key and each passkey open it, and the old recovery key does not

#### Scenario: A wrong recovery key

- **WHEN** the person types the recovery key of another vault
- **THEN** the file has the bytes that it had before

### Requirement: A passkey takes the place of the master password for a new recovery key

On an open vault without a master password the card `복구 키 재발급` of the options page SHALL show the button `새 복구 키 발급` and no field. On a press it SHALL ask for a usable passkey, and only when its output opens its slot show the new recovery key as it does after a right master password. Otherwise it SHALL show `패스키를 확인하지 못해서 복구 키를 그대로 두었어요` and change nothing.

#### Scenario: The passkey is given

- **WHEN** the person presses `새 복구 키 발급` on the card `복구 키 재발급`, gives the passkey, keeps the new recovery key and presses `완료`
- **THEN** the card had no field, the new recovery key opens the file and the old one does not, and the file has no field `password` and its passkeys as they were

#### Scenario: The passkey is not given

- **WHEN** the authenticator does not verify the person
- **THEN** no recovery key is shown, the page shows the sentence, and the old recovery key opens the file

#### Scenario: A passkey that does not open its slot

- **WHEN** the person gives the passkey of a slot whose ciphertext was changed in the file, and in a second run a passkey whose answer holds no output
- **THEN** each time no recovery key is shown, the page shows the sentence, and the file has the bytes that it had before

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

While there is no file of a vault, the options page SHALL show the button `패스키로 금고 만들기` below the form of `새 금고 만들기`. On `패스키 만들기`, after the person named the server, it SHALL make a passkey as `패스키 추가` does, with the domain of the passkeys of the settings of that server as the RP ID, draw a new key of the file and a recovery key, and show the recovery key as it does for a vault with a master password, with the sentence `패스키를 쓸 수 없을 때 금고를 여는 유일한 방법이에요. 완료를 눌러야 금고가 만들어져요`. On `완료` it SHALL write a file without the field `password`, with one passkey and no entry, open the vault, show `금고를 만들었어요. 금고를 연 채 사이트에 로그인하면 저장할지 물어요. 그 사이트에서 도구 모음의 Chrome Vault 아이콘을 눌러 직접 추가할 수도 있어요` in the message at the top of the page, and leave it there until the page shows another message. Before `완료` it SHALL write no file. When there is a file at `완료`, it SHALL keep that file, show the recovery key no more, show the vault as locked, and show `이미 금고가 있어서 새로 만들지 않았어요` in place of the sentence of a vault that was made.

#### Scenario: The page before a vault is there

- **WHEN** the options page is opened while there is no file, and the person presses `패스키로 금고 만들기`, sends the address of the server, presses `패스키 만들기` and gives the passkey
- **THEN** the button `패스키로 금고 만들기` stood below the form of `새 금고 만들기`, and the page shows a recovery key with `패스키를 쓸 수 없을 때 금고를 여는 유일한 방법이에요. 완료를 눌러야 금고가 만들어져요`

#### Scenario: A vault by a passkey alone

- **WHEN** the person does the same, says that the recovery key is kept and presses `완료`
- **THEN** no file was there before `완료`, the file then has one passkey with the RP ID `passkeys.company.example`, a field `recovery`, no field `password` and no entry, the message at the top of the page shows `금고를 만들었어요. 금고를 연 채 사이트에 로그인하면 저장할지 물어요. 그 사이트에서 도구 모음의 Chrome Vault 아이콘을 눌러 직접 추가할 수도 있어요` and shows it two seconds later, the vault is open, and after a lock the passkey opens it, and the recovery key opens it in `vault login list`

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

- **WHEN** `vault file init` makes a file while the recovery key is shown, and the person presses `완료`
- **THEN** the file is the one of `vault file init`, its vault is locked and `chrome.storage.session` has no `dek`, and the page shows `이미 금고가 있어서 새로 만들지 않았어요`, the heading `잠금 해제`, no recovery key and not `금고를 만들었어요`

### Requirement: The vault program asks for the recovery key of a vault without a master password

On a vault without a master password `vault login add`, `vault login list`, `vault login remove`, `vault key add --vault`, `vault key list --vault`, `vault key remove --vault`, `vault master change` and `vault master recovery-key` SHALL ask `복구 키 (입력은 화면에 보이지 않음): ` on the controlling terminal in place of the master password, up to three times, and SHALL ask for no master password to open it. After three keys that do not open the vault the command SHALL end with 1 and write nothing. On a vault with a master password each SHALL ask for the master password, also when the file has passkeys.

#### Scenario: The recovery key

- **WHEN** a person runs `vault login list` on a vault without a master password and types its recovery key in lower case, with spaces in place of the hyphens
- **THEN** the terminal showed no prompt for a master password, and the command lists the titles of the logins and ends with 0

#### Scenario: Each command

- **WHEN** a person runs `vault login add`, `vault login list`, `vault login remove`, `vault key add --vault`, `vault key list --vault`, `vault key remove --vault`, `vault master change` and `vault master recovery-key` on a vault without a master password, and types the recovery key at the first prompt for a secret
- **THEN** that prompt reads `복구 키 (입력은 화면에 보이지 않음): ` each time, no prompt `마스터 비밀번호: ` is shown, and each command ends with 0

#### Scenario: Three wrong keys

- **WHEN** the person types a recovery key of another vault, a text that is no recovery key, and the master password that the vault had before
- **THEN** `vault login add` ends with 1, and the file has the bytes that it had before

#### Scenario: A vault with both

- **WHEN** `vault login add`, `vault login list`, `vault login remove`, `vault key add --vault`, `vault key list --vault`, `vault key remove --vault`, `vault master change` and `vault master recovery-key` are run on a vault with a master password and a passkey
- **THEN** each asks `마스터 비밀번호: ` and for no recovery key, and the master password opens it

#### Scenario: A new recovery key

- **WHEN** a person runs `vault master recovery-key` on a vault without a master password and types its recovery key
- **THEN** the new recovery key opens the file, the old one does not, and the file has no field `password`

### Requirement: `vault master change` gives a vault without a master password one

On a vault without a master password `vault master change` SHALL, after the right recovery key, ask for a new master password twice, write the field `password` for it, keep the recovery key and the passkeys, and say `마스터 비밀번호를 만들었습니다.`.

#### Scenario: A master password again

- **WHEN** a person runs `vault master change` on a vault without a master password, types its recovery key and a new master password twice
- **THEN** the command says `마스터 비밀번호를 만들었습니다.` and ends with 0, and the new master password, the same recovery key and each passkey open the file

### Requirement: The keys of a vault without a master password open on a Mac that is enrolled

`vault key`, `vault otp` and the process that holds the keys SHALL read a file of a vault without the field `password`. A Mac that was enrolled with `vault key enroll` or with `vault otp enroll` SHALL open the keys of its vault after a passkey was added and after the master password was taken out, without a new enrollment.

#### Scenario: A vault with a passkey and its master password

- **WHEN** a Mac is enrolled with `vault key enroll` and another with `vault otp enroll`, a passkey is added to the vault of each, and `vault key run` is started with the presence of the person on the first and `vault otp open` is run with a right code on the second
- **THEN** the keys are open on each

#### Scenario: A run after the master password was taken out

- **WHEN** a Mac is enrolled with the master password, a passkey is added, the master password is taken out, and `vault key run` is started and the person gives their presence
- **THEN** the command of the run is started, and a request of it is sent on with the value of the key

#### Scenario: Other acts on a file without a master password

- **WHEN** the file of the vault has no field `password`, `vault key enroll` is run and the person types the recovery key, and `vault key stand` is started with a key of that vault and the person gives their presence
- **THEN** the enrollment ends with 0, and a request to the standing address is sent on with the value of the key

#### Scenario: A code after the master password was taken out

- **WHEN** the same is done on a Mac that is enrolled with `vault otp enroll`, and `vault otp open` is run with a right code
- **THEN** the keys are open

### Requirement: A connected device leaves a wrapping of the key of the account with the server for a new passkey

When a connected device adds a passkey, the options page SHALL, after the slot is in the file, send one signed `POST /api/keys/passkeys` with `credential` as the identifier of the credential, `rpId` as the RP ID of the slot, `salt` as the account salt of the slot, and `wrappedKey` as the byte 1, an initialization vector of 12 random bytes and the ciphertext of AES-256-GCM of the key of the account, with `pleand-vault/account/passkey/v1` as associated data. The key that wraps SHALL be the 32 bytes of HKDF-SHA256 from the output for the account salt, with the account salt and that name. The answer 201, and the answer 200 with which the server keeps a wrapping that it has for that credential, SHALL count as a wrapping that the device left.

#### Scenario: The wrapping of a passkey

- **WHEN** the person of a connected device adds a passkey
- **THEN** one `POST /api/keys/passkeys` is sent, signed by the device, whose `credential` and `rpId` are those of the slot, whose `salt` is the account salt of the slot, and whose `wrappedKey` starts with the byte 1 and opens to the key of the account with what another implementation derives from the output for that salt and the name

#### Scenario: The output of the slot and the wrapping of the account

- **WHEN** the wrapped key of the request is opened with the output for the `salt` of the slot
- **THEN** it does not open

#### Scenario: A slot that could not be written

- **WHEN** the person of a connected device gives the passkey of `패스키 추가`, and the write of the file fails
- **THEN** no `POST /api/keys/passkeys` is sent

#### Scenario: The two answers that count as left

- **WHEN** a passkey is added on a connected device whose `POST /api/keys/passkeys` is answered 201, and another one on one where it is answered 200, and each then opens the vault
- **THEN** each opening sends no `POST /api/keys/passkeys`

#### Scenario: Two asks

- **WHEN** the authenticator gives no output at the creation
- **THEN** the page asks once after it, and both the slot and the wrapping open with the outputs of that ask

### Requirement: A connected device that opens the vault with a passkey leaves the wrapping that it did not leave yet

When a passkey opens the vault on the options page of a connected device that did not leave a wrapping for that credential, the page SHALL, after the vault is open, send the `POST /api/keys/passkeys` that it sends for a new passkey, with the output for the account salt that the same ask gave. It SHALL ask for no passkey again and for no press, and SHALL show nothing of it. For a passkey whose wrapping the device left it SHALL send none.

#### Scenario: A passkey from before the connection

- **WHEN** a device adds a passkey, is connected after it, locks the vault, and the person opens the vault with the passkey
- **THEN** the passkey was asked once, one `POST /api/keys/passkeys` is sent whose wrapped key opens to the key of the account, the page shows `금고를 열었어요`, and a further device is then connected with `패스키로 연결`

#### Scenario: The order of the opening and of the request

- **WHEN** the answer to the `POST /api/keys/passkeys` of an opening does not come, and in a second run the output of the passkey does not open its slot
- **THEN** the first time the vault is open and the page shows `금고를 열었어요` while the request waits, and the second time no request is sent

#### Scenario: The opening after it

- **WHEN** a connected device left the wrapping of a passkey as it added the passkey, and of another at an opening, and the vault is opened with each
- **THEN** no `POST /api/keys/passkeys` is sent

#### Scenario: Another way to open the vault

- **WHEN** the vault of a connected device with a passkey from before the connection is opened with the master password, in the popup and on the options page
- **THEN** no `POST /api/keys/passkeys` is sent

#### Scenario: A credential that the account has already

- **WHEN** the server has a wrapping for the credential that this device does not know of, and answers its `POST /api/keys/passkeys` with 200
- **THEN** the account holds the wrapping as it was, and the next opening with the passkey sends no `POST /api/keys/passkeys`

### Requirement: The extension keeps which passkeys the device left with the account

The extension SHALL keep in `chrome.storage.local`, for the vault, the identifiers of the credentials whose wrapping the device left, and nothing else of a passkey. It SHALL add an identifier when the wrapping was left, take it out when the passkey is taken out of the file and when its wrapping was taken away from the account while its slot stays in the file, and take all of them out when the connection of the device is marked as ended and when it is removed.

#### Scenario: What is kept

- **WHEN** a passkey is added on a connected device and the server answers 201
- **THEN** `chrome.storage.local` holds the identifier of the credential for the vault, and neither a salt nor a wrapped key of the passkey

#### Scenario: A passkey that is taken out

- **WHEN** a passkey whose wrapping was left is taken out, a backup from before that is restored, and the vault is opened with the passkey
- **THEN** the storage did not hold the identifier after the passkey was taken out, and the opening sends one `POST /api/keys/passkeys`

#### Scenario: A slot that stays after its wrapping was taken away

- **WHEN** on a vault without a master password `지우기` is confirmed at one of two usable passkeys whose wrappings were left, and between the `DELETE` that is answered 200 and the write of the file another options page takes the other passkey out, and in a second run the vault locks there
- **THEN** each time the file holds the slot, the storage does not hold its identifier, and the next opening with that passkey sends one `POST /api/keys/passkeys`

#### Scenario: A device that connects again

- **WHEN** a device that left a wrapping ends itself, or is ended by another device and learns it, connects again, and opens the vault with the passkey
- **THEN** each time the storage held no identifier after the end, and the opening sends one `POST /api/keys/passkeys`

### Requirement: A device that is not connected leaves nothing of a passkey with the server

A device that holds no connection, whose connection waits, holds no server or ended SHALL send no request to the server when a passkey is added, opens the vault or is taken out, and when the master password is taken out.

#### Scenario: A device whose connection waits

- **WHEN** a passkey is added, opens the vault and is taken out on a device whose connection waits
- **THEN** no request went to the address of the server

#### Scenario: A device without a connection and one whose connection ended

- **WHEN** on one whose connection ended a passkey is added, opens the vault, takes the master password out, a second one is added, and the first one is taken out, and on one without a connection, whose file holds two passkeys, one opens the vault, takes the master password out, and the other is taken out
- **THEN** no request went to the address of the server

### Requirement: A wrapping that the server did not take changes nothing of the passkey and is sent at the next opening

When `POST /api/keys/passkeys` gets no answer, or another one than 201 and 200, the wrapping counts as one that the device did not leave. The slot SHALL stay in the file and the vault open, and the options page SHALL show `패스키를 추가했어요` or `금고를 열었어요` and no sentence about the server. It SHALL send the request again at the next opening with that passkey and not before. The answer 401 that ends a connection SHALL mark the connection as ended too.

#### Scenario: A server that is away when a passkey is added

- **WHEN** a connected device adds a passkey, and `POST /api/keys/passkeys` is answered 503, and gets no answer
- **THEN** each time one such request was sent, the file holds the slot, and the page shows `패스키를 추가했어요` alone

#### Scenario: Another answer at an opening, and the next opening

- **WHEN** a connected device opens the vault five times with a passkey whose wrapping it did not leave, and the server answers `POST /api/keys/passkeys` with 404, 409, 500 and 201 in this order
- **THEN** each time the vault is open and the page shows `금고를 열었어요` alone, one such request was sent at each of the first four openings, and none at the fifth

#### Scenario: An answer that was lost

- **WHEN** the server took the wrapping, its answer did not come, and the vault is opened with the passkey again
- **THEN** one `POST /api/keys/passkeys` is sent and answered 200, the account holds one wrapping for the credential, and the opening after it sends none

#### Scenario: A device that another device ended

- **WHEN** D2 ends D1, and the person of D1 opens the vault with a passkey whose wrapping D1 did not leave
- **THEN** the vault of D1 is open, the page shows `금고를 열었어요` alone, and the page of the account of D1 shows that its connection ended

### Requirement: A passkey that is taken out on a connected device leaves the account too

When a connected device takes a passkey out, the options page SHALL, before it changes the file, read `GET /api/keys` and send `DELETE /api/keys/passkeys/<id>` for the wrapping of the kind `passkey` that has the identifier of the credential, if there is one. Between the two it SHALL read the file again, and send no `DELETE` for a passkey that has to stay as the last usable one. It SHALL take the slot out of the file after the answer 200, which the server also gives when it has no such wrapping, or when there is no wrapping to send it for. For the answer 503 and for none to either request it SHALL keep the slot and show `지금 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요`. For every other answer than 200 and 401 it SHALL keep the slot and show `문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요`.

#### Scenario: A passkey with a wrapping

- **WHEN** a connected device takes out one of two passkeys that it added while it was connected
- **THEN** one `DELETE /api/keys/passkeys/<id>` is sent with the identifier of the wrapping of that credential, the account holds the other wrapping alone, and the file the other slot alone

#### Scenario: A passkey without a wrapping

- **WHEN** a passkey is taken out that was added before the device was connected and did not open the vault after that
- **THEN** no `DELETE` is sent, and the file no longer holds the slot

#### Scenario: A server that is away

- **WHEN** a passkey is taken out four times: `GET /api/keys` is answered 503, `GET /api/keys` gets no answer, `DELETE /api/keys/passkeys/<id>` is answered 503, and `DELETE /api/keys/passkeys/<id>` gets no answer
- **THEN** each time the file holds the slot, and the page shows `지금 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요`

#### Scenario: Another answer

- **WHEN** `GET /api/keys` is answered 500, and in two further runs `DELETE /api/keys/passkeys/<id>` is answered 404 and 500
- **THEN** each time the file holds the slot, and the page shows `문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요`

#### Scenario: Two pages of a connected device

- **WHEN** two options pages of a connected device each show the question for another one of the two usable passkeys of a vault without a master password, both with a wrapping, and one page is confirmed after the other
- **THEN** one `DELETE /api/keys/passkeys/<id>` is sent, the file and the account each hold the passkey of the second page, and the second page shows `마스터 비밀번호가 없어서 이 패스키는 지울 수 없어요. 마스터 비밀번호를 먼저 만들어 주세요`

#### Scenario: A wrapping that is gone

- **WHEN** another device takes the wrapping out between the `GET /api/keys` and the `DELETE /api/keys/passkeys/<id>` of this device
- **THEN** the `DELETE` is answered 200, the file no longer holds the slot, and the page shows `패스키를 지웠어요`

### Requirement: A device that the server no longer recognizes takes the passkey out of its file alone

When the server answers a request of a passkey that is taken out with 401 in the way that ends a connection, the options page SHALL mark the connection as ended, take the slot out of the file and show `패스키를 지웠어요. 이 기기의 연결이 끊겨서 회사 계정에는 남아 있어요`.

#### Scenario: A device that another device ended

- **WHEN** D2 ends D1, and the person of D1 takes out a passkey that has a wrapping on the account
- **THEN** the file of D1 no longer holds the slot, the page shows the sentence, and the page of the account of D1 shows that its connection ended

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

### Requirement: A passkey that does not open the key of the account adds no device

When the ask of `패스키로 연결` is cancelled, runs out of time or is refused by the authenticator, the page SHALL show `패스키를 확인하지 못했어요. 다시 시도하거나 연결 키를 넣어 주세요`. When a passkey is given that has no output or whose output does not open its wrapping, and when the server answers the `POST /api/devices` after it with 403, it SHALL show `이 패스키로는 이 계정에 연결할 수 없어요. 연결 키를 넣어 주세요`. For another failure of the browser it SHALL show `문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요`. Each time the step SHALL stay with its field, and the device SHALL hold no connection.

#### Scenario: A person who is not verified

- **WHEN** the authenticator does not verify the person at `패스키로 연결`
- **THEN** no `POST /api/devices` is sent, the page shows `패스키를 확인하지 못했어요. 다시 시도하거나 연결 키를 넣어 주세요`, and the right connection key then connects the device

#### Scenario: An ask that is cancelled or runs out of time

- **WHEN** the person cancels the ask of `패스키로 연결`, and lets its time run out
- **THEN** each time no `POST /api/devices` is sent, and the page shows `패스키를 확인하지 못했어요. 다시 시도하거나 연결 키를 넣어 주세요` and the field

#### Scenario: Another failure of the browser

- **WHEN** the browser ends the ask of `패스키로 연결` with an `UnknownError`
- **THEN** no `POST /api/devices` is sent, the device holds no connection, and the page shows `문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요` and the field

#### Scenario: A wrapping that does not open

- **WHEN** the wrapping of the server was made with another output, and the person gives the passkey, and in a second run the answer of the browser holds no output
- **THEN** each time no `POST /api/devices` is sent, the page shows `이 패스키로는 이 계정에 연결할 수 없어요. 연결 키를 넣어 주세요` and the field, and the device holds no connection

#### Scenario: A key that is not of the account

- **WHEN** a passkey opens a wrapping, and the server answers `POST /api/devices` with 403
- **THEN** the device holds no connection, and the page shows `이 패스키로는 이 계정에 연결할 수 없어요. 연결 키를 넣어 주세요` and the field

### Requirement: The screens of the extension speak in one voice

No sentence that the options page, the popup or the page of the account shows SHALL end in `…니다`, `…니까`, `…십시오`, `…시오` or in the plain form `…다`. A text of these pages is the text of an element, or an attribute `placeholder`, `title`, `aria-label` or `alt`, in the HTML files under `popup/`, `options/` and `account/` of the extension, a string of a module under these folders and `src/`, and a message that the module `host` of the crate `vault` words for an answer to the extension. A comment is none. A sentence is a part of such a text that ends at `.`, `?`, `!`, `:`, a bracket, the end of a line or the end of the text, and its last word is read without a quotation mark around it. A sentence that the vault program also prints in the terminal, such as an error of an update, SHALL be shown as the terminal prints it.

#### Scenario: The texts of the pages

- **WHEN** each sentence of the texts of the pages is read
- **THEN** none ends in one of the five endings

#### Scenario: Sentences in another voice

- **WHEN** the same reading is given the texts `지우시겠습니까?`, `금고가 잠겨 있다`, `저장했습니다 (방금)`, `다시 시도하십시오.` and `코드를 넣으시오`
- **THEN** it names each

#### Scenario: An error of an update

- **WHEN** the native host answers the options page with an error of an update that `vault update install` prints in the terminal
- **THEN** the page shows that sentence with the words that the terminal prints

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

### Requirement: A device without a passkey domain keeps the passkeys of services

A device without a passkey domain SHALL answer the calls of a page for a passkey of a service as the spec `passkeys-of-services` says it for one with a passkey domain.

#### Scenario: A passkey of a service

- **WHEN** a page at `http://localhost` makes a creation in a browser of a device that holds no connection and whose vault is open, the person presses `금고에 보관`, the page makes a sign-in, and the person presses the button of that passkey
- **THEN** the question is shown each time, the file holds the passkey in an entry, and the service accepts the registration and the assertion

### Requirement: A device without a passkey domain lists the passkeys that a file holds

While the vault is open and its file holds a passkey, the options page of a device without a passkey domain SHALL show the heading `패스키`, `지문이나 얼굴, 기기 암호로 금고를 열 수 있어요` and the rows as on a device with one. When the last slot was taken out, the heading SHALL go, and the page SHALL show `패스키를 지웠어요` at its top.

#### Scenario: Passkeys of another build

- **WHEN** the options page is opened on an open vault to which the version `1.0.45` added two passkeys, on a device that holds no connection
- **THEN** it shows the heading `패스키`, the sentence on fingers and faces, and two rows, each with the time of the addition and `지우기`, and not `나중에 추가한 패스키와 도메인이 달라서 지금은 쓸 수 없어요`

#### Scenario: The last passkey is taken out

- **WHEN** the file has a master password and one passkey, and the person presses `지우기` and confirms
- **THEN** the file has no field `passkeys`, the page shows no heading `패스키`, `패스키를 지웠어요` stands at its top, and the button `지금 잠그기` has the focus

### Requirement: `패스키로 금고 만들기` asks for the server of the company before the passkey

On `패스키로 금고 만들기` the options page SHALL show, in the place of that button, the sentence `회사 서버 주소를 먼저 넣어 주세요. 회사 서버가 없으면 위에서 마스터 비밀번호로 금고를 만들어 주세요` and the step of the server. The field with its description and its hints, `서버 찾기`, what a send asks, which settings are taken, that the name is shown as text, what is shown for another text or answer, and what `서버 주소 바꾸기` does are those that the spec `account-of-a-device` gives for the page of the account. After settings that fit, the page SHALL show the name of the server and below it its address as the page asked it, and the buttons `패스키 만들기` and `서버 주소 바꾸기`. It SHALL ask for no passkey before `패스키 만들기`.

#### Scenario: The press

- **WHEN** the person presses `패스키로 금고 만들기` while there is no file
- **THEN** the page shows below the form of `새 금고 만들기` the sentence, the field `회사 서버 주소` with the description `회사 금고 사이트의 주소를 넣어 주세요`, the type `url` and no autocomplete, no correction and no capitalization, and `서버 찾기`, and no `패스키로 금고 만들기`, no request is sent, and no passkey is asked

#### Scenario: A server that was found

- **WHEN** the person then sends `vault.company.example`
- **THEN** one `GET /api/settings` went to `https://vault.company.example`, the page shows `보기 회사`, below it `https://vault.company.example`, `패스키 만들기` and `서버 주소 바꾸기`, and no passkey is asked

#### Scenario: The address of a page of the server

- **WHEN** the person sends `https://vault.company.example/install?settings=account` and presses `패스키 만들기`
- **THEN** one `GET /api/settings` went to `https://vault.company.example`, the page showed `https://vault.company.example`, and the vault is made for the server at `https://vault.company.example`, which is what the link `회사 계정` then holds

#### Scenario: No server at the address

- **WHEN** the person sends `http://vault.company.example`, and then an address whose `GET /api/settings` is answered 404, and one whose settings name another address
- **THEN** the field shows `주소를 확인해 주세요. 예: vault.example.com` and then twice `이 주소에서 회사 서버를 찾지 못했어요. 주소를 확인하거나 잠시 뒤에 다시 시도해 주세요`, and each time it keeps what was typed and the page shows no `패스키 만들기`

#### Scenario: A name that holds markup

- **WHEN** the name of the server that was found is `<b>보기</b>`
- **THEN** the options page shows these characters as they are, and no element of the page came from them

#### Scenario: `서버 주소 바꾸기`

- **WHEN** the person presses `서버 주소 바꾸기`, sends the address of a second server whose domain of the passkeys is `passkeys.other.example`, and presses `패스키 만들기`
- **THEN** the page showed an empty field after the first press and sent nothing at it, and the creation has the RP ID `passkeys.other.example`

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

### Requirement: A vault that was made says how a login gets into it

After `완료` made a vault with a master password, the options page SHALL show the recovery key no more, show `금고를 만들었어요. 금고를 연 채 사이트에 로그인하면 저장할지 물어요. 그 사이트에서 도구 모음의 Chrome Vault 아이콘을 눌러 직접 추가할 수도 있어요` in the message at its top, and leave it there until the page shows another message. Where another program made a file of a vault while the recovery key was shown, `완료` SHALL keep that file, say `그 사이 다른 곳에서 금고 파일을 만들었어요. 화면을 새로고침해 주세요` in the card of the recovery key, and not show that sentence.

#### Scenario: A vault with a master password

- **WHEN** the person makes a vault with a master password on the options page, says that the recovery key is kept and presses `완료`
- **THEN** the recovery key is shown no more, the message at the top of the page shows `금고를 만들었어요. 금고를 연 채 사이트에 로그인하면 저장할지 물어요. 그 사이트에서 도구 모음의 Chrome Vault 아이콘을 눌러 직접 추가할 수도 있어요`, and shows it two seconds later

#### Scenario: A file that was made while the recovery key was shown

- **WHEN** another program makes a file of a vault while the recovery key of a vault with a master password is shown, and the person presses `완료`
- **THEN** the file is the one of the other program, the card of the recovery key says `그 사이 다른 곳에서 금고 파일을 만들었어요. 화면을 새로고침해 주세요`, and no text of the page holds `금고를 만들었어요`
