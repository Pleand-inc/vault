## ADDED Requirements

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

## MODIFIED Requirements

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

