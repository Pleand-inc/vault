## ADDED Requirements

### Requirement: `vault key list` names the allowed keys

On a connected Mac `vault key list` SHALL print, after the lines of the added keys, one line for each key that an account allows to the Mac, in the order of the names and then of the environments: its name, its environment and the words `금고에서 허용함`. It SHALL name a key that several accounts allow once, and SHALL not name one whose name and environment an added key has. It SHALL pass over a permission whose description does not open, and the permissions of one account that are of the same name and environment.

#### Scenario: Added and allowed keys

- **WHEN** `middle` was added on M with `--only-here`, `records` of `staging`, `records` of `development` and `first` are allowed to it, and `vault key list` is started
- **THEN** it ends with 0 and prints the line of `middle`, then `first`, `records` of `development` and `records` of `staging`, each of the three with `금고에서 허용함`

#### Scenario: Allowed keys alone

- **WHEN** no key was added on M, `first` is allowed to it, and `vault key list` is started
- **THEN** it prints the line of `first` and no other line

#### Scenario: A name that an added key has

- **WHEN** `first` was added on M with `--only-here`, `first` and `first` of `staging` are allowed to it, and `vault key list` is started
- **THEN** it prints the line of the added `first` and that of the allowed `first` of `staging`, and no other line

#### Scenario: Two accounts

- **WHEN** the first account allows `first` and `second`, a further one allows `second` and `private`, and `vault key list` is started
- **THEN** it prints `first`, `private` and `second`, each once

#### Scenario: Permissions of no use

- **WHEN** two permissions of one account are of the name `first`, the description of a third one does not open, `second` is allowed too, and `vault key list` is started
- **THEN** it prints the line of `second` and no other line

#### Scenario: A name that one account alone gives

- **WHEN** two permissions of the first account are of the name `first`, a further account allows `first` once, and `vault key list` is started
- **THEN** it prints the line of `first` once and no other line

### Requirement: A list of the allowed keys reads their names alone

`vault key list` SHALL ask each account for its permissions as a run does, and SHALL send no other request: none for a copy of a key, and none for an offer. It SHALL ask no person, print no value, and change no kept copy.

#### Scenario: The requests of a list

- **WHEN** `first` and `second` are allowed to M by its first account and `private` by a further one, `plain` was added and waits for the vault for ten minutes, a run of `first` ended, `first` is no longer allowed, and `vault key list` is started
- **THEN** each server got one request from it, the `GET` for the permissions, no presence was asked, the output holds no value of a key, and the file of the kept copies is as it was

#### Scenario: A clock that is ahead

- **WHEN** `first` is allowed to M, the clock of M is ten minutes ahead of that of the server, and `vault key list` is started
- **THEN** it prints the line of `first`, and its standard error is empty

#### Scenario: A Mac that is not connected

- **WHEN** `vault key list` is started on a Mac whose commands are connected to no account
- **THEN** no request is sent, and no line names an allowed key

### Requirement: A list names the kept keys while the server is away

When the server of an account is away for the request for the permissions, `vault key list` SHALL name the keys of its kept copies that still serve a run in place of the permissions, and SHALL write one line to its standard error: `서버에 연결하지 못해, 금고에서 허용한 키는 이 Mac에 보관한 것만 보입니다.` The line of a further account SHALL begin as the spec `runs-that-ask-another-device` says of each line about one account. The command SHALL end with 0.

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
- **THEN** each of them ends with 0 and prints the line of `plain` and no other line, the standard error of the first is `이 Mac의 명령 연결이 끊겼습니다. 다시 연결하려면 Chrome 확장의 회사 계정 페이지를 여세요.`, and that of the second is empty

#### Scenario: A further account that the person ended

- **WHEN** the first account allows `first`, the person ends the connection of a further account on another device, and `vault key list` is started
- **THEN** it prints the line of `first`, and its standard error begins with the address of the person of the further account and ` 계정: `

#### Scenario: A server that does not know the request

- **WHEN** `plain` was added on M with `--only-here`, and the server answers the request of `vault key list` with 404, and in another run with 200 and a text that is no JSON
- **THEN** each time it ends with 0 and prints the line of `plain` alone, and its standard error is empty

#### Scenario: A locked screen

- **WHEN** `plain` was added on M with `--only-here`, M is connected to two accounts, its screen is locked, and `vault key list` is started
- **THEN** it ends with 0, prints the line of `plain` and no other line, and its standard error holds the sentence of the locked screen once
