## Purpose

States what a key of the vault holds, how a person puts one in, what the extension does with one, how a person enrolls a Mac, when the presence of a person is asked and for how long the keys stay open, what a command that `vault key run` starts receives, which requests are sent on and how the value of a key is attached to them, and what is refused.

A run asks at the Mac when it needs a presence for its keys, or a code. Every run does so on a Mac that is not connected, which the spec `connection-of-the-commands` describes. On a connected Mac a run asks another device in that place, and at the Mac only where the spec `runs-that-ask-another-device` says so. That spec also says how the process holds the keys that a device gave. The Mac of each scenario is not connected unless the scenario says so.

On a connected Mac the settings that a person and their companies chose take the place of the window, of `keyMinutes` and `askedMinutes`, and of the table that says which types are important. The spec `settings-on-a-mac` says for how long a presence and a code open each key there, when a run and a standing address ask again, and what `vault key state` says of it. What this spec says of these four holds for every other computer, and for a connected Mac where that spec says nothing else.

The process that holds the keys is one that `vault` started from its own file: `vault part agent` for a run, or `vault part hold <vault file>`, which a right code starts. In the scenarios `vault part hold` is given the path of the vault file in use, unless the scenario says another word.

The helper is the program that makes and uses the keys that no program can copy, and that has macOS ask for the presence of a person. On macOS it is a part of `vault`. On Linux it is `vault-key-presence` beside `vault`, which hands its act to the helper of Windows that the spec `key-program-under-wsl` describes. Where a scenario has the helper end or answer in a way that the scenario gives, a program of the test stands in its place, as the spec `checks-of-the-extension` says.

The keys are open while the window of a presence or of a code goes on, and on a connected Mac while a key that is no asked key and that a presence or a code opened is. A key that another device gave is an open key too, for its own minutes, and does not make the keys open.

The process may also hold logins that another device gave. The spec `logins-that-ask-another-device` says how, and what a run, `vault key stand` and `vault part hold` do with a process that holds one.

## MODIFIED Requirements

### Requirement: The type of a key is one of six, of which four are important

The `type` of a key SHALL be one of these words. Which of them are important SHALL be said by this table on a computer that is not connected. On a connected Mac the spec `settings-on-a-mac` says it for the process that holds the keys and for `vault`, and in the extension the spec `settings-of-the-keys`, each by the settings of the owner of the key. The starting settings are those of the table.

| Word | Name | Important |
| --- | --- | --- |
| `service-management` | `서비스 관리` | yes |
| `sending-and-malls` | `발송과 쇼핑몰` | yes |
| `customer-data` | `고객 데이터` | yes |
| `server-secrets` | `서버 비밀값` | yes |
| `usage-fees` | `사용료` | no |
| `team-internal` | `팀 내부` | no |

A `type` that is none of the six words SHALL count as none, and is not important.

#### Scenario: The four important types

- **WHEN** the keys are open, and a run is started of each of four keys without an environment, a `level` and a `confirmation`, one with each of the types `service-management`, `sending-and-malls`, `customer-data` and `server-secrets`
- **THEN** presence is asked for each key before its command is started

#### Scenario: The two types that are not important

- **WHEN** the keys are open, and a run is started of each of two keys without an environment, a `level` and a `confirmation`, one with the type `usage-fees` and one with `team-internal`
- **THEN** each command is started, and no presence is asked

#### Scenario: Settings that count in the extension alone

- **WHEN** a connected device follows settings of its person in which `usage-fees` is an important type and `service-management` is none, the commands of its Mac are not connected, the keys are open there by a presence, and runs are started of two keys without an environment, a `level` and a `confirmation`, one with the type `service-management` and one with `usage-fees`
- **THEN** presence is asked for the first before its command is started, and none for the second

#### Scenario: Settings of two owners in the extension

- **WHEN** a connected device follows settings of its person in which `usage-fees` is an important type and `service-management` is none, and for a company whose entries it shares the starting settings, and a person opens the edit screens of four keys without an environment, one of the person and one of the company with each of the two types
- **THEN** the first choice of `쓸 때 확인` reads `종류대로 (중요한 키)` at the key of the person with `usage-fees` and at that of the company with `service-management`, and `종류대로 (보통 키)` at the two others

#### Scenario: A type of another form

- **WHEN** the keys are open, and a run is started of each of four keys without an environment, a `level` and a `confirmation`, one with the type `Service-Management`, one with `none`, one with an empty one and one with the number 7
- **THEN** each command is started, and no presence is asked

### Requirement: `vault` starts its own file with words that no person types

On macOS and on Linux `vault` SHALL take, as its first words, `part agent` for the process that holds the keys, `part asking-device` with one of `status`, `keys`, `connect`, `forget` and `settings` for an act of the host on the connection of the commands, `part login ask` for the asking of a login, `part lock` to close the keys, and `part hold` with the path of a vault file to open them with the key of the vault. On macOS it SHALL also take `part presence` with one of `make`, `agree`, `make-asking-keys`, `sign` and `open` for an act of the helper, and `part code` with one of `enroll`, `open`, `forget` and `adopt` for an act of the codes, which the spec `keys-by-a-code` describes, and `part install` for the last step of an install, which the spec `install-of-the-vault` describes. Where it needs one of these it SHALL start its own file and no program that it finds by a name. Its own file is the one that stands, when the part is started, at the path that `vault` was started from, with each link to it followed, also when that file took the place of the one that `vault` was started as. `part` with no word after it, or with another word than `agent`, `asking-device`, `login`, `lock`, `hold` and, on macOS, `presence`, `code` and `install`, SHALL end as a command that `vault` does not know, and so SHALL each `part` on Windows. A misuse after one of these words, which a word after an act of `presence` is not, SHALL end with 2 and write one line on the standard error, which is `login 뒤에는 ask 만 적습니다.` for `login` without `ask` after it, and which names the five acts for `presence` without one of them after it. After `code` it SHALL write the forms that the spec `keys-by-a-code` gives in the place of that line. The help of `vault` and its messages SHALL hold none of these forms.

#### Scenario: The process that holds the keys

- **WHEN** the folder that is first on the `PATH` holds a link `vault` to a link in a second folder, which leads to the file of `vault` in a third, the first two folders hold other programs named `vault-key` and `vault-key-code`, no process holds the keys, `vault key run` names a key, and the person gives their presence
- **THEN** the process that holds the keys was started with the words `part agent` by the path of the file in the third folder, and none of the other programs was started

#### Scenario: The acts of the helper on macOS

- **WHEN** on a Mac without added keys `vault` is started through a link in the folder that is first on the `PATH`, that folder holds another program named `vault-key-presence`, one more stands beside the file of `vault`, and `vault key add records --scheme variable` is run with a value piped into it
- **THEN** the file of `vault` itself was started with `part presence make-asking-keys` and then with `part presence open`, and neither of the two other programs was started

#### Scenario: The acts of the host

- **WHEN** the host was started through a link in a folder that holds other programs named `vault` and `vault-key`, and gets `asking-device-status`, `asking-device-keys`, `asking-device-connect`, `asking-device-settings`, `asking-device-forget` and `login-ask`
- **THEN** it started the file that the link leads to with `part asking-device status`, `part asking-device keys`, `part asking-device connect`, `part asking-device settings`, `part asking-device forget` and `part login ask`, in that order, and none of the other programs

#### Scenario: A file that took the place of the first one

- **WHEN** the host goes on, another file takes the place of the file of `vault` that it was started as, and in another case the link by which it was started is made to lead to another file, and the host gets `asking-device-status`
- **THEN** each time the file that stands there now was started with `part asking-device status`, and the host answers with the connection that this file wrote

#### Scenario: Each other part after the file was replaced

- **WHEN** on macOS the host, a process that holds the keys open by a presence and `vault key stand` of a key of the vault go on, a file that writes down its words and then does as `vault` does takes the place of the file of `vault` that they were started as, the host gets `login-ask`, a run of an asked key without an approval is started, and after it `vault key lock` is run
- **THEN** the file that stands there now was started with `part login ask` for the host, with `part presence agree` for the approval, and with `part agent` for the standing address, which needs a process again

#### Scenario: Each word that `part` takes

- **WHEN** on macOS `vault part agent`, `vault part asking-device` with each of `status`, `keys`, `connect`, `forget` and `settings`, `vault part login ask`, `vault part lock`, `vault part hold <vault file>` and `vault part presence` with each of its five acts are run, each with what it takes on its standard input, and an ordinary user runs `vault part code enroll <vault file>`, `vault part code open 123456`, `vault part code forget`, `vault part code adopt` and `vault part install`, and in another run those before `vault part presence` are run on Linux
- **THEN** none ends with 2, as a misuse does, or with 64, as a command that `vault` does not know does

#### Scenario: A word after an act of the helper

- **WHEN** `vault part presence make x` is run on macOS
- **THEN** it ends with 0, writes the answer of `make` on the standard output, and nothing on the standard error

#### Scenario: `part` without a word that it takes

- **WHEN** `vault part`, `vault part run records ADDRESS TOKEN -- true` and `vault part Agent` are run on macOS, `vault part presence`, `vault part presence make`, `vault part code forget` and `vault part install` on Linux, and `vault part`, `vault part hold`, `vault part lock`, `vault part code forget`, `vault part install`, `vault part agent`, `vault part asking-device status`, `vault part login ask` and `vault part presence make` on Windows
- **THEN** each says `vault: 알 수 없는 명령 "part". vault help 를 보세요.` on the standard error, writes nothing on the standard output, ends with 64, and no process holds the keys after it

#### Scenario: A misuse after a word that it takes

- **WHEN** `vault part agent x`, `vault part asking-device`, `vault part asking-device show`, `vault part asking-device status x`, `vault part login`, `vault part login add`, `vault part login ask x`, `vault part lock x`, `vault part hold` and, on macOS, `vault part install now` are run
- **THEN** each ends with 2, writes one line on the standard error, which is `login 뒤에는 ask 만 적습니다.` for `vault part login` and `vault part login add`, and nothing on the standard output, and no process holds the keys after it

#### Scenario: A word that is no act of the helper

- **WHEN** `vault part presence`, `vault part presence show` and `vault part presence Make` are run on macOS
- **THEN** each ends with 2, writes nothing on the standard output and one line on the standard error, which names `make`, `agree`, `make-asking-keys`, `sign` and `open` and no `vault-key-presence`

#### Scenario: The help and the forms

- **WHEN** `vault help`, `vault part --help`, `vault key --help`, `vault otp --help`, `vault key show`, `vault key run`, `vault part agent x`, `vault part asking-device show`, `vault part login`, `vault part login ask x`, `vault part lock x`, `vault part hold` and, on macOS, `vault part install now`, `vault part presence show` and `vault part code show` are run
- **THEN** no output holds `vault part`, `part agent`, `part asking-device`, `part login`, `part lock`, `part hold`, `part install`, `part presence` or `part code`, the standard error of those from `vault part agent x` on does not hold the word `part`, and that of `vault part code show` holds `vault otp enroll`, `vault otp open <6자리 코드>` and `vault otp forget`
