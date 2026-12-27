## MODIFIED Requirements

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

### Requirement: A vault without a passkey asks for what it asked before

For a file with a master password and without a passkey, the popup and the options page SHALL ask for the master password and SHALL offer no way to open the vault with a passkey. No program SHALL add a passkey or take the master password out without a press of the person for it.

#### Scenario: The popup of a vault without a passkey

- **WHEN** the popup and the options page are opened on a locked vault whose file has a master password and no passkey, on a connected device and on one that holds no connection
- **THEN** each time the popup and the page show the field of the master password and `잠금 해제`, and no `패스키로 열기`

#### Scenario: A vault that is used without a step for a passkey

- **WHEN** a vault from before the passkeys is unlocked, an entry is added in the popup and one with `vault login add`, and the options page is opened and left
- **THEN** its file has the field `password` as it was and no field `passkeys`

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

### Requirement: The options page makes a vault with a passkey and no master password

While there is no file of a vault, the options page SHALL show the button `패스키로 금고 만들기` below the form of `새 금고 만들기`. On `패스키 만들기`, after the person named the server, it SHALL make a passkey as `패스키 추가` does, with the domain of the passkeys of the settings of that server as the RP ID, draw a new key of the file and a recovery key, and show the recovery key as it does for a vault with a master password, with the sentence `패스키를 쓸 수 없을 때 금고를 여는 유일한 방법이에요. 완료를 눌러야 금고가 만들어져요`. On `완료` it SHALL write a file without the field `password`, with one passkey and no entry, open the vault and show `금고를 만들었어요. 도구 모음의 Chrome Vault 아이콘을 눌러 계정을 추가해 주세요`. Before `완료` it SHALL write no file. When there is a file at `완료`, it SHALL keep that file, show the recovery key no more, show the vault as locked, and show `이미 금고가 있어서 새로 만들지 않았어요` in place of the sentence of a vault that was made.

#### Scenario: The page before a vault is there

- **WHEN** the options page is opened while there is no file, and the person presses `패스키로 금고 만들기`, sends the address of the server, presses `패스키 만들기` and gives the passkey
- **THEN** the button `패스키로 금고 만들기` stood below the form of `새 금고 만들기`, and the page shows a recovery key with `패스키를 쓸 수 없을 때 금고를 여는 유일한 방법이에요. 완료를 눌러야 금고가 만들어져요`

#### Scenario: A vault by a passkey alone

- **WHEN** the person does the same, says that the recovery key is kept and presses `완료`
- **THEN** no file was there before `완료`, the file then has one passkey with the RP ID `passkeys.company.example`, a field `recovery`, no field `password` and no entry, the page shows `금고를 만들었어요. 도구 모음의 Chrome Vault 아이콘을 눌러 계정을 추가해 주세요`, the vault is open, and after a lock the passkey opens it, and the recovery key opens it in `vault login list`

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
