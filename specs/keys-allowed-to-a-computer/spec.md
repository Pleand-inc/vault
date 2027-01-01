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
- The copy is a key of the form that the spec `keys-for-commands` takes, no asked key, and has the name and the environment of the description.

The copy of an earlier version that the server sends with that version SHALL count as the key: a run cannot tell it from a permission that was not sealed again.

#### Scenario: Another environment

- **WHEN** `records` of `production` is allowed to A, and runs of `records --environment production`, of `records --environment staging` and of `records` are started
- **THEN** the first starts its command, and each of the two others adds an approval

#### Scenario: Two permissions of one name

- **WHEN** two entries named `first` without an environment are allowed to A, and a run of `first` is started
- **THEN** it adds an approval, and read neither copy

#### Scenario: A copy that is not the key of its description

- **WHEN** the copy of the permission holds a key with another name, with another environment, an asked key, an entry that is no key, and a text that is no JSON, each in a run of its own of `first`
- **THEN** each run adds an approval

#### Scenario: A copy or a description that was exchanged

- **WHEN** the server answers with the sealed bytes of another permission, with those of an earlier version of the entry under the version of today, with the description of another permission, and with a copy and a description of which one byte was changed, each in a run of its own of `first`
- **THEN** each run adds an approval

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

A run SHALL write no copy, no description and no value of an allowed key to a file, SHALL leave none in a process after its end, and SHALL give it to no other run. Once it took a copy, it SHALL use it until its command ends, also when the permission ended or the entry changed meanwhile. A run that also names a key of the vault SHALL end as the spec `keys-for-commands` says of that key.

#### Scenario: The end of a permission

- **WHEN** the command of a run of `first` goes on, the person ends the permission, that command sends a request, and another run of `first` is started
- **THEN** the request is sent on, and the second run adds an approval

#### Scenario: A new version of the entry

- **WHEN** the command of a run of `first` goes on, the permission gets a copy of the next version of the entry with another value, that command sends a request, and another run of `first` sends one
- **THEN** the service receives the earlier value from the first run, and the new one from the other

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

When a request of the look gets no answer, or an answer that is not of its form, the run SHALL go on as when the keys that it looked for with that request are not allowed. It SHALL write nothing of it.

#### Scenario: Answers of no use

- **WHEN** the server answers the request for the permissions with 404, as a server that does not know it does, with 503, with a text that is no JSON, with a redirect to another address, and answers the request for the copy with 404, with a text that is no JSON and with a redirect to another address, and answers that request not at all, each in a run of its own of `first`
- **THEN** each run adds an approval, its standard error holds the line of a run that waits for an approval and no other, and the other address got no request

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
