## MODIFIED Requirements

### Requirement: A new value that a person gives a key ends its failure and counts as its last change

When `vault key add --vault`, or a save in the popup, gives a key another value than the one that it held, it SHALL take `changeFailure` out and set `passwordChangedAt` to the time of the write, and leave `change`, `keyBeingMade` and `keysAtTheIssuer`.

#### Scenario: A value from the terminal and one from the popup

- **WHEN** K holds a `changeFailure`, its last change was made by the vault, and a person gives it another value with `vault key add db-dev --vault --scheme bearer --url https://localhost:47319/`, and in another run in the popup
- **THEN** each time K holds that value, `passwordChangedAt` with the time of the write, `change` and `keysAtTheIssuer` as before, and no `changeFailure`, and the alarm that comes then makes no key

#### Scenario: The value as it was, and the field of a change

- **WHEN** a person runs `vault key add --vault` on K and types the value that it holds, and in another run another one while K holds a `keyBeingMade`
- **THEN** K holds each of the five fields as before, and in the other run `keyBeingMade` as before

### Requirement: The edit screen says how the change of a key stands

Below the choice `키 자동 변경` and its description the screen SHALL show the first of these that holds for a key that holds `change` with the issuer that serves it, and none of them for another one. A time in the past SHALL be told from now for up to a month and as a date after that.

| What holds | The sentence |
| --- | --- |
| The key holds a `keyBeingMade` whose `since` is less than 15 minutes away | `지금 새 키로 바꾸고 있어요` |
| Another entry holds the value | `값이 같은 항목이 또 있어서 바꾸지 않아요. 하나만 남겨 주세요` |
| The device is not connected | `이 기기가 계정에 연결되어 있지 않아서 바꾸지 않아요. 계정에 연결해 주세요` |
| The file holds no maker of the key, or the last failure has `no-maker` | `이 키의 계정에서 새 키를 만들 발급용 키가 없어요. 터미널에서 vault key add --vault --maker로 넣어 주세요` |
| The last failure has `key-refused` | `서비스가 지금 키를 받지 않아요. 새 키를 넣어 주세요` |
| Another failure | `지난번에 바꾸지 못했어요. <the time 24 hours after the failure> 뒤에 다시 바꿔요` |
| The key has `passwordChangedAt` | `마지막으로 바꾼 때: <time>` |
| None of these | `곧 처음으로 바꿔요` |

#### Scenario: Each sentence

- **WHEN** the edit screen of K is opened on 26 December 2026 in each state of the table, with the last failure at 15:00 of that day, and with the last change three days ago and on 7 October 2026
- **THEN** it shows the sentence of that state below the description of the choice, with `지난번에 바꾸지 못했어요. 12월 27일 오후 3시 뒤에 다시 바꿔요`, `마지막으로 바꾼 때: 3일 전` and `마지막으로 바꾼 때: 10월 7일`

#### Scenario: Two states at once

- **WHEN** K holds a `keyBeingMade` and a `changeFailure`, in another run a `changeFailure` with `no-maker` and a second entry with its value, in a third the device is not connected and the file holds no maker, and in a fourth K holds a `keyBeingMade` that is an hour old and the file holds no maker
- **THEN** the first shows `지금 새 키로 바꾸고 있어요` alone, the second the sentence on the value alone, the third the one on the device alone, and the fourth the one on the missing maker alone

#### Scenario: A key that is not changed

- **WHEN** the edit screen is opened for a key as K with a last change three days ago, without `change` and with one that names the issuer `gone`
- **THEN** each shows the choice and none of the sentences

### Requirement: Each program that writes the file keeps the fields of a change of a key

The vault program and the extension SHALL leave each of the five fields of a key as it was, with a field inside it that they do not know, when they write the file for another reason than those that this spec gives.

#### Scenario: Writes for another entry

- **WHEN** the file holds K with each of the five fields, one with a further field inside it, `vault login add` and `vault key add --vault` each add an entry, `vault login remove` and `vault key remove --vault` each take another one out, `vault master change` is run, another entry is saved in the popup, a match takes an entry in, and K itself gets another note in the popup and is moved to a company
- **THEN** K holds the five fields with their values, and in the company too
