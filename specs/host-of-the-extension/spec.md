# host-of-the-extension

## Purpose

States how the extension reaches the file of the vault: how Chrome finds and starts `vault` as the host of the extension, and what the host answers.

The host is `vault`, started by Chrome with the origin of the extension as its first argument. The two speak the native messaging of Chrome on the standard input and the standard output of the host: a message is its length in bytes, as an unsigned number of 4 bytes in the byte order of the computer, and a JSON object of that length in UTF-8. A request has a `type` and may have an `id`. An answer has `ok`, and with `ok` false a word `error` and a sentence `message`. An event is a message of the host that answers no request; it has `event`.

The origin of the extension is `chrome-extension://edabhbnanfaficofdkiibfopdoodgjhc/`, the name of the host `com.pleand.vault`. The registration of the host is the file `com.pleand.vault.json`, which names the program and the one origin that may start it, and on Windows the value of a key of the registry that names that file. The revision of a file is the SHA-256 of its bytes in lower-case hexadecimal.

The file of the vault is that of the spec `file-of-the-vault`. The requests of the updates, `update-status` and `update-apply`, are those of the spec `signed-updates`, the requests that begin with `share-` those of the spec `sending-between-devices`, the requests that begin with `asking-device-` those of the spec `connection-of-the-commands`, and the request `login-ask` that of the spec `logins-that-ask-another-device`. In the scenarios V is the file of a vault, R its revision, and the host uses the file that `VAULT_FILE` names.

## Requirements

### Requirement: `vault chrome connect` registers the host

`vault chrome connect` SHALL write the registration with the absolute path of the program, links followed, with the type `stdio` and with the origin of the extension as the only one. It SHALL write it into the folder where Chrome looks for the hosts of the user on macOS, and on Windows into the folder of the program's registrations and name it in `HKCU\Software\Google\Chrome\NativeMessagingHosts\com.pleand.vault`. With `--dir` the file SHALL go into that folder, and on Windows the registry SHALL name the file of that folder. A registration that is there SHALL be replaced.

#### Scenario: A registration

- **WHEN** a person runs `vault chrome connect --dir <a folder that is not there>` through a link to the program, twice
- **THEN** the folder holds `com.pleand.vault.json` with the name of the host, the path of the program behind the link, the type `stdio` and the one origin, and each run names that file and the program and ends with 0

#### Scenario: A registration of another program

- **WHEN** `vault chrome connect --dir <a folder>` is run where the folder holds a `com.pleand.vault.json` that names another program and another origin
- **THEN** the file names this program and the origin of the extension alone

#### Scenario: A folder on Windows

- **WHEN** `vault chrome connect` and then `vault chrome connect --dir <a folder>` are run on Windows
- **THEN** the value of the registry names `com.pleand.vault.json` of that folder

#### Scenario: Chrome starts the host

- **WHEN** a person runs `vault chrome connect` on macOS and on Windows, and the extension is opened in Chrome
- **THEN** the extension reads the file of the vault through the program that the registration names

### Requirement: `vault chrome connect` says which file Chrome will use

`vault chrome connect` SHALL print the file of the vault that a program without `VAULT_FILE` uses, because Chrome does not hand on the variables of a terminal, and SHALL warn when the terminal uses another file.

#### Scenario: A variable of the terminal

- **WHEN** a person runs `vault chrome connect` with `VAULT_FILE` set to `/tmp/other.json`, and in another run without it
- **THEN** both print the file of the configuration, and the first alone adds a line that starts with `주의:` and names `vault file use "/tmp/other.json"`

### Requirement: `vault chrome disconnect` takes the registration away

`vault chrome disconnect` SHALL delete the registration that `vault chrome connect` wrote, with the value of the registry on Windows, and end with 0 also when there is none. The file of the vault SHALL stay.

#### Scenario: Twice

- **WHEN** a person runs `vault chrome disconnect --dir <the folder of a registration>` twice
- **THEN** the first deletes the file, both say `Chrome 연결을 해제했습니다: <the path>` and end with 0, and V stays

#### Scenario: The registry

- **WHEN** a person runs `vault chrome connect` and then `vault chrome disconnect` on Windows
- **THEN** the registry has no key `HKCU\Software\Google\Chrome\NativeMessagingHosts\com.pleand.vault`, and the file of the registration is gone

### Requirement: The host serves the extension alone

`vault` SHALL serve requests when its first argument starts with `chrome-extension://` and is the origin of the extension. For another origin it SHALL write nothing on the standard output, name the origin on the standard error, end with 1, and read no file.

#### Scenario: Another extension

- **WHEN** `vault chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/` is started with the request `read`
- **THEN** its standard output is empty, its standard error names that origin, and it ends with 1

#### Scenario: A file that is not touched

- **WHEN** `vault` is started with that origin and the request `read` on macOS, and `VAULT_FILE` names a named pipe into which nobody writes
- **THEN** it ends with 1 at once

#### Scenario: The arguments that Chrome adds

- **WHEN** Chrome on Windows starts the host with the origin of the extension and a further argument `--parent-window=0`
- **THEN** the host answers `ping`

### Requirement: The host answers each request in order until the input ends

The host SHALL answer each request with one message that carries the `id` of the request as it was, and SHALL end with 0 when its input ends between two messages. It SHALL give the answers in the order of the requests, but for the answer to `login-ask`, which it gives when the asking ended and which holds back no other answer. It SHALL write nothing on the standard output but messages.

#### Scenario: Three requests

- **WHEN** the host gets `ping` with the `id` 1, `read` with the `id` `"b"` and `ping` without an `id`, and the input ends
- **THEN** it gives three answers in this order with the `id` 1, the `id` `"b"` and none, and ends with 0

#### Scenario: Requests beside an asking

- **WHEN** the host gets `login-ask` with the `id` 1 on a connected Mac, then `ping` with the `id` 2 and `read` with the `id` 3 while the asking waits for its approval, and the approval is given after both were answered
- **THEN** it answers 2 and 3 in this order within 2 seconds, and 1 after them

### Requirement: The host says which build it is

For `ping` the host SHALL give the version of the messages, `"1"`, as `version` and the version of its build as `build`.

#### Scenario: The answer to `ping`

- **WHEN** a host with the version `1.1.7` gets `ping`
- **THEN** the answer has `ok` true, `version` `"1"` and `build` `"1.1.7"`

### Requirement: The host refuses what is no request

The host SHALL answer a message that is no JSON object, and one in which a field of a request holds another kind of value than a request gives it, with `bad-request`, and a `type` that it does not know with `unknown-type`, and go on. The answer to a JSON object SHALL carry its `id`.

#### Scenario: A message without form and one of another type

- **WHEN** the host gets the message `{`, then the type `erase`, then `ping`
- **THEN** it answers `bad-request`, `unknown-type` with the word `erase` in its sentence, and `ok` true

#### Scenario: A field of another kind

- **WHEN** the host gets `{"id":7,"type":"read","port":"x"}`, then `{"type":5,"id":"b"}`, then `ping`
- **THEN** it answers `bad-request` with the `id` 7, `bad-request` with the `id` `"b"`, and `ok` true

### Requirement: The host ends at a message that it cannot take whole

The host SHALL end with 1 at a message of more than 16 MiB, without reading it, and at an input that ends within a message.

#### Scenario: A message that is too long and one that is cut

- **WHEN** a host gets the length 16777217, and another the length 100 with 10 bytes and the end of the input
- **THEN** each ends with 1 and gives no answer

#### Scenario: A long message that has not come yet

- **WHEN** a host gets the length 16777217 and nothing after it, and its input stays open
- **THEN** it ends with 1 at once

### Requirement: The host gives the file of the vault

For `read` the host SHALL give the file as `vault`, with its `revision` and its `location`, and with a field that it does not know in it. Without a file it SHALL give `vault` as `null` with the location and no revision. It SHALL answer `invalid` for a file of another form, `io` for a file that it cannot read, and `config` for a configuration file that it cannot read.

#### Scenario: A vault, and none

- **WHEN** the host gets `read` for V with a field `later` beside the known ones, and for a place without a file
- **THEN** the first answer has the vault with `later`, R and the path, and the second `vault` `null` and the path and no `revision`

#### Scenario: Files that cannot be given

- **WHEN** the host gets `read` for a file that holds `{}`, for one that the user may not read, and with a configuration file that holds `{`
- **THEN** the answers are `invalid` with the path of the file, `io` and `config`

### Requirement: The host sends no answer that Chrome refuses

An answer of more than 1 MiB SHALL be replaced by `too-large` with the `id` of the request.

#### Scenario: A vault of more than 1 MiB

- **WHEN** the host gets `read` with an `id` for a vault whose file has 1.2 MiB, and then `ping`
- **THEN** the first answer is `too-large` with that `id`, and the second has `ok` true

### Requirement: The host writes a vault onto the file that the extension read

For `write` with `vault` and `baseRevision` the host SHALL write the vault when the file has that revision, and, with `baseRevision` `null`, when there is no file. It SHALL give the revision of what it wrote. It SHALL write each field as the extension sent it, one that it does not know among them, and in the order in which it was sent, with the indent and the line feed that the spec `file-of-the-vault` gives, and under the lock of the file.

#### Scenario: A first vault and a change

- **WHEN** the host gets `write` of a vault with a field `later` and `baseRevision` `null` where there is no file, and then `write` of a change with the revision of the first answer
- **THEN** both answers have `ok` true and a revision that is that of the file then, and the file holds `later` and the change

#### Scenario: The bytes of the file

- **WHEN** the host gets `write` of a vault on one line, with `data` before `format` and with a field `later` that holds the number `12345678901234567890`
- **THEN** the file has each field on a line of its own with an indent of two spaces a level, in the order in which they were sent, that number digit for digit, and a line feed at its end

#### Scenario: A command that holds the lock

- **WHEN** a command holds the lock of the file while the host gets `write` with R, and the command then writes the file and lets the lock go
- **THEN** the host gives no answer before that, then answers `conflict` with the revision that the command wrote, and the file stays as the command wrote it

### Requirement: The host writes over no change that the extension did not read

For a `baseRevision` that is not that of the file, the host SHALL answer `conflict` with the revision of the file, and for a `baseRevision` where there is no file any more, `conflict` without one. It SHALL write nothing then. A `write` without `baseRevision` SHALL count as one with `null`.

#### Scenario: A change of another program

- **WHEN** `vault login add` adds an entry after the extension read V, and the host gets `write` with R, and in another run with `null`
- **THEN** both answers are `conflict` with the revision that the file has now, and the file stays as `vault login add` wrote it

#### Scenario: A file that went

- **WHEN** V is deleted, and the host gets `write` with R
- **THEN** the answer is `conflict` without a revision, and there is no file

#### Scenario: No revision in the request

- **WHEN** the host gets `write` with a vault and without `baseRevision` where V is, and in another run where there is no file
- **THEN** the first answer is `conflict` with R and V stays, and the second has `ok` true and the file holds the vault

#### Scenario: Two writes at once

- **WHEN** two hosts get `write` with R at the same time
- **THEN** one answers `ok` true and the other `conflict`

### Requirement: The host writes nothing but a vault

The host SHALL answer `bad-request` for a `write` without `vault`, `invalid` for one of another form than the spec `file-of-the-vault` gives, `io` when the file cannot be written, and `config` for each `write` while the configuration file cannot be read. The file SHALL stay.

#### Scenario: Each fault

- **WHEN** the host gets `write` without `vault`, with `null`, with `{}`, with a vault without `recovery`, and with a whole one for a folder in which the user may write nothing
- **THEN** the answers are `bad-request`, `bad-request`, `invalid`, `invalid` and `io`, and the file stays

#### Scenario: A configuration that cannot be read

- **WHEN** the host is started without `VAULT_FILE`, the configuration file holds `{`, and it gets `write` with a whole vault
- **THEN** it answers `config`, and no file of a vault is written

### Requirement: The host lists the further files of the vault

For `further-list` the host SHALL give as `furtherVaults` the identifier of each further file that the vault of the file opens, in the order of `createdAt`, and as `unread` the path of each file in the folder of the further files that it cannot read, that has another form or that stands under the name of another identifier. It SHALL look at the files whose name ends with `.json` and starts with no dot, and at no other. A further file that names another vault as the one that opens it SHALL be in neither list. Without a file of the vault, and without the folder, both lists SHALL be empty.

#### Scenario: Further files of two vaults

- **WHEN** the folder holds two further files that V opens, the younger one first by name, one that another vault opens, the lock of a further file and a text file, and the host gets `further-list`
- **THEN** `furtherVaults` holds the identifiers of the two of V, the older one first, and `unread` is empty

#### Scenario: Files that are not read

- **WHEN** the folder holds a file `a.json` with `{}`, a folder `b.json` and a further file of V under the name `c.json`, and the host gets `further-list`
- **THEN** `furtherVaults` is empty, and `unread` holds the three paths

#### Scenario: No further file

- **WHEN** the host gets `further-list` for V without the folder, and in another run where there is no file of a vault
- **THEN** each answer has `ok` true and two empty lists, and no folder is made

### Requirement: The host gives a further file

For `further-read` with `id` of a further file as `furtherVault` the host SHALL answer as it answers `read`, with that file. For an identifier without a further file that the vault opens it SHALL give `vault` as `null`. For one that is not 16 bytes in base64 it SHALL answer `bad-request`.

#### Scenario: A further file, and none

- **WHEN** the host gets `further-read` for a further file of V with a field that nobody knows, for an identifier that no file has, for a further file of another vault, and for a further file where there is no file of a vault
- **THEN** the first answer has the file with that field, its revision and its path, and the others have `vault` `null`

#### Scenario: A further file of another form, and one that cannot be read

- **WHEN** the file under the name of the identifier holds `{}`, and in another run is a folder
- **THEN** the answers are `invalid` and `io`

#### Scenario: What is no identifier

- **WHEN** the host gets `further-read` for `../vault`, for 15 bytes in base64 and without `furtherVault`
- **THEN** each answer is `bad-request`

### Requirement: The host writes a further file onto the one that the extension read

For `further-write` with `vault` and `baseRevision` the host SHALL write that further file under the rules that `write` has for the file of the vault: the revision, the conflict, the fields as they were sent, the lock, the mode and the whole write.

#### Scenario: A first further file and a change

- **WHEN** the host gets `further-write` of a further file with a field that nobody knows and `baseRevision` `null`, then a change with the revision of the first answer, then another change with that same revision
- **THEN** the first two answers have `ok` true and the path of the further file, that file holds the field, no other user of the computer may read it, the third answer is `conflict` with the revision of the second, and V has the bytes that it had

#### Scenario: A further file that is locked

- **WHEN** another program holds the lock of a further file and changes it, and the host gets `further-write` with the revision before that change
- **THEN** the answer comes after the lock is free, and is `conflict`

### Requirement: The host refuses what is no further file of the vault

For `further-write` with a vault that is no further file, and with one that names another vault than that of the file as the one that opens it, the host SHALL answer `invalid`, and write nothing.

#### Scenario: What is no further file of the vault

- **WHEN** the host gets `further-write` with a file of a vault that has a master password, with a further file that has a recovery key too, with one that another vault opens, and with a further file where there is no file of a vault
- **THEN** each answer is `invalid`, and no file and no folder is made

### Requirement: The host takes no further file as the file of the vault

For `write` with a further file as `vault` the host SHALL answer `invalid` and leave the file as it is.

#### Scenario: A further file in the wrong request

- **WHEN** the host gets `write` with a further file of V and R
- **THEN** the answer is `invalid`, and V stays

### Requirement: The extension tells in its own words that it finds no host

When Chrome answers that the host is not registered, the popup and the settings page SHALL say that they are not connected and which command connects them, and SHALL show nothing of the sentence of Chrome. Another reason that Chrome gives SHALL stand below the command. They need not say how to get the program, because the extension is installed with it.

#### Scenario: A computer without a registration

- **WHEN** the popup and the settings page are opened where no host is registered
- **THEN** both say `vault 앱과 연결되지 않았어요` with `vault chrome connect`, and neither shows `Specified native messaging host not found.`

#### Scenario: A host that ends

- **WHEN** the popup and the settings page are opened, and Chrome answers `Native host has exited.`
- **THEN** both say `vault 앱과 연결되지 않았어요` with `Native host has exited.` below the command
