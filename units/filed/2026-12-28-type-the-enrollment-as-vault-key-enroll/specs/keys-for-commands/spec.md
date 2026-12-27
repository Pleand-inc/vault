## RENAMED Requirements

- FROM: `### Requirement: `vault-key enroll` wraps the key of the vault for the presence of a person`
- TO: `### Requirement: `vault key enroll` wraps the key of the vault for the presence of a person`
- FROM: `### Requirement: The help of `vault-key` names `vault key` for the eight acts`
- TO: `### Requirement: The help of `vault-key` names `vault key``

## MODIFIED Requirements

### Requirement: `vault key enroll` wraps the key of the vault for the presence of a person

`vault key enroll` reads the master password, or for a vault without a master password its recovery key with the prompt `복구 키: `, from the controlling terminal alone. With the right one it wraps the key of the vault so that it is unwrapped only with the presence of a person, and writes the result into the presence file, readable by its owner alone, with the id of the vault. The presence file is beside the vault file, and its path is the path of the vault file with `.presence` after it.

#### Scenario: The right password

- **WHEN** a person runs `vault key enroll` in a terminal and types the master password of the vault
- **THEN** the command ends with 0, the presence file exists with the mode 0600 and holds the id of the vault, and a run after it opens the keys after presence was given and not before

#### Scenario: The recovery key of a vault without a master password

- **WHEN** a person runs `vault key enroll` in a terminal on a vault with a passkey and no master password, and types its recovery key in lower case with spaces in place of the hyphens
- **THEN** the terminal showed `복구 키: ` and no prompt for a master password, the command ends with 0, the presence file holds the id of the vault, and a run after it opens the keys after presence was given and not before

#### Scenario: A wrong password

- **WHEN** a person runs `vault key enroll` in a terminal and types a password that does not open the vault
- **THEN** the command ends with 1, and no presence file is written or changed

#### Scenario: A wrong recovery key

- **WHEN** a person types, for a vault without a master password, the recovery key of another vault, and the master password that the vault had before
- **THEN** each time the command ends with 1, and no presence file is written or changed

#### Scenario: No terminal

- **WHEN** `vault key enroll` is started without a controlling terminal, with a password on its standard input, and again on a vault without a master password with its recovery key on its standard input
- **THEN** the command ends with 2 and reads nothing from its standard input

#### Scenario: A password as an argument

- **WHEN** `vault key enroll` is run with a word after `enroll`
- **THEN** the command ends with 2, shows how it is used, and writes no presence file

#### Scenario: A Mac that was enrolled before

- **WHEN** a person runs `vault key enroll` where a presence file exists, and types the right password
- **THEN** the presence file holds a newly wrapped key, and a run opens the keys with it

### Requirement: The presence is asked by the program beside `vault-key`

`vault-key` makes and uses the key that asks for presence through one program, `vault-key-presence` in the folder that holds the file of `vault-key` itself, which is the folder of that file and not of a link to it. It starts no program of that name from another folder. When that program ends with 3 the person cancelled the prompt, and with another status than 0 the keys are not opened. A message of `vault-key` that tells a person to run `vault key enroll` gives the path of the file `vault` in the folder that holds the file of `vault-key`, as the command to run: `이 vault 의 경로는 <path> 입니다. 그 경로로 실행하세요.`

#### Scenario: The key is made

- **WHEN** `vault-key` asks the program for a new key
- **THEN** it starts the program with `make`, and the key is the handle and the public key that the program prints

#### Scenario: A program of that name earlier in the path

- **WHEN** a run is started on an enrolled Mac with a folder first in `PATH` that holds another program named `vault-key-presence`, and no such program is beside `vault-key`
- **THEN** the run ends with 1, and the other program was not started

#### Scenario: A link to `vault-key` in another folder

- **WHEN** a run is started through a symbolic link to `vault-key`, in a folder that holds another program named `vault-key-presence`, and no such program is beside the file of `vault-key`
- **THEN** the run ends with 1, and the other program was not started

#### Scenario: The program fails without a word

- **WHEN** `vault-key-presence` ends with 1 and writes nothing to its standard error
- **THEN** the message of the failure gives the status of the program and says to install `vault` again

#### Scenario: The program ends with 3

- **WHEN** `vault-key-presence` ends with 3 when it is asked to use the key
- **THEN** the keys are not opened, and the message of the run says that the keys were not opened

#### Scenario: The program fails

- **WHEN** `vault-key-presence` ends with 1 when it is asked to use the key
- **THEN** the keys are not opened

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
- **THEN** the run ends with 1 without asking for presence, its message names `vault key enroll` and the path of the file `vault` beside the file of `vault-key`, and the command is not started

#### Scenario: The presence file does not open the vault

- **WHEN** a run is started, the person gives their presence, and the key that the presence file unwraps does not open the vault file
- **THEN** the run ends with 1, its message names `vault key enroll`, and the command is not started

#### Scenario: A run that asks for an environment

- **WHEN** `vault key run records --environment staging ADDRESS TOKEN -- <command>` is started, no process holds the keys open, and the person gives their presence
- **THEN** presence was asked once with a reason that holds `records` and `staging`, and the command is started

#### Scenario: A process that holds keys of another device alone

- **WHEN** on a connected Mac whose server cannot be reached a process holds `third`, which another device gave and the vault file of the Mac does not hold, and no other key, once a process that a run started and once one that `vault-key hold` started and whose window ended, a run of `first` is started, the person gives their presence, and a run of `third` is started
- **THEN** each time presence was asked once with a reason that holds `first`, and the commands of both runs are started

#### Scenario: Each name is an added key

- **WHEN** a run names two added keys of the Mac, and no process holds the keys open
- **THEN** no presence is asked, and the command is started

#### Scenario: An added key before a key of the vault

- **WHEN** a run names the added key `first` and then `second`, which is no added key, and no process holds the keys open
- **THEN** presence is asked once, with a reason that holds `second` and not `first`

### Requirement: Nothing that `vault-key` prints or answers holds a secret

No command of `vault-key` prints the value of a key, the key of the vault, the master password or the recovery key, to its standard output or its standard error. No answer that `vault-key` itself makes, to a command of a run or to a program that speaks to the process which holds the keys, holds one of them. Where the user name and the password of a login that another device gave go is said in the spec `logins-that-ask-another-device`.

#### Scenario: The output of the commands

- **WHEN** a person runs `vault key enroll` and types the master password, a run of a key is started and ends, and `vault key lock` is run
- **THEN** the output of the three commands holds no part of 8 characters or more of the master password, of the key of the vault in base64 or in hexadecimal, or of the value of the key

#### Scenario: The output of an enrollment with a recovery key

- **WHEN** a person runs `vault key enroll` on a vault without a master password with a wrong recovery key, and then with the right one
- **THEN** the output of the two commands holds no part of 8 characters or more of either key, with its hyphens and without them, or of the key of the vault in base64 or in hexadecimal

#### Scenario: The answers that `vault-key` makes

- **WHEN** the command of a run sends one request of each kind that is refused, and a program sends the process which holds the keys each request that it answers and one that it does not know
- **THEN** no answer holds a part of 8 characters or more of the master password, of the key of the vault in base64 or in hexadecimal, or of the value of a key

#### Scenario: The answers on a Mac that a recovery key enrolled

- **WHEN** a person ran `vault key enroll` on a vault without a master password with its recovery key, the command of a run sends one request of each kind that is refused, and a program sends the process which holds the keys each request that it answers and one that it does not know
- **THEN** no answer holds a part of 8 characters or more of the recovery key, with its hyphens and without them

### Requirement: An asked key that was not approved ends its run and leaves the keys open

When the keys are open and the person refuses the prompt for an asked key, no presence file holds the id of the vault in use, the presence file no longer opens the vault, or the program that asks for the presence fails, the run ends as a run does for the same when the keys are not open. The keys stay open, and an approval that was given before holds.

#### Scenario: The person refuses

- **WHEN** the keys are open, a run names `first --then second`, two asked keys without an approval, and the person gives their presence for `first` and cancels the prompt for `second`
- **THEN** the run ends with 1 with the message of a run whose prompt was cancelled while the keys were not open, the command is not started, a run of a key that is not asked starts its command without a presence, and so does a run of `first`

#### Scenario: No presence can be given

- **WHEN** the keys are open, a run of an asked key without an approval is started where the presence file was taken away, and another where the key that the presence file unwraps does not open the vault file
- **THEN** each run ends with 1, its message names `vault key enroll`, its command is not started, the first asks for no presence and names the path of the file `vault` beside the file of `vault-key` too, and a run of a key that is not asked starts its command without a presence

#### Scenario: The program that asks for the presence fails

- **WHEN** the keys are open, and a run of an asked key without an approval is started where the program that asks for the presence cannot be started, and another where it ends with a failure of its own
- **THEN** each run ends with 1, its message says what failed, its command is not started, and a run of a key that is not asked starts its command without a presence

### Requirement: A run on a Mac without a presence file says to give a new code when it ended an older process

When `vault key run` or `vault key stand` ended a process from before the environments and the levels, and no presence file holds the id of the vault in use, no presence can be asked. It ends with 1, and its message says to open the keys with a new code of the authenticator app, beside what it says of `vault key enroll`.

#### Scenario: A code opened the keys and no presence can be asked

- **WHEN** a process from before the environments and the levels, which `vault-key hold` started, holds the keys, no presence file holds the id of the vault in use, and a run is started, and in another case `vault key stand first`
- **THEN** each ends with 1 without asking for presence, its message says that the keys were closed because `vault-key` was updated and to give a new code, and names `vault key enroll`, no command is started, nothing listens at the port of the standing address, and the process has ended

#### Scenario: A new code after the update

- **WHEN** a process from before the environments and the levels, which `vault-key hold` started, holds the keys, `vault key lock` is run, `vault-key hold` is started with the key of the vault, and a run of a key is started
- **THEN** `vault key lock` ends with 0, the command of the run is started, no presence is asked, and the run says nothing of an update

### Requirement: `vault key` hands its words to `vault-key` and takes its place

On macOS and on Linux, `vault key <act>`, for the acts `add`, `list`, `remove`, `run`, `stand`, `record`, `state`, `lock` and `enroll`, SHALL replace itself by the file `vault-key` of the folder that holds the file of the program `vault`, after each link to that file was followed. It SHALL give it the words `part`, the act, and each word that follows the act as it was given, byte for byte and in their order. It SHALL read none of the words that follow the act, other than a first one that asks for the help, and SHALL write nothing and read nothing of its streams. `vault-key` then is the process that `vault` was, with its parent, its environment, its working folder, its terminal and its streams, and what started `vault` gets the status or the signal that `vault-key` ends with.

#### Scenario: The words of a run

- **WHEN** `vault key run records --environment production ADDRESS TOKEN -- sh -c 'echo "a b"' ''` is run
- **THEN** the file `vault-key` beside `vault` is started with the words `part`, `run`, `records`, `--environment`, `production`, `ADDRESS`, `TOKEN`, `--`, `sh`, `-c`, `echo "a b"` and an empty word, in that order

#### Scenario: A word that is no UTF-8

- **WHEN** `vault key run records ADDRESS TOKEN -- printf` is run with one more word that is the one byte `0xff`
- **THEN** the last word that `vault-key` gets is that byte

#### Scenario: Each act

- **WHEN** `vault key add`, `vault key list`, `vault key remove`, `vault key run`, `vault key stand`, `vault key record`, `vault key state`, `vault key lock` and `vault key enroll` are run, each with the word `x` after it
- **THEN** `vault-key` is started each time with `part`, that act and `x`

#### Scenario: A word of the help that is not the first

- **WHEN** `vault key remove records --help` and `vault key remove records -h` are run
- **THEN** `vault-key` is started with `part`, `remove`, `records` and that last word, and `vault` prints nothing

#### Scenario: A word of the help that is the first

- **WHEN** `vault key run --help` and `vault key run -h x` are run
- **THEN** `vault-key` is not started

#### Scenario: The status of `vault-key`

- **WHEN** `vault key state` is run and the `vault-key` beside `vault` ends with 3
- **THEN** what started `vault` gets the status 3

#### Scenario: A signal that ends `vault-key`

- **WHEN** `vault key stand records` is run and the `vault-key` beside `vault` is ended by the signal 15
- **THEN** what started `vault` gets a process that the signal 15 ended

#### Scenario: A value on the standard input

- **WHEN** `vault key add records --scheme bearer --url https://example.com` is run with a value piped into it
- **THEN** `vault-key` reads that value from its standard input, and `vault` wrote nothing on the standard output and on the standard error

#### Scenario: What `vault-key` has of `vault`

- **WHEN** `vault key record` is run in a terminal, in a folder that is not the folder of `vault`, with a variable `MARK` that holds `1`, and with its standard output and its standard error each sent to a file
- **THEN** `vault-key` runs in that folder, has `MARK` with `1`, has that terminal as its controlling terminal, and what it writes on its standard output and on its standard error is in those two files

#### Scenario: The process and its parent

- **WHEN** a program starts `vault key list`
- **THEN** `vault-key` runs with the process id that `vault` was started with, and its parent is that program

#### Scenario: Another `vault-key` on the `PATH`

- **WHEN** `vault` is started through a link to a link in another folder, and a program `vault-key` is in that folder and first on the `PATH`
- **THEN** the `vault-key` of the folder that holds the file of `vault` is started, and the other one is not

### Requirement: `vault key` refuses a word that is no act

`vault key` with a first word that is none of the nine acts, and neither `--help` nor `-h`, SHALL write the forms of the nine commands on the standard error, end with 64 and start nothing, whatever words follow, a word of the help among them.

#### Scenario: A word that is no act

- **WHEN** `vault key show`, `vault key added`, `vault key Run`, `vault key ''`, `vault key show records` and `vault key show --help` are run
- **THEN** each writes the forms of the nine commands on the standard error and nothing on the standard output, ends with 64, and `vault-key` is not started

### Requirement: `vault key` is of macOS and of Linux

On Windows, `vault key <act>` SHALL write `vault key 는 macOS 와 Linux 에서 씁니다. Windows 에서는 WSL 안에서 쓰세요.` on the standard error, end with 1 and start nothing. The help of the group is printed on Windows as on each system.

#### Scenario: Windows

- **WHEN** each of the nine acts is run as `vault key <act> records` on Windows, with a file `vault-key.exe` beside `vault`
- **THEN** each writes on the standard error that the command is of macOS and of Linux and names WSL, writes nothing on the standard output, ends with 1, and that file is not started

#### Scenario: The help on Windows

- **WHEN** `vault key`, `vault key --help` and `vault key run --help` are run on Windows
- **THEN** each prints the lines of the group and ends with 0

### Requirement: `vault key` names the install when the file of `vault-key` cannot be started

Where the folder of `vault` holds no file `vault-key`, or a link of that name whose target is gone, `vault key <act>` SHALL end with 1 and write on the standard error `vault-key 가 설치되어 있지 않습니다.` and the script that installs it: `scripts/install.sh` on macOS and `scripts/install-in-wsl.sh` on Linux. Where the file is there and the system does not start it, it SHALL end with 1 and write on the standard error the path of the file and the reason that the system gives. It SHALL write nothing on the standard output then.

#### Scenario: No file on macOS

- **WHEN** each of the nine acts is run as `vault key <act> records` on macOS and no file `vault-key` is beside `vault`
- **THEN** each ends with 1, writes nothing on the standard output, and its message on the standard error says `vault-key 가 설치되어 있지 않습니다.` and names `scripts/install.sh`

#### Scenario: No file on Linux

- **WHEN** `vault key list` is run on Linux, once with no file `vault-key` beside `vault` and once with a link of that name whose target is gone
- **THEN** each ends with 1, and its message on the standard error says `vault-key 가 설치되어 있지 않습니다.` and names `scripts/install-in-wsl.sh`

#### Scenario: A file that may not be run

- **WHEN** the file `vault-key` beside `vault` has the mode 644
- **THEN** `vault key list` ends with 1, writes nothing on the standard output, and its message on the standard error holds the path of that file and the words of the system for a file that may not be run

### Requirement: `vault-key part` does the act that `vault key` names

`vault-key part <act>` with the words that follow SHALL do, for each of the nine acts, what the requirements say of `vault key <act>` with those words. `vault-key part` with no word after it, or with a word that is none of the nine acts, SHALL do nothing, write the forms of `vault key` on the standard error and end with 2.

#### Scenario: Each act behind `part`

- **WHEN** on a computer whose keys are not open, `vault-key part add records --scheme variable` with a value piped into it, `vault-key part list`, `vault-key part run records VALUE -- true`, `vault-key part record`, `vault-key part state`, `vault-key part lock`, `vault-key part stand records` and `vault-key part remove records` are run in that order, and then `vault-key part list`
- **THEN** the add ends with 0, the list names `records`, the run ends with 0, the record holds the line of the add and the line of the run, the state ends with 3, the lock ends with 0, the standing address ends with 2 as `vault key stand` does for a key of the scheme `variable`, the removal ends with 0, and the last list names no key

#### Scenario: A word that is no act behind `part`

- **WHEN** `vault-key part`, `vault-key part hold`, `vault-key part agent` and `vault-key part added` are run
- **THEN** each ends with 2, writes the forms of `vault key` on the standard error, and starts and opens nothing

#### Scenario: The enrollment behind `part`

- **WHEN** `vault-key part enroll` is run in a terminal and the master password of the vault is typed, and `vault-key part enroll x` is run
- **THEN** the first ends with 0 and the presence file holds the id of the vault, and the second ends with 2 and writes no presence file

### Requirement: What a program of the vault tells a person to type for a key is a command of `vault key`

Where a message of `vault`, of `vault-key`, of `vault-key-code`, of the extension or of a script of the install, or `README.md` or `extension/README.md`, names a command for one of the nine acts, it SHALL name it as `vault key <act>`, with `--environment` for the environment and `--scheme` for the scheme. None of them SHALL hold `vault-key` followed by one of the nine old words, other than the line of an old word.

#### Scenario: The texts of the programs and of the two documents

- **WHEN** the files under `vault/src`, `vault-key/src`, `vault-key-code/src`, `extension/src` and `scripts`, `README.md` and `extension/README.md` are read
- **THEN** none holds `vault-key add`, `vault-key added`, `vault-key remove`, `vault-key run`, `vault-key stand`, `vault-key record`, `vault-key state` or `vault-key lock`, other than the line that `vault-key` writes for an old word, and none holds `--in <` or `--in ` after `vault key`

#### Scenario: The forms of a refusal of `vault-key`

- **WHEN** `vault key run records ADDRESS TOKEN -- true` is run and no key `records` is there, `vault key add records` is run without a scheme and with a value piped into it, and `vault key run records` is run without a command
- **THEN** each message that names a command names it with `vault key`, the forms that the add and the run show hold `--scheme` and `--environment`, and none holds `--key` or `--in`

#### Scenario: A message of `vault` and one of `vault-key-code`

- **WHEN** `vault add` changes the level of a key, and `vault-key-code open` opened the keys
- **THEN** the first message names `vault key lock`, and the second names `vault key state`

### Requirement: An old word of `vault-key` ends with the command of `vault key`

`vault-key` with the first word `add`, `added`, `remove`, `run`, `stand`, `record`, `state`, `lock` or `enroll`, whatever words follow, an old option among them, SHALL do none of the work of that word: it reads nothing of its standard input or of the terminal and no file of the vault, of the settings or of the added keys, writes no file, starts no process and asks for no presence. It SHALL write on the standard error the one line `vault-key <word> 는 vault key <act> 로 바뀌었습니다`, with `list` as the act for `added` and the word itself for each other, write nothing on the standard output, and end with 2.

#### Scenario: Each old word

- **WHEN** `vault-key add`, `vault-key remove`, `vault-key run`, `vault-key stand`, `vault-key record`, `vault-key state` and `vault-key lock` are run, each alone and each with `--help` after it, and `vault-key run records --in production ADDRESS TOKEN -- true`
- **THEN** each ends with 2, writes nothing on the standard output, and writes on the standard error the one line that names `vault key` with the same word, and no line of an old option

#### Scenario: The old word of the list

- **WHEN** `vault-key added` and `vault-key added x` are run on a computer with one added key
- **THEN** each ends with 2, writes nothing on the standard output, and its line names `vault key list`

#### Scenario: A run by the old word

- **WHEN** the keys are not open and `vault-key run records ADDRESS TOKEN -- touch made` is run
- **THEN** it ends with 2, no presence is asked, the file `made` is not there, and the record file has no new line

#### Scenario: An add by the old word

- **WHEN** `vault-key add records --scheme bearer --url https://example.com` is run with its standard input from a pipe that holds a value and that its writer keeps open
- **THEN** it ends with 2 while the pipe is open, `vault key list` names no key `records`, and the record file has no new line

#### Scenario: A removal, a lock and a standing address by the old word

- **WHEN** the keys are open, an added key `records` is there and the settings file holds a port and a token, and `vault-key remove records`, `vault-key lock` and `vault-key stand records` are run
- **THEN** each ends with 2 at once, `vault key list` still names `records`, `vault key state` ends with 0, and nothing listens at the port

#### Scenario: The old word of the enrollment

- **WHEN** `vault-key enroll`, `vault-key enroll x` and `vault-key enroll --help` are run in a terminal on a computer with a vault and a presence file, and a line is typed
- **THEN** each ends with 2 before the line is typed, the terminal shows no prompt, each writes on the standard error the one line `vault-key enroll 는 vault key enroll 로 바뀌었습니다` and nothing on the standard output, the program that asks for a presence is not started, and the presence file is as it was

#### Scenario: The old word of the enrollment without a vault

- **WHEN** `vault-key enroll` is run in a terminal on a computer that has no file of a vault
- **THEN** it ends with 2 and writes that one line, and no line about the file of the vault

### Requirement: The help of `vault-key` names `vault key`

`vault-key help`, `vault-key --help` and `vault-key -h` SHALL print a text that holds the line `키를 쓰는 명령은 vault key 로 칩니다. vault key --help 로 볼 수 있습니다.` The text SHALL hold no form of a command of `vault-key`: none for `part`, for `agent`, for `hold`, for `asking-device`, for `login` or for one of the nine old words.

#### Scenario: The help

- **WHEN** `vault-key help`, `vault-key --help` and `vault-key -h` are run
- **THEN** each ends with 0 and prints that line, and prints none of `vault-key part`, `vault-key agent`, `vault-key hold`, `vault-key asking-device`, `vault-key login`, `vault-key enroll`, `vault-key run`, `vault-key stand`, `vault-key add`, `vault-key added`, `vault-key remove`, `vault-key record`, `vault-key state` and `vault-key lock`
