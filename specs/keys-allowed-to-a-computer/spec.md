# keys-allowed-to-a-computer

## Purpose

States how `vault key run` finds and uses a key that a person allowed to a connected Mac, without asking anyone: when it looks, which copy it takes, what bytes a copy has, and how long it uses it.

A connected Mac, its asking device, the connection of the commands and the key of the questions are those of the spec `connection-of-the-commands`. An account, the first one and a further one are those of the spec `runs-that-ask-another-device`, and so is the asking of a device. An added key is one of the spec `keys-that-a-program-adds`. A key, an open key, an asked key, a presence, the process that holds the keys and the record file are those of the spec `keys-for-commands`. The server is the one that `docs/requests-of-the-server.md` describes.

A permission lets one asking device use one key of its account. The server holds for it an `id`, the `entry` and its `version`, and two texts that it cannot open: the `description` and the `sealedKey`, which is the copy of the key. An allowed key is the key of a permission whose copy a run takes as this spec says.

In the scenarios M is a connected Mac and A its asking device. `first` and `second`, which have one address and one scheme, are in the vault of its account, `first` is allowed to A, and no process holds the keys of M open. M has no added key. All of this holds unless a scenario says otherwise.

## Requirements

### Requirement: A run uses an allowed key without a person

When a key that `vault key run` names on a connected Mac is no added key and cannot be used without a person, the run SHALL look for it among the permissions of the accounts to which the commands are connected, before it adds an approval or asks for a presence. It SHALL use an allowed key without an approval, a presence or a code, and ask as before for each key that it did not find. A run SHALL look once, at its start, and a run whose keys can all be used without a person SHALL not look.

#### Scenario: No key is open

- **WHEN** a run of `first` is started on M, and its command sends a request
- **THEN** the service receives it with the value of the copy, no approval was added, and no presence was asked

#### Scenario: One of two keys is allowed

- **WHEN** a run of `first --then second` is started, and the person presses `승인`
- **THEN** one approval was added, whose question names `second` alone, and the command is started with both keys

#### Scenario: A key that is open

- **WHEN** a device gave `first` for its minutes, and another run of `first` is started
- **THEN** the second run sends no request to the server, and its command is started

#### Scenario: An added key with the name of an allowed one

- **WHEN** `first` is an added key of M too, with another value, and a run of `first` sends a request
- **THEN** the service receives the value of the added key, and no request went to the server

#### Scenario: Two runs at one time

- **WHEN** a run of `second` waits for its approval, and a run of `first` is started
- **THEN** the command of the run of `first` is started while the other waits

#### Scenario: A permission that comes while a run waits

- **WHEN** a run of `second` waits for its approval, the person allows `second` to A, and another run of `second` is started
- **THEN** the approval of the first run still waits, and the command of the other run is started

#### Scenario: A run that would ask at the Mac first

- **WHEN** M is connected to a further account alone, which allows `private` to it, the record says that the Mac itself gave `private` the last time, and a run of `private` is started
- **THEN** the command is started, and no presence was asked

### Requirement: A run that would be refused does not look

A run that the spec `runs-that-ask-another-device` ends before its first approval, for the settings file, for its names, for its open keys or for the record file, SHALL end so before it looks for an allowed key. The length of a question SHALL be judged without the allowed keys.

#### Scenario: A fault of a run of an allowed key

- **WHEN** a run of `first` is started with `keyMinutes: 0`, in another run with `askedMinutes: 0`, in another one names `first --then first`, in another one names `first` beside two open keys of different addresses, and in another the record file cannot be written
- **THEN** each ends with 1 with the message and the word that the same run of a key that is not allowed has, and no request went to the server

#### Scenario: More allowed keys than one question holds

- **WHEN** a run names 60 keys with names of 64 letters, and each is allowed to A
- **THEN** the command is started, and no approval was added

### Requirement: A run looks in one account after another

The run SHALL look in the first account, and then in the further ones in the order of their identifiers in hexadecimal. It SHALL look in the next account only for the keys that it did not find in those before, and in none when it found each.

#### Scenario: A name that is allowed in both accounts

- **WHEN** M is connected to a further account too, which allows another key `first` to it, and a run of `first` sends a request
- **THEN** the service receives the value of the first account, and the server of the further account got no request

#### Scenario: A key that the further account alone allows

- **WHEN** M is connected to a further account too, which allows `private` and another key `first` to it, and a run of `first --then private` is started
- **THEN** the command is started with both keys, no approval was added in either account, and the further account was asked for the copy of `private` alone

#### Scenario: Two further accounts

- **WHEN** M is connected to two further accounts too, which both allow `private` to it with different values, and a run of `private` sends a request
- **THEN** the service receives the value of the account with the lower identifier

### Requirement: A run takes a copy only when it is the key that it names

The run SHALL read the permissions of an asking device with `GET /api/asking-devices/<id>/allowed-keys` and the copy of one with `GET /api/asking-devices/<id>/allowed-keys/<key>`. It SHALL take a copy when all of this holds, and go on as when the key is not allowed when any of it does not:

- The description opens, and holds the name of the key and the environment of the run, or no environment when the run gives none.
- No other description of the account that opens holds the same name and environment.
- The copy opens under the `id`, the `entry` and the `version` of the permission, as the server answers with the copy.
- The copy is a key of the form that the spec `keys-for-commands` takes, or a key of the scheme `variable`, is no asked key, and has the name and the environment of the description.

A copy is a key of the scheme `variable` when its `kind` is `key`, its `scheme` is `variable`, its `url` is empty, its `username` is null or empty, and its value is one that the spec `keys-that-a-program-adds` lets a program add with that scheme: 1 to 8192 bytes without a NUL.

The copy of an earlier version that the server sends with that version SHALL count as the key: a run cannot tell it from a permission that was not sealed again.

#### Scenario: Another environment

- **WHEN** `records` of `production` is allowed to A, and runs of `records --environment production`, of `records --environment staging` and of `records` are started
- **THEN** the first starts its command, and each of the two others adds an approval

#### Scenario: A permission of another key

- **WHEN** `other` alone is allowed to A, and a run of `first` is started
- **THEN** it adds an approval, sent `GET /api/asking-devices/<id>/allowed-keys` with the identifier of A, and asked for no copy

#### Scenario: Two permissions of one name

- **WHEN** two entries named `first` without an environment are allowed to A, and a run of `first` is started
- **THEN** it adds an approval, and read neither copy

#### Scenario: A copy that is not the key of its description

- **WHEN** the copy of the permission holds a key with another name, with another environment, an asked key, an entry that is no key, and a text that is no JSON, each in a run of its own of `first`
- **THEN** each run adds an approval

#### Scenario: A copy of the scheme `variable`

- **WHEN** the copy of the permission of `database` holds a key of the scheme `variable` with `username` as null, and in another run as the empty text, each in a run of `database` with one variable
- **THEN** each command sees the value

#### Scenario: A copy of the scheme `variable` that is no key

- **WHEN** the copy of the permission of `database` holds a key of the scheme `variable` with an address, with a user name, with `kind: login`, with the level `asked`, with an empty value, with one of 8193 bytes and with one that holds a NUL, each in a run of its own of `database` with one variable
- **THEN** each run ends with 2 and starts no command

#### Scenario: A copy or a description that was exchanged

- **WHEN** the server answers with the sealed bytes of another permission, with those of an earlier version of the entry under the version of today, with the description of another permission, and with a copy and a description of which one byte was changed, each in a run of its own of `first`
- **THEN** each run adds an approval

#### Scenario: A copy of an earlier version that is sent with its version

- **WHEN** the entry of `first` has a later version than its permission, and the server answers with the copy and the version of the permission
- **THEN** the run of `first` starts its command, and no approval was added

#### Scenario: A copy that was replaced between the two requests

- **WHEN** the permission gets the copy of the next version after the server answered the request of a run for the permissions, and that run sends a request
- **THEN** the service receives the new value, and no approval was added

### Requirement: The copy and the description are sealed for the asking device

`description` SHALL be the byte 1, an IV of 12 bytes, and the output of AES-256-GCM under the key of the questions, with the UTF-8 bytes of six lines joined by a line feed as the associated data: `pleand-vault/allowed-key/description/v1`, the person, the asking device, the `id`, the `entry` and the `version` of the permission. Its plaintext SHALL be a JSON object with `name` and `environment`, which is null for a key without one.

`sealedKey` SHALL have the layout of the answer to an approval: the byte 1, a public key of one use in 65 bytes, an IV of 12 bytes, and the output of AES-256-GCM without associated data. Its key SHALL be that of HKDF-SHA-256 over what the key of one use and the encryption key of the asking device agree on, with the key of the questions as the salt and the UTF-8 bytes of four lines joined by a line feed as the name: `pleand-vault/allowed-key/v1`, the `id`, the `entry` and the `version`. Its plaintext SHALL be a JSON object with the fields that a key has in the answer to an approval, of which a run SHALL pass over `opensFor`.

#### Scenario: A copy that was sealed outside the program

- **WHEN** a computation outside `vault` seals a copy and a description so, and a run of that key sends a request
- **THEN** the service receives the value that was sealed

#### Scenario: A copy with a time

- **WHEN** a copy holds an `opensFor` of 1 minute, and the command of a run of it sends a request 2 minutes after its start
- **THEN** the request is sent on

### Requirement: Each run reads the permission anew

A run SHALL look at its server whether or not the Mac keeps a copy. It SHALL write no copy, no description and no value of an allowed key to a file in clear, SHALL leave none in a process after its end, and SHALL give it to no other run but as a kept copy. Once it took a copy, it SHALL use it until its command ends, also when the permission ended or the entry changed meanwhile. A run that also names a key of the vault SHALL end as the spec `keys-for-commands` says of that key.

#### Scenario: The end of a permission

- **WHEN** the command of a run of `first` goes on, the person ends the permission, that command sends a request, and another run of `first` is started
- **THEN** the request is sent on, and the second run adds an approval

#### Scenario: A new version of the entry

- **WHEN** the command of a run of `first` goes on, the permission gets a copy of the next version of the entry with another value, that command sends a request, and another run of `first` sends one
- **THEN** the service receives the earlier value from the first run, and the new one from the other

#### Scenario: A run after another one

- **WHEN** a run of `first` ended, and the person ends its permission before a second run of `first`
- **THEN** the second run adds an approval

#### Scenario: A command that goes on for a day

- **WHEN** the command of a run of `first` sends a request 25 hours after its start
- **THEN** the request is sent on

#### Scenario: The files of the Mac

- **WHEN** the command of a run of `first` goes on, and when it ended
- **THEN** each time no file of the folders of `vault` holds the value, the copy or the description of `first`

#### Scenario: A run that also names a key of the vault

- **WHEN** a run of the allowed key `first` and of `second`, which a device gave for its minutes, goes on, and `vault key lock` is run
- **THEN** the run is ended as a run of `second` alone is

### Requirement: A run that needs no open key serves itself

When each key of a run is an allowed or an added key, the run SHALL hand none of them to the process that holds the keys, and the end of that process SHALL not end the run.

#### Scenario: A lock

- **WHEN** a process holds `second` open, the command of a run of `first --then fresh`, of which `fresh` is an added key, goes on, `vault key lock` is run, and the command sends a request
- **THEN** the request is sent on

#### Scenario: The state of the keys

- **WHEN** the command of a run of `first` goes on, and `vault key state` is run
- **THEN** it ends with 3, and its output does not hold `first`

### Requirement: A look that gives nothing changes nothing

When a request of the look gets no answer, or an answer that is not of its form, and no kept copy serves, the run SHALL go on as when the keys that it looked for with that request are not allowed. It SHALL write nothing of it.

#### Scenario: Answers of no use

- **WHEN** the server answers the request for the permissions with 404, as a server that does not know it does, with 503, with a text that is no JSON, with a redirect to another address, and answers the request for the copy with 404, with a text that is no JSON and with a redirect to another address, and answers that request not at all, each in a run of its own of `first`
- **THEN** each run adds an approval, its standard error holds the line of a run that waits for an approval and no other, and the other address got no request

#### Scenario: One copy of two that gives nothing

- **WHEN** `first` and `second` are allowed to A, and the server answers the request of a run of `first --then second` for the copy of `second` with 404
- **THEN** the run adds an approval of `second` alone

#### Scenario: A server that cannot be reached

- **WHEN** a run of `first` is started on M without a network
- **THEN** the run writes the line of a run that cannot reach its server once, and asks for a presence

### Requirement: A standing address and a login use no allowed key

`vault key stand` and the asking of a login SHALL not look for an allowed key.

#### Scenario: A standing address

- **WHEN** `vault key stand first` is started on M
- **THEN** presence was asked before the address began to serve, and no request went to the server

#### Scenario: A login

- **WHEN** the extension asks M for a login of a further device
- **THEN** the first request to the server is the `POST /api/approvals` of that login

### Requirement: The Mac keeps the copy of each allowed key that a run took

When the server answered the request of a run for the permissions of an account with their list, the run SHALL keep, for that account, each copy that it took, with the permission that the server gave with it and the time of the Mac at that look. It SHALL do so before it judges whether a kept copy serves. Of the copies that the Mac kept before, it SHALL keep on, with the time of that look, each one whose `id`, `entry` and `version` stand in the list and whose name and environment no other description of the list holds, and take away each other one. It SHALL also take away the one of a permission for which the server answered the request for the copy with something else than a copy that the run takes, when the server is not away for that request. A look that the server did not answer SHALL leave the time of each kept copy as it is. The run SHALL keep no value of a key outside its kept copies, and a run whose kept copies cannot be written SHALL end with the message of that fault before its command is started.

#### Scenario: The end of a permission

- **WHEN** a run of `first` ended, the person ends its permission, a run of `second`, which is allowed to A, ended too, and the server gives no answer to a run of `first`
- **THEN** that run asks for a presence

#### Scenario: A list without the entry that was kept

- **WHEN** a run of `first` ended, the server gives the permission of the same `id` and version for another entry, a run of `second`, which is allowed to A, ended too, and the server gives no answer to a run of `first`
- **THEN** that run asks for a presence

#### Scenario: An entry that was sealed again

- **WHEN** a run of `first` ended, its permission gets the copy of the next version of the entry, a run of `second`, which is allowed to A, ended too, and the server gives no answer to a run of `first`
- **THEN** that run asks for a presence

#### Scenario: A second permission of the name

- **WHEN** a run of `first` ended, another entry named `first` without an environment is allowed to A, a run of `second`, which is allowed to A, ended too, and the server gives no answer to a run of `first`
- **THEN** that run asks for a presence

#### Scenario: A second permission of another environment

- **WHEN** a run of `records` of `production` ended, `records` without an environment is allowed to A too, a run of that one ended, and the server gives no answer to a run of `records` of `production`
- **THEN** the command of that run is started, and no presence was asked

#### Scenario: A copy that the server no longer gives

- **WHEN** a run of `first` ended, the server answers the next run of `first` with the list that holds the permission and the request for its copy with 404, the person refuses the approval of that run, and the server gives no answer to a third run of `first`
- **THEN** the third run asks for a presence

#### Scenario: A copy that could not be fetched once

- **WHEN** a run of `first` ended, the server answers the request of the next one for the copy with 503, and gives no answer to a third run of `first`
- **THEN** the command of the third run is started, and no presence was asked

#### Scenario: A list that is asked for a key without a permission

- **WHEN** a run of `first` ended, 20 hours later a run of `third`, which is not allowed to A, asks for an approval, and 20 hours after it the server gives no answer to a run of `first`
- **THEN** the command of that run is started, and no presence was asked

#### Scenario: Two accounts that keep their copies

- **WHEN** a run of `private`, which a further account alone allows, ended
- **THEN** the folder of that account holds a file of kept copies, and that of the first account holds none

#### Scenario: The files of the Mac after a run

- **WHEN** a run of `first` ended
- **THEN** no file of the folders of `vault` holds the value of `first`

#### Scenario: Kept copies that cannot be written

- **WHEN** the server answers the requests of a run of `first`, and the file of the kept copies cannot be written
- **THEN** the run ends with the message of that fault, and its command is not started

### Requirement: A run uses a kept copy while the server is away

The server is away for a request of the look when it gives no answer to it, or one that breaks off, or answers it with 429 or with 500 or above. When the server is away for the request for the permissions, the run SHALL look for its keys among the kept copies of that account, as it does among the permissions that a server answers. When it is away for the request for a copy, the run SHALL use the kept copy of that permission with the same `id`, `entry` and `version`. Any other answer SHALL give no kept copy.

#### Scenario: A server that gives no answer

- **WHEN** a run of `first` ended, and 23 hours and 59 minutes later the server gives no answer to a run of `first`, whose command sends a request
- **THEN** the service receives it with the value of the copy, and no presence was asked

#### Scenario: An answer that breaks off

- **WHEN** a run of `first` ended, and the connection ends in the middle of the answer of the server to the request of the next one for the permissions
- **THEN** the command of that run is started, and no approval was added

#### Scenario: A server that answers with a fault

- **WHEN** a run of `first` ended, and the server answers the requests of the look of a next one with 429, in another run with 500 and in another with 503
- **THEN** the command of each is started, and no approval was added

#### Scenario: A copy that cannot be fetched

- **WHEN** a run of `first` ended, and the server answers the request of the next run of `first` for the permissions, and the one for the copy with 503, in another run with 429, and in another one not at all
- **THEN** the command of each is started, and no approval was added

#### Scenario: The copy of a new version that cannot be fetched

- **WHEN** a run of `first` ended, its permission gets the copy of the next version of the entry, and the server answers the request of the next run of `first` for the permissions, and the one for the copy with 503
- **THEN** that run adds an approval

#### Scenario: A list that names another entry

- **WHEN** a run of `first` ended, the server lists the permission of `first` with another `id`, in another run with another entry, each of the same version, and answers the request for the copy with 503
- **THEN** each of these runs adds an approval

#### Scenario: A server that does not know the request

- **WHEN** a run of `first` ended, and the server answers the request of the next run of `first` for the permissions with 404, in another run with 200 and a text that is no JSON, and in another with a redirect to another address
- **THEN** each of them adds an approval

#### Scenario: A request for a copy that is answered otherwise

- **WHEN** a run of `first` ended, and the server answers the request of the next one for the permissions, and the one for the copy with 404, in another run with a text that is no JSON
- **THEN** each of them adds an approval

#### Scenario: A kept key of an environment

- **WHEN** a run of `records` of `production` ended, and the server gives no answer to a run of `records` of `staging`
- **THEN** that run asks for a presence

#### Scenario: A name that two accounts keep

- **WHEN** the first account and a further one each allow a key named `first` and a copy of each is kept, and both servers give no answer to a run of `first`
- **THEN** the command of that run is started with the key of the first account, and no presence was asked

#### Scenario: One kept key of two

- **WHEN** a run of `first` ended, `second` is allowed to A and no run took it, and the server gives no answer to a run of `first --then second`
- **THEN** that run asks for a presence, and before its command is started its standard error holds the line about the kept `first`

#### Scenario: Two accounts

- **WHEN** M is connected to a further account too, runs of `first` and of `private`, which the further account alone allows, ended, and both servers give no answer to a run of `first --then private`
- **THEN** the command of that run is started with both keys, and no presence was asked

### Requirement: A kept copy serves for less than a day

A run SHALL use a kept copy only when its time lies less than 24 hours before the time of the Mac and not after it. A kept copy that a run started with SHALL serve until the command of that run ends.

#### Scenario: A kept copy of a day

- **WHEN** a run of `first` ended, and 24 hours later the server gives no answer to a run of `first`
- **THEN** that run asks for a presence

#### Scenario: A copy that was used while the server was away

- **WHEN** a run of `first` ended, 20 hours later a run of `first` uses the kept copy, and 20 hours after it the server gives no answer to a run of `first`
- **THEN** the last run asks for a presence

#### Scenario: A copy of an earlier day that the server confirms

- **WHEN** a run of `first` ended, and 30 hours later the server answers the request of a run of `first` for the permissions, and the one for the copy with 503
- **THEN** the command of that run is started, and no approval was added

#### Scenario: A clock that was set back

- **WHEN** a run of `first` ended, the clock of M is set back by an hour, and the server gives no answer to a run of `first`
- **THEN** that run asks for a presence

#### Scenario: A command that goes on while the day ends

- **WHEN** a run of `first` ended, the server gives no answer to the next one, and its command sends a request 25 hours after its start
- **THEN** the request is sent on

### Requirement: A run says that it uses a kept copy

When a run uses kept copies of an account, it SHALL write one line to its standard error before its command is started: `서버에 연결하지 못해 이 Mac에 보관한 키를 씁니다: <the labels of the keys, in the order of the run>`. The line of a further account SHALL begin as the spec `runs-that-ask-another-device` says of each line about one account. The line of the record SHALL be that of a run of an allowed key.

#### Scenario: A kept key of the first account

- **WHEN** a run of `first` ended, and the server gives no answer to the next one
- **THEN** the standard error of that run holds `서버에 연결하지 못해 이 Mac에 보관한 키를 씁니다: first` and no other line, and its line of the record holds `open` and `allowed` for `first`

#### Scenario: Two kept keys

- **WHEN** a run of `first --then second`, which are both allowed to A, ended, the server gives no answer to a run of `second --then first`
- **THEN** the standard error of that run holds `서버에 연결하지 못해 이 Mac에 보관한 키를 씁니다: second, first` and no other line

#### Scenario: A kept key of a further account

- **WHEN** a run of `private`, which a further account alone allows, ended, and the server of that account gives no answer to the next one
- **THEN** the line begins with the address of the person of that account and ` 계정: `

#### Scenario: A server that answers

- **WHEN** two runs of `first` are started one after the other while the server answers
- **THEN** the standard error of neither holds that line

### Requirement: The kept copies are sealed

The kept copies of an account SHALL stand in one file of the folder of its connection, sealed under the key of the questions and bound to the person and the asking device. A file that does not open, or that is not of its form, SHALL count as one without a copy.

#### Scenario: A file that was changed

- **WHEN** a run of `first` ended, one byte of the file is changed, in another run the file is replaced by a text that is no JSON, in another one by the file of another asking device, and each time the server gives no answer to a run of `first`, or answers it
- **THEN** each run without an answer asks for a presence, and the command of each other one is started and its copy is kept

#### Scenario: A file in the folder of its connection

- **WHEN** a run of `first` ended
- **THEN** the folder of the connection of that account holds the file, and the file holds neither the name `first` nor the copy that the server gave in clear

#### Scenario: The file of another person

- **WHEN** the file was sealed under the same key of the questions for another person, and the server gives no answer to a run of `first`
- **THEN** that run asks for a presence

#### Scenario: Two runs at one time

- **WHEN** a run of `first` and a run of `second`, which are both allowed to A, look at the same time, both ended, and the server gives no answer to a run of `first --then second`
- **THEN** the command of that run is started

### Requirement: The kept copies end with the connection

When the connection of the commands to an account is taken away or replaced, the file of its kept copies SHALL be taken away with it, and the files of the other accounts SHALL stay. A run that began before the connection ended SHALL keep no copy after it.

#### Scenario: The end of the connection

- **WHEN** a run of `first` and a run of `private`, which a further account allows, ended, and the connection to the first account ends, by the extension, and in another Mac because the server does not recognize A
- **THEN** each time the folder of the first account holds no kept copy, and that of the further account holds its own

#### Scenario: A connection that ends during a look

- **WHEN** the extension ends the connection while the server answers the request of a run of `first` for the copy
- **THEN** the command of that run is started, and after it the folder of that account holds no kept copy

#### Scenario: A new connection

- **WHEN** a run of `first` ended, the commands of M are connected anew to the same account, and the server gives no answer to a run of `first`
- **THEN** that run asks for a presence, and the folder of that account holds no kept copy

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
- **THEN** the command sees `the-address`, and the standard error of the run holds `서버에 연결하지 못해 이 Mac에 보관한 키를 씁니다: database` and no other line

#### Scenario: A copy that is kept and cannot be fetched

- **WHEN** a run of `database` ended, and the server answers the next one with the permissions and the request for the copy with 503
- **THEN** the command sees `the-address`

#### Scenario: A kept copy of a day before

- **WHEN** a run of `database` ended, and the server gives no answer to the one that is started 24 hours later
- **THEN** it ends with 1 and starts no command

#### Scenario: A Mac that is not connected

- **WHEN** the run is started on a Mac whose commands are not connected and that holds no added key
- **THEN** it ends with 2 and starts no command, and no request went to a server

### Requirement: A run refuses an allowed key whose scheme does not fit its form

A run SHALL end with 2, start no command and ask nobody when it gives one variable and the allowed key of its name has another scheme than `variable`, when it gives two variables and names an allowed key of the scheme `variable`, and when it gives one variable with `--then` and the first name is an allowed key. The message SHALL name the scheme of the key and give the form that fits. The line of the record SHALL hold `form-not-of-the-scheme`.

#### Scenario: The forms that do not fit

- **WHEN** `database` of the scheme `variable` and `first` of `bearer` are allowed to A, and the runs `vault key run first VALUE -- <command>`, `vault key run database ADDRESS TOKEN -- <command>`, `vault key run second --then database ADDRESS TOKEN -- <command>` and `vault key run database --then first VALUE -- <command>` are started
- **THEN** each ends with 2, names the scheme of its key and the form that fits it, and starts no command, no approval was added, no presence was asked, and each line of the record holds `form-not-of-the-scheme`

### Requirement: A run with one variable says when it could not learn whether its key is allowed

When a run with one variable finds no key, and the server of an account was away for a request of its look and no kept copy served in its place, the run SHALL end with 1, start no command and ask nobody. Its message SHALL say that the server could not be reached, and SHALL not say that the key is not allowed. The line of the record SHALL hold `server-not-reached`. When another account gives the key, the run SHALL say nothing of the server that was away, as a run with two variables does.

#### Scenario: A server that gives no answer

- **WHEN** no run took `database` before, and the server gives no answer to a run of it with one variable, in another run answers the request for the permissions with 503, and in another the request for the copy
- **THEN** each ends with 1 and starts no command, no approval was added, no presence was asked, its message says `서버에 연결하지 못해` and not that the key is neither an added nor an allowed one, and its line holds `server-not-reached`

#### Scenario: A further account that answers

- **WHEN** M is connected to a further account too, which allows `mailbox` of the scheme `variable`, the server of the first account gives no answer, and a run of `mailbox` with one variable is started
- **THEN** the command sees the value of the further account, and the run says nothing of the server of the first

#### Scenario: A further account that is away

- **WHEN** the server of the first account answers that it allows no key, the one of a further account gives no answer, and a run of `mailbox` with one variable is started
- **THEN** it ends with 1, and its message says `서버에 연결하지 못해`

#### Scenario: A kept copy of another key

- **WHEN** a run of `database` ended, the server gives no answer, and a run of `mistyped` with one variable is started
- **THEN** it ends with 1, and its message says `서버에 연결하지 못해`

### Requirement: A run with one variable that cannot be recorded does not look

A run with one variable whose record file cannot be written SHALL end with 1 and the message of that fault before it looks for an allowed key, and start no command. A run that found its key and cannot write its line SHALL end with 1 and the message of that fault, and start no command.

#### Scenario: A record that cannot be written

- **WHEN** the record file of M cannot be written, and the run of `database` is started
- **THEN** it ends with 1, its message names the record file, no command is started, and no request went to the server

#### Scenario: A line that cannot be written after the look

- **WHEN** the record file of M can no longer be written once the server answered the run of `database`
- **THEN** it ends with 1, its message names the record file, and no command is started

### Requirement: A run with one variable takes no allowed key while the screen is locked

A run with one variable that looks for an allowed key while the screen of the Mac is locked SHALL end with 1, say that the screen is locked and start no command, and its line of the record SHALL hold `screen-locked`.

#### Scenario: A locked screen

- **WHEN** the screen of M is locked, and the run of `database` is started
- **THEN** it ends with 1, its message says that the screen is locked, no command is started, and its line holds `screen-locked`

### Requirement: A run with one variable takes the connection away that its account ended

When the server of an account answers the look of a run with one variable that it does not know the asking device, the run SHALL take the connection of that account away, as a run with two variables does, and go on as when that account allows no key. It SHALL write to its standard error `이 Mac의 명령 연결이 끊겼습니다. 다시 연결하려면 Chrome 확장의 회사 계정 페이지를 여세요.`, whether or not M holds the connection of another account, because this run does not ask at the Mac. The line of a further account SHALL begin as the spec `runs-that-ask-another-device` says of each line about one account.

#### Scenario: A connection that the account ended

- **WHEN** a person ended the connection of M on another device, and the run of `database` is started
- **THEN** its standard error holds that line and no other before the message of its end, it ends with 2 and starts no command, no presence was asked, and M is not connected after it

#### Scenario: A further account that is still connected

- **WHEN** a person ended the connection of the first account on another device, M is connected to a further account too, which allows `mailbox` of the scheme `variable`, and a run of `mailbox` with one variable is started
- **THEN** its standard error holds that line, and the command sees the value of the further account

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
