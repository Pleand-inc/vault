## ADDED Requirements

### Requirement: The commands of a Mac have a connection for each account

What this spec says of the connection that the Mac holds and of the key pairs that wait for one SHALL hold for each account of the Mac by itself. `asking-device-status`, `asking-device-keys`, `asking-device-connect`, `asking-device-settings` and `asking-device-forget` SHALL be about the further account whose file has the identifier `furtherVault`, whether or not a file with that identifier is there, and about the first account when the message has no `furtherVault` or null. The first account and a further one are those of the spec `accounts-of-a-vault`. No message SHALL change the connection, the key pairs that wait or the copy of the settings of another account.

#### Scenario: Two connections

- **WHEN** M is connected to the first account and holds a copy of its settings, and the host gets `asking-device-keys` and `asking-device-connect` with the `furtherVault` of the further account, its server, its person and another asking device, and then `asking-device-status` without `furtherVault`, with null and with that of the further account
- **THEN** the first two answers of `asking-device-status` give the server, the person and the asking device of the first account, the third those of the further one, and the files of the connection and of the copy of the first account have the bytes that they had

#### Scenario: The first account is connected again

- **WHEN** M is connected to both accounts and holds a copy of the settings of each, and the host gets `asking-device-keys` and `asking-device-connect` without `furtherVault` and with another asking device
- **THEN** the files of the connection and of the copy of the further account have the bytes that they had

#### Scenario: Keys that wait for two accounts

- **WHEN** the host gets `asking-device-keys` without `furtherVault` and then with it, and then `asking-device-connect` for each of the two accounts with a key of the questions that was wrapped for its own pair
- **THEN** both answers of `asking-device-connect` have `ok` true

#### Scenario: The settings of a further account

- **WHEN** M is connected to both accounts and holds a copy of the settings of the first one, and the host gets `asking-device-settings` with the `furtherVault`, the asking device and a copy of the further account, and in another run with the asking device of the first account beside that `furtherVault`
- **THEN** the first answer has `ok` true and the second is `bad-request`, and each time the copy of the first account has the bytes that it had

#### Scenario: The settings of the first account beside a further one

- **WHEN** M is connected to both accounts and holds a copy of the settings of the further one, and the host gets `asking-device-settings` with the asking device and a copy of the first account, without `furtherVault` and in another run with null
- **THEN** each answer has `ok` true, and the copy of the further account has the bytes that it had

#### Scenario: The end of one connection

- **WHEN** M is connected to both accounts and holds a copy of the settings of each, and the host gets `asking-device-forget` with the `furtherVault` and the asking device of the further account, in another run with the asking device of the further account alone, and in a third with that of the first account alone
- **THEN** M holds the connection and the copy of the first account alone in the first run, those of both in the second, and those of the further account alone in the third

#### Scenario: Three accounts

- **WHEN** M is connected to the first account and to two further ones, and the host gets `asking-device-forget` for one of the further ones
- **THEN** M holds the connections of the two others

#### Scenario: A further file that is not there

- **WHEN** no further file has the identifier `furtherVault`, and the host gets `asking-device-keys`, `asking-device-connect` and `asking-device-status` with it
- **THEN** the answer of `asking-device-status` gives the asking device of that connection

#### Scenario: What is no identifier

- **WHEN** the host gets each of the five messages with the `furtherVault` of no byte, with one of 15 bytes, and with one that is no base64
- **THEN** each answer is `bad-request`, and the folder of the settings file holds the files that it held

### Requirement: The connection of a further account holds the address of its person

For `asking-device-connect` with `furtherVault` the host SHALL keep `account`, the address of the person, with the connection. It SHALL answer `bad-request`, and leave the connection that the Mac held as it was, when `account` is missing or is no text with one `@`, a character before it and one after it, or holds a blank or a control character. For the first account it SHALL keep no `account`.

#### Scenario: An address

- **WHEN** the host gets `asking-device-connect` for the further account with the `account` `name@home.example`, and a run then waits for an approval of that account
- **THEN** the line of the run begins with `name@home.example`

#### Scenario: What is no address

- **WHEN** M is connected to the further account, and the host gets `asking-device-connect` for it with keys that wait and a key of the questions that opens, without `account`, with null, with the number 7, and with each of the texts of no character, `name`, `@home.example`, `name@`, `name@home@example`, `na me@home.example`, and `name@home.example` with a line feed and with an escape character in it
- **THEN** each answer is `bad-request`, and the file of the connection has the bytes that it had

#### Scenario: An address for the first account

- **WHEN** the host gets `asking-device-connect` for the first account with the `account` `name@company.example`
- **THEN** the answer has `ok` true, and the file of the connection does not hold the address

### Requirement: The files of a further connection stand in a folder of their own

`vault` SHALL keep the connection of a further account, the key pairs that wait for it and the copy of its settings under the names that the files of the first account have, each with the mode 0600, in the folder `vault-key-accounts/<the identifier in lower-case hexadecimal>` in the folder of the settings file. Each folder that it makes for them SHALL have the mode 0700. A file in a folder with a name of another form SHALL be no connection.

#### Scenario: The files of a further account

- **WHEN** the host gets `asking-device-keys` for the further account, and in another run M is connected to it and got its settings
- **THEN** each file that `vault` wrote stands in that folder under the name that it has for the first account and has the mode 0600, both folders have the mode 0700, and the folder of the settings file holds no file more

#### Scenario: A folder with another name

- **WHEN** the file of the connection of the further account is copied into the folders `vault-key-accounts/old` and `vault-key-accounts/<the identifier in upper-case hexadecimal of another further account>`, the folder of the further account is taken away, and a run of `first` is started
- **THEN** the run sends no request to a server and asks at the Mac

### Requirement: The page of a further account connects the commands to that account

What this spec says of the page of the account SHALL hold for the page of a further account with the connection of that account: the button, the press, the question before another account, the list and the ends. The page SHALL send each message about the connection with the identifier of its file as `furtherVault`, and `asking-device-connect` also with the address of its person as `account`.

#### Scenario: A press on the page of the further account

- **WHEN** M is connected to the first account, and the person `name@home.example` presses `이 Mac의 명령 연결하기` on the page of the further one
- **THEN** the page asked nothing before it, one `POST /api/asking-devices` went to the server of the further account, signed by its device, the host got `asking-device-connect` with the identifier of the further file as `furtherVault` and `name@home.example` as `account`, the page shows `이 Mac의 명령을 연결했어요` and the Mac with `이 Mac`, and the page of the first account still shows its own

#### Scenario: The first account beside a further connection

- **WHEN** M is connected to the further account alone, and the page of the first account is opened
- **THEN** the page shows the button, no end was sent, and the Mac still holds the connection of the further account

#### Scenario: Each end of the further connection

- **WHEN** M is connected to both accounts, and the person ends the asking device of the further one on its page on M, and in another run on another device before that page is opened on M
- **THEN** each time the host got `asking-device-forget` with the identifier of the further file and none without it, and M holds the connection of the first account alone

#### Scenario: An asking device whose answer was lost

- **WHEN** the server of the further account took `POST /api/asking-devices` of the page and its answer was lost, the person presses the button again, and the page of the further account is opened again while M is connected to the first account too
- **THEN** one end was sent, to the server of the further account and for the asking device of the first press

#### Scenario: A file that went to another account

- **WHEN** M holds the connection of a further file, the file was then connected to the account of another person, and that person presses the button and then `연결하기`
- **THEN** the page asked `이 Mac의 명령을 이 계정에 연결할까요? 지금 연결된 다른 계정에서는 끊겨요` before the host got `asking-device-keys`, and the Mac then holds the connection to the new account for that file
