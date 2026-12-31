## MODIFIED Requirements

### Requirement: A run on a connected Mac asks for its keys that are not open

When a key that `vault key run` names on a connected Mac cannot be used without a person, the run SHALL add an approval with `POST /api/approvals`, whose question names, in the order of the run, each such key for which the run asks the same account, and no other key. A key can be used without a person while it is open, an asked key only while its approval holds.

#### Scenario: No key is open

- **WHEN** `vault key run first --then second ADDRESS TOKEN -- <command>` is started on M
- **THEN** one approval is added whose question names `first` and `second` in this order, without an environment

#### Scenario: One of two keys is open

- **WHEN** `first` is open on M, and a run names `first --then second`
- **THEN** the question names `second` alone

#### Scenario: Every key is open

- **WHEN** `first` is open on M, and a run of `first` is started
- **THEN** no request goes to the server, and the command is started

#### Scenario: An asked key without an approval while the other keys are open

- **WHEN** a code opened the keys of M 16 minutes ago, or a presence for `vault key stand first` opened them, and a run of `records --environment production` is started
- **THEN** each time the question names `records` with `production`

#### Scenario: A key that is not among the open keys

- **WHEN** a presence for `vault key stand first` opened the keys of M, `third` was put into the vault after it, and runs of `third` and of `records --environment staging`, for which the open keys hold `production` alone, are started one after the other
- **THEN** each adds an approval for the key that it names

#### Scenario: An asked key whose approval holds

- **WHEN** the person gave their presence at M for a run of `records --environment production` while the server could not be reached, and another run of it is started 10 minutes later, when the server answers again
- **THEN** no request goes to the server, and the command is started

### Requirement: A run whose keys the approving device cannot give ends and names them

When the answer holds keys that were not given, and one of them has `two-keys` or was asked for in vain in each account, the run SHALL end with 1, start no command, and say `키를 열지 못했습니다.`, then `답한 기기의 금고에 없는 키입니다: <keys>. 이름과 환경을 확인하세요.` for those of the answer with `no-key`, then `답한 기기의 금고에 여러 개 있는 키입니다: <keys>. 하나만 남기세요.` for those with `two-keys`, and then `그 뒤에 다시 실행하세요.` It SHALL leave out the sentences of a reason that no key has, and write the keys as in the line of a run that waits.

#### Scenario: A mistyped name

- **WHEN** a run of `first --then absent` waits, the person presses `이유 보내기` on D2, and a run of `first --then second` is started at once
- **THEN** the first run ends with 1 with `키를 열지 못했습니다. 답한 기기의 금고에 없는 키입니다: absent. 이름과 환경을 확인하세요. 그 뒤에 다시 실행하세요.`, its command is not started, no key is open, and the second run adds an approval

#### Scenario: Both reasons

- **WHEN** the vault of D2 holds two keys `second` without an environment, a run of `second --then absent` waits, and the person presses `이유 보내기`
- **THEN** the run ends with 1 with `키를 열지 못했습니다. 답한 기기의 금고에 없는 키입니다: absent. 이름과 환경을 확인하세요. 답한 기기의 금고에 여러 개 있는 키입니다: second. 하나만 남기세요. 그 뒤에 다시 실행하세요.`

#### Scenario: Two keys of one reason

- **WHEN** the vault of D2 holds two keys `second` of `staging` and two keys `store` of `staging`, a run of `second --environment staging --then store` waits, and the person presses `이유 보내기`
- **THEN** the run ends with 1 with `키를 열지 못했습니다. 답한 기기의 금고에 여러 개 있는 키입니다: second (staging), store (staging). 하나만 남기세요. 그 뒤에 다시 실행하세요.`

#### Scenario: A name that neither account has

- **WHEN** M is connected to a further account too, a run of `first --then absent` waits for an approval of the first account, and the person presses `이유 보내기` there and then at the approval of the further account, whose question names `absent` alone
- **THEN** the run ends with 1 with the message that names `absent`, no command is started, and `first` was asked for at no device of the further account

#### Scenario: Two keys of one name in the first of two accounts

- **WHEN** M is connected to a further account too, the vault of D2 holds two keys `second`, a run of `second` waits, and the person presses `이유 보내기` on D2
- **THEN** the run ends with 1 with the message that names `second` as one of several, and the server got no request of the asking device of the further account

## ADDED Requirements

### Requirement: A run asks one account of the Mac after another

A connected Mac is one whose commands are connected to one account or more. The run SHALL ask one account at a time, with the asking device of that account at its server, and SHALL look again after each answer which of its keys need a person and whether the Mac is still connected to each account. For each key it SHALL ask the accounts to which the commands are connected in this order: the first account, and then the further ones in the order of their identifiers in hexadecimal. It SHALL ask the next account for a key only after an answer with `no-key` for it from each account before. The next question SHALL go to the account that is due for the first key of the run that needs a person.

In the scenarios of this requirement and of those that follow it M is connected to a further account too, whose address is `name@home.example`, D3 is a connected device of that account with an open vault, which holds `private` and another key `first`, and the record file is empty, unless a scenario says otherwise.

#### Scenario: A name that both accounts have

- **WHEN** a run of `first` is started, and the person presses `승인` on D2
- **THEN** the command is started with the value of `first` in the first account, and no approval of the further account was added

#### Scenario: A key of the further account

- **WHEN** a run of `private` is started, the person presses `이유 보내기` on D2 and then `승인` on D3
- **THEN** the server got one approval of each asking device, that of the further account after the answer of D2, and the command is started with the value of `private`

#### Scenario: Keys of both accounts in one run

- **WHEN** a run of `first --then private` is started, the person presses `이유 보내기` on D2, then `승인` on D2 and then `승인` on D3
- **THEN** the questions named `first` and `private`, then `first` alone, and then, at the further account, `private` alone, and the command is started with both keys

#### Scenario: Two further accounts

- **WHEN** M is connected to one more further account, whose identifier comes before that of the other, and a run of `absent` is started, which every device answers with `이유 보내기`
- **THEN** the approvals were added at the first account, at the one with the lower identifier and at the other, in that order, and the run ended after the third

#### Scenario: A refusal

- **WHEN** a run of `private` waits for an approval of the first account, and the person presses `거절` on D2
- **THEN** the run ends with 1, and no approval of the further account was added

#### Scenario: A further account that was connected meanwhile

- **WHEN** M is connected to the first account alone, a run of `private` waits, the person connects the commands to the further account, and then presses `이유 보내기` on D2
- **THEN** the run asks the further account

### Requirement: A run asks first the account that gave the key the last time

For a key that a run let through before had, by the newest line of the record file with a run of the same environment that names the key with `device`, `presence`, `window` or `code` as `by`, the run SHALL ask the account of that line before the others: the further account that the line names, and the first account when it names none. When the commands are no longer connected to that further account, the run SHALL ask as if there were no such line.

#### Scenario: The second run

- **WHEN** D3 gave `private` to a run after D2 did not have it, `vault key lock` is run, and another run of `private` is started
- **THEN** the approval of the further account is the first request of the run, and the server got none of the asking device of the first account

#### Scenario: A key that went to the first account

- **WHEN** the record says that the further account gave `private`, the vault of D2 holds it now and that of D3 no longer, a run of `private` is started, and the person presses `이유 보내기` on D3 and then `승인` on D2
- **THEN** the command is started, and the next run of `private` after `vault key lock` asks the first account first

#### Scenario: Another environment

- **WHEN** the record says that the further account gave `records` for `production`, and a run of `records --environment staging` is started
- **THEN** the run asks the first account first

#### Scenario: Newer lines that say nothing of an account

- **WHEN** the further account gave `private` to a run, the person then refused a second run of `private`, `private` was used as an added key of the Mac in a third one and was taken away again, and a fourth run of `private` is started
- **THEN** the fourth run asks the further account first

#### Scenario: An account that is no longer connected

- **WHEN** the record says that the further account gave `private`, the Mac holds the connection of the first account alone, and a run of `private` is started
- **THEN** the run asks the first account

#### Scenario: A record that is not read

- **WHEN** the record file holds a line that is no JSON after the line which says that the further account gave `private`, and in another run no record file is there, and a run of `private` is started
- **THEN** the first asks the further account first, and the other the first account

### Requirement: A run asks at the Mac last when the first account is not connected

When the commands are connected to further accounts alone, the run SHALL ask at the Mac for each key that no connected account has and for each key that the first account gave the last time, after the further accounts gave the other keys of the run.

#### Scenario: A key of the first account

- **WHEN** M is connected to the further account alone, a run of `second` is started, the person presses `이유 보내기` on D3 and gives their presence at M, `vault key lock` is run, and another run of `second` is started
- **THEN** the command of the first run is started, and the second run sends no request to a server and asks for a presence

#### Scenario: Keys of both accounts

- **WHEN** M is connected to the further account alone, the record says that the further account gave `private` and that `second` was opened by a presence, and a run of `second --then private` is started
- **THEN** the question for the further account names `private` alone, presence is asked after its answer, and the command is started with both keys

### Requirement: The end of one connection leaves those of the other accounts

When a server does not recognize the asking device of one account, the run or the asking of a login SHALL take the connection of that account away and no other.

#### Scenario: A further asking device that ended

- **WHEN** the person ended the asking device of the further account, and a run of `private`, which that account gave the last time, is started, and in another run is ended while a run of `private` waits, and in a third the asking of a login is started that asks the further account first
- **THEN** the first run asks at the Mac, the second ends with 1, the asking ends with `not-connected`, and each time M holds the connection of the first account alone

### Requirement: The lines of a run about a further account begin with its address

The line of a run that says that it waits for an approval, the one that says that it could not reach the server and the one that says that the connection ended SHALL begin with `<address of the person> 계정: ` when they are about a further account, and be as this spec gives them when they are about the first one.

#### Scenario: Each line

- **WHEN** runs of `private`, which the further account gave the last time, wait for an approval, find no server and find that their asking device ended
- **THEN** their lines are `name@home.example 계정: private의 승인을 기다립니다. 금고가 열린 기기에서 10분 안에 승인하세요.`, `name@home.example 계정: 승인을 청할 서버에 연결하지 못했습니다. 이 Mac의 인증으로 키를 엽니다.` and `name@home.example 계정: 이 Mac의 명령 연결이 끊겨 이 Mac의 인증으로 키를 엽니다. 다시 연결하려면 Chrome 확장의 회사 계정 페이지를 여세요.`

#### Scenario: The first account beside a further one

- **WHEN** a run of `first` waits for an approval of the first account
- **THEN** its line begins with `first의 승인을 기다립니다.`

### Requirement: The runs of a Mac take turns whatever account they ask

The lock with which the runs of a Mac ask one after another SHALL be one for all accounts of the Mac.

#### Scenario: Two runs of two accounts

- **WHEN** a run of `first` waits for the first account, and a run of `private`, which the further account gave the last time, is started
- **THEN** the second run writes `이 Mac의 다른 요청이 승인을 기다리고 있습니다. 그 요청이 끝나면 이어서 진행합니다.`, and its approval is added after the first run got its key

### Requirement: The record names the further account that gave a key

In the first line of a run each key that a device of a further account gave SHALL have the field `account` with the address of the person, whether it stays open or was given for the one run. Each other key SHALL have no such field.

#### Scenario: Keys of both accounts

- **WHEN** a run of `first --then private` is let through after D2 gave `first` and D3 gave `private`, and in another run D3 gave `private` for each use
- **THEN** each first line holds `private` with `device` and the `account` `name@home.example`, and `first` with `device` and without `account`

#### Scenario: A run of a key that is still open

- **WHEN** D3 gave `private`, and another run of `private` is started within its minutes
- **THEN** its first line holds `private` with the `account` `name@home.example`
