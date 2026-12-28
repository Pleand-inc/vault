# keys-for-commands

## Purpose

States what a key of the vault holds, how a person puts one in, what the extension does with one, how a person enrolls a Mac, when the presence of a person is asked and for how long the keys stay open, what a command that `vault key run` starts receives, which requests are sent on and how the value of a key is attached to them, and what is refused.

A run asks at the Mac when it needs a presence for its keys, or a code. Every run does so on a Mac that is not connected, which the spec `connection-of-the-commands` describes. On a connected Mac a run asks another device in that place, and at the Mac only where the spec `runs-that-ask-another-device` says so. That spec also says how the process holds the keys that a device gave. The Mac of each scenario is not connected unless the scenario says so.

The process that holds the keys is one that `vault` started from its own file: `vault part agent` for a run, or `vault part hold <vault file>`, which a right code starts. In the scenarios `vault part hold` is given the path of the vault file in use, unless the scenario says another word.

The helper is the program that makes and uses the keys that no program can copy, and that has macOS ask for the presence of a person. On macOS it is a part of `vault`. On Linux it is `vault-key-presence` beside `vault`, which hands its act to the helper of Windows that the spec `key-program-under-wsl` describes. Where a scenario has the helper end or answer in a way that the scenario gives, a program of the test stands in its place, as the spec `checks-of-the-extension` says.

The keys are open while the window of a presence or of a code goes on. A key that another device gave is an open key too, for its own minutes, and does not make the keys open.

The process may also hold logins that another device gave. The spec `logins-that-ask-another-device` says how, and what a run, `vault key stand` and `vault part hold` do with a process that holds one.

## RENAMED Requirements

- FROM: `### Requirement: `scripts/install.sh` installs the programs of the keys and signs them`
- TO: `### Requirement: `scripts/install.sh` installs `vault` for the keys and signs it`
- FROM: `### Requirement: `vault-key-code part hold` opens the keys with the key of the vault from its standard input`
- TO: `### Requirement: `vault part hold` opens the keys with the key of the vault from its standard input`
- FROM: `### Requirement: `vault-key-code part hold` takes no word after it`
- TO: `### Requirement: `vault part hold` takes one word, the path of the vault file`
- FROM: `### Requirement: `scripts/install.sh` takes away the files `vault-key` and `vault-key-presence` of an earlier install`
- TO: `### Requirement: `scripts/install.sh` takes away the other programs of an earlier install`

## MODIFIED Requirements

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

- **WHEN** on a connected Mac whose server cannot be reached a process holds `third`, which another device gave and the vault file of the Mac does not hold, and no other key, once a process that a run started and once one that `vault part hold` started and whose window ended, a run of `first` is started, the person gives their presence, and a run of `third` is started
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

- **WHEN** `vault part hold` opened the keys, the value of `first` is changed in the vault and `third` is put into it, and within the window the command of a run of `first` sends a request and a run of `third` is started
- **THEN** the service receives the value that `first` had when `vault part hold` opened the keys, and the run of `third` ends with 1 with a message that says that the key is not among the open keys

#### Scenario: A key that changes on the device that gave it

- **WHEN** another device gave `first` to a connected Mac, its value is changed in the vault of that device an hour later, and in another case the key is taken out there, within its minutes the command of a run of `first` sends a request, and another run of `first` is started after its minutes ended
- **THEN** each time the service receives, for the first of the two runs, the value that the device gave before the change, no approval was added for that run, and one was added for the second; the second run sends the changed value where the value was changed, and its command is not started where the key was taken out

### Requirement: Nothing that the commands of the keys print or answer holds a secret

No command of `vault key` without `--vault` and no part that `vault` starts with `part` prints the value of a key, the key of the vault, the master password or the recovery key, or a part of one, to its standard output or its standard error. The one exception is the answer of the helper on its standard output, which goes to the program that started it alone and holds what `open` opened. No answer that the address of a run itself makes to a command, and none that the process which holds the keys makes to a program that speaks to it, holds one of them or a part of one. Where the user name and the password of a login that another device gave go is said in the spec `logins-that-ask-another-device`.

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

- **WHEN** on a connected Mac `vault part presence make`, `agree` with its handle, for which the person gives their presence, `make-asking-keys` and `sign` are run, then `vault part login ask`, whose login is given, `vault part asking-device status`, `keys`, `connect` with a connection for those keys, and `forget` of its asking device, then `vault part agent`, which opens the keys for a run by a presence, `vault part lock`, which closes them, `vault part hold` with the key of the vault, and `vault part lock` once more, and on macOS then, each by the user that it is for, `vault part code enroll` with the master password and a right first code typed at the terminal, `open` with a right code, `forget`, and `adopt` on an enrollment that the `vault-key-code` of an earlier install wrote
- **THEN** each ends with 0, and no output of one of them holds a part of 8 characters or more of the key of the vault in base64 or in hexadecimal, of the value of a key, of the master password or of the recovery key

#### Scenario: The output of a part that fails

- **WHEN** `vault part hold` is started with the key of another vault, with the key of the vault less its last character, and with the key of the vault while the settings file holds `keyMinutes: 0`, `vault part agent` where the folder of its socket cannot be made, `vault part asking-device connect` with a request that is no JSON, and, on macOS, `vault part presence open` with the sealed value of an added key and other authenticated data than it was sealed with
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

- **WHEN** `vault part hold` opened the keys of a vault that holds an asked key at 09:00, with no `keyMinutes` and no `askedMinutes` in the settings file, and a program asks the process at 09:10 whether the keys are open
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

### Requirement: `scripts/install.sh` installs `vault` for the keys and signs it

`scripts/install.sh` signs `vault` with an ad hoc signature and the hardened runtime. `vault` and the folder that it installs `vault` into have the mode 0755 after the script, owned by root, or by the user who runs the script when `VAULT_SUDO` is empty. A folder above that one keeps its owner and its mode. The script makes the code folder, which is `/Library/Application Support/vault/code`, or the folder that `VAULT_CODE_DIR` names, with that owner and that mode, and puts no program into it. When `VAULT_CODE_DIR` is not set, it gives the folder `/Library/Application Support/vault` that owner and that mode too, whether the folder existed or not. It builds and installs neither a file `vault-key`, nor a file `vault-key-code`, nor a file `vault-key-presence`. With `VAULT_STAGE_ONLY`, which makes the files of the signed update, it signs `vault` in the same way.

#### Scenario: An install

- **WHEN** `scripts/install.sh` is run on a Mac with an empty folder of the build
- **THEN** `vault` and the folder that holds it are owned by root and have the mode 0755, `codesign -dv` of `vault` names `adhoc` and `runtime`, and neither that folder nor the folder of the build holds a program `vault-key`, `vault-key-code` or `vault-key-presence`

#### Scenario: A folder above that belongs to the user

- **WHEN** `scripts/install.sh` is run on a Mac where `/usr/local` belongs to the user who runs it and has the mode 0775, and `/usr/local/bin` too
- **THEN** it ends with 0, `/usr/local/bin` is owned by root and has the mode 0755, and `/usr/local` belongs to that user and has the mode 0775

#### Scenario: The code folder of an install

- **WHEN** `scripts/install.sh` is run on a Mac where `/Library/Application Support/vault` belongs to the user who runs it, and in another run where it is not there
- **THEN** each time `/Library/Application Support/vault` and the folder `code` in it are owned by root and have the mode 0755, and `code` holds no program

#### Scenario: An install without sudo

- **WHEN** `scripts/install.sh` is run with `VAULT_SUDO` empty and `VAULT_BIN_DIR` set to a folder of the user
- **THEN** `vault` is in that folder and no `vault-key-presence`, the file and the folder are owned by that user and have the mode 0755, and `codesign -dv` of `vault` names `adhoc` and `runtime`

#### Scenario: The code folder

- **WHEN** `scripts/install.sh` is run with `VAULT_SUDO` empty and `VAULT_CODE_DIR` set to a folder of the user
- **THEN** that folder holds neither a `vault-key-code` nor a `vault-key`, is owned by that user and has the mode 0755

#### Scenario: The files of the signed update

- **WHEN** `scripts/install.sh` is run with `VAULT_STAGE_ONLY` set to a folder and with an empty folder of the build
- **THEN** that folder holds `vault` and the extension, and neither `vault-key-presence` nor `vault-key-code`, the folder of the build holds no file `vault-key-code`, and `codesign -dv` of `vault` names `adhoc` and `runtime`

### Requirement: `vault part hold` opens the keys with the key of the vault from its standard input

`vault part hold <vault file>` reads one line from its standard input, the key of the vault in base64, and reads nothing from a terminal. When that key opens the vault file that its word names, whatever `VAULT_FILE` and the configuration file name, it holds the keys of the vault that are not asked keys open for the window, counted from that moment and with the length that the settings file gives then, writes one line to its standard output that says that the keys are open, closes its standard output, and serves runs as the process that a run starts does. It asks for no presence. A run finds a key by its name among those that the process holds, whichever vault file is in use when the run is started, and says nothing of the other vault file. When the process that holds the socket is from before the environments and the levels of keys, `vault part hold` ends it as a run does, says so in the line on its standard error that a run writes, and goes on. When the process that holds the socket holds keys that another device gave, and none that a presence or a code opened, `vault part hold` ends it as `vault key lock` does and goes on, so that those keys are closed. It ends no process before the key opened the vault file and the minutes of the settings file were found within their ranges. It ends with 1, without holding a key, when the line is no key of the vault, when the key does not open the vault file, when any other process that answers the eight requests holds the socket of the keys, when the process that it ends has not ended within 10 seconds, when `keyMinutes` is outside its range, and when `askedMinutes` is outside its range or no whole number. Its message for a process that holds keys which another device gave, and that has not ended by then, is `다른 기기가 준 키를 쥔 vault 프로세스가 아직 끝나지 않았습니다. 잠시 뒤에 다시 실행하세요.`

#### Scenario: A key that opens the vault

- **WHEN** `vault part hold` is started with the key of the vault in use on its standard input, and a run of a key of that vault is started after its line appeared
- **THEN** the line says that the keys are open, no presence is asked, and the command of the run is started

#### Scenario: A key that does not open the vault

- **WHEN** `vault part hold` is started with 32 bytes in base64 that are not the key of the vault in use
- **THEN** it ends with 1, its message says that the key does not open the vault, and a run after it asks for presence

#### Scenario: A line that is no key

- **WHEN** `vault part hold` is started with an empty standard input, with a line that is no base64, or with a line of 16 bytes in base64
- **THEN** it ends with 1, and no process holds the keys

#### Scenario: A refused start beside keys that it would close

- **WHEN** `vault part hold` is started with 32 bytes in base64 that are not the key of the vault in use, again with that key while the settings file holds `keyMinutes: 0`, and a third time with it while the settings file holds `askedMinutes: 481`, once while a process holds `third`, which another device gave, and no other key, and once while a process that knows no environment holds the keys open
- **THEN** each time it ends with 1, its standard error holds no line on an update, and the process goes on with the keys that it held

#### Scenario: A terminal and an empty standard input

- **WHEN** `vault part hold` is started in a terminal with an empty standard input
- **THEN** it ends with 1, and nothing was asked at or read from the terminal

#### Scenario: What reads the line

- **WHEN** a program starts `vault part hold` with the key of the vault and reads its standard output to the end
- **THEN** the program reads the one line and reaches the end while `hold` goes on

#### Scenario: Another process holds the socket

- **WHEN** `vault part hold` is started with the key of the vault while a process holds the keys open, and in another case while one goes on whose window ended during a run that it serves
- **THEN** each time it ends with 1, its message names `vault key lock`, and the other process goes on, in the first case with its keys open

#### Scenario: A process from before the environments and the levels holds the socket

- **WHEN** `vault part hold` is started with the key of the vault while a process that knows no environment holds the keys open, and a run of a key is started after its line appeared
- **THEN** that process has ended, the standard error of `vault part hold` holds one line that says that the keys were closed because of an update, its standard output holds the line that says that the keys are open, no presence is asked, and the command of the run is started

#### Scenario: A process that holds keys of another device alone holds the socket

- **WHEN** on a connected Mac a process holds `third`, which another device gave and the vault file of the Mac does not hold, and no other key, `vault part hold` is started with the key of the vault, and runs of `first` and of `third` are started after its line appeared
- **THEN** that process has ended, no presence is asked, the command of the run of `first` is started, and the run of `third` adds an approval

#### Scenario: A process that holds keys of another device and does not end

- **WHEN** `vault part hold` is started with the key of the vault while such a process holds the socket and goes on after it was told to close, and in another case while one that knows no environment does
- **THEN** each time it ends with 1 within 15 seconds and holds no key, in the first case with that message, and in the second with `업데이트하기 전의 vault 프로세스가 아직 키를 쥐고 있습니다. 잠시 뒤에 다시 실행하세요.`

#### Scenario: The window of a hold

- **WHEN** `vault part hold` opened the keys of a vault that holds the asked key `second`, with no `keyMinutes` in the settings file, a run of `first`, which is no asked key, and one of `second` are started 470 minutes after its line, and another of `first` 481 minutes after it
- **THEN** the first asks for no presence and starts its command, the one of `second` ends with 1, and the last asks before its command is started

#### Scenario: A window from the settings file

- **WHEN** the settings file holds `keyMinutes: 60` when `vault part hold` opens the keys and is changed to `keyMinutes: 600` after its line, and a run is started 59 minutes after the line and another 61 minutes after it
- **THEN** the first asks for no presence, and the second asks before its command is started

#### Scenario: A window outside its range

- **WHEN** the settings file holds `keyMinutes: 0` or `keyMinutes: 1441`, and `vault part hold` is started with the key of the vault
- **THEN** it ends with 1, and its message names `keyMinutes` and the range from 1 to 1440

#### Scenario: Minutes of an asked key outside their range

- **WHEN** the settings file holds `askedMinutes: 0`, `askedMinutes: 481`, `askedMinutes: "60"` or `askedMinutes: 1.5`, and `vault part hold` is started with the key of the vault
- **THEN** it ends with 1, no process holds the keys, and its message names `askedMinutes` and the range from 1 to 480

#### Scenario: A vault file that is not the one in use

- **WHEN** `VAULT_FILE`, and in another case the configuration file, names one vault file, and `vault part hold` is started with the path of another one and the key of that other one, and in a run of its own with that path and the key of the named one
- **THEN** in each case the line of the first says that the keys are open, and the second ends with 1 and says that the key does not open the vault

#### Scenario: A run while the process holds the keys of another vault file

- **WHEN** `vault part hold` opened the keys of a vault file that holds `first` and no `third`, the vault file in use is another one, which holds `first` with another value and `third`, and a run of `first`, whose command sends a request, and a run of `third` are started without `VAULT_FILE`
- **THEN** no presence is asked, the service receives the value that `first` has in the vault file of `vault part hold`, the first run writes nothing on its standard error, and the second ends with 1 with a message that says that the key is not among the open keys

### Requirement: `vault part hold` takes one word, the path of the vault file

`vault part hold` with no word after `hold`, or with two, ends with 2 before it reads its standard input.

#### Scenario: A key as an argument

- **WHEN** `vault part hold` is run with the path of the vault file and a second word after it, and in another run with no word, each with a key of the vault on its standard input
- **THEN** each ends with 2, nothing was read from its standard input, and no process holds the keys

### Requirement: `vault key state` says whether the keys are open, and asks for no presence

`vault key state` writes whether the keys are open. When a presence or a code opened them, it writes the time of the day at which the window ends, with the date before it when the window ends on another day than today, and ends with 0. When a code opened the keys and an asked key is among them, it writes one more line, which says until when the asked keys are open, in the same form, or, after that, that the asked keys are closed and that a new code opens them. When a presence opened the keys, it says nothing of asked keys. For each key that another device gave and whose minutes have not ended, it writes one more line with the name of the key, its environment when it has one, and the time at which its minutes end, in the same form, and ends with 0, also when no other key is open. When no process holds the socket of the keys, and when the process that holds it has no key open, it ends with 3. When that process is from before the environments and the levels of keys, it ends with 3 too, and writes `업데이트하기 전의 vault 가 키를 쥐고 있습니다. vault 가 업데이트되어 다음 실행이 그 키를 닫습니다.` On a connected Mac it does the same when that process takes no key of another device. It starts no process, ends none and makes macOS ask for nothing.

#### Scenario: The keys are open

- **WHEN** the keys were opened at 09:00 with no `keyMinutes` in the settings file, and `vault key state` is run at 10:00
- **THEN** the command ends with 0, and its output says that the keys are open until 17:00

#### Scenario: A window that ends on another day

- **WHEN** the keys were opened at 09:00 on 2026-12-21 with `keyMinutes: 1440` in the settings file, and `vault key state` is run at 10:00 of that day
- **THEN** its output says that the keys are open until 2026-12-22 09:00

#### Scenario: Asked keys that a code opened

- **WHEN** `vault part hold` opened the keys of a vault that holds an asked key at 09:00, with no `keyMinutes` and no `askedMinutes` in the settings file, and `vault key state` is run at 09:10 and at 09:20, and in another case it opened them at 20:00 on 2026-12-21 with `keyMinutes: 1440` and `askedMinutes: 480`, and the state is asked at 20:10
- **THEN** each time it ends with 0 and writes two lines, the first of which says that the keys are open until 17:00, and the second says at 09:10 that the asked keys are open until 09:15, and at 09:20 that they are closed and that a new code opens them, and in the other case the two lines hold 2026-12-22 20:00 and 2026-12-22 04:00

#### Scenario: A code opened a vault without an asked key

- **WHEN** `vault part hold` opened the keys of a vault that holds no asked key, and `vault key state` is run
- **THEN** it ends with 0 and writes the one line that says until when the keys are open

#### Scenario: Asked keys where a presence opened the keys

- **WHEN** a presence opened the keys, an asked key was approved, and `vault key state` is run
- **THEN** it ends with 0, and its output says nothing of asked keys

#### Scenario: Keys that a device gave

- **WHEN** another device gave `first` at 09:00 and the asked key `records` of `production` at 09:05, on a connected Mac with no `keyMinutes` and no `askedMinutes` in the settings file, no other key is open, and `vault key state` is run at 09:10 and at 09:30
- **THEN** each time it ends with 0, at 09:10 it writes that `first` is open until 17:00 and `records (production)` until 09:20, and at 09:30 the line of `first` alone

#### Scenario: Keys that a device gave beside those of the vault

- **WHEN** a presence opened the keys of a connected Mac at 09:00, and in another case `vault part hold` those of a vault that holds an asked key, another device gave `third` at 09:05, with no `keyMinutes` and no `askedMinutes` in the settings file, and `vault key state` is run at 09:10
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

### Requirement: An asked key that a code opened is open for `askedMinutes` after the code

A process that `vault part hold` started asks for no presence until its window has ended. The moment at which it opened the keys is the approval of each asked key of the vault, for the minutes that `askedMinutes` of the settings file gives then. After them a run of an asked key that asks at the Mac ends with 1 without asking for presence, its message says to open the keys with a new code of the authenticator app, and its command is not started, while the keys that are not asked stay open until the window ends. A new code is a new start of `vault part hold`, and so a new approval of each asked key.

#### Scenario: Within the minutes and after them

- **WHEN** `vault part hold` opened the keys, with no `keyMinutes` and no `askedMinutes` in the settings file, a run of an asked key is started 14 minutes after its line and another 16 minutes after it, and a run of a key that is not asked is started 16 minutes after it
- **THEN** no presence is asked, the first and the third start their commands, and the second ends with 1, its message says to give a new code, and its command is not started

#### Scenario: Minutes from the settings file for the keys of a code

- **WHEN** the settings file holds `askedMinutes: 60` when `vault part hold` opens the keys and is given `askedMinutes: 480` after its line, and runs of two asked keys, `first` and `second`, are started 59 minutes after the line and again 61 minutes after it
- **THEN** both runs at 59 minutes start their commands, and both at 61 minutes end with 1 with a message that says to give a new code

#### Scenario: A new code

- **WHEN** the minutes of the asked keys ended, `vault key lock` is run, `vault part hold` is started again with the key of the vault, and a run of an asked key is started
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

- **WHEN** a process from before the environments and the levels, which a code started, holds the keys, `vault key lock` is run, `vault part hold` is started with the key of the vault, and a run of a key is started
- **THEN** `vault key lock` ends with 0, the command of the run is started, no presence is asked, and the run says nothing of an update

### Requirement: An older process that does not end ends the run

When a process from before the environments and the levels has not ended within 10 seconds after `vault key run`, `vault key stand` or `vault part hold` told it to close, that command ends with 1 without asking for presence, its message says that the older process still holds the keys and to start again, and no command is started.

#### Scenario: A process that ends late

- **WHEN** a run, and in other cases `vault key stand first` and `vault part hold` with the key of the vault, is started while a process holds the keys that knows no environment and ends 8 seconds after it was told to close, and the person gives their presence where it is asked
- **THEN** the run and the standing address asked for presence after that process had ended, the command is started, a request to the standing address is sent on, and `vault part hold` asked for none and writes that the keys are open

#### Scenario: A process that goes on

- **WHEN** a run, and in other cases `vault key stand first` and `vault part hold` with the key of the vault, is started while a process holds the keys that knows no environment and goes on after it was told to close
- **THEN** each ends with 1 within 15 seconds, its message says so, no presence was asked, no command is started, and nothing listens at the port of the standing address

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

- **WHEN** `vault part hold` opened the keys, and a run of an asked key and a run of another key are started
- **THEN** the first line of each holds `code` for its key

#### Scenario: A key that a device gave

- **WHEN** a run of the asked key `records` of `production` on a connected Mac is let through after another device gave the key
- **THEN** its first line holds the level `asked` and `device` for its key

#### Scenario: A key that a device gave beside one that a code opened

- **WHEN** `vault part hold` opened the keys of a connected Mac, another device gave `third`, which is no asked key and which the vault file of the Mac does not hold, and a run of `first --then third` is let through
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

### Requirement: What a program of the vault tells a person to type for a key is a command of `vault key`

Where a message of `vault`, of the extension or of a script of the install, or `README.md` or `extension/README.md`, names a command for one of the nine acts, it SHALL name it as `vault key <act>`, with `--environment` for the environment and `--scheme` for the scheme, and with `--vault` for a key of the file of the vault. None of them SHALL hold `vault-key` followed by one of the nine acts or by `added`.

#### Scenario: The texts of the programs and of the two documents

- **WHEN** the files under `vault/src`, `vault-file/src`, `vault-update/src`, `vault-key/src` and `scripts`, `vault-key-presence/main.swift`, the files under `src`, `account`, `content`, `options` and `popup` of `extension`, `README.md` and `extension/README.md` are read
- **THEN** none holds `vault-key add`, `vault-key added`, `vault-key list`, `vault-key remove`, `vault-key run`, `vault-key stand`, `vault-key record`, `vault-key state`, `vault-key lock` or `vault-key enroll`, none holds `--in <`, `--in ` or `--key` after `vault key`, and none holds a command `vault key add`, `vault key list` or `vault key remove` with `--asked`, `--open` or `--maker` and without `--vault`

#### Scenario: The forms of a refusal of `vault key`

- **WHEN** `vault key run records ADDRESS TOKEN -- true` is run and no key `records` is there, `vault key add records` is run without a scheme and with a value piped into it, and `vault key run records` is run without a command
- **THEN** each message that names a command names it with `vault key`, the forms that the add and the run show hold `--scheme` and `--environment`, and none holds `--key` or `--in`

#### Scenario: A message of `vault key` and one after `vault otp open`

- **WHEN** `vault key add --vault` changes the level of a key, `vault key list --vault` is run on a vault without a key, `vault otp open` opened the keys, and the edit screen of a key at Neon is opened in a vault without a maker
- **THEN** the first message names `vault key lock`, the second `vault key add <이름> --vault`, the third `vault key state`, and the sentence of the screen names `vault key add --vault --maker`

### Requirement: `vault` starts its own file with words that no person types

On macOS and on Linux `vault` SHALL take, as its first words, `part agent` for the process that holds the keys, `part asking-device` with one of `status`, `keys`, `connect` and `forget` for an act of the host on the connection of the commands, `part login ask` for the asking of a login, `part lock` to close the keys, and `part hold` with the path of a vault file to open them with the key of the vault. On macOS it SHALL also take `part presence` with one of `make`, `agree`, `make-asking-keys`, `sign` and `open` for an act of the helper, and `part code` with one of `enroll`, `open`, `forget` and `adopt` for an act of the codes, which the spec `keys-by-a-code` describes. Where it needs one of these it SHALL start its own file and no program that it finds by a name. Its own file is the one that stands, when the part is started, at the path that `vault` was started from, with each link to it followed, also when that file took the place of the one that `vault` was started as. `part` with no word after it, or with another word than `agent`, `asking-device`, `login`, `lock`, `hold` and, on macOS, `presence` and `code`, SHALL end as a command that `vault` does not know, and so SHALL each `part` on Windows. A misuse after one of these words, which a word after an act of `presence` is not, SHALL end with 2 and write one line on the standard error, which is `login 뒤에는 ask 만 적습니다.` for `login` without `ask` after it, and which names the five acts for `presence` without one of them after it. After `code` it SHALL write the forms that the spec `keys-by-a-code` gives in the place of that line. The help of `vault` and its messages SHALL hold none of these forms.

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

#### Scenario: Each word that `part` takes

- **WHEN** on macOS `vault part agent`, `vault part asking-device` with each of `status`, `keys`, `connect` and `forget`, `vault part login ask`, `vault part lock`, `vault part hold <vault file>` and `vault part presence` with each of its five acts are run, each with what it takes on its standard input, and an ordinary user runs `vault part code enroll <vault file>`, `vault part code open 123456`, `vault part code forget` and `vault part code adopt`, and in another run those before `vault part presence` are run on Linux
- **THEN** none ends with 2, as a misuse does, or with 64, as a command that `vault` does not know does

#### Scenario: A word after an act of the helper

- **WHEN** `vault part presence make x` is run on macOS
- **THEN** it ends with 0, writes the answer of `make` on the standard output, and nothing on the standard error

#### Scenario: `part` without a word that it takes

- **WHEN** `vault part`, `vault part run records ADDRESS TOKEN -- true` and `vault part Agent` are run on macOS, `vault part presence`, `vault part presence make` and `vault part code forget` on Linux, and `vault part`, `vault part hold`, `vault part lock`, `vault part code forget`, `vault part agent`, `vault part asking-device status`, `vault part login ask` and `vault part presence make` on Windows
- **THEN** each says `vault: 알 수 없는 명령 "part". vault help 를 보세요.` on the standard error, writes nothing on the standard output, ends with 64, and no process holds the keys after it

#### Scenario: A misuse after a word that it takes

- **WHEN** `vault part agent x`, `vault part asking-device`, `vault part asking-device show`, `vault part asking-device status x`, `vault part login`, `vault part login add`, `vault part login ask x`, `vault part lock x` and `vault part hold` are run
- **THEN** each ends with 2, writes one line on the standard error, which is `login 뒤에는 ask 만 적습니다.` for `vault part login` and `vault part login add`, and nothing on the standard output, and no process holds the keys after it

#### Scenario: A word that is no act of the helper

- **WHEN** `vault part presence`, `vault part presence show` and `vault part presence Make` are run on macOS
- **THEN** each ends with 2, writes nothing on the standard output and one line on the standard error, which names `make`, `agree`, `make-asking-keys`, `sign` and `open` and no `vault-key-presence`

#### Scenario: The help and the forms

- **WHEN** `vault help`, `vault part --help`, `vault key --help`, `vault otp --help`, `vault key show`, `vault key run`, `vault part agent x`, `vault part asking-device show`, `vault part login`, `vault part login ask x`, `vault part lock x`, `vault part hold` and, on macOS, `vault part presence show` and `vault part code show` are run
- **THEN** no output holds `vault part`, `part agent`, `part asking-device`, `part login`, `part lock`, `part hold`, `part presence` or `part code`, the standard error of those from `vault part agent x` on does not hold the word `part`, and that of `vault part code show` holds `vault otp enroll`, `vault otp open <6자리 코드>` and `vault otp forget`

### Requirement: The lines that a person reads name no program `vault-key`

No text that `vault`, the extension or a script of the install writes for a person, and no answer that the address of a run itself makes, SHALL name a program `vault-key` or a program `vault-key-code`. In its place it SHALL name `vault`, or the command of `vault` that the person types. The names of the file `vault-key.json` and of the file of the rules of `sudo`, `/etc/sudoers.d/vault-key-code`, stay in such a text, and that of `vault-key-presence` in one that Linux alone writes.

#### Scenario: The texts of the programs

- **WHEN** each line is read in the files under `vault/src`, `vault-file/src`, `vault-update/src`, `vault-key/src` and `scripts`, in `vault-key-presence/main.swift`, in the files under `src`, `account`, `content`, `options` and `popup` of `extension`, and in `extension/manifest.json`
- **THEN** no line that holds a letter of Hangul holds `vault-key` other than in `vault-key-presence`, `vault-key.json` and `/etc/sudoers.d/vault-key-code`, and each other line holds it in these alone, in the name `vault-key-code` of the file of the rules, in the name of another file that the vault keeps, such as `vault-key-record.jsonl`, in the name of a purpose of the cryptography and in the path of a file that a script looks for or deletes

#### Scenario: The texts that name `vault-key-presence`

- **WHEN** the same lines are read
- **THEN** outside `scripts/install-in-wsl.sh` no line with a letter of Hangul holds `vault-key-presence` but the one of `vault/src` that says on Linux that the file is not installed, and no line of the extension and none of `vault-key-presence/main.swift` holds that name

#### Scenario: What a text names in its place

- **WHEN** the command of a run sends a request with the method `CONNECT` to its address, `vault part hold` is started with the key of the vault while a process holds the keys open, and `vault otp open` is run with a right code while the enrolled vault file is gone
- **THEN** the answer to the first holds `vault 는 프록시가 아닙니다.`, the message of the second names `vault key lock`, and that of the third holds `키를 쥘 vault 프로세스가 키를 열지 못했습니다: `

#### Scenario: The names of the files that stay

- **WHEN** `vault key stand first` is started with a settings file without `standing`, `vault key list` is run on Linux where no file `vault-key-presence` is beside `vault`, and an ordinary user starts `vault part code open 123456` without `sudo`
- **THEN** the message of the first names `vault-key.json`, that of the second `vault-key-presence`, and that of the third holds no `vault-key`

#### Scenario: The first line of an answer of the address

- **WHEN** the command of a run sends a request with another token than that of the run, one with a full address as its target, one with `transfer-encoding: chunked` and one whose connection the service drops without an answer, and the command of a run of a key of the scheme `sigv4` one with a `content-length` over 64 MiB
- **THEN** the first lines of the answers are `HTTP/1.1 403 vault`, `HTTP/1.1 400 vault`, `HTTP/1.1 411 vault`, `HTTP/1.1 502 vault` and `HTTP/1.1 413 vault`, in that order

### Requirement: `scripts/install.sh` takes away the other programs of an earlier install

After `scripts/install.sh` put `vault` in place, it SHALL delete a file or a link `vault-key` in the folder that it installs `vault` into and in the code folder, a file or a link `vault-key-code` in the code folder, and a file or a link `vault-key-presence` in the folder that it installs `vault` into. It SHALL delete no file of these names in another folder, end no process, and with `VAULT_STAGE_ONLY` delete none. When a program cannot be built, these files SHALL be as they were. What the script does with the enrollment and the rule of `sudo` of an earlier install is said in the spec `keys-by-a-code`. `vault update` and the installer for macOS SHALL delete none of these files and leave that rule, so that `sudo` starts that `vault-key-code` as root without a password until the next enrollment, `vault otp forget` or `scripts/install.sh`. `vault` SHALL start none of these files. A run of the script that ends with an error after it put `vault` in place and before the deletion, such as at the connection of Chrome, leaves these files and that rule as they were, and the next run that ends with 0 deletes the files. The script deletes the file `vault-key-code` of the code folder after it did what the spec `keys-by-a-code` says of the enrollment of an earlier install.

#### Scenario: An install over an earlier one

- **WHEN** `scripts/install.sh` is run where the folder of `vault` holds a file `vault-key-presence` and a file `vault-key`, from which a process that holds the keys was started, and the code folder holds another `vault-key` and a `vault-key-code`, in another run a link stands in the place of each of the four files and leads to one of three programs of these names of somebody else in a folder of the `PATH`, and in a third a link whose target is gone stands in each of these places
- **THEN** each time the script ends with 0, the folder of `vault` holds neither a `vault-key` nor a `vault-key-presence`, the code folder holds neither a `vault-key` nor a `vault-key-code`, the process goes on, and the three programs of the other folder are as they were

#### Scenario: An install where there is none

- **WHEN** `scripts/install.sh` is run where neither folder holds a file of these names
- **THEN** the script ends with 0, and neither folder holds one after it

#### Scenario: A program that does not build

- **WHEN** the source of `vault`, and in another run `vault-key-presence/main.swift` holds an error of its language, and `scripts/install.sh` is run over an earlier install with the four files
- **THEN** each time the script ends with a status other than 0, and `vault`, `vault-key-code`, `vault-key-presence` and the two files `vault-key` have the bytes that they had

#### Scenario: A program that is not put in place

- **WHEN** `scripts/install.sh` is run over an earlier install with the four files, and the program that `VAULT_SUDO` names ends with 1 when it is to install `vault`
- **THEN** the script ends with a status other than 0, and the four files have the bytes that they had

#### Scenario: The files of the signed update

- **WHEN** `scripts/install.sh` is run with `VAULT_STAGE_ONLY` where the folder of `vault` holds a `vault-key` and a `vault-key-presence` and the code folder a `vault-key` and a `vault-key-code`
- **THEN** the four files are as they were

#### Scenario: A run that ends at the connection of Chrome

- **WHEN** `scripts/install.sh` is run over an earlier install with a `vault-key` and a `vault-key-presence` beside `vault` and a `vault-key` and a `vault-key-code` in the code folder, the connection of Chrome fails, and the script is then run again and the connection succeeds
- **THEN** the first run ends with another status than 0 and the four files and the file of the rule are as they were, and after the second run, which ends with 0, none of the four exists

#### Scenario: The program of the codes is there while its enrollment is carried over

- **WHEN** `scripts/install.sh` is run by an administrator over an earlier install whose code folder holds a file `vault-key-code` and an enrollment
- **THEN** at the moment at which `adopt` is started, the file `vault-key-code` of the code folder exists, and when the script ended with 0 it does not

#### Scenario: Files of these names in another folder

- **WHEN** `scripts/install.sh` is run where the folder that it installs `vault` into holds a file `vault-key-code`, and the code folder a file `vault-key-presence`
- **THEN** it ends with 0, and both files are as they were

#### Scenario: An update without a script of the install

- **WHEN** `vault update`, and in another run the installer for macOS, puts a new `vault` in the place of that of an earlier install, whose folder holds a `vault-key` and a `vault-key-presence` and whose code folder a `vault-key` and a `vault-key-code`, `/etc/sudoers.d/vault-key-code` holds the rule by which `vault-key-code open` runs as root, `vault key list` and a run of a key for which no process holds the keys are started with the new `vault`, and the person gives their presence
- **THEN** each time the command of the run is started, the four files and the file of the rule are as they were, and none of the four was started
