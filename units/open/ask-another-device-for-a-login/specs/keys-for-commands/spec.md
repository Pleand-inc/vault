# keys-for-commands

## Purpose

States what a key of the vault holds, how a person puts one in, what the extension does with one, how a person enrolls a Mac, when the presence of a person is asked and for how long the keys stay open, what a command that `vault-key run` starts receives, which requests are sent on and how the value of a key is attached to them, and what is refused.

A run asks at the Mac when it needs a presence for its keys, or a code. Every run does so on a Mac that is not connected, which the spec `connection-of-the-commands` describes. On a connected Mac a run asks another device in that place, and at the Mac only where the spec `runs-that-ask-another-device` says so. That spec also says how the process holds the keys that a device gave. The Mac of each scenario is not connected unless the scenario says so.

The keys are open while the window of a presence or of a code goes on. A key that another device gave is an open key too, for its own minutes, and does not make the keys open.

The process may also hold logins that another device gave. The spec `logins-that-ask-another-device` says how, and what a run, `vault-key stand` and `vault-key hold` do with a process that holds one.

## RENAMED Requirements

- FROM: `### Requirement: The process that holds the keys answers six requests alone`
- TO: `### Requirement: The process that holds the keys answers eight requests alone`

## MODIFIED Requirements

### Requirement: Nothing that `vault-key` prints or answers holds a secret

No command of `vault-key` prints the value of a key, the key of the vault, the master password or the recovery key, to its standard output or its standard error. No answer that `vault-key` itself makes, to a command of a run or to a program that speaks to the process which holds the keys, holds one of them. Where the user name and the password of a login that another device gave go is said in the spec `logins-that-ask-another-device`.

#### Scenario: The output of the commands

- **WHEN** a person runs `vault-key enroll` and types the master password, a run of a key is started and ends, and `vault-key lock` is run
- **THEN** the output of the three commands holds no part of 8 characters or more of the master password, of the key of the vault in base64 or in hexadecimal, or of the value of the key

#### Scenario: The output of an enrollment with a recovery key

- **WHEN** a person runs `vault-key enroll` on a vault without a master password with a wrong recovery key, and then with the right one
- **THEN** the output of the two commands holds no part of 8 characters or more of either key, with its hyphens and without them, or of the key of the vault in base64 or in hexadecimal

#### Scenario: The answers that `vault-key` makes

- **WHEN** the command of a run sends one request of each kind that is refused, and a program sends the process which holds the keys each request that it answers and one that it does not know
- **THEN** no answer holds a part of 8 characters or more of the master password, of the key of the vault in base64 or in hexadecimal, or of the value of a key

#### Scenario: The answers on a Mac that a recovery key enrolled

- **WHEN** a person ran `vault-key enroll` on a vault without a master password with its recovery key, the command of a run sends one request of each kind that is refused, and a program sends the process which holds the keys each request that it answers and one that it does not know
- **THEN** no answer holds a part of 8 characters or more of the recovery key, with its hyphens and without them

### Requirement: The process that holds the keys answers eight requests alone

The process that holds the keys open answers a program that speaks to it eight requests: to open the keys, to take the keys that another device gave, to give a run its address and its token, to end that run with a status, to say whether the keys are open and when the window ends, with the end of the asked keys when a code opened them and with the end of each key that a device gave, to take a login that another device gave an asking device for an origin, to give the login that it holds for an origin, and to close. It takes the request to end a run on the connection alone on which it gave the run its address, and answers whether the end was recorded. It takes keys that another device gave only when each is of the form in which an entry of the vault is a key, and its minutes are a whole number within the range of `keyMinutes`, or for an asked key within that of `askedMinutes`; else it refuses the request and holds none of its keys. It takes a login only when the login fits the origin, in the sense of the spec `logins-that-ask-another-device`, and its minutes are a whole number within the range of `loginMinutes`; else it refuses the request and holds nothing of it. For each login that it gives, whichever program asked for it, it writes the line that the same spec describes into the record file before it answers. It answers every other request that it does not know it.

#### Scenario: The three requests

- **WHEN** a program asks the process to open the keys, then for the address and the token of a run of an open key, then to close
- **THEN** the first answer says that the keys are open, the second holds an address and a token, and after the third the process has ended

#### Scenario: The request for the state

- **WHEN** a program asks the process whether the keys are open, once while they are and once after the window ended
- **THEN** the first answer says that they are open and holds the end of the window, the second says that they are closed, and neither made the process ask for presence

#### Scenario: The state of keys that a code opened

- **WHEN** `vault-key hold` opened the keys of a vault that holds an asked key at 09:00, with no `keyMinutes` and no `askedMinutes` in the settings file, and a program asks the process at 09:10 whether the keys are open
- **THEN** the answer holds 17:00 as the end of the window and 09:15 as the end of the asked keys

#### Scenario: The request to end a run

- **WHEN** a program was given the address of a run, and tells the status 7 on the same connection
- **THEN** the answer says that the end was recorded, the line of the end holds 7, and the address of the run accepts no connection after it

#### Scenario: An end that another connection tells

- **WHEN** a program was given the address of a run, and tells the status 7 on another connection
- **THEN** the process answers that it does not know the request, the record file holds no line of an end of that run, and the address of the run still accepts a connection

#### Scenario: An end that cannot be recorded

- **WHEN** a program was given the address of a run, the record file is made one that cannot be written, and the program tells the status 7 on the same connection
- **THEN** the answer says that the end was not recorded

#### Scenario: The request to take keys

- **WHEN** a program hands the process that holds no key open the key `first` as one that a device gave, then asks for the address and the token of a run of `first`, and for the state
- **THEN** the first answer says that the key is open, the second holds an address and a token, the third holds the end of `first`, none of them holds its value, and no presence was asked

#### Scenario: Keys that the process does not take

- **WHEN** a program hands the process `first` with an address that starts with `http://`, with a scheme that is not one of the four, and with 100,000 minutes, an asked key with 481 minutes, and in one request `second`, which fits, with `first` with 0 minutes
- **THEN** each request is refused, and after them neither `first`, nor the asked key, nor `second` is open

#### Scenario: The requests to take and to give a login

- **WHEN** a program on a connected Mac hands the process a login with the address `https://shop.example.com`, which a device gave the asking device of that Mac, for the origin `https://www.shop.example.com` with 15 minutes, then asks for the login of that origin, and then for that of `https://shop.example.com`
- **THEN** the first answer says that the login is held and holds neither its user name nor its password, the second holds both, the third says that no login is held, no presence was asked, and the record file holds one more line, that of the login which was given

#### Scenario: Logins that the process does not take

- **WHEN** a program hands the process, for the origin `https://shop.example.com`, a login with the address `https://bank.example.com`, one that fits with 0 minutes, and one that fits with 481 minutes
- **THEN** each request is refused, and no login is held for that origin

#### Scenario: A request that the process does not know

- **WHEN** a program sends the process a request other than the eight
- **THEN** the process answers that it does not know the request

### Requirement: The record holds no secret, no address of a run and no argument

No line of the record file holds the value of a key, the access key id of a key, the key of the vault, the master password, the token or the address of a run, the token of the settings file, an argument of a command, a path, a header or a body of a request, or the user name or the password of a login.

#### Scenario: What a line leaves out

- **WHEN** a run of a key with the scheme `sigv4` starts a command with the argument `an-argument-of-the-command`, the command sends `PUT /records/a-path-of-the-request` with a header and a body of known texts, the run ends, a run that names `absent` is refused with the same command, and a standing address is served and ended
- **THEN** the record file holds no part of 8 characters or more of the value of a key, of the key of the vault in base64 or in hexadecimal, of the master password, or of the token of the run or of the settings file, and neither the access key id, nor the port of the run, nor any of those texts of the command and of its request

#### Scenario: What the line of a login leaves out

- **WHEN** another device gave a login, and it was given again while the process held it
- **THEN** the record file holds neither its user name nor a part of 8 characters or more of its password
