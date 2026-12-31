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

### Requirement: A run that asks a device asks for no presence

Once the server answered a run with 201 and the id of its approval, the run SHALL make macOS ask for no presence for the keys of that approval, whichever way it ends, and whether or not a presence file holds the id of the vault in use. The run SHALL ask for a presence for a key of an approval after all only when each account to which the commands are connected answered with `no-key` for it and the first account is not among them.

#### Scenario: A Mac that is enrolled and one that is not

- **WHEN** a run of `first` is started on M, once with a presence file for the vault in use and once without one, and the person presses `승인` on D2
- **THEN** each time no presence was asked, and the command is started after the press

#### Scenario: Each end of an approval without a key

- **WHEN** a presence file holds the id of the vault in use, and of four runs of `first` the approval is refused, ends, is answered with `first` as not given, and is answered with bytes that do not open
- **THEN** no presence was asked for any of the four, and no command is started

#### Scenario: Each end of an approval of a further account alone

- **WHEN** M is connected to a further account alone, a presence file holds the id of the vault in use, and of three runs of `first` the approval is refused, ends, and is answered with bytes that do not open
- **THEN** no presence was asked for any of the three, and no command is started

### Requirement: A run whose asking device ended asks at the Mac

When the server does not recognize the asking device at `POST /api/approvals`, the run SHALL take the connection of the commands away, and go on as on a Mac that does not hold it. When the Mac then holds no connection, the run SHALL write to its standard error `이 Mac의 명령 연결이 끊겨 이 Mac의 인증으로 키를 엽니다. 다시 연결하려면 Chrome 확장의 회사 계정 페이지를 여세요.`, and ask at the Mac. When it holds that of another account, the line SHALL be `이 Mac의 명령 연결이 끊겼습니다. 다시 연결하려면 Chrome 확장의 회사 계정 페이지를 여세요.` The server does not recognize it when it answers 401 with a `time` within 60 seconds of the `vault-time` of the request, or 401 to the request that the run sent once more with the time of the server.

#### Scenario: A run after the end of its asking device

- **WHEN** the person ended A, a run of `first` is started on M, the person gives their presence, and another run is started after `vault key lock`
- **THEN** the first run wrote that line to its standard error, presence was asked, and its command is started, and the second run sends no request to the server

#### Scenario: An ended asking device on a Mac whose clock is off

- **WHEN** the person ended A, the clock of M is ten minutes ahead, and a run of `first` is started on M
- **THEN** the run sent two `POST /api/approvals`, the second with the time of the server, wrote that line to its standard error, and presence was asked, and M is no connected Mac

#### Scenario: The first of two connections ended

- **WHEN** M is connected to a further account too, whose vault alone holds `private`, the person ended A, and a run of `private` is started
- **THEN** the run wrote `이 Mac의 명령 연결이 끊겼습니다. 다시 연결하려면 Chrome 확장의 회사 계정 페이지를 여세요.`, no presence was asked, and an approval of the further account waits

#### Scenario: The further one of two connections ended

- **WHEN** M is connected to a further account too, which gave `private` the last time, the person ended the asking device of the further account, and a run of `private` is started
- **THEN** no presence was asked, and an approval of the first account waits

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
- **THEN** the run ends with 1 with the message that names `absent`, no command is started, `first` was asked for at no device of the further account, and the first account got one approval

#### Scenario: Two keys of one name in the first of two accounts

- **WHEN** M is connected to a further account too, the vault of D2 holds two keys `second`, a run of `second` waits, and the person presses `이유 보내기` on D2
- **THEN** the run ends with 1 with the message that names `second` as one of several, and the server got no request of the asking device of the further account

## ADDED Requirements

### Requirement: A run asks one account of the Mac after another

A connected Mac is one whose commands are connected to one account or more. The run SHALL ask one account at a time, with the asking device of that account at its server. For each key it SHALL ask the accounts to which the commands are connected in this order: the first account, and then the further ones in the order of their identifiers in hexadecimal. It SHALL ask the next account for a key only after an answer with `no-key` for it from each account before.

In the scenarios of this requirement and of those that follow it M is connected to a further account too, whose address is `name@home.example`, D3 is a connected device of that account with an open vault, which holds `private` and another key `first`, and the record file is empty, unless a scenario says otherwise.

#### Scenario: A name that both accounts have

- **WHEN** a run of `first` is started, and the person presses `승인` on D2
- **THEN** the command is started with the value of `first` in the first account, and no approval of the further account was added

#### Scenario: A key of the further account

- **WHEN** the two accounts are at two servers, a run of `private` is started, the person presses `이유 보내기` on D2 and then `승인` on D3
- **THEN** each server got one approval, of the asking device of its account alone, that of the further account after the answer of D2, and the command is started with the value of `private`

#### Scenario: Two further accounts

- **WHEN** M is connected to one more further account, whose identifier comes before that of the other, and a run of `absent` is started, which every device answers with `이유 보내기`
- **THEN** the approvals were added at the first account, at the one with the lower identifier and at the other, in that order, and the run ended after the third

#### Scenario: A refusal

- **WHEN** a run of `private` waits for an approval of the first account, and the person presses `거절` on D2
- **THEN** the run ends with 1, and no approval of the further account was added

### Requirement: A run asks next for a key that an account did not have

After an answer with `no-key` the next question of the run SHALL go to the account that is due for the first key of the run that an account answered with `no-key`. While there is no such key, it SHALL go to the account that is due for the first key of the run that needs a person.

#### Scenario: Keys of both accounts in one run

- **WHEN** a run of `first --then private` is started, the person presses `이유 보내기` on D2, then `승인` on D3 and then `승인` on D2
- **THEN** the questions named `first` and `private`, then, at the further account, `private` alone, and then `first` alone, and the command is started with both keys

#### Scenario: Keys whose accounts are known

- **WHEN** the record says that the further account gave `private` the last time, and a run of `first --then private` is started and gets `승인` at each approval
- **THEN** the first question went to the first account and named `first` alone, and the second to the further account and named `private` alone

### Requirement: A run looks again before each question to an account

Before each question the run SHALL look again which of its keys need a person and to which accounts the commands are connected.

#### Scenario: A further account that was connected meanwhile

- **WHEN** M is connected to the first account alone, a run of `private` waits, the person connects the commands to the further account, and then presses `이유 보내기` on D2
- **THEN** the run asks the further account

#### Scenario: A further account that was taken away meanwhile

- **WHEN** a run of `private` waits for the first account, the page of the further account has M forget its connection, and the person presses `이유 보내기` on D2
- **THEN** the run ends with 1 with the message that names `private`, and the server got no request of the asking device of the further account

#### Scenario: A key that opened meanwhile

- **WHEN** a run of `first --then private` waits for the first account, a code opens the keys of M, and the person presses `이유 보내기` on D2 and `승인` on D3
- **THEN** the first account got one approval alone, and the command is started with both keys

### Requirement: A key that an account gave stays open when the run ends without the others

When a run ends without all its keys after an account gave some of them, each given key SHALL stay open for its minutes.

#### Scenario: A refusal after a key was given

- **WHEN** a run of `first --then private` got `private` from D3, the person presses `거절` at the approval of `first`, and a run of `private` is started at once
- **THEN** the first run ends with 1, and the second starts its command and sends no request to a server

### Requirement: A run that cannot ask one server asks no other account

When a run cannot ask the server of the account that is due, it SHALL ask at the Mac for each of its keys that needs a person, as the requirement "A run that cannot ask its server asks at the Mac" says, and add no approval of another account.

#### Scenario: The server of the first account is away

- **WHEN** the two accounts are at two servers, that of the first one cannot be reached, and a run of `first` is started, and in another run one of `private`, which the further account gave the last time
- **THEN** the first asks for a presence and the server of the further account got no request, and for the second an approval of the further account waits

### Requirement: A run asks first the account that gave the key the last time

For a key that a run let through before had, by the newest line of the record file with a run of the same environment that names the key with `device`, `presence`, `window` or `code` as `by`, the run SHALL ask the account of that line before the others: the further account that the line names, of two with that address the one with the lower identifier, and the first account when the line names none. When the commands are no longer connected to that further account, the run SHALL ask as if there were no such line.

#### Scenario: The second run

- **WHEN** D3 gave `private` to a run after D2 did not have it, `vault key lock` is run, and another run of `private` is started
- **THEN** the approval of the further account is the first request of the run, and the server got none of the asking device of the first account

#### Scenario: A key that went to the first account

- **WHEN** the record says that the further account gave `private`, the vault of D2 holds it now and that of D3 no longer, a run of `private` is started, and the person presses `이유 보내기` on D3 and then `승인` on D2
- **THEN** the command is started, and the next run of `private` after `vault key lock` asks the first account first

#### Scenario: Each way in which the first account gave a key

- **WHEN** the record says that the further account gave `first`, and a newer line of a run that was let through names `first` with `device` and no `account`, in other runs with `presence`, with `window` and with `code`, and a run of `first` is started
- **THEN** each time the run asks the first account first

#### Scenario: Another environment

- **WHEN** the record says that the further account gave `records` for `production`, and a run of `records --environment staging` is started
- **THEN** the run asks the first account first

#### Scenario: Newer lines that say nothing of an account

- **WHEN** the further account gave `private` to a run, the person then refused a second run of `private`, `private` was used as an added key of the Mac in a third one and was taken away again, a standing address of `private` was let through by a presence, and a fourth run of `private` is started after `vault key lock`
- **THEN** the fourth run asks the further account first

#### Scenario: Two further accounts with one address

- **WHEN** M is connected to one more further account, at another server and with the address `name@home.example` too, the record says that the account of that address gave `private`, and a run of `private` is started
- **THEN** the run asks the one with the lower identifier first

#### Scenario: An account that is no longer connected

- **WHEN** the record says that the further account gave `private`, the Mac holds the connection of the first account alone, and a run of `private` is started
- **THEN** the run asks the first account

#### Scenario: A record that is not read

- **WHEN** the record file holds a line that is no JSON after the line which says that the further account gave `private`, and in another run no record file is there, and a run of `private` is started
- **THEN** the first asks the further account first, and the other the first account

### Requirement: A run asks at the Mac last when the first account is not connected

When the commands are connected to further accounts alone, the run SHALL ask at the Mac for each key that each of these accounts answered with `no-key` and for each key that the first account gave the last time, after the further accounts gave the other keys of the run.

#### Scenario: A key of the first account

- **WHEN** M is connected to the further account alone, a run of `second` is started, the person presses `이유 보내기` on D3 and gives their presence at M, `vault key lock` is run, and another run of `second` is started
- **THEN** the command of the first run is started, and the second run sends no request to a server and asks for a presence

#### Scenario: Keys of both accounts

- **WHEN** M is connected to the further account alone, the record says that the further account gave `private` and that `second` was opened by a presence, and a run of `second --then private` is started
- **THEN** the question for the further account names `private` alone, presence is asked after its answer, and the command is started with both keys

### Requirement: A key that left the file of the Mac is asked for at the further accounts

When the commands are connected to further accounts alone, the first account gave a key the last time, and the file of the vault in use does not hold it at the presence, the run SHALL ask the further accounts for it after the presence. When each of them answers with `no-key`, the run SHALL end and ask for no second presence.

#### Scenario: A key that went to the further account

- **WHEN** M is connected to the further account alone, the record says that `private` was opened by a presence, the file of the vault in use holds it no longer, a run of `private` is started, and the person gives their presence and presses `승인` on D3
- **THEN** the command is started

#### Scenario: A key that nobody has any more

- **WHEN** M is connected to the further account alone, the record says that `gone` was opened by a presence, no vault holds it any longer, a run of `gone` is started, and the person gives their presence and presses `이유 보내기` on D3
- **THEN** the run ends with 1 with the message that names `gone`, and presence was asked once

### Requirement: The end of one connection leaves those of the other accounts

When a server does not recognize the asking device of one account, the run or the asking of a login SHALL take the connection of that account away and no other.

#### Scenario: The end of each connection

- **WHEN** the person ended the asking device of the further account, and a run of `private`, which that account gave the last time, is started, in another run the person ends it while a run of `private` waits, in a third it was ended and the asking of a login is started that asks the further account first, and in a fourth A was ended and a run of `first` is started
- **THEN** in the first three M holds the connection of the first account alone, and in the fourth that of the further account alone; the second run ends with 1, and the asking with `not-connected`

#### Scenario: A key of the first account after the end of its connection

- **WHEN** the record says that `first` was given by a device of the first account, the person ended A, a run of `first` is started, and the person gives their presence
- **THEN** the command is started, and the server got no request of the asking device of the further account

### Requirement: The lines of a run about a further account begin with its address

Each line that this spec has a run write about one account SHALL begin with `<address of the person> 계정: ` when that account is a further one, and be as this spec gives it when it is the first one: that it waits for an approval, that it could not reach the server, that the connection ended, that the approval was refused or ended without an answer, that it may not ask yet, that the answer was not taken, and that the answering vault holds several keys of a name. The line that names keys that no account has alone SHALL not begin with an address.

#### Scenario: Each line that goes on

- **WHEN** runs of `private`, which the further account gave the last time, wait for an approval, find no server and find that their asking device ended
- **THEN** their lines are `name@home.example 계정: private의 승인을 기다립니다. 금고가 열린 기기에서 10분 안에 승인하세요.`, `name@home.example 계정: 승인을 청할 서버에 연결하지 못했습니다. 이 Mac의 인증으로 키를 엽니다.` and `name@home.example 계정: 이 Mac의 명령 연결이 끊겼습니다. 다시 연결하려면 Chrome 확장의 회사 계정 페이지를 여세요.`

#### Scenario: Each line of an end

- **WHEN** runs of `private`, which the further account gave the last time, are refused, get no answer, lose their asking device while they wait, are answered with 429, get bytes that do not open, and get `이유 보내기` from a D3 whose vault holds two keys `private`
- **THEN** each ends with 1, and its last line is `name@home.example 계정: ` and the message that this spec gives for that end

#### Scenario: The first account beside a further one

- **WHEN** a run of `first` waits for an approval of the first account, finds no server, finds that its asking device ended, and is refused
- **THEN** none of its lines holds `계정: `

#### Scenario: A name that no account has

- **WHEN** a run of `absent` gets `이유 보내기` on D2 and on D3
- **THEN** its last line begins with `키를 열지 못했습니다.`

### Requirement: The runs of a Mac take turns whatever account they ask

The lock with which the runs of a Mac ask one after another SHALL be one for all accounts of the Mac. A run SHALL take it anew for each question.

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
