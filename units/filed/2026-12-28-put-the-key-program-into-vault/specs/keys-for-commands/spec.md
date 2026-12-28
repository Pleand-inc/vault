## Purpose

States what a key of the vault holds, how a person puts one in, what the extension does with one, how a person enrolls a Mac, when the presence of a person is asked and for how long the keys stay open, what a command that `vault key run` starts receives, which requests are sent on and how the value of a key is attached to them, and what is refused.

A run asks at the Mac when it needs a presence for its keys, or a code. Every run does so on a Mac that is not connected, which the spec `connection-of-the-commands` describes. On a connected Mac a run asks another device in that place, and at the Mac only where the spec `runs-that-ask-another-device` says so. That spec also says how the process holds the keys that a device gave. The Mac of each scenario is not connected unless the scenario says so.

The process that holds the keys is one that `vault` started from its own file, or `vault-key-code part hold`, which a right code starts.

The helper is the program that makes and uses the keys that no program can copy, and that has macOS ask for the presence of a person. On macOS it is a part of `vault`. On Linux it is `vault-key-presence` beside `vault`, which hands its act to the helper of Windows that the spec `key-program-under-wsl` describes. Where a scenario has the helper end or answer in a way that the scenario gives, a program of the test stands in its place, as the spec `checks-of-the-extension` says.

The keys are open while the window of a presence or of a code goes on. A key that another device gave is an open key too, for its own minutes, and does not make the keys open.

The process may also hold logins that another device gave. The spec `logins-that-ask-another-device` says how, and what a run, `vault key stand` and `vault-key-code part hold` do with a process that holds one.

## RENAMED Requirements

- FROM: `### Requirement: The presence is asked by the program beside `vault-key``
- TO: `### Requirement: The presence is asked by the helper of `vault` alone`

- FROM: `### Requirement: Nothing that `vault-key` prints or answers holds a secret`
- TO: `### Requirement: Nothing that the commands of the keys print or answer holds a secret`

- FROM: `### Requirement: `scripts/install.sh` installs `vault-key` beside `vault``
- TO: `### Requirement: `scripts/install.sh` installs the programs of the keys and signs them`

- FROM: `### Requirement: `vault-key hold` opens the keys with the key of the vault from its standard input`
- TO: `### Requirement: `vault-key-code part hold` opens the keys with the key of the vault from its standard input`

- FROM: `### Requirement: `vault-key hold` takes no word after it`
- TO: `### Requirement: `vault-key-code part hold` takes no word after it`

- FROM: `### Requirement: A request of an older `vault-key` is served as one without an environment`
- TO: `### Requirement: A request of a program from before the environments is served as one without an environment`

- FROM: `### Requirement: `vault key` hands its words to `vault-key` and takes its place`
- TO: `### Requirement: `vault key` does its act in the process of `vault``

- FROM: `### Requirement: `vault key` names the install when the file of `vault-key` cannot be started`
- TO: `### Requirement: `vault key` names the install on Linux when `vault-key-presence` is not beside `vault``

- FROM: `### Requirement: `vault-key` takes no word that is no UTF-8`
- TO: `### Requirement: `vault key` takes no word that is no UTF-8`

## REMOVED Requirements

### Requirement: `vault-key part` does the act that `vault key` names

### Requirement: An old word of `vault-key` ends with the command of `vault key`

### Requirement: The help of `vault-key` names `vault key`

## ADDED Requirements

### Requirement: `vault` starts its own file with words that no person types

On macOS and on Linux `vault` SHALL take, as its first words, `part agent` for the process that holds the keys, `part asking-device` with one of `status`, `keys`, `connect` and `forget` for an act of the host on the connection of the commands, and `part login ask` for the asking of a login. On macOS it SHALL also take `part presence` with one of `make`, `agree`, `make-asking-keys`, `sign` and `open` for an act of the helper. Where it needs one of these it SHALL start its own file and no program that it finds by a name. Its own file is the one that stands, when the part is started, at the path that `vault` was started from, with each link to it followed, also when that file took the place of the one that `vault` was started as. `part` with no word after it, or with another word than `agent`, `asking-device`, `login` and, on macOS, `presence`, SHALL end as a command that `vault` does not know, and so SHALL each `part` on Windows. A misuse after one of these words, which a word after an act of `presence` is not, SHALL end with 2 and write one line on the standard error, which is `login 뒤에는 ask 만 적습니다.` for `login` without `ask` after it, and which names the five acts for `presence` without one of them after it. The help of `vault` and its messages SHALL hold none of these forms.

#### Scenario: The process that holds the keys

- **WHEN** the folder that is first on the `PATH` holds a link `vault` to a link in a second folder, which leads to the file of `vault` in a third, the first two folders hold other programs named `vault-key` and `vault-key-code`, no process holds the keys, `vault key run` names a key, and the person gives their presence
- **THEN** the process that holds the keys was started with the words `part agent` by the path of the file in the third folder, and none of the other programs was started

#### Scenario: The acts of the helper on macOS

- **WHEN** on a Mac without added keys `vault` is started through a link in the folder that is first on the `PATH`, that folder holds another program named `vault-key-presence`, one more stands beside the file of `vault`, and `vault key add records --scheme variable` is run with a value piped into it
- **THEN** the file of `vault` itself was started with `part presence make-asking-keys` and then with `part presence open`, and neither of the two other programs was started

#### Scenario: The acts of the host

- **WHEN** the host was started through a link in a folder that holds other programs named `vault` and `vault-key`, and gets `asking-device-status`, `asking-device-keys`, `asking-device-connect`, `asking-device-forget` and `login-ask`
- **THEN** it started the file that the link leads to with `part asking-device status`, `part asking-device keys`, `part asking-device connect`, `part asking-device forget` and `part login ask`, in that order, and none of the other programs

#### Scenario: A file that took the place of the first one

- **WHEN** the host goes on, another file takes the place of the file of `vault` that it was started as, and in another case the link by which it was started is made to lead to another file, and the host gets `asking-device-status`
- **THEN** each time the file that stands there now was started with `part asking-device status`, and the host answers with the connection that this file wrote

#### Scenario: Each other part after the file was replaced

- **WHEN** on macOS the host, a process that holds the keys open by a presence and `vault key stand` of a key of the vault go on, a file that writes down its words and then does as `vault` does takes the place of the file of `vault` that they were started as, the host gets `login-ask`, a run of an asked key without an approval is started, and after it `vault key lock` is run
- **THEN** the file that stands there now was started with `part login ask` for the host, with `part presence agree` for the approval, and with `part agent` for the standing address, which needs a process again

#### Scenario: `part` without a word that it takes

- **WHEN** `vault part`, `vault part hold`, `vault part lock`, `vault part run records ADDRESS TOKEN -- true` and `vault part Agent` are run on macOS, `vault part presence` and `vault part presence make` on Linux, and `vault part`, `vault part hold`, `vault part agent`, `vault part asking-device status`, `vault part login ask` and `vault part presence make` on Windows
- **THEN** each says `vault: 알 수 없는 명령 "part". vault help 를 보세요.` on the standard error, writes nothing on the standard output, ends with 64, and no process holds the keys after it

#### Scenario: A misuse after a word that it takes

- **WHEN** `vault part agent x`, `vault part asking-device`, `vault part asking-device show`, `vault part asking-device status x`, `vault part login`, `vault part login add` and `vault part login ask x` are run
- **THEN** each ends with 2, writes one line on the standard error, which is `login 뒤에는 ask 만 적습니다.` for `vault part login` and `vault part login add`, and nothing on the standard output, and no process holds the keys after it

#### Scenario: A word that is no act of the helper

- **WHEN** `vault part presence`, `vault part presence show` and `vault part presence Make` are run on macOS
- **THEN** each ends with 2, writes nothing on the standard output and one line on the standard error, which names `make`, `agree`, `make-asking-keys`, `sign` and `open` and no `vault-key-presence`

#### Scenario: The help and the forms

- **WHEN** `vault help`, `vault part --help`, `vault key --help`, `vault key show`, `vault key run`, `vault part agent x`, `vault part asking-device show`, `vault part login`, `vault part login ask x` and, on macOS, `vault part presence show` are run
- **THEN** no output holds `vault part`, `part agent`, `part asking-device`, `part login` or `part presence`, and the standard error of those from `vault part agent x` on does not hold the word `part`

### Requirement: `vault part presence` does an act of the helper

On macOS `vault part presence` with an act SHALL read what the act takes as one JSON object from its standard input, write its answer as one line of JSON on its standard output, and end with 0. It SHALL read no word after the act. Each value but `reason`, which is a text, is bytes in base64, in the alphabet with `+` and `/` and with its padding.

| Act | It takes | It answers |
| --- | --- | --- |
| `make` | nothing | `key`, the handle of a new key of the Secure Enclave that asks for the presence of a person, and `publicKey`, its public key |
| `agree` | the `key` of such a key, `publicKeyOfThePeer`, and `reason`, which the prompt shows | `secret`, which is derived from what the two keys agree on |
| `make-asking-keys` | nothing | `encryption` and `signature`, each with the `key` and the `publicKey` of a new key that asks no person |
| `sign` | the `key` of `signature`, and `text` | `signature` |
| `open` | the `key` of `encryption`, `publicKeyOfThePeer`, `salt`, `info`, `sealed` and `associatedData` | `opened` |

It SHALL end with 2 for a request that is not of this form and for a key of the peer that is no P-256 key, with 3 when the prompt was cancelled, by the person, by macOS or by a program, which macOS tells with `userCancel`, `systemCancel` or `appCancel` of LocalAuthentication or with `errSecUserCanceled`, with 4 when `sealed` does not open, with 5 where the spec `connection-of-the-commands` says so for a locked screen, and with 1 for each other failure, a prompt that failed without a cancel among them. A failure SHALL write a message on the standard error and nothing on the standard output.

#### Scenario: The acts that ask no person

- **WHEN** `make-asking-keys` is run, `sign` with a text and the handle of `signature`, and `open` with the handle of `encryption` and a text that was sealed to its public key
- **THEN** each ends with 0 and writes one line, the signature holds under the public key of `signature`, `opened` is the text, and no presence was asked

#### Scenario: The form of the values

- **WHEN** `make-asking-keys` is run, and `sign` with the handle of `signature` once with the `text` `+/8=` and once with the `text` `-_8=`
- **THEN** the first `sign` ends with 0, its `signature` is the 64 bytes of a signature in base64 and holds for the two bytes `fb ff`, and the second ends with 2

#### Scenario: Keys that are new each time

- **WHEN** `make` and `make-asking-keys` are each run twice on one Mac, and each handle that they gave is opened there as a key of the Secure Enclave
- **THEN** each handle opens and has the public key that stands beside it, and no two of the six public keys are the same

#### Scenario: A word after the act

- **WHEN** `vault part presence make-asking-keys x` is run on macOS
- **THEN** it ends with 0, writes the two keys on the standard output as without that word, and nothing on the standard error

#### Scenario: The acts for a presence

- **WHEN** `make` is run, `agree` with its handle, the public key of a peer and the reason `a reason of the test`, and the person gives their presence, and in another run cancels the prompt
- **THEN** `make` ends with 0 and asks for no presence, each `agree` asked for it once with that reason, the first ends with 0 and its `secret` is the one that the private key of the peer gives with the public key of `make`, and the second ends with 3 and writes a message on the standard error and nothing on the standard output

#### Scenario: A prompt that ends without a presence and without the person

- **WHEN** the prompt of `agree` ends with the error `systemCancel`, in another run with `appCancel`, in a third with `errSecUserCanceled` and in a fourth with `authenticationFailed`
- **THEN** the first three end with 3 and the fourth with 1, and each writes a message on the standard error and nothing on the standard output

#### Scenario: A request that is not of the form

- **WHEN** `agree`, `sign` and `open` are each run with an empty standard input, with a line that is no JSON and with an object without `key`, and `agree` with a handle of `make` and `open` with one of `encryption`, each with 65 bytes 0 as `publicKeyOfThePeer`
- **THEN** each ends with 2, writes a message on the standard error and nothing on the standard output, and no presence was asked

#### Scenario: A key and a ciphertext that do not fit

- **WHEN** the screen is not locked, `sign` is run with bytes that are no handle of this Mac, and `open` with a text that was sealed to another key
- **THEN** the first ends with 1 and the second with 4, and each writes a message on the standard error and nothing on the standard output

### Requirement: A start of `vault` with other words does no act of the helper

On macOS the helper SHALL do nothing at a start of `vault` whose first two words are not `part` and `presence`: it SHALL read no file and no input, write nothing and ask nothing, and the start SHALL end as the requirements of its words say.

#### Scenario: Other words

- **WHEN** `vault version`, `vault key state`, `vault presence make`, `vault part agent x` and `vault key run records VALUE -- echo part presence make` of an added key of the scheme `variable` are run on macOS, each with a text in a pipe as its standard input
- **THEN** the first prints the version, the second prints that the keys are closed and ends with 3 while no process holds the keys, and the last prints `part presence make`, each as the one line of its standard output with nothing on the standard error, the third ends with 64 and the fourth with 2, each with one line on the standard error and nothing on the standard output, each of the first four leaves the whole text in the pipe, and no presence was asked

#### Scenario: What the helper does before it knows the words

- **WHEN** the function of `vault-key-presence/main.swift` that the loader of macOS runs before `main` is read
- **THEN** it returns where the first two words of the start are not `part` and `presence`, and what it does before that opens no file, reads no input, writes nothing and asks nothing

### Requirement: The build of `vault` for macOS puts the helper into it

A build of the crate `vault` for macOS SHALL compile `vault-key-presence/main.swift` for the processor that it builds `vault` for and for the lowest macOS that the spec `install-of-the-vault` gives, whatever macOS the Mac has that builds it, with `-swift-version 6 -warnings-as-errors -strict-memory-safety`, and link the whole of it into `vault`. It SHALL fail when the Swift compiler cannot be started or refuses the code. A build for another system SHALL start no Swift compiler.

#### Scenario: Both processors

- **WHEN** the crate is built on a Mac for `aarch64-apple-darwin` and for `x86_64-apple-darwin`, each `vault` is copied into an empty folder, the folder of the build is deleted, each copy is started with `part presence` and with `part presence` and each of `agree`, `sign` and `open` with an empty standard input, and the copy for the processor of that Mac, which has a Secure Enclave, also with `part presence make` and `part presence make-asking-keys`
- **THEN** without an act each ends with 2 and writes the line that names the five acts, with `agree`, `sign` and `open` each ends with 2 and says that the request is not the JSON that the act takes, and the last two end with 0 and write the keys that they made

#### Scenario: The lowest version of the helper

- **WHEN** the crate is built for both processors on a Mac whose macOS is newer than 11, and the load commands of the objects that the Swift compiler made are read
- **THEN** each object names macOS 11.0 as its lowest version

#### Scenario: Code that the compiler refuses

- **WHEN** the crate is built on a Mac while `vault-key-presence/main.swift` holds an error of its language, in another run a variable that nothing reads, in a third a type with a `static var`, which version 6 of the language refuses and version 5 takes, and in a fourth a use of an unsafe pointer without the word `unsafe`
- **THEN** each build ends with a status other than 0 and writes what the compiler says

#### Scenario: No Swift compiler

- **WHEN** the crate is built on a Mac where the Swift compiler cannot be started
- **THEN** the build ends with a status other than 0, and its message names the Swift compiler

#### Scenario: Another system

- **WHEN** the crate is built on Linux and on Windows with a program named `swiftc` first on the `PATH`
- **THEN** each build ends with 0, and that program was not started

### Requirement: The lines that a person reads name no program `vault-key`

No text that `vault`, `vault-key-code`, the extension or a script of the install writes for a person, and no answer that the address of a run itself makes, SHALL name a program `vault-key`. In its place it SHALL name `vault`, the command of `vault` that the person types, or, where `vault-key-code` tells of the start of its own file, `vault-key-code` with the words of that start. The names of the files `vault-key-code` and `vault-key.json` stay in such a text, and that of `vault-key-presence` in one that Linux alone writes.

#### Scenario: The texts of the programs

- **WHEN** each line is read in the files under `vault/src`, `vault-file/src`, `vault-update/src`, `vault-key/src`, `vault-key-code/src` and `scripts`, in `vault-key-presence/main.swift`, in the files under `src`, `account`, `content`, `options` and `popup` of `extension`, and in `extension/manifest.json`
- **THEN** no line that holds a letter of Hangul holds `vault-key` other than in `vault-key-code`, `vault-key-presence` and `vault-key.json`, and each other line holds it in these alone, in the name of another file that the vault keeps, such as `vault-key-record.jsonl`, in the name of a purpose of the cryptography and in the path of a file that a script deletes

#### Scenario: The texts that name `vault-key-presence`

- **WHEN** the same lines are read
- **THEN** outside `scripts/install-in-wsl.sh` no line with a letter of Hangul holds `vault-key-presence` but the one of `vault/src` that says on Linux that the file is not installed, and no line of the extension and none of `vault-key-presence/main.swift` holds that name

#### Scenario: What a text names in its place

- **WHEN** the command of a run sends a request with the method `CONNECT` to its address, `vault-key-code part hold` is started with the key of the vault while a process holds the keys open, and `vault-key-code open` is run with a right code while the enrolled vault file is gone
- **THEN** the answer to the first holds `vault 는 프록시가 아닙니다.`, the message of the second names `vault key lock`, and that of the third holds `vault-key-code part hold 가 키를 열지 못했습니다: `

#### Scenario: The names of the files that stay

- **WHEN** `vault key stand first` is started with a settings file without `standing`, `vault key list` is run on Linux where no file `vault-key-presence` is beside `vault`, and an ordinary user starts `vault-key-code open 123456` without `sudo`
- **THEN** the message of the first names `vault-key.json`, that of the second `vault-key-presence`, and that of the third `vault-key-code`

#### Scenario: The first line of an answer of the address

- **WHEN** the command of a run sends a request with another token than that of the run, one with a full address as its target, one with `transfer-encoding: chunked` and one whose connection the service drops without an answer, and the command of a run of a key of the scheme `sigv4` one with a `content-length` over 64 MiB
- **THEN** the first lines of the answers are `HTTP/1.1 403 vault`, `HTTP/1.1 400 vault`, `HTTP/1.1 411 vault`, `HTTP/1.1 502 vault` and `HTTP/1.1 413 vault`, in that order

### Requirement: `scripts/install.sh` takes away the files `vault-key` and `vault-key-presence` of an earlier install

After `scripts/install.sh` put its programs in place, it SHALL delete a file or a link `vault-key` in the folder that it installs `vault` into and in the code folder, and a file or a link `vault-key-presence` in the folder that it installs `vault` into. It SHALL delete no file of these names in another folder, end no process, and with `VAULT_STAGE_ONLY` delete none. When a program cannot be built, these files SHALL be as they were. `vault update` SHALL delete none of them, and `vault` SHALL start none.

#### Scenario: An install over an earlier one

- **WHEN** `scripts/install.sh` is run where the folder of `vault` holds a file `vault-key-presence` and a file `vault-key`, from which a process that holds the keys was started, and the code folder holds another `vault-key`, in another run a link stands in the place of each of the three files and leads to one of two programs of these names of somebody else in a folder of the `PATH`, and in a third a link whose target is gone stands in each of these places
- **THEN** each time the script ends with 0, the folder of `vault` holds neither a `vault-key` nor a `vault-key-presence`, the code folder holds no `vault-key`, the process goes on, and the two programs of the other folder are as they were

#### Scenario: An install where there is none

- **WHEN** `scripts/install.sh` is run where neither folder holds a file of these names
- **THEN** the script ends with 0, and neither folder holds one after it

#### Scenario: A program that does not build

- **WHEN** the source of `vault`, in another run `vault-key-presence/main.swift` and in a third the source of `vault-key-code` holds an error of its language, and `scripts/install.sh` is run over an earlier install with the three files
- **THEN** each time the script ends with a status other than 0, and `vault`, `vault-key-code`, `vault-key-presence` and the two files `vault-key` have the bytes that they had

#### Scenario: A program that is not put in place

- **WHEN** `scripts/install.sh` is run over an earlier install with the three files, and the program that `VAULT_SUDO` names ends with 1 when it is to install `vault-key-code`
- **THEN** the script ends with a status other than 0, and the two files `vault-key` and the file `vault-key-presence` have the bytes that they had

#### Scenario: The files of the signed update

- **WHEN** `scripts/install.sh` is run with `VAULT_STAGE_ONLY` where the folder of `vault` holds a `vault-key` and a `vault-key-presence` and the code folder a `vault-key`
- **THEN** the three files are as they were

#### Scenario: An update without a script of the install

- **WHEN** `vault update` puts the `vault` of a signed update in the place of that of an earlier install, whose folder holds a `vault-key` and a `vault-key-presence` and whose code folder a `vault-key`, `vault key list` and a run of a key for which no process holds the keys are started with the new `vault`, and the person gives their presence
- **THEN** the command of the run is started, the three files are as they were, and none of them was started

### Requirement: `scripts/install.sh` says how the keys of an earlier install are closed when it took its helper away

When a run of `scripts/install.sh` ended with 0 and deleted a file or a link `vault-key-presence`, its standard output SHALL hold, once and after the line `설치했습니다.`, the line `이전 설치가 연 키가 아직 열려 있으면 vault key lock 으로 닫으세요. 닫기 전에는 Touch ID 를 묻는 실행이 실패합니다.` When a run deleted none, its output SHALL hold no such line.

#### Scenario: An install that took the helper away

- **WHEN** `scripts/install.sh` is run where the folder of `vault` holds a file `vault-key-presence`, and in another run a link of that name
- **THEN** each time the script ends with 0, and its standard output holds that line once, after the line `설치했습니다.`

#### Scenario: An install that took no helper away

- **WHEN** `scripts/install.sh` is run where the folder of `vault` holds no `vault-key-presence`, once where it holds a `vault-key` and once where it holds neither
- **THEN** each time the script ends with 0, and no line of its output holds `vault key lock`

### Requirement: A process that an earlier install started serves the commands until it ends

A process that holds the keys and that another file than that of `vault` started, such as the `vault-key` of an earlier install, SHALL serve each command of `vault key` as a process that `vault` started does, when it answers the same eight requests, also after its file was deleted. A run for which such a process has to ask a presence after the file `vault-key-presence` of its install was deleted SHALL end as one does whose helper cannot be started. The next process SHALL be started from the file of `vault`.

#### Scenario: Keys that are open over an install

- **WHEN** a process that was started from a file `vault-key` and answers the eight requests holds the keys open by a presence, `scripts/install.sh` deletes that file, and `vault key state`, `vault key run` of a key of the vault and `vault key stand` of another are started
- **THEN** no presence is asked, the state says that the keys are open and ends with 0, the standard error of the run and of the standing address holds no line on an update, the command is started, a request to the standing address is sent on, and the process goes on

#### Scenario: The process after it

- **WHEN** `vault key lock` is run after that install, `vault key run` names a key, and the person gives their presence
- **THEN** the lock ends with 0 and the process has ended, presence was asked once, the command is started, and the process that holds the keys was started from the file of `vault`

#### Scenario: A presence that the process cannot ask

- **WHEN** such a process holds the keys open by a presence, `scripts/install.sh` deletes `vault-key` and `vault-key-presence`, a run of an asked key without an approval is started, and another after `vault key lock`, for which the person gives their presence
- **THEN** the first run ends with 1 and asks for no presence, its message holds `인증 도우미를 시작하지 못했습니다`, its command is not started and the keys stay open, and the second asks for presence once and starts its command

## MODIFIED Requirements

### Requirement: A key is an entry of the vault with a kind, an address and a scheme

An entry of the vault is a key when its `kind` is `key`, its `url` is an `https` address with a host, and its `scheme` is one of `x-api-key`, `apikey-and-bearer`, `sigv4` and `bearer`. Its `title` is the name that a run gives for it. An address without a path has the path `/`. A key may hold an `environment`, which is a word of 1 to 32 characters, each a lower-case letter, a digit or a hyphen, and a `level`, which is `asked` or `maker`. A key with the level `asked` is an asked key, and one with the level `maker` is a maker. An entry that is no key holds neither. The process that holds the keys takes every other entry as no key: an entry without `kind`, a maker, and an entry with `kind: key` whose address, scheme, `environment` or `level` is not of this form.

#### Scenario: An entry without a kind

- **WHEN** the process that holds the keys reads a vault whose entry has a title, an address and a password and no `kind`
- **THEN** no run finds a key by the title of that entry

#### Scenario: A key of each scheme

- **WHEN** the process that holds the keys reads a vault that holds four entries with `kind: key` and an `https` address, one with each of the schemes `x-api-key`, `apikey-and-bearer`, `sigv4` and `bearer`
- **THEN** a run finds each of the four by its title

#### Scenario: An address without a path

- **WHEN** the process that holds the keys reads a vault whose key has the address `https://api.anthropic.com`
- **THEN** a run finds the key by its title, and a request of that run with the path `/v1/messages`, and one with the path `/api/hello`, is sent on

#### Scenario: A key with an address or a scheme of another form

- **WHEN** the process that holds the keys reads a vault whose entry has `kind: key` and an address that starts with `http://`, or an address `https:///v1/` without a host, or a scheme that is not one of the four
- **THEN** no run finds a key by the title of that entry

#### Scenario: An entry of another kind, or a key without an address

- **WHEN** the process that holds the keys reads a vault whose entry has `kind: login`, an `https` address and the scheme `bearer`, or `kind: key`, the scheme `bearer` and no `url`
- **THEN** no run finds a key by the title of that entry

#### Scenario: A key with an environment and a level

- **WHEN** the process that holds the keys reads a vault whose keys have the environments `production`, `a`, `eu-1` and one of 32 letters, the first with `level: asked`
- **THEN** a run finds each by its title and its environment

#### Scenario: A key with an environment or a level of another form

- **WHEN** the process that holds the keys reads a vault whose entry is of the form of a key but has the `environment` `Production`, an empty one or one of 33 letters, or has the `level` `open` or `high`
- **THEN** no run finds a key by the title of that entry

#### Scenario: An entry that is no key

- **WHEN** a person adds a login with `vault login add`, and saves another in the extension
- **THEN** neither entry has an `environment` or a `level`

#### Scenario: A maker beside a key

- **WHEN** the process that holds the keys reads a vault that holds two entries of the form of a key, `records` without a level and `records-maker` with `level: maker`
- **THEN** a run finds a key by the title `records` and none by the title `records-maker`

### Requirement: The presence is asked by the helper of `vault` alone

`vault` makes and uses the key that asks for presence through its helper alone. On macOS the helper is the file of `vault` itself, started with `part presence` and the act, and `vault` starts no file `vault-key-presence`, wherever it stands. On Linux the helper is `vault-key-presence` in the folder that holds the file of `vault` itself, which is the folder of that file and not of a link to it, started with the act, and `vault` starts no program of that name from another folder. The prompt of macOS names `vault` as the program that asks. When the helper ends with 3 the prompt was cancelled, and with another status than 0 the keys are not opened. When it ends with another status than 0 at `vault key enroll`, the enrollment ends with 1 and leaves the presence file of an earlier enrollment as it was. A message that tells a person to run `vault key enroll` gives the path of the file of `vault` itself, as the command to run: `이 vault 의 경로는 <path> 입니다. 그 경로로 실행하세요.` A presence file that an earlier install wrote opens the keys as one that `vault` writes does.

#### Scenario: The key is made

- **WHEN** `vault key enroll` asks the helper for a new key
- **THEN** it starts the helper with `make`, and the key is the handle and the public key that the helper prints

#### Scenario: A program of that name earlier in the path

- **WHEN** a folder first in `PATH` holds another program named `vault-key-presence`, a run is started on an enrolled Mac, where one more is beside `vault`, and the person gives their presence, and in another case a run is started on Linux, where none is beside `vault`
- **THEN** on the Mac the command is started, on Linux the run ends with 1, and none of these programs was started

#### Scenario: A link to `vault` in another folder

- **WHEN** a run is started through a symbolic link to `vault`, in a folder that holds another program named `vault-key-presence`, once on an enrolled Mac, where the person gives their presence, and once on Linux, where no such program is beside the file of `vault`
- **THEN** on the Mac the command is started, on Linux the run ends with 1, and the other program was not started

#### Scenario: The helper on Linux

- **WHEN** on Linux without added keys `vault` is started through a link in the folder that is first on the `PATH`, that folder holds another program named `vault-key-presence`, one more stands beside the file of `vault`, and `vault key add records --scheme variable` is run with a value piped into it
- **THEN** the add ends with 0, the program beside the file of `vault` was started with `make-asking-keys` and then with `open`, and the other program was not started

#### Scenario: The program that the prompt names

- **WHEN** a run is started on an enrolled Mac, no process holds the keys open, and macOS shows its prompt
- **THEN** the prompt names `vault` and not `vault-key-presence` as the program that asks, and holds the reason of the run

#### Scenario: The program fails without a word

- **WHEN** the helper ends with 1 and writes nothing to its standard error
- **THEN** the message of the failure gives the status of the helper and says to install `vault` again

#### Scenario: The program ends with 3

- **WHEN** the helper ends with 3 when it is asked to use the key, and in another case when `vault key enroll` asks it to make one
- **THEN** in the first the keys are not opened, and the message of the run says that the keys were not opened, and in the second the enrollment ends with 1, says `등록하지 못했습니다. 인증을 받지 못했습니다.` and writes no presence file

#### Scenario: The program fails

- **WHEN** the helper ends with 1 when it is asked to use the key
- **THEN** the keys are not opened

#### Scenario: An enrollment that fails over an earlier one

- **WHEN** a presence file of an earlier enrollment is there, `vault key enroll` is run and the right master password is typed, the helper ends with 1 when it is asked for a new key, and a run of a key of the vault is started after it, for which the person gives their presence
- **THEN** the enrollment ends with 1, its message begins with `등록하지 못했습니다. `, the presence file has the bytes that it had, and the command of the run is started

#### Scenario: The path in a message that asks for an enrollment

- **WHEN** a run is started on a Mac through a symbolic link to `vault` in another folder, and no presence file holds the id of the vault in use
- **THEN** the message of the run names `vault key enroll` and holds the line `이 vault 의 경로는 <path> 입니다. 그 경로로 실행하세요.` with the path of the file of `vault`, and not that of the link

#### Scenario: A presence file of an earlier install

- **WHEN** the presence file is a JSON object with `vaultId`, `enclaveKey`, `publicKeyOfTheWrapping` and `wrapped`, as an earlier install wrote it, whose `enclaveKey` is a key that the `vault-key-presence` of that install made on this Mac and whose `iv` and `ct` hold the key of the vault sealed for the purpose `vault-key/presence/v1`, a run is started, and the person gives their presence
- **THEN** presence was asked once, the command is started, and the presence file has the bytes that it had

### Requirement: A run asks for the presence of a person when the keys are not open

When a run that asks at the Mac is started, one of its names is no added key of the Mac in the sense of the spec `keys-that-a-program-adds`, and no process holds the keys open, macOS is made to ask for the presence of a person, with a reason that names the first key of the run that is no added key, and the environment when the run asked for one. The command of the run starts only after the presence was given, and a run waits for it as long as macOS shows its prompt. A run without a presence file for the vault in use, a run that the person refuses, and a run whose presence file no longer opens the vault end without starting the command. A process that holds keys which another device gave, and none that a presence or a code opened, opens the keys for such a run as a process that was just started does, also when a code had opened the keys before, and keeps the keys that it holds.

#### Scenario: The keys are not open and the person is present

- **WHEN** `vault key run measuring-1 ADDRESS TOKEN -- <command>` is started, no process holds the keys open, and the person gives their presence
- **THEN** presence was asked once with a reason that holds `measuring-1`, and the command is started

#### Scenario: A prompt that waits

- **WHEN** a run is started, no process holds the keys open, and the person gives their presence 5 minutes after the prompt appeared
- **THEN** the run was going on until then, presence was asked once, and the command is started after it

#### Scenario: The person refuses

- **WHEN** a run is started, no process holds the keys open, and the person cancels the prompt
- **THEN** the run ends with 1, its message says that the keys were not opened, and the command is not started

#### Scenario: The Mac is not enrolled

- **WHEN** a run is started and no presence file holds the id of the vault in use
- **THEN** the run ends with 1 without asking for presence, its message names `vault key enroll` and the path of the file of `vault` itself, and the command is not started

#### Scenario: The presence file does not open the vault

- **WHEN** a run is started, the person gives their presence, and the key that the presence file unwraps does not open the vault file
- **THEN** the run ends with 1, its message names `vault key enroll`, and the command is not started

#### Scenario: A run that asks for an environment

- **WHEN** `vault key run records --environment staging ADDRESS TOKEN -- <command>` is started, no process holds the keys open, and the person gives their presence
- **THEN** presence was asked once with a reason that holds `records` and `staging`, and the command is started

#### Scenario: A process that holds keys of another device alone

- **WHEN** on a connected Mac whose server cannot be reached a process holds `third`, which another device gave and the vault file of the Mac does not hold, and no other key, once a process that a run started and once one that `vault-key-code part hold` started and whose window ended, a run of `first` is started, the person gives their presence, and a run of `third` is started
- **THEN** each time presence was asked once with a reason that holds `first`, and the commands of both runs are started

#### Scenario: Each name is an added key

- **WHEN** a run names two added keys of the Mac, and no process holds the keys open
- **THEN** no presence is asked, and the command is started

#### Scenario: An added key before a key of the vault

- **WHEN** a run names the added key `first` and then `second` and `third`, which are no added keys, and no process holds the keys open
- **THEN** presence is asked once, with a reason that holds `second` and neither `first` nor `third`

### Requirement: The open keys are those that the vault held at the presence

Among the keys that a presence or a code opened, a key that is put into the vault, changed or taken out while they are open is, until the keys are opened again, what it was at that opening. A key that another device gave is what that device gave until its minutes end, also when it is changed or taken out in the vault of that device.

#### Scenario: A key that was added after the presence

- **WHEN** a key is put into the vault while the keys are open, a run names that key within the window, and another does after `vault key lock` and a new presence
- **THEN** the first run ends with 1, its message says that the key is not among the open keys and names `vault key lock`, and its command is not started, and the second starts its command

#### Scenario: A key that was changed or taken out after the presence

- **WHEN** the value of an open key is changed in the vault, or the key is taken out, the command of a run of that key sends a request within the window, and another run of it is started after `vault key lock` and a new presence
- **THEN** the service receives the value that the key had at the first presence, and from the second run the new value, or, where the key was taken out, that run ends with 1

#### Scenario: Keys that change after a code

- **WHEN** `vault-key-code part hold` opened the keys, the value of `first` is changed in the vault and `third` is put into it, and within the window the command of a run of `first` sends a request and a run of `third` is started
- **THEN** the service receives the value that `first` had when `vault-key-code part hold` opened the keys, and the run of `third` ends with 1 with a message that says that the key is not among the open keys

#### Scenario: A key that changes on the device that gave it

- **WHEN** another device gave `first` to a connected Mac, its value is changed in the vault of that device an hour later, and in another case the key is taken out there, within its minutes the command of a run of `first` sends a request, and another run of `first` is started after its minutes ended
- **THEN** each time the service receives, for the first of the two runs, the value that the device gave before the change, no approval was added for that run, and one was added for the second; the second run sends the changed value where the value was changed, and its command is not started where the key was taken out

### Requirement: A request whose body has no length is not sent on

The address of a run answers 411, and sends nothing to a service, for a request with a `transfer-encoding`, for a request whose `content-length` is no number and for a request with two `content-length` headers: the address of a run sends a body on with its length.

#### Scenario: A body in chunks

- **WHEN** the command of a run sends a request with `transfer-encoding: chunked`, with `content-length: many`, or with the two headers `content-length: 0` and `content-length: 4`, and its token
- **THEN** the command receives 411, and the service receives no request

#### Scenario: A body with its length

- **WHEN** the command of a run sends a request with a body of 23 bytes and `content-length: 23`
- **THEN** the service receives the body with `content-length: 23`

### Requirement: A request is sent to the host of the key and to no other

A request is sent on to the host of the address of the key, over TLS that is checked against the roots that the program of the address was built with. The address of a run follows no redirect: an answer that redirects is returned to the command as it is. It reads no proxy and no certificate from the environment. It refuses a request whose target is a full address, and the method `CONNECT`, with the text `vault 는 프록시가 아닙니다. 경로로 시작하는 요청만 받습니다.`

#### Scenario: An answer that redirects

- **WHEN** the service answers a request with 307 and a `location` on another host
- **THEN** the command receives the 307 with that `location`, and the other host receives no request

#### Scenario: A proxy in the environment

- **WHEN** a run is started with `HTTPS_PROXY` and `ALL_PROXY` set to the address of a listening program, and its command sends a request
- **THEN** that program receives no connection

#### Scenario: A certificate file in the environment

- **WHEN** a run is started with `SSL_CERT_FILE` set to the certificate of a program that answers in the place of the service with a certificate of its own
- **THEN** the request fails, and that program receives no value of a key

#### Scenario: A full address as the target

- **WHEN** a request reaches the address of a run with the token and with the target `https://example.com/v1/messages`, or with the method `CONNECT`
- **THEN** it receives 400 with that text, and no host receives a request

### Requirement: Nothing that the commands of the keys print or answer holds a secret

No command of `vault key` without `--vault`, no part that `vault` starts with `part` and neither `vault-key-code part lock` nor `vault-key-code part hold` prints the value of a key, the key of the vault, the master password or the recovery key, or a part of one, to its standard output or its standard error. The one exception is the answer of the helper on its standard output, which goes to the program that started it alone and holds what `open` opened. No answer that the address of a run itself makes to a command, and none that the process which holds the keys makes to a program that speaks to it, holds one of them or a part of one. Where the user name and the password of a login that another device gave go is said in the spec `logins-that-ask-another-device`.

#### Scenario: The output of the commands

- **WHEN** a person runs `vault key enroll` and types the master password, a run of a key is started and ends, `vault key add` adds another key whose value is piped into it, `vault key list`, `vault key record` and `vault key state` are run, `vault key stand` serves the first key until it gets the signal 15, and `vault key remove` of the added key and `vault key lock` are run
- **THEN** the output of each command holds no part of 8 characters or more of the master password, of the key of the vault in base64 or in hexadecimal, or of the value of either key

#### Scenario: A short part of a value

- **WHEN** the master password of the vault, the value of its key `records` and the value that is piped into `vault key add works --scheme bearer --url https://api.example.com/` are each a row of the letters `Q`, `X` and `Z`, `vault key enroll` with that password, that add, `vault key list`, a run of `records` whose command sends a request with the method `CONNECT` to its address, `vault key record`, `vault key state` and `vault key lock` are run, and a program asks the process that holds the keys for its state before the lock
- **THEN** no output of the commands of `vault key` and none of the two answers holds two of these letters side by side

#### Scenario: The answer of the helper

- **WHEN** on macOS `vault key add records --scheme variable` with a value piped into it and `vault key run records VALUE -- true` are run in a terminal, each with its standard output and its standard error sent to a file
- **THEN** each started the helper with `open`, whose answer holds the value, and neither the terminal nor one of the files holds a part of 8 characters or more of the value or of its base64

#### Scenario: The output of a part that does its work

- **WHEN** on a connected Mac `vault part presence make`, `agree` with its handle, for which the person gives their presence, `make-asking-keys` and `sign` are run, then `vault part login ask`, whose login is given, `vault part asking-device status`, `keys`, `connect` with a connection for those keys, and `forget` of its asking device, then `vault part agent`, which opens the keys for a run by a presence, `vault-key-code part lock`, which closes them, `vault-key-code part hold` with the key of the vault, and `vault-key-code part lock` once more
- **THEN** each ends with 0, and no output of one of them holds a part of 8 characters or more of the key of the vault in base64 or in hexadecimal, of the value of a key, of the master password or of the recovery key

#### Scenario: The output of a part that fails

- **WHEN** `vault-key-code part hold` is started with the key of another vault, with the key of the vault less its last character, and with the key of the vault while the settings file holds `keyMinutes: 0`, `vault part agent` where the folder of its socket cannot be made, `vault part asking-device connect` with a request that is no JSON, and, on macOS, `vault part presence open` with the sealed value of an added key and other authenticated data than it was sealed with
- **THEN** each ends with a status other than 0, and its output holds no part of 8 characters or more of the line that `part hold` was given, of the key of the vault in base64 or in hexadecimal, or of the value of a key

#### Scenario: The output of an enrollment with a recovery key

- **WHEN** a person runs `vault key enroll` on a vault without a master password with a wrong recovery key, and then with the right one
- **THEN** the output of the two commands holds no part of 8 characters or more of either key, with its hyphens and without them, or of the key of the vault in base64 or in hexadecimal

#### Scenario: The answers of the address of a run and of the process

- **WHEN** the command of a run sends one request of each kind that is refused, and a program sends the process which holds the keys each request that it answers and one that it does not know
- **THEN** no answer holds a part of 8 characters or more of the master password, of the key of the vault in base64 or in hexadecimal, or of the value of a key

#### Scenario: The answers on a Mac that a recovery key enrolled

- **WHEN** a person ran `vault key enroll` on a vault without a master password with its recovery key, the command of a run sends one request of each kind that is refused, and a program sends the process which holds the keys each request that it answers and one that it does not know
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

- **WHEN** `vault-key-code part hold` opened the keys of a vault that holds an asked key at 09:00, with no `keyMinutes` and no `askedMinutes` in the settings file, and a program asks the process at 09:10 whether the keys are open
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

- **WHEN** a program hands the process `first` with an address that starts with `http://`, with a scheme that is not one of the four, with the environment `Production`, with the levels `maker` and `high`, with 100,000 minutes and with 1.5 minutes, an asked key with 481 minutes, and in one request `second`, which fits, with `first` with 0 minutes
- **THEN** each request is refused, those with a level as ones that the process does not know, and after them neither `first`, nor the asked key, nor `second` is open

#### Scenario: The requests to take and to give a login

- **WHEN** a program on a connected Mac hands the process a login with the address `https://shop.example.com`, which a device gave the asking device of that Mac, for the origin `https://www.shop.example.com` with 15 minutes, then asks for the login of that origin, as a second program does after it, and then for that of `https://shop.example.com`
- **THEN** the first answer says that the login is held and holds neither its user name nor its password, the second and the third hold both, the fourth says that no login is held, no presence was asked, and the record file holds two more lines, one for each time that the login was given

#### Scenario: A login that cannot be recorded

- **WHEN** the process holds a login for an origin, the record file is made one that cannot be written, and a program asks for the login of that origin
- **THEN** the answer holds neither its user name nor its password

#### Scenario: Logins that the process does not take

- **WHEN** a program hands the process, for the origin `https://shop.example.com`, a login with the address `https://bank.example.com`, one that fits with 0 minutes, one that fits with 1.5 minutes, and one that fits with 481 minutes
- **THEN** each request is refused, and no login is held for that origin

#### Scenario: A request that the process does not know

- **WHEN** a program sends the process a request other than the eight
- **THEN** the process answers that it does not know the request

### Requirement: `scripts/install.sh` installs the programs of the keys and signs them

`scripts/install.sh` builds `vault-key-code` beside `vault`, and signs each of the two with an ad hoc signature and the hardened runtime. `vault` and the folder that it installs `vault` into have the mode 0755 after the script, owned by root, or by the user who runs the script when `VAULT_SUDO` is empty. It installs `vault-key-code` into the code folder, which is `/Library/Application Support/vault/code`, or the folder that `VAULT_CODE_DIR` names, with that owner and that mode for the file and for the folder. When `VAULT_CODE_DIR` is not set, it gives the folder `/Library/Application Support/vault` that owner and that mode too, whether the folder existed or not. It builds and installs neither a file `vault-key` nor a file `vault-key-presence`. With `VAULT_STAGE_ONLY`, which makes the files of the signed update, it signs `vault` in the same way, and builds no `vault-key-code`.

#### Scenario: An install

- **WHEN** `scripts/install.sh` is run on a Mac with an empty folder of the build
- **THEN** `vault` and the folder that holds it are owned by root and have the mode 0755, `codesign -dv` of `vault` names `adhoc` and `runtime`, and neither that folder nor the folder of the build holds a program `vault-key` or `vault-key-presence`

#### Scenario: The code folder of an install

- **WHEN** `scripts/install.sh` is run on a Mac where `/Library/Application Support/vault` belongs to the user who runs it, and in another run where it is not there
- **THEN** each time `/Library/Application Support/vault`, the folder `code` in it, and `vault-key-code` in that folder are owned by root and have the mode 0755

#### Scenario: An install without sudo

- **WHEN** `scripts/install.sh` is run with `VAULT_SUDO` empty and `VAULT_BIN_DIR` set to a folder of the user
- **THEN** `vault` is in that folder and no `vault-key-presence`, the file and the folder are owned by that user and have the mode 0755, and `codesign -dv` of `vault` names `adhoc` and `runtime`

#### Scenario: The code folder

- **WHEN** `scripts/install.sh` is run with `VAULT_SUDO` empty and `VAULT_CODE_DIR` set to a folder of the user
- **THEN** that folder holds `vault-key-code` and no `vault-key`, the file and the folder are owned by that user and have the mode 0755, and `codesign -dv` of the file names `adhoc` and `runtime`

#### Scenario: The files of the signed update

- **WHEN** `scripts/install.sh` is run with `VAULT_STAGE_ONLY` set to a folder and with an empty folder of the build
- **THEN** that folder holds `vault` and the extension, and neither `vault-key-presence` nor `vault-key-code`, the folder of the build holds no file `vault-key-code`, and `codesign -dv` of `vault` names `adhoc` and `runtime`

### Requirement: `vault-key-code part hold` opens the keys with the key of the vault from its standard input

`vault-key-code part hold` reads one line from its standard input, the key of the vault in base64, and reads nothing from a terminal. When that key opens the vault file in use, it holds the keys of the vault that are not asked keys open for the window, counted from that moment and with the length that the settings file gives then, writes one line to its standard output that says that the keys are open, closes its standard output, and serves runs as the process that a run starts does. It asks for no presence. When the process that holds the socket is from before the environments and the levels of keys, `vault-key-code part hold` ends it as a run does, says so in the line on its standard error that a run writes, and goes on. When the process that holds the socket holds keys that another device gave, and none that a presence or a code opened, `vault-key-code part hold` ends it as `vault key lock` does and goes on, so that those keys are closed. It ends no process before the key opened the vault file and the minutes of the settings file were found within their ranges. It ends with 1, without holding a key, when the line is no key of the vault, when the key does not open the vault file, when any other process that answers the eight requests holds the socket of the keys, when the process that it ends has not ended within 10 seconds, when `keyMinutes` is outside its range, and when `askedMinutes` is outside its range or no whole number. Its message for a process that holds keys which another device gave, and that has not ended by then, is `다른 기기가 준 키를 쥔 vault 프로세스가 아직 끝나지 않았습니다. 잠시 뒤에 다시 실행하세요.`

#### Scenario: A key that opens the vault

- **WHEN** `vault-key-code part hold` is started with the key of the vault in use on its standard input, and a run of a key of that vault is started after its line appeared
- **THEN** the line says that the keys are open, no presence is asked, and the command of the run is started

#### Scenario: A key that does not open the vault

- **WHEN** `vault-key-code part hold` is started with 32 bytes in base64 that are not the key of the vault in use
- **THEN** it ends with 1, its message says that the key does not open the vault, and a run after it asks for presence

#### Scenario: A line that is no key

- **WHEN** `vault-key-code part hold` is started with an empty standard input, with a line that is no base64, or with a line of 16 bytes in base64
- **THEN** it ends with 1, and no process holds the keys

#### Scenario: A refused start beside keys that it would close

- **WHEN** `vault-key-code part hold` is started with 32 bytes in base64 that are not the key of the vault in use, and again with that key while the settings file holds `keyMinutes: 0`, once while a process holds `third`, which another device gave, and no other key, and once while a process that knows no environment holds the keys open
- **THEN** each time it ends with 1, its standard error holds no line on an update, and the process goes on with the keys that it held

#### Scenario: A terminal and an empty standard input

- **WHEN** `vault-key-code part hold` is started in a terminal with an empty standard input
- **THEN** it ends with 1, and nothing was asked at or read from the terminal

#### Scenario: What reads the line

- **WHEN** a program starts `vault-key-code part hold` with the key of the vault and reads its standard output to the end
- **THEN** the program reads the one line and reaches the end while `hold` goes on

#### Scenario: Another process holds the socket

- **WHEN** `vault-key-code part hold` is started with the key of the vault while a process holds the keys open, and in another case while one goes on whose window ended during a run that it serves
- **THEN** each time it ends with 1, its message names `vault key lock`, and the other process goes on, in the first case with its keys open

#### Scenario: A process from before the environments and the levels holds the socket

- **WHEN** `vault-key-code part hold` is started with the key of the vault while a process that knows no environment holds the keys open, and a run of a key is started after its line appeared
- **THEN** that process has ended, the standard error of `vault-key-code part hold` holds one line that says that the keys were closed because of an update, its standard output holds the line that says that the keys are open, no presence is asked, and the command of the run is started

#### Scenario: A process that holds keys of another device alone holds the socket

- **WHEN** on a connected Mac a process holds `third`, which another device gave and the vault file of the Mac does not hold, and no other key, `vault-key-code part hold` is started with the key of the vault, and runs of `first` and of `third` are started after its line appeared
- **THEN** that process has ended, no presence is asked, the command of the run of `first` is started, and the run of `third` adds an approval

#### Scenario: A process that holds keys of another device and does not end

- **WHEN** `vault-key-code part hold` is started with the key of the vault while such a process holds the socket and goes on after it was told to close, and in another case while one that knows no environment does
- **THEN** each time it ends with 1 within 15 seconds and holds no key, in the first case with that message, and in the second with `업데이트하기 전의 vault 프로세스가 아직 키를 쥐고 있습니다. 잠시 뒤에 다시 실행하세요.`

#### Scenario: The window of a hold

- **WHEN** `vault-key-code part hold` opened the keys of a vault that holds the asked key `second`, with no `keyMinutes` in the settings file, a run of `first`, which is no asked key, and one of `second` are started 470 minutes after its line, and another of `first` 481 minutes after it
- **THEN** the first asks for no presence and starts its command, the one of `second` ends with 1, and the last asks before its command is started

#### Scenario: A window from the settings file

- **WHEN** the settings file holds `keyMinutes: 60` when `vault-key-code part hold` opens the keys and is changed to `keyMinutes: 600` after its line, and a run is started 59 minutes after the line and another 61 minutes after it
- **THEN** the first asks for no presence, and the second asks before its command is started

#### Scenario: A window outside its range

- **WHEN** the settings file holds `keyMinutes: 0` or `keyMinutes: 1441`, and `vault-key-code part hold` is started with the key of the vault
- **THEN** it ends with 1, and its message names `keyMinutes` and the range from 1 to 1440

#### Scenario: Minutes of an asked key outside their range

- **WHEN** the settings file holds `askedMinutes: 0`, `askedMinutes: 481`, `askedMinutes: "60"` or `askedMinutes: 1.5`, and `vault-key-code part hold` is started with the key of the vault
- **THEN** it ends with 1, no process holds the keys, and its message names `askedMinutes` and the range from 1 to 480

### Requirement: `vault-key-code part hold` takes no word after it

`vault-key-code part hold` with a word after `hold` ends before it reads its standard input.

#### Scenario: A key as an argument

- **WHEN** `vault-key-code part hold` is run with a word after `hold`, and a key of the vault on its standard input
- **THEN** the command ends with 2, shows the forms that the spec `keys-by-a-code` gives for words that `vault-key-code` does not take, nothing was read from its standard input, and no process holds the keys

### Requirement: `vault key state` says whether the keys are open, and asks for no presence

`vault key state` writes whether the keys are open. When a presence or a code opened them, it writes the time of the day at which the window ends, with the date before it when the window ends on another day than today, and ends with 0. When a code opened the keys and an asked key is among them, it writes one more line, which says until when the asked keys are open, in the same form, or, after that, that the asked keys are closed and that a new code opens them. When a presence opened the keys, it says nothing of asked keys. For each key that another device gave and whose minutes have not ended, it writes one more line with the name of the key, its environment when it has one, and the time at which its minutes end, in the same form, and ends with 0, also when no other key is open. When no process holds the socket of the keys, and when the process that holds it has no key open, it ends with 3. When that process is from before the environments and the levels of keys, it ends with 3 too, and writes `업데이트하기 전의 vault 가 키를 쥐고 있습니다. vault 가 업데이트되어 다음 실행이 그 키를 닫습니다.` On a connected Mac it does the same when that process takes no key of another device. It starts no process, ends none and makes macOS ask for nothing.

#### Scenario: The keys are open

- **WHEN** the keys were opened at 09:00 with no `keyMinutes` in the settings file, and `vault key state` is run at 10:00
- **THEN** the command ends with 0, and its output says that the keys are open until 17:00

#### Scenario: A window that ends on another day

- **WHEN** the keys were opened at 09:00 on 2026-12-21 with `keyMinutes: 1440` in the settings file, and `vault key state` is run at 10:00 of that day
- **THEN** its output says that the keys are open until 2026-12-22 09:00

#### Scenario: Asked keys that a code opened

- **WHEN** `vault-key-code part hold` opened the keys of a vault that holds an asked key at 09:00, with no `keyMinutes` and no `askedMinutes` in the settings file, and `vault key state` is run at 09:10 and at 09:20, and in another case it opened them at 20:00 on 2026-12-21 with `keyMinutes: 1440` and `askedMinutes: 480`, and the state is asked at 20:10
- **THEN** each time it ends with 0 and writes two lines, the first of which says that the keys are open until 17:00, and the second says at 09:10 that the asked keys are open until 09:15, and at 09:20 that they are closed and that a new code opens them, and in the other case the two lines hold 2026-12-22 20:00 and 2026-12-22 04:00

#### Scenario: A code opened a vault without an asked key

- **WHEN** `vault-key-code part hold` opened the keys of a vault that holds no asked key, and `vault key state` is run
- **THEN** it ends with 0 and writes the one line that says until when the keys are open

#### Scenario: Asked keys where a presence opened the keys

- **WHEN** a presence opened the keys, an asked key was approved, and `vault key state` is run
- **THEN** it ends with 0, and its output says nothing of asked keys

#### Scenario: Keys that a device gave

- **WHEN** another device gave `first` at 09:00 and the asked key `records` of `production` at 09:05, on a connected Mac with no `keyMinutes` and no `askedMinutes` in the settings file, no other key is open, and `vault key state` is run at 09:10 and at 09:30
- **THEN** each time it ends with 0, at 09:10 it writes that `first` is open until 17:00 and `records (production)` until 09:20, and at 09:30 the line of `first` alone

#### Scenario: Keys that a device gave beside those of the vault

- **WHEN** a presence opened the keys of a connected Mac at 09:00, and in another case `vault-key-code part hold` those of a vault that holds an asked key, another device gave `third` at 09:05, with no `keyMinutes` and no `askedMinutes` in the settings file, and `vault key state` is run at 09:10
- **THEN** each time it ends with 0 and writes that the keys are open until 17:00 and that `third` is open until 17:05, and in the second case also that the asked keys are open until 09:15

#### Scenario: A key of a device whose minutes end on another day

- **WHEN** another device gave `first` at 09:00 on 2026-12-21 with `keyMinutes: 1440` in the settings file, and `vault key state` is run at 10:00 of that day
- **THEN** its output says that `first` is open until 2026-12-22 09:00

#### Scenario: No process holds the keys

- **WHEN** `vault key state` is run and no process holds the socket of the keys
- **THEN** the command ends with 3, its output says that the keys are closed, no process holds the socket after it, and no presence was asked

#### Scenario: The window ended

- **WHEN** the keys were opened, the command of a run is still going 481 minutes later with no `keyMinutes` in the settings file, and `vault key state` is run
- **THEN** the command ends with 3, and no presence was asked

#### Scenario: A process from before the environments and the levels

- **WHEN** `vault key state` is run while a process that knows no environment holds the keys open, once one that answers a request for the state and once one that does not know that request
- **THEN** each time the command ends with 3, its output is `업데이트하기 전의 vault 가 키를 쥐고 있습니다. vault 가 업데이트되어 다음 실행이 그 키를 닫습니다.`, no presence was asked, and the process still holds the keys

#### Scenario: A process that takes no key of another device

- **WHEN** `vault key state` is run while a process that knows the environments and answers five requests holds the keys open until 17:00, once on a connected Mac and once on one that is not connected
- **THEN** on the first it ends with 3 and says that the next run closes the keys because of an update, on the second it ends with 0 and says that the keys are open until 17:00, and on both the process still holds the keys

### Requirement: A run ends a process from before the environments and the levels and goes on

A process that holds the keys and is from before the environments and the levels of keys knows a key by its name alone and asks for no approval, so it serves no run and no standing address of `vault`. `vault key run` and `vault key stand` that meet such a process, whether a presence or a code opened it, end it as `vault key lock` does and wait until it has ended. They write on their standard error the one line `vault 가 업데이트되어 열려 있던 키를 닫았습니다.`, and go on as they do when no process holds the keys. They end no process that knows the environments and the levels, also when another run started it in the meantime.

#### Scenario: A process from before this change

- **WHEN** `vault key run first --then second ADDRESS TOKEN -- <command>` is started while a process that answers a run with the name `first` alone, and no other kind of run, holds the keys, and the person gives their presence
- **THEN** that process has ended, the standard error of the run holds the one line `vault 가 업데이트되어 열려 있던 키를 닫았습니다.`, presence was asked once with a reason that holds `first`, and the command is started after it

#### Scenario: A run with one name and a process from before this change

- **WHEN** `vault key run first ADDRESS TOKEN -- <command>` is started while such a process holds the keys, and the person gives their presence
- **THEN** that process has ended, the run says so in the same line, presence was asked once, and the command is started after it

#### Scenario: A process that knows the names after `--then` and the standing address

- **WHEN** `vault key run first --environment production ADDRESS TOKEN -- <command>` is started while a process that answers a run with one name, a run with more names and a standing address, and knows no environment, holds the keys, a run that it serves is going on, and the person gives their presence
- **THEN** that process has ended, a request of the run that it served gets no answer, presence was asked once with a reason that holds `first` and `production`, and the command is started after it

#### Scenario: A standing address

- **WHEN** `vault key stand first` is started while such a process holds the keys, and the person gives their presence
- **THEN** that process has ended, the standard error of `vault key stand` holds that line, presence was asked once, and a request to the standing address is sent on

#### Scenario: A process that a code opened

- **WHEN** a run is started while a process from before the environments and the levels, which a code started, holds the keys, on a Mac whose presence file holds the id of the vault in use, and the person gives their presence
- **THEN** that process has ended, the run says so in that line, presence was asked once, and the command is started after it

#### Scenario: The person refuses after the update

- **WHEN** a run is started while such a process holds the keys, and the person cancels the prompt
- **THEN** that process has ended, the run ends with 1 after that line, its message says that the keys were not opened, and the command is not started

#### Scenario: Two runs at one time

- **WHEN** two runs are started at one time while such a process holds the keys, and the person gives their presence
- **THEN** presence was asked once, and the command of each is started

### Requirement: A request that is answered with 429 is sent again with the next key of the run

A run has a current key, which is at its start the key named first. A request is sent with the current key. When the service answers 429, the address of the run sends the same request at once, without waiting for a time that the answer names, with the same method, path, query, headers and body, with the key that follows in the order of the run, the first following the last, until an answer is not 429 or each key of the run was tried once for that request. The command receives the last answer alone, and no part of an answer before it. The key of an answer that is not 429 becomes the current key when that request found the current key full, and not when another request moved the run on in the meantime. When each key was answered with 429, the current key stays as it was. When the service gives no answer to a try, no further key is tried, the command receives 502 as it does for a request of a run with one key, and the current key stays as it was. When the keys were closed after a try, by the end of the window or by `vault key lock`, no further key is tried, and the command receives no part of the 429: after the end of the window it receives 403 as a request that is sent after it does, and after `vault key lock` its connection is ended as each connection of a run is. When the keys are open and an approval of an asked key of the run ended after a try, so that the run is served no longer, no further key is tried, and the command receives the 429 as the service gave it.

#### Scenario: The first key is full

- **WHEN** the command of a run of `first --then second` sends `POST /v1/messages?beta=true` with a body, and the service answers 429 to the value of `first` and 200 to the value of `second`
- **THEN** the service received `POST /v1/messages?beta=true` twice with the same body and headers other than the value, once with each value, and the command receives the 200 and its body and no byte of the 429

#### Scenario: The run goes on with the key that was answered

- **WHEN** the first request of a run of `first --then second` was answered 429 for `first` and 200 for `second`, and the command sends a second request
- **THEN** the service receives the second request once, with the value of `second`

#### Scenario: The order goes round

- **WHEN** the current key of a run of `first --then second --then third` is `second`, and the service answers 429 to the values of `second` and `third` and 200 to the value of `first`
- **THEN** the service received the request with the values of `second`, `third` and `first` in that order, the command receives the 200, and its next request is sent with the value of `first`

#### Scenario: Each key is full

- **WHEN** the command of a run of `first --then second` sends a request, and the service answers 429 to both values, with the header `retry-after: 30` for `first` and `retry-after: 60` for `second`
- **THEN** the service received the request once with each value within 5 seconds, the command receives 429 with `retry-after: 60`, and its next request is sent with the value of `first` before any other

#### Scenario: A key that gives no answer after a full one

- **WHEN** the command of a run of `first --then second --then third` sends a request, the service answers 429 to the value of `first`, and the connection of the try with the value of `second` is dropped without an answer
- **THEN** the command receives 502 and no byte of the 429, the service received no request with the value of `third`, and the next request of the command is sent with the value of `first` before any other

#### Scenario: A first key that gives no answer

- **WHEN** the command of a run of `first --then second` sends a request, and the connection of the try with the value of `first` is dropped without an answer
- **THEN** the command receives 502, the service received no request with the value of `second`, and the next request of the command is sent with the value of `first` before any other

#### Scenario: The window ended during a try

- **WHEN** the command of a run of `first --then second` sends a request, and the window ends while the service holds the try with the value of `first`, which it then answers with 429
- **THEN** the service received no request with the value of `second`, and the command receives 403 with a body that says that the keys are closed

#### Scenario: The approval of an asked key ended during a try

- **WHEN** the command of a run of `first --then second`, two asked keys, sends a request, and within the window the approval of `first`, and in another run that of `second`, ends while the service holds the try with the value of `first`, which it then answers with 429 and `retry-after: 60`
- **THEN** each time the service received no request with the value of `second`, and the command receives the 429 with `retry-after: 60`

#### Scenario: The keys were locked during a try

- **WHEN** the command of a run of `first --then second` sends a request, and `vault key lock` is run while the service holds the try with the value of `first`, which it then answers with 429
- **THEN** the service received no request with the value of `second`, and the connection of the command is ended without a byte of the 429

#### Scenario: The current key after each key was full

- **WHEN** the current key of a run of `first --then second` is `second`, the service answers 429 to both values for one request, and the command sends another request
- **THEN** the service receives that other request with the value of `second` before any other

#### Scenario: A slow answer of a key that the run has left

- **WHEN** a request of a run of `first --then second --then third` that was sent with the value of `first`, and in another case one that was answered 429 for `first` and sent again with the value of `second`, is answered 200 after another request found `first` and `second` full and moved the run to `third`
- **THEN** each time the next request of the command is sent with the value of `third`

#### Scenario: A run with one key

- **WHEN** the command of a run of one key sends a request and the service answers 429
- **THEN** the service received the request once, and the command receives the 429 as the service gave it

#### Scenario: Another status

- **WHEN** the command of a run of `first --then second` sends a request and the service answers 401, 500 or 529 to the value of `first`
- **THEN** the service received the request once, the command receives that answer, and its next request is sent with the value of `first`

#### Scenario: Two requests at one time

- **WHEN** the command of a run of `first --then second` sends two requests at one time, and the service answers 429 to the value of `first` and 200 to the value of `second`
- **THEN** the command receives 200 for both, and the service received each of the two with the value of `first` once at most

### Requirement: An asked key that was not approved ends its run and leaves the keys open

When the keys are open and the person refuses the prompt for an asked key, no presence file holds the id of the vault in use, the presence file no longer opens the vault, or the helper fails, the run ends as a run does for the same when the keys are not open. The keys stay open, and an approval that was given before holds.

#### Scenario: The person refuses

- **WHEN** the keys are open, a run names `first --then second`, two asked keys without an approval, and the person gives their presence for `first` and cancels the prompt for `second`
- **THEN** the run ends with 1 with the message of a run whose prompt was cancelled while the keys were not open, the command is not started, a run of a key that is not asked starts its command without a presence, and so does a run of `first`

#### Scenario: No presence can be given

- **WHEN** the keys are open, the asked key `first` was approved, a run of an asked key without an approval is started where the presence file was taken away, and another where the key that the presence file unwraps does not open the vault file
- **THEN** each run ends with 1, its message names `vault key enroll`, its command is not started, the first asks for no presence and names the path of the file of `vault` itself too, and after each a run of a key that is not asked and one of `first` start their commands without a presence

#### Scenario: The program that asks for the presence fails

- **WHEN** the keys are open, the asked key `first` was approved, a run of an asked key without an approval is started where the helper cannot be started, and another where it ends with a failure of its own
- **THEN** each run ends with 1, its message says what failed, its command is not started, and after each a run of a key that is not asked and one of `first` start their commands without a presence

### Requirement: An asked key that a code opened is open for `askedMinutes` after the code

A process that `vault-key-code part hold` started asks for no presence until its window has ended. The moment at which it opened the keys is the approval of each asked key of the vault, for the minutes that `askedMinutes` of the settings file gives then. After them a run of an asked key that asks at the Mac ends with 1 without asking for presence, its message says to open the keys with a new code of the authenticator app, and its command is not started, while the keys that are not asked stay open until the window ends. A new code is a new start of `vault-key-code part hold`, and so a new approval of each asked key.

#### Scenario: Within the minutes and after them

- **WHEN** `vault-key-code part hold` opened the keys, with no `keyMinutes` and no `askedMinutes` in the settings file, a run of an asked key is started 14 minutes after its line and another 16 minutes after it, and a run of a key that is not asked is started 16 minutes after it
- **THEN** no presence is asked, the first and the third start their commands, and the second ends with 1, its message says to give a new code, and its command is not started

#### Scenario: Minutes from the settings file for the keys of a code

- **WHEN** the settings file holds `askedMinutes: 60` when `vault-key-code part hold` opens the keys and is given `askedMinutes: 480` after its line, and runs of two asked keys, `first` and `second`, are started 59 minutes after the line and again 61 minutes after it
- **THEN** both runs at 59 minutes start their commands, and both at 61 minutes end with 1 with a message that says to give a new code

#### Scenario: A new code

- **WHEN** the minutes of the asked keys ended, `vault key lock` is run, `vault-key-code part hold` is started again with the key of the vault, and a run of an asked key is started
- **THEN** the command is started and no presence is asked

### Requirement: A run on a Mac without a presence file says to give a new code when it ended an older process

When `vault key run` or `vault key stand` ended a process from before the environments and the levels, and no presence file holds the id of the vault in use, no presence can be asked. It ends with 1, and its message says to open the keys with a new code of the authenticator app, beside what it says of `vault key enroll`.

#### Scenario: A code opened the keys and no presence can be asked

- **WHEN** a process from before the environments and the levels, which a code started, holds the keys, no presence file holds the id of the vault in use, and a run is started, and in another case `vault key stand first`
- **THEN** each ends with 1 without asking for presence, its message says that the keys were closed because of an update and to give a new code, and names `vault key enroll`, no command is started, nothing listens at the port of the standing address, and the process has ended

#### Scenario: A presence opened the keys and the presence file is gone

- **WHEN** a process from before the environments and the levels, which a presence opened, holds the keys, the presence file is taken away, and a run is started
- **THEN** it ends with 1 without asking for presence, its message says to give a new code and names `vault key enroll`, the command is not started, and the process has ended

#### Scenario: A new code after the update

- **WHEN** a process from before the environments and the levels, which a code started, holds the keys, `vault key lock` is run, `vault-key-code part hold` is started with the key of the vault, and a run of a key is started
- **THEN** `vault key lock` ends with 0, the command of the run is started, no presence is asked, and the run says nothing of an update

### Requirement: An older process that does not end ends the run

When a process from before the environments and the levels has not ended within 10 seconds after `vault key run`, `vault key stand` or `vault-key-code part hold` told it to close, that command ends with 1 without asking for presence, its message says that the older process still holds the keys and to start again, and no command is started.

#### Scenario: A process that ends late

- **WHEN** a run, and in other cases `vault key stand first` and `vault-key-code part hold` with the key of the vault, is started while a process holds the keys that knows no environment and ends 8 seconds after it was told to close, and the person gives their presence where it is asked
- **THEN** the run and the standing address asked for presence after that process had ended, the command is started, a request to the standing address is sent on, and `vault-key-code part hold` asked for none and writes that the keys are open

#### Scenario: A process that goes on

- **WHEN** a run, and in other cases `vault key stand first` and `vault-key-code part hold` with the key of the vault, is started while a process holds the keys that knows no environment and goes on after it was told to close
- **THEN** each ends with 1 within 15 seconds, its message says so, no presence was asked, no command is started, and nothing listens at the port of the standing address

### Requirement: A request of a program from before the environments is served as one without an environment

The process that holds the keys serves a program from before the environments and the levels, such as a standing address that was started before an install and goes on after it, as it serves a run or a standing address that asks for no environment. The level of a key holds for it.

#### Scenario: A run of a program from before the environments

- **WHEN** a program from before the environments asks for a run of `records`, once with one name and once with a further name, while each name has an open key of `production` and one without an environment, and the one of `records` without an environment is an asked key without an approval
- **THEN** presence is asked for `records` once, and each run is given the keys without an environment

#### Scenario: A name whose keys all have an environment

- **WHEN** a program from before the environments asks for a run of `records`, whose one open key is of `production`
- **THEN** the run is refused, and it is given no address and no token

#### Scenario: A standing address of a program from before the environments

- **WHEN** a standing address from before the environments asks for the keys again, once with a name that has an open key without an environment and once with one whose key is an asked key
- **THEN** the first stands with the key without an environment, and the second is refused

### Requirement: The first line of a run says which keys it uses, how and for which program

The line that is written when a run is let through or refused is one JSON object with these fields:

- `id`: the identifier of the run, 16 hexadecimal digits, which no other run has and which is no part of the token of the run.
- `time`: when the run was let through or refused, in UTC, in the form `2026-12-22T09:00:00Z`.
- `act`: `run`, or `stand` for a standing address.
- `environment`: the environment that the run asked for, or null when it asked for none.
- `keys`: an object for each name of the run, in its order, with `name`, `level`, which is `asked` or `open`, and `by`, which is `added` for an added key of the Mac and `added-as-a-value` for one of the scheme `variable`, each with the `level` `open`, `device` for a key that another device gave, `code` for another key when a code opened the keys, and else `presence` for an asked key and `window` for another. In the line of a refused run `level` and `by` are null.
- `refused`: null, or one word for the reason of the refusal.
- `program`: the file name of the program that the run starts, or was to start when it was refused, without its folder and without an argument, or null when the process was not told one.

#### Scenario: A run of an asked key

- **WHEN** a run of the asked key `records` of `production` is let through at 09:00:00 UTC on 2026-12-22 after a presence, and starts `/usr/bin/curl` with arguments
- **THEN** its first line holds an `id` of 16 hexadecimal digits, the time `2026-12-22T09:00:00Z`, `run`, the environment `production`, one key with the name `records`, the level `asked` and `presence`, null for `refused`, and the program `curl`

#### Scenario: Keys that are not asked for

- **WHEN** a run of `first --then second`, two keys without an environment and without a level, is let through while the keys are open by a presence
- **THEN** its first line holds null for `environment`, and the keys `first` and `second` in that order, each with the level `open` and `window`

#### Scenario: Keys that a code opened

- **WHEN** `vault-key-code part hold` opened the keys, and a run of an asked key and a run of another key are started
- **THEN** the first line of each holds `code` for its key

#### Scenario: A key that a device gave

- **WHEN** a run of the asked key `records` of `production` on a connected Mac is let through after another device gave the key
- **THEN** its first line holds the level `asked` and `device` for its key

#### Scenario: A key that a device gave beside one that a code opened

- **WHEN** `vault-key-code part hold` opened the keys of a connected Mac, another device gave `third`, which is no asked key and which the vault file of the Mac does not hold, and a run of `first --then third` is let through
- **THEN** its first line holds `code` for `first`, and the level `open` and `device` for `third`

#### Scenario: The identifiers of two runs

- **WHEN** two runs of `first` are let through
- **THEN** the `id` of the one differs from that of the other, and the token of neither run holds its `id`

#### Scenario: A standing address and a program that tells no name

- **WHEN** `vault key stand first` begins to serve, and a program other than `vault key run` is given the address and the token of a run without telling the name of a program
- **THEN** the first line of the standing address holds `stand` and that of the run holds `run`, and each holds null for `program`

#### Scenario: The time of a refusal

- **WHEN** a run is started at 09:00:00 UTC on 2026-12-22 while the keys are not open, and the person cancels the prompt at 09:00:20
- **THEN** its line holds the time `2026-12-22T09:00:20Z`

#### Scenario: The word of each refusal

- **WHEN** runs are refused, one after another, because no presence file holds the id of the vault, the person cancelled the prompt, the presence file does not open the vault file, no open key has the name, the name has no key for the environment, two open keys have the name, a name is given twice, the keys of the run differ in their address, the minutes of an asked key that a code opened have ended, `keyMinutes` or `askedMinutes` is outside its range, the program of the presence failed, a program other than `vault key run` asked for a run while the keys were not open, and `vault key stand` named an asked key
- **THEN** their lines hold in that order `not-enrolled`, `presence-refused`, `presence-stale`, `no-key`, `no-key-for-the-environment`, `two-keys`, `named-twice`, `keys-differ`, `new-code-needed`, `minutes-out-of-range`, `trouble`, `keys-not-open` and `asked-key`, each with null for the `level` and the `by` of each key, each but the last two with the file name of the program that `vault key run` was to start, and the record file holds no line of an end of one of them

#### Scenario: An added key

- **WHEN** a run of an added key of the Mac is let through while no process held keys, and in another run after a code opened the keys of the vault
- **THEN** each line holds that key with `open` and `added`

#### Scenario: An added key of the scheme `variable`

- **WHEN** a run of an added key of the scheme `variable` is let through
- **THEN** its line holds that key with `open` and `added-as-a-value`

### Requirement: A maker is given to no command

A maker is a key with which the vault makes other keys of the same service. No run, no standing address and no approval SHALL get its value: the process that holds the keys SHALL take the entry as no key, and a device that is asked for it SHALL answer as for a name that no key of its vault has.

#### Scenario: A run that names a maker

- **WHEN** a vault holds the key `records` and the maker `records-maker`, a run names `records-maker`, and `vault key stand` names it
- **THEN** each ends with 1, its message names `records-maker`, no command is started, and no address stands

#### Scenario: A key and a maker of one name

- **WHEN** a vault holds a key and a maker that are both named `records` and have no environment, and the command of a run of `records` sends a request
- **THEN** the service receives the value of the key

#### Scenario: An approval that names a maker

- **WHEN** an approval of a run for `records-maker` waits, and a person opens the popup of a device whose vault holds that maker and no other entry of the name
- **THEN** the card says that the vault of the device has no such key, and the answer that the person sends holds no value

### Requirement: `vault key` does its act in the process of `vault`

On macOS and on Linux, `vault key <act>`, for the acts `add`, `list` and `remove` without `--vault` among the words after them, and for `run`, `stand`, `record`, `state`, `lock` and `enroll` with whatever words, SHALL do the act in the process that `vault` was started as, with its parent, its environment, its working folder, its terminal and its streams. The act SHALL take each word that follows it as it was given and in their order, and `vault` SHALL read none of them before it, other than a first one that asks for the help and `--vault` at the first three acts. It SHALL start no file named `vault-key`. What started `vault` SHALL get the status that the requirements of the act give, or the signal that ended the act. What the act writes SHALL not begin with `vault: `, with which the messages of the other commands begin.

#### Scenario: The words of a run

- **WHEN** a key `records` of `production` is open and `vault key run records --environment production ADDRESS TOKEN -- sh -c 'echo "a b"' '' --vault` is run
- **THEN** `sh` is started with the words `-c`, `echo "a b"`, an empty word and `--vault`, in that order, and with the variables `ADDRESS` and `TOKEN`

#### Scenario: Each act

- **WHEN** on a computer whose keys are not open, `vault key add records --scheme variable` with a value piped into it, `vault key list`, `vault key run records VALUE -- true`, `vault key record`, `vault key state`, `vault key lock`, `vault key stand records` and `vault key remove records` are run in that order, and then `vault key list`
- **THEN** the add ends with 0, the list names `records`, the run ends with 0, the record holds the line of the add and the line of the run, the state ends with 3, the lock ends with 0, the standing address ends with 2, the removal ends with 0, and the last list names no key

#### Scenario: The enrollment

- **WHEN** `vault key enroll` is run in a terminal and the master password of the vault is typed, and `vault key enroll x` is run
- **THEN** the first ends with 0 and the presence file holds the id of the vault, and the second ends with 2 and writes no presence file

#### Scenario: A word of the help that is not the first

- **WHEN** `vault key remove records --help` and `vault key remove records -h` are run while an added key `records` is there
- **THEN** each ends with 2, writes nothing on the standard output, and `vault key list` still names `records`

#### Scenario: A word of the help that is the first

- **WHEN** `vault key run --help` and `vault key run -h x` are run
- **THEN** each prints the lines of the help for the group `key` and ends with 0

#### Scenario: The status of an act

- **WHEN** a program starts `vault key state` while no process holds the keys, and `vault key run` of an open key with a command that ends with 7
- **THEN** the program gets the status 3 of the first and 7 of the second

#### Scenario: A signal that ends an act

- **WHEN** `vault key stand records` serves its address and gets the signal 15
- **THEN** what started `vault` gets a process that the signal 15 ended

#### Scenario: A value on the standard input

- **WHEN** `vault key add records --scheme bearer --url https://example.com` is run with a value piped into it
- **THEN** a run of `records` sends its requests with that value

#### Scenario: What an act has of `vault`

- **WHEN** `vault key run records VALUE -- <command>` of an added key of the scheme `variable` is run in a terminal, in a folder that is not the folder of `vault`, with a variable `MARK` that holds `1`, and with its standard output and its standard error each sent to a file
- **THEN** the command runs in that folder, has `MARK` with `1`, has that terminal as its controlling terminal, and what it writes on its standard output and on its standard error is in those two files

#### Scenario: The process and its parent

- **WHEN** a program named `claude` starts `vault key add records --scheme variable` with a value piped into it
- **THEN** the line of the add in the record file holds `claude` as its `program`

#### Scenario: Programs named `vault-key`

- **WHEN** `vault` is started through a link to a link in another folder, a program `vault-key` is in that folder, one is beside the file of `vault` and one is first on the `PATH`, and each of the nine acts is run, `vault key run` once with an added key and once with a key of the vault while no process holds the keys
- **THEN** none of the three programs was started, and each act ends as it does without them

#### Scenario: `--vault` at another act

- **WHEN** `vault key run records --vault ADDRESS TOKEN -- true`, `vault key stand records --vault`, `vault key record --vault`, `vault key state --vault`, `vault key lock --vault` and `vault key enroll --vault` are run
- **THEN** each ends with 2, writes nothing on the standard output, and opens neither the terminal nor the file of the vault

#### Scenario: The lines of a refusal

- **WHEN** `vault key lock x` is run, and `vault key run records ADDRESS TOKEN -- true` where no presence file holds the id of the vault
- **THEN** each writes its message on the standard error, and no line of it begins with `vault: `

### Requirement: `vault key` refuses a word that is no act

`vault key` with a first word that is none of the nine acts, and neither `--help` nor `-h`, SHALL write the forms of the nine commands on the standard error, end with 64 and start nothing, whatever words follow, a word of the help among them.

#### Scenario: A word that is no act

- **WHEN** `vault key show`, `vault key added`, `vault key Run`, `vault key ''`, `vault key show records` and `vault key show --help` are run while no process holds the keys
- **THEN** each writes the forms of the nine commands on the standard error and nothing on the standard output, ends with 64, and no process holds the keys after it

### Requirement: `vault key` is of macOS and of Linux

On Windows, `vault key <act>` SHALL write `vault key 는 macOS 와 Linux 에서 씁니다. Windows 에서는 WSL 안에서 쓰세요.` on the standard error, end with 1 and start nothing. This does not hold for `add`, `list` and `remove` with `--vault`, which are commands on the file of the vault. The help of the group is printed on Windows as on each system.

#### Scenario: Windows

- **WHEN** each of the nine acts is run as `vault key <act> records` on Windows, where a program `vault-key-presence.exe` is beside `vault` and one named `wsl.exe` is in the folder that is first on the `PATH`
- **THEN** each writes that sentence on the standard error and nothing on the standard output, and ends with 1, and neither of the two programs was started

#### Scenario: The help on Windows

- **WHEN** `vault key`, `vault key --help` and `vault key run --help` are run on Windows
- **THEN** each prints the lines of the group and ends with 0

### Requirement: `vault key` names the install on Linux when `vault-key-presence` is not beside `vault`

On Linux, where the folder that holds the file of `vault` itself holds no file `vault-key-presence`, or a link of that name whose target is gone, `vault key <act>` SHALL end with 1 before it reads a file, the terminal or its standard input and before it asks anything. It SHALL write nothing on the standard output, and on the standard error the one line `vault: vault-key-presence 가 설치되어 있지 않습니다. vault 저장소의 scripts/install-in-wsl.sh 로 설치하세요`. This holds for each of the nine acts, also for one that starts no `vault-key-presence` and for `add`, which leaves the value on its standard input unread, and not for `add`, `list` and `remove` with `--vault`. Where the file is there and the system does not start it, an act that starts it SHALL end with 1 and write on the standard error the reason that the system gives, and an act that does not start it SHALL go on. On macOS each act SHALL begin whether such a file is there or not.

#### Scenario: No file on macOS

- **WHEN** no file `vault-key-presence` is beside `vault` on macOS, no process holds the keys and no key was added, and `vault key list`, `vault key state`, `vault key lock x`, `vault key enroll x`, `vault key add` and `vault key remove` without a name, `vault key stand` without a name, `vault key record x`, and `vault key run records ADDRESS TOKEN -- true` without a presence file are run
- **THEN** the first ends with 0, the second with 3, the last with 1 and a message that names `vault key enroll`, and each other one with 2, and no output names `vault-key-presence` or a script of the install

#### Scenario: A file on macOS

- **WHEN** a program `vault-key-presence` that leaves a mark is beside `vault` on macOS, and the nine commands of the scenario "No file on macOS" are run in the same state
- **THEN** each writes the same output and ends with the same status as without that file, and no mark is there

#### Scenario: No file on Linux

- **WHEN** each of the nine acts is run as `vault key <act> records` on Linux, once with no file `vault-key-presence` beside `vault` and once with a link of that name whose target is gone
- **THEN** each ends with 1, writes nothing on the standard output, and writes on the standard error that line and no other

#### Scenario: A link to `vault`

- **WHEN** `vault key list` is run on Linux through a link to `vault`, once where `vault-key-presence` is beside the file of `vault` and not beside the link, and once where it is beside the link and not beside the file
- **THEN** the first ends with 0, and the second ends with 1 and writes that line

#### Scenario: A file that may not be run

- **WHEN** on Linux the file `vault-key-presence` beside `vault` has the mode 644, no key was added, and `vault key list` and `vault key add records --scheme variable` with a value piped into it are run
- **THEN** the list ends with 0, and the add ends with 1, adds no key, and its message on the standard error holds the words of the system for a file that may not be run

#### Scenario: An act that asks for the master password

- **WHEN** `vault key enroll` is run on Linux in a terminal, where `VAULT_FILE` names a named pipe into which nobody writes, and no file `vault-key-presence` is beside `vault`
- **THEN** it ends with 1 at once, the terminal shows that line and no prompt, and no presence file was written

#### Scenario: Acts that ask nothing

- **WHEN** on Linux a process holds the keys open, no file `vault-key-presence` is beside `vault`, and `vault key lock`, and `vault key add records --scheme variable`, once with a standard input into which nobody writes and once with a value in a pipe, are run
- **THEN** each ends with 1 at once and writes that line, the process still holds the keys open, no key was added, and the pipe still holds the whole value

#### Scenario: An act with `--vault`

- **WHEN** `vault key list --vault` is run on Linux in a terminal, no file `vault-key-presence` is beside `vault`, and the person types the master password
- **THEN** it ends with 0 and names the keys of the file of the vault

### Requirement: The refusals of `vault key` come in one order

Where more than one refusal of `vault key` holds, it gives the first of these: the word that is no act, the system that is Windows, `vault-key-presence` that is not beside `vault` on Linux, the words that the act does not take, a word that is no UTF-8.

#### Scenario: Two refusals at once

- **WHEN** `vault key show` is run on Windows, `vault key show` on Linux without `vault-key-presence` beside `vault`, `vault key lock x` on Windows, and on Linux without that file `vault key lock x` and `vault key run records ADDRESS TOKEN -- printf` with one more word that is the one byte `0xff`
- **THEN** the first and the second end with 64, the third ends with 1 and the message of macOS and of Linux, and the fourth and the fifth end with 1 and write the line that names `scripts/install-in-wsl.sh` and no other

### Requirement: `vault key` takes no word that is no UTF-8

On macOS, and on Linux where `vault-key-presence` is beside `vault`, `vault key <act>`, other than `add`, `list` and `remove` with `--vault`, with the words that the act takes, one of which is no UTF-8, wherever it stands, a word of the command of a run among them, SHALL do nothing, write `UTF-8 이 아닌 단어는 받지 않습니다.` on the standard error and end with 2. Words that the act does not take are refused as such, whether one of them is UTF-8 or not.

#### Scenario: A word of a command that is no UTF-8

- **WHEN** on macOS, and on Linux where `vault-key-presence` is beside `vault`, `vault key run records ADDRESS TOKEN -- printf` is run with one more word that is the one byte `0xff`, and `vault key run <name> ADDRESS TOKEN -- printf` and `vault key stand <name>` with that byte as the name
- **THEN** each ends with 2, writes that sentence on the standard error and starts no command, and nothing listens at the port of the standing address

#### Scenario: Such a word where the act takes no word

- **WHEN** on macOS, and on Linux where `vault-key-presence` is beside `vault`, `vault key lock` is run with one more word that is the one byte `0xff`
- **THEN** it ends with 2 and writes the line of a misuse of `lock`, and not that sentence

#### Scenario: Such a word at a command on the file of the vault

- **WHEN** `vault key list --vault` is run with one more word that is the one byte `0xff`
- **THEN** it ends with 64, and writes on the standard error `vault: 글자로 읽을 수 없는 인자입니다: ` with that word after it, and not that sentence

### Requirement: What a program of the vault tells a person to type for a key is a command of `vault key`

Where a message of `vault`, of `vault-key-code`, of the extension or of a script of the install, or `README.md` or `extension/README.md`, names a command for one of the nine acts, it SHALL name it as `vault key <act>`, with `--environment` for the environment and `--scheme` for the scheme, and with `--vault` for a key of the file of the vault. None of them SHALL hold `vault-key` followed by one of the nine acts or by `added`.

#### Scenario: The texts of the programs and of the two documents

- **WHEN** the files under `vault/src`, `vault-key/src`, `vault-key-code/src`, `extension/src` and `scripts`, `README.md` and `extension/README.md` are read
- **THEN** none holds `vault-key add`, `vault-key added`, `vault-key list`, `vault-key remove`, `vault-key run`, `vault-key stand`, `vault-key record`, `vault-key state`, `vault-key lock` or `vault-key enroll`, none holds `--in <`, `--in ` or `--key` after `vault key`, and none holds a command `vault key add`, `vault key list` or `vault key remove` with `--asked`, `--open` or `--maker` and without `--vault`

#### Scenario: The forms of a refusal of `vault key`

- **WHEN** `vault key run records ADDRESS TOKEN -- true` is run and no key `records` is there, `vault key add records` is run without a scheme and with a value piped into it, and `vault key run records` is run without a command
- **THEN** each message that names a command names it with `vault key`, the forms that the add and the run show hold `--scheme` and `--environment`, and none holds `--key` or `--in`

#### Scenario: A message of `vault` and one of `vault-key-code`

- **WHEN** `vault key add --vault` changes the level of a key, `vault key list --vault` is run on a vault without a key, `vault-key-code open` opened the keys, and the edit screen of a key at Neon is opened in a vault without a maker
- **THEN** the first message names `vault key lock`, the second `vault key add <이름> --vault`, the third `vault key state`, and the sentence of the screen names `vault key add --vault --maker`

### Requirement: `--vault` makes a command of `vault key` one on the file of the vault

`vault key add`, `vault key list` and `vault key remove` with the word `--vault` among the words after the act, wherever it stands there, SHALL be commands on the file of the vault, on each system, and on Linux also where the folder of `vault` holds no `vault-key-presence`: `vault` does their work as this spec and the spec `commands-of-the-vault` say of them, and reads and writes no added key of the computer. It SHALL read their options as those of its other commands, and end with 64 for one that it does not know, `--until` and `--access-key-id` among them. Without `--vault` the three are the commands of the spec `keys-that-a-program-adds`. `--vault` between `key` and the act SHALL count as a word that is no act.

#### Scenario: Wherever the word stands

- **WHEN** a person runs `vault key add --vault records --scheme bearer --url https://api.example.com/`, `vault key add works --scheme bearer --vault --url https://api.example.com/`, `vault key list --vault` and `vault key remove records --vault` in a terminal on a computer with the added keys `records` and `drafts`, and answers what each asks
- **THEN** each asks for the master password and ends with 0, the list names `records` and `works` and no `drafts`, the vault then holds the key `works` and no key `records`, and `vault key list` still names `records` and `drafts` alone

#### Scenario: Windows, and a computer without the program of the presence

- **WHEN** a person runs `vault key add records --vault --scheme bearer --url https://api.example.com/`, `vault key list --vault` and `vault key remove records --vault` in a terminal on Windows, on macOS, and on Linux with no file `vault-key-presence` beside `vault`, and answers what each asks
- **THEN** each ends with 0, the list names `records`, and none writes a message that names WSL or a script of the install

#### Scenario: The word before the act

- **WHEN** `vault key --vault` and `vault key --vault list` are run
- **THEN** each writes the forms of the commands of `key` on the standard error and nothing on the standard output, and ends with 64

#### Scenario: An option of an added key

- **WHEN** `vault key add records --vault --scheme bearer --url https://api.example.com/ --until 2027-06-30`, `vault key list --vault --until 2027-06-30`, `vault key add records --vault --scheme sigv4 --url https://s3.example.com/ --access-key-id AKIDEXAMPLE` and `vault key remove records --vault --in staging` are run on macOS without a controlling terminal, where `VAULT_FILE` names a named pipe into which nobody writes
- **THEN** the first two say `vault: 알 수 없는 옵션: --until`, the third `vault: 알 수 없는 옵션: --access-key-id` and the last `vault: 알 수 없는 옵션: --in` on the standard error, and each ends with 64 at once

#### Scenario: An option before the group

- **WHEN** a person runs `vault --environment staging key remove records --vault` on a vault that holds the key `records` for `staging` and without an environment, and confirms
- **THEN** the question held `records` and `staging`, and the vault holds the key `records` without an environment and not that of `staging`
