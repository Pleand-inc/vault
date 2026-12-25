## ADDED Requirements

### Requirement: A run on a Mac whose screen is locked asks no device

When `vault-key-presence` ends with the status 5 at the first use of a key of the connection by a run, the run SHALL send no request, ask for no presence, start no command, leave the connection of the commands as it is, and end with 1 and `키를 열지 못했습니다. 이 Mac의 화면이 잠겨 있어 다른 기기에 승인을 청하지 못합니다. 화면 잠금을 풀고 다시 실행하세요.`

#### Scenario: A screen that is locked when the run starts

- **WHEN** the screen of M is locked, and a run of `first` is started
- **THEN** the server got no request, no presence was asked, the run ends with 1 with that message, and its command is not started

#### Scenario: A run after the unlock

- **WHEN** a run of `first` ended because the screen of M was locked when it started, the person unlocks the screen, and a run of `first` is started
- **THEN** M is still a connected Mac, an approval of A for `first` waits, and no presence was asked

#### Scenario: Keys that are open

- **WHEN** a run of `first` got its approval, the screen of M is locked after that, and another run of `first` is started within the minutes of the key
- **THEN** the command of the second run is started, and nobody was asked

### Requirement: A run ends when the screen is locked while it waits

When `vault-key-presence` ends with the status 5 at a later use of a key of the connection, before the run took its answer, the run SHALL send no further request, ask for no presence, start no command, leave the connection of the commands as it is, and end with 1 with the message of a run on a Mac whose screen is locked. A `DELETE` that the run cannot sign after it took its answer SHALL change nothing of what the run does.

#### Scenario: A lock while the run waits

- **WHEN** a run of `first` waits for its approval, and the screen of M is locked
- **THEN** the run ends with 1 with that message, the server got no request of M after the lock, no presence was asked, the approval still waits, and M is still a connected Mac

#### Scenario: A lock before the answer is opened

- **WHEN** the person pressed `승인` on D2, and the screen of M is locked after the run read the answer and before it opened it
- **THEN** the run ends with 1 with that message, its command is not started, and no key is open

#### Scenario: A lock after the answer was taken

- **WHEN** the person pressed `승인` on D2, and the screen of M is locked after the run opened the answer and before it signed the `DELETE` of its approval
- **THEN** the command is started, the run ends with the status of its command, and the server got no `DELETE`

## MODIFIED Requirements

### Requirement: A run that got no key from a device leaves a line with the reason

`vault-key run` SHALL append the line of a refused run to the record file for a run that asked a device, waited to, or could not because the screen of the Mac was locked, and ended without a key, in the form, with the mode and with the number of lines kept that the spec `keys-for-commands` gives. When it cannot write that line, it SHALL write one more line to its standard error, which says that the run was not recorded and names the record file, and end with the status and the message that it has when the line is written. `refused` SHALL be one of these words:

| The run ended because | Word |
| --- | --- |
| the person refused | `device-refused` |
| the approval ended without an answer | `device-did-not-answer` |
| the approving device could not give a key | `device-cannot-give` |
| the answer was not taken | `answer-not-opened` |
| the server answered 429, the question was too long, or the run waited for the lock for 10 minutes | `device-not-asked` |
| the asking device ended while the run waited | `connection-ended` |
| the run was cut | `withdrawn` |
| the screen of the Mac was locked | `screen-locked` |

#### Scenario: The word of each reason

- **WHEN** runs of `first` on M that are to start `/usr/bin/curl` end, one after another, for each reason of the table in its order
- **THEN** the record file holds one line for each, with the word of the table, the name of its keys, null for `level` and `by`, and the program `curl`

#### Scenario: A screen that is locked when the run starts

- **WHEN** the screen of M is locked, and a run of `first` that is to start `/usr/bin/curl` is started
- **THEN** the record file holds one more line, with `screen-locked`, the name `first` and the program `curl`

#### Scenario: A run that asked at the Mac after all

- **WHEN** a run of `first` is started on M without a network, and the person cancels the prompt
- **THEN** the record file holds one more line, with `presence-refused`

#### Scenario: The fields of the line

- **WHEN** the person refuses the approval of a run of `records --in production` that is to start `/usr/bin/curl` with arguments, at 09:03:00 UTC on 2026-12-25
- **THEN** its line holds an `id` of 16 hexadecimal digits, the time `2026-12-25T09:03:00Z`, `run`, the environment `production`, one key with the name `records` and null for `level` and `by`, `device-refused` and the program `curl`

#### Scenario: A full record file that others can read

- **WHEN** the record file holds 10,000 lines and has the mode 0644, and the person refuses the approval of a run
- **THEN** it holds 10,000 lines, the first is the one that was the second, the last is the line of that run, and it has the mode 0600

#### Scenario: A record file that can no longer be written

- **WHEN** the record file is made one that cannot be written while a run of `first` waits, and the person presses `거절`
- **THEN** the run ends with 1 with the message of a run whose approval was refused, and its standard error holds one line that says that the run was not recorded and names the path of the record file
