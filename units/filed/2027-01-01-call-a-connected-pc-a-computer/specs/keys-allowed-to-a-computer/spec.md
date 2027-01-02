## MODIFIED Requirements

### Requirement: A run says that it uses a kept copy

When a run uses kept copies of an account, it SHALL write one line to its standard error before its command is started: `서버에 연결하지 못해 이 컴퓨터에 보관한 키를 씁니다: <the labels of the keys, in the order of the run>`. The line of a further account SHALL begin as the spec `runs-that-ask-another-device` says of each line about one account. The line of the record SHALL be that of a run of an allowed key.

#### Scenario: A kept key of the first account

- **WHEN** a run of `first` ended, and the server gives no answer to the next one
- **THEN** the standard error of that run holds `서버에 연결하지 못해 이 컴퓨터에 보관한 키를 씁니다: first` and no other line, and its line of the record holds `open` and `allowed` for `first`

#### Scenario: Two kept keys

- **WHEN** a run of `first --then second`, which are both allowed to A, ended, the server gives no answer to a run of `second --then first`
- **THEN** the standard error of that run holds `서버에 연결하지 못해 이 컴퓨터에 보관한 키를 씁니다: second, first` and no other line

#### Scenario: A kept key of a further account

- **WHEN** a run of `private`, which a further account alone allows, ended, and the server of that account gives no answer to the next one
- **THEN** the line begins with the address of the person of that account and ` 계정: `

#### Scenario: A server that answers

- **WHEN** two runs of `first` are started one after the other while the server answers
- **THEN** the standard error of neither holds that line

### Requirement: A run gives an allowed key of the scheme `variable` to its command as the value of one variable

When `vault key run <name> <variable> -- <command>` names no added key, the run SHALL look for the key among the permissions of the accounts to which the commands are connected, as a run with two variables does, and use a kept copy as that run does. When it finds an allowed key of the scheme `variable`, it SHALL start the command with the value in that variable, as the spec `keys-that-a-program-adds` says of an added key of that scheme, and ask nobody. It SHALL give the value to no other place than that variable. A run that names an added key SHALL not look, and neither SHALL a run on a computer whose commands are not connected.

In the scenarios `database` is a key of the scheme `variable` in the vault of the first account with the value `the-address`, and is allowed to A.

#### Scenario: An allowed key

- **WHEN** `vault key run database DATABASE_URL -- <command>` is started on M with a command that ends with 7
- **THEN** the command sees `the-address` as `DATABASE_URL`, no approval was added, no presence was asked, the command got no further variable, the command sees the other variables of the run as they are, the run ends with 7, and neither its output, its record nor a file of the folders of `vault` holds `the-address`

#### Scenario: An added key with the name of an allowed one

- **WHEN** `database` is an added key of M too, with the scheme `variable` and another value, and the run is started
- **THEN** the command sees the value of the added key, and no request went to the server

#### Scenario: An added key that the run refuses

- **WHEN** `database` is an added key of M too, which has ended, in another run does not open because a field of it was changed in the file, and in another has the scheme `bearer`
- **THEN** each run ends as it does without the allowed key, starts no command, and sends no request to the server

#### Scenario: The environment of the run

- **WHEN** `database` is allowed to A for `production` and for `staging` with different values, and the run is started with `--environment staging`
- **THEN** the command sees the value of `staging`

#### Scenario: A key that a further account alone allows

- **WHEN** M is connected to a further account too, which alone allows `mailbox` of the scheme `variable`, and a run of `mailbox` with one variable is started
- **THEN** the command sees the value of the further account

#### Scenario: A key that two accounts allow

- **WHEN** M is connected to a further account too, which also allows `database` with another value, and the run is started
- **THEN** the command sees `the-address`

#### Scenario: A kept copy

- **WHEN** a run of `database` ended, and the server gives no answer to the next one
- **THEN** the command sees `the-address`, and the standard error of the run holds `서버에 연결하지 못해 이 컴퓨터에 보관한 키를 씁니다: database` and no other line

#### Scenario: A copy that is kept and cannot be fetched

- **WHEN** a run of `database` ended, and the server answers the next one with the permissions and the request for the copy with 503
- **THEN** the command sees `the-address`

#### Scenario: A kept copy of a day before

- **WHEN** a run of `database` ended, and the server gives no answer to the one that is started 24 hours later
- **THEN** it ends with 1 and starts no command

#### Scenario: A Mac that is not connected

- **WHEN** the run is started on a Mac whose commands are not connected and that holds no added key
- **THEN** it ends with 2 and starts no command, and no request went to a server

### Requirement: A run with one variable takes the connection away that its account ended

When the server of an account answers the look of a run with one variable that it does not know the asking device, the run SHALL take the connection of that account away, as a run with two variables does, and go on as when that account allows no key. It SHALL write to its standard error `이 컴퓨터의 명령 연결이 끊겼습니다. 다시 연결하려면 Chrome 확장의 회사 계정 페이지를 여세요.`, whether or not M holds the connection of another account, because this run does not ask at the Mac. The line of a further account SHALL begin as the spec `runs-that-ask-another-device` says of each line about one account.

#### Scenario: A connection that the account ended

- **WHEN** a person ended the connection of M on another device, and the run of `database` is started
- **THEN** its standard error holds that line and no other before the message of its end, it ends with 2 and starts no command, no presence was asked, and M is not connected after it

#### Scenario: A further account that is still connected

- **WHEN** a person ended the connection of the first account on another device, M is connected to a further account too, which allows `mailbox` of the scheme `variable`, and a run of `mailbox` with one variable is started
- **THEN** its standard error holds that line, and the command sees the value of the further account

### Requirement: A list names the kept keys while the server is away

When the server of an account is away for the request for the permissions, `vault key list` SHALL name the keys of its kept copies that still serve a run in place of the permissions, and SHALL write one line to its standard error: `서버에 연결하지 못해, 금고에서 허용한 키는 이 컴퓨터에 보관한 것만 보입니다.` The line of a further account SHALL begin as the spec `runs-that-ask-another-device` says of each line about one account. The command SHALL end with 0.

#### Scenario: A kept key

- **WHEN** `first` and `second` are allowed to M, a run of `first` ended, and 23 hours later `vault key list` is started while the server gives no answer, and again while it answers with 503
- **THEN** each time it ends with 0, prints the line of `first` and no other line, and its standard error holds that sentence alone

#### Scenario: A kept key of a day

- **WHEN** a run of `first` ended, and 24 hours later `vault key list` is started while the server gives no answer
- **THEN** it prints that the Mac has no added key, and its standard error holds that sentence

#### Scenario: A further account that is away

- **WHEN** the first account allows `first`, the server of a further account gives no answer, and `vault key list` is started
- **THEN** it prints the line of `first`, and the line of its standard error begins with the address of the person of the further account and ` 계정: `

### Requirement: A list says why it does not name the allowed keys

When an account answers that it does not know the Mac, `vault key list` SHALL take the connection of that account away as a run does, and SHALL write the line of an ended connection without the announcement of a presence, which for a further account begins as the spec `runs-that-ask-another-device` says. While the screen is locked, it SHALL write `화면이 잠겨 있어 금고에서 허용한 키를 확인하지 못했습니다.` once to its standard error. An answer that gives no permissions, and is neither of the two nor that of a server that is away, SHALL add nothing to the list and to the standard error. Each time the command SHALL name the added keys and end with 0.

#### Scenario: A connection that the person ended

- **WHEN** `plain` was added on M with `--only-here`, `first` is allowed to it, the person ends the connection on another device, and `vault key list` is started twice
- **THEN** each of them ends with 0 and prints the line of `plain` and no other line, the standard error of the first is `이 컴퓨터의 명령 연결이 끊겼습니다. 다시 연결하려면 Chrome 확장의 회사 계정 페이지를 여세요.`, and that of the second is empty

#### Scenario: A further account that the person ended

- **WHEN** the first account allows `first`, the person ends the connection of a further account on another device, and `vault key list` is started
- **THEN** it prints the line of `first`, and its standard error begins with the address of the person of the further account and ` 계정: `

#### Scenario: A server that does not know the request

- **WHEN** `plain` was added on M with `--only-here`, and the server answers the request of `vault key list` with 404, and in another run with 200 and a text that is no JSON
- **THEN** each time it ends with 0 and prints the line of `plain` alone, and its standard error is empty

#### Scenario: A locked screen

- **WHEN** `plain` was added on M with `--only-here`, M is connected to two accounts, its screen is locked, and `vault key list` is started
- **THEN** it ends with 0, prints the line of `plain` and no other line, and its standard error holds the sentence of the locked screen once
