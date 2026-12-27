## RENAMED Requirements

- FROM: `### Requirement: `vault passwd` gives a vault without a master password one`
- TO: `### Requirement: `vault master change` gives a vault without a master password one`

## MODIFIED Requirements

### Requirement: The vault program keeps the passkeys of a file that it writes

When the vault program writes a file that exists, it SHALL write the list `passkeys` with each slot and each field of a slot as it read them, a field that it does not know among them. It SHALL write no field `passkeys` into a file that had none.

#### Scenario: Each command that writes

- **WHEN** `vault add`, `vault rm`, `vault master change`, `vault master recovery-key` and `vault master recover` are run on a file with two passkeys, one of which has a field that the program does not know
- **THEN** after each the file holds the two slots with the values that they had before, and each still opens to the key of the file

#### Scenario: A file without passkeys

- **WHEN** `vault add` is run on a file without the field `passkeys`
- **THEN** the file that it writes has no field `passkeys`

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

- **WHEN** `vault file init` makes a file while the recovery key is shown, and the person presses `완료`
- **THEN** the file is the one of `vault file init`, its vault is locked and `chrome.storage.session` has no `dek`, and the page shows `이미 금고가 있어서 새로 만들지 않았어요`, the heading `잠금 해제`, no recovery key and not `금고를 만들었어요`

### Requirement: The vault program asks for the recovery key of a vault without a master password

On a vault without a master password `vault add`, `vault list`, `vault rm`, `vault master change` and `vault master recovery-key` SHALL ask `복구 키 (입력은 화면에 보이지 않음): ` on the controlling terminal in place of the master password, up to three times, and SHALL ask for no master password to open it. After three keys that do not open the vault the command SHALL end with 1 and write nothing. On a vault with a master password each SHALL ask for the master password, also when the file has passkeys.

#### Scenario: The recovery key

- **WHEN** a person runs `vault list` on a vault without a master password and types its recovery key in lower case, with spaces in place of the hyphens
- **THEN** the terminal showed no prompt for a master password, and the command lists the titles of the entries and ends with 0

#### Scenario: Each command

- **WHEN** a person runs `vault add`, `vault list`, `vault rm`, `vault master change` and `vault master recovery-key` on a vault without a master password, and types the recovery key at the first prompt for a secret
- **THEN** that prompt reads `복구 키 (입력은 화면에 보이지 않음): ` each time, no prompt `마스터 비밀번호: ` is shown, and each command ends with 0

#### Scenario: Three wrong keys

- **WHEN** the person types a recovery key of another vault, a text that is no recovery key, and the master password that the vault had before
- **THEN** `vault add` ends with 1, and the file has the bytes that it had before

#### Scenario: A vault with both

- **WHEN** `vault add`, `vault list`, `vault rm`, `vault master change` and `vault master recovery-key` are run on a vault with a master password and a passkey
- **THEN** each asks `마스터 비밀번호: ` and for no recovery key, and the master password opens it

#### Scenario: A new recovery key

- **WHEN** a person runs `vault master recovery-key` on a vault without a master password and types its recovery key
- **THEN** the new recovery key opens the file, the old one does not, and the file has no field `password`

### Requirement: `vault master change` gives a vault without a master password one

On a vault without a master password `vault master change` SHALL, after the right recovery key, ask for a new master password twice, write the field `password` for it, keep the recovery key and the passkeys, and say `마스터 비밀번호를 만들었습니다.`.

#### Scenario: A master password again

- **WHEN** a person runs `vault master change` on a vault without a master password, types its recovery key and a new master password twice
- **THEN** the command says `마스터 비밀번호를 만들었습니다.` and ends with 0, and the new master password, the same recovery key and each passkey open the file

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
