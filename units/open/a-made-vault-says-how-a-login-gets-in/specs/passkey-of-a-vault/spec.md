## ADDED Requirements

### Requirement: A vault that was made says how a login gets into it

After `완료` made a vault with a master password, the options page SHALL show the recovery key no more, show `금고를 만들었어요. 금고를 연 채 사이트에 로그인하면 저장할지 물어요. 그 사이트에서 도구 모음의 Chrome Vault 아이콘을 눌러 직접 추가할 수도 있어요` in the message at its top, and leave it there until the page shows another message. Where another program made a file of a vault while the recovery key was shown, `완료` SHALL keep that file, say `그 사이 다른 곳에서 금고 파일을 만들었어요. 화면을 새로고침해 주세요` in the card of the recovery key, and not show that sentence.

#### Scenario: A vault with a master password

- **WHEN** the person makes a vault with a master password on the options page, says that the recovery key is kept and presses `완료`
- **THEN** the recovery key is shown no more, the message at the top of the page shows `금고를 만들었어요. 금고를 연 채 사이트에 로그인하면 저장할지 물어요. 그 사이트에서 도구 모음의 Chrome Vault 아이콘을 눌러 직접 추가할 수도 있어요`, and shows it two seconds later

#### Scenario: A file that was made while the recovery key was shown

- **WHEN** another program makes a file of a vault while the recovery key of a vault with a master password is shown, and the person presses `완료`
- **THEN** the file is the one of the other program, the card of the recovery key says `그 사이 다른 곳에서 금고 파일을 만들었어요. 화면을 새로고침해 주세요`, and no text of the page holds `금고를 만들었어요`

## MODIFIED Requirements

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
