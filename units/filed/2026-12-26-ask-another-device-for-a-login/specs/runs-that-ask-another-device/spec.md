# runs-that-ask-another-device

## Purpose

States how `vault-key run` on a connected Mac asks the devices of the person for the keys that are not open, what bytes a question has, how the run waits, what it does with each answer, when it asks for a presence at the Mac after all, and how the keys of an answer are held.

A connected Mac, its asking device, the connection of the commands and the key of the questions are those of the spec `connection-of-the-commands`. An approval, the bytes and the two forms of an answer, and how a person gives or refuses one are those of the spec `approvals-in-the-extension`. The server is the one that `docs/requests-of-the-server.md` describes. A key, an asked key, an open key, the presence of a person, the process that holds the keys, the settings file and the record file are those of the spec `keys-for-commands`. The asking of a login, which uses the same asking device and the same lock, is that of the spec `logins-that-ask-another-device`, and an approval that one left counts here as one that a run left.

A run asks at the Mac when it does what the spec `keys-for-commands` says of a run whose keys are not open: it asks for a presence, or ends where none can be asked. A key of an approval is one that the process holds because a device gave it.

In the scenarios M is a connected Mac, A its asking device, and D2 a connected device of the same person, whose vault is open. The vault of D2 holds the keys `first`, `second` and `third`, which are not asked keys and have one address and one scheme, and the asked key `records` of `production`. No process holds the keys of M open, a presence file on M holds the id of the vault in use, and the settings file of M holds neither `keyMinutes` nor `askedMinutes`. All of this holds unless a scenario says otherwise.

## MODIFIED Requirements

### Requirement: The runs of a Mac ask one after another

A run SHALL hold a lock on the connection of the commands from before its `POST /api/approvals` until its approval waits no longer and the keys of its answer were handed over, or until it asks at the Mac. A run that has to wait for the lock SHALL write once to its standard error `이 Mac의 다른 요청이 승인을 기다리고 있습니다. 그 요청이 끝나면 이어서 진행합니다.` When it got the lock, it SHALL look again which of its keys are open and whether the Mac is still connected, before it sends a request.

#### Scenario: Three runs of one key

- **WHEN** three runs of `first` are started on M at one time, and the person presses `승인` on D2 once
- **THEN** one approval was added, two of the runs wrote that line once each and the third did not write it, and the command of each is started

#### Scenario: Two runs of two keys

- **WHEN** a run of `first` waits, a run of `second` is started, and the person presses `승인` at the approval of `first` and then at the next one that appears
- **THEN** the approval of `second` was added after the first was given, and the command of each run is started

#### Scenario: A connection that ended meanwhile

- **WHEN** a run of `first` waits, a run of `second` is started, and the person ends A on D2
- **THEN** the run of `second` sends no request to the server and asks at the Mac

#### Scenario: A run before it that asks at the Mac

- **WHEN** a run of `second` waits for the lock that a run of `first` holds, the server answers the `POST /api/approvals` of the first with 503 and later ones as before, and the person cancels the prompt of the first 11 minutes after it appeared
- **THEN** the run of `second` was going on until then, and adds its approval after the prompt ended

#### Scenario: The asking of a login before it

- **WHEN** the asking of a login waits for its approval, a run of `first` is started, and the asking is withdrawn
- **THEN** the run wrote that line once, and adds its approval after the withdrawal

### Requirement: A run waits for the other runs of its Mac for 10 minutes at the most

When a run has waited for the lock for 10 minutes, it SHALL end with 1, send no request, start no command, ask for no presence, and say `키를 열지 못했습니다. 이 Mac의 다른 요청이 승인을 기다리고 있습니다. 그 요청이 끝난 뒤 다시 실행하세요.`

#### Scenario: Three runs that nobody answers

- **WHEN** a run of `first` is started, a run of `second` 1 minute and a run of `third` 2 minutes after it, the run of `second` gets the lock before that of `third`, and nobody answers
- **THEN** the run of `third` ends with 1 with that message 10 minutes after it began to wait, sent no request, started no command and made macOS ask for no presence, and the approval of `second` still waits

### Requirement: `vault-key` gives nothing of an answer away

Nothing that `vault-key run` prints or writes into a file, and no answer of the process that holds the keys, SHALL hold the key of the questions, an answer, or the value of a key. The one answer of the process that holds a part of an answer is the one to the request for a login that a device gave, which holds the user name and the password of that login and nothing else of the answer.

#### Scenario: The output, the files and the answers

- **WHEN** a run on M gets its approval, one is refused and one gets an answer that does not open, and the output of each command, each file that `vault-key` wrote, and each answer of the process are read
- **THEN** none holds a part of 8 characters or more of the key of the questions in base64, base64url or hexadecimal, of the bytes of an answer in base64url, or of the value of a key

#### Scenario: The answer with a login

- **WHEN** the process holds a login that a device gave with the address `https://shop.example.com/account`, and a program asks it for the login of `https://shop.example.com`
- **THEN** the answer holds the user name and the password, and neither `/account` nor a part of 8 characters or more of the key of the questions or of the bytes of the answer of the device
