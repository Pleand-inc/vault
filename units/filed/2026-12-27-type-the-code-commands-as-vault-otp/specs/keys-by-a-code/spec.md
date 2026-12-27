## ADDED Requirements

### Requirement: `vault otp` starts `vault-key-code` through `sudo`

On macOS, `vault otp enroll` starts `sudo` with the file of `vault-key-code`, `enroll` and the path of the file of the vault that the first line of `vault where` gives. `vault otp open <code>` starts `sudo -n` with that file, `open` and the code. `vault otp forget` starts `sudo` with that file and `forget`. It gives `sudo` no other word. When `vault where` names no file of a vault, `vault otp enroll` says what `vault where` says, ends with 1 and starts nothing.

#### Scenario: Enroll

- **WHEN** `vault otp enroll` is run in a terminal, and `vault where` names `/Volumes/safe/vault.json` on its first line
- **THEN** `sudo` is started with the three words `/Library/Application Support/vault/code/vault-key-code`, `enroll` and `/Volumes/safe/vault.json`

#### Scenario: Open

- **WHEN** `vault otp open 123456` is run
- **THEN** `sudo` is started with the four words `-n`, `/Library/Application Support/vault/code/vault-key-code`, `open` and `123456`

#### Scenario: Forget

- **WHEN** `vault otp forget` is run in a terminal
- **THEN** `sudo` is started with the two words `/Library/Application Support/vault/code/vault-key-code` and `forget`

#### Scenario: A configuration file that cannot be read

- **WHEN** the configuration file holds `{`, and `vault otp enroll` is run in a terminal
- **THEN** it says `설정 파일을 읽을 수 없습니다` with the path of that file, ends with 1, and `sudo` is not started

### Requirement: `vault otp` names `sudo` and `vault-key-code` by their whole paths

`vault otp` starts the file `/usr/bin/sudo`, and names to it the file `/Library/Application Support/vault/code/vault-key-code`. It looks for neither in the folders of `PATH` or beside the file of `vault`.

#### Scenario: Another `sudo` on the search path and beside `vault`

- **WHEN** the first folder of `PATH` and the folder of the file of `vault` each hold a program `sudo` and a program `vault-key-code`, and `vault otp open 123456` is run
- **THEN** none of the four is started, and `/usr/bin/sudo` is started with `/Library/Application Support/vault/code/vault-key-code`

### Requirement: `vault otp` hands on its terminal and its streams and ends with the status of `sudo`

What `vault otp` starts has the controlling terminal, the standard input, the standard output and the standard error of `vault`. `vault otp` waits for it and ends with its status. When a signal ended it, `vault otp` ends with 128 and the number of the signal, which is 130 for the interrupt of a person who cancels. `vault otp` writes nothing after it, but for the one line of the requirement on a user that is not enrolled.

#### Scenario: A status and an output

- **WHEN** `vault otp open 123456` is run with its standard output and its standard error in two files, and what it starts writes a line to each and ends with 7
- **THEN** each file holds its line and nothing else, and `vault otp` ends with 7

#### Scenario: The standard input and the terminal

- **WHEN** `vault otp forget` is run in a terminal with a line on its standard input, and what it starts reads a line of its standard input and a line of `/dev/tty`
- **THEN** what it starts reads the line that `vault otp` was given, and the line that is typed in that terminal

#### Scenario: Ended by a signal

- **WHEN** `vault otp forget` is run in a terminal, and the signal 2 ends what it starts
- **THEN** `vault otp` ends with 130

### Requirement: `vault otp` refuses words that no act takes

`vault otp` ends with 64, starts nothing, writes nothing on the standard output and writes the three forms `vault otp enroll`, `vault otp open <6자리 코드>` and `vault otp forget` on the standard error when the word after `otp` is none of `enroll`, `open` and `forget`, when `open` is not followed by one word of six digits and nothing else, and when a word or an option follows `enroll` or `forget`. `--help` and `-h` are no such option: the spec `commands-of-the-vault` gives what they print.

#### Scenario: An act that the group does not have

- **WHEN** `vault otp show` is run
- **THEN** it ends with 64, the standard error holds the three forms, the standard output holds nothing, and `sudo` is not started

#### Scenario: A code of another form

- **WHEN** `vault otp open`, `vault otp open 12345`, `vault otp open 12345a` and `vault otp open 123456 7` are run
- **THEN** each ends with 64, its message holds the three forms, and `sudo` is not started

#### Scenario: A word or an option after `enroll` or `forget`

- **WHEN** `vault otp enroll /Volumes/safe/vault.json`, `vault otp enroll --yes`, `vault otp forget now` and `vault otp forget --yes` are run in a terminal
- **THEN** each ends with 64, its message holds the three forms, and `sudo` is not started

### Requirement: `vault otp` is of macOS alone

On another system than macOS, `vault otp enroll`, `vault otp open <code>` and `vault otp forget` end with 1, start nothing, and say that codes of an authenticator app open keys on macOS alone.

#### Scenario: Windows and Linux

- **WHEN** `vault otp enroll`, `vault otp open 123456` and `vault otp forget` are run on Windows and on Linux
- **THEN** each ends with 1, its message says that codes open keys on macOS alone, and no program is started

### Requirement: `vault otp enroll` and `vault otp forget` run in a controlling terminal alone

`sudo` asks the person for a password at `enroll` and at `forget`. Without a controlling terminal each of the two ends with 2, starts nothing, and writes the sentence that a command of the vault writes without one, which the spec `commands-of-the-vault` gives. `vault otp open` needs no controlling terminal.

#### Scenario: Enroll and forget without a terminal

- **WHEN** `vault otp enroll` and `vault otp forget` are run without a controlling terminal
- **THEN** each writes `vault: 터미널에서 직접 실행하세요. 비밀번호는 제어 터미널로만 입력받습니다` on the standard error, ends with 2, and `sudo` is not started

#### Scenario: Open without a terminal

- **WHEN** `vault otp open 123456` is run without a controlling terminal
- **THEN** `sudo` is started

### Requirement: `vault otp` names the install when the file of `vault-key-code` is not there

When `/Library/Application Support/vault/code/vault-key-code` is no file, `vault otp enroll`, `vault otp open <code>` and `vault otp forget` end with 1 and start nothing. The message says that the program of the codes is not installed and names `scripts/install.sh`.

#### Scenario: No file

- **WHEN** the code folder holds no `vault-key-code`, and `vault otp enroll` and `vault otp forget` are run in a terminal and `vault otp open 123456` without one
- **THEN** each ends with 1, its message says that the program of the codes is not installed and names `scripts/install.sh`, and `sudo` is not started

### Requirement: The refusals of `vault otp` come in one order

Where more than one refusal of `vault otp` holds, it gives the first of these: the words that no act takes, the system that is not macOS, the missing controlling terminal, the missing file of `vault-key-code`, the file of the vault that `vault where` does not name.

#### Scenario: Two refusals at once

- **WHEN** `vault otp open 12345` is run on Windows, `vault otp enroll` on Windows without a console, `vault otp enroll now` on macOS without a controlling terminal, `vault otp enroll` on macOS without a controlling terminal and without the file of `vault-key-code`, and `vault otp enroll` on macOS in a terminal without that file and with a configuration file that holds `{`
- **THEN** the first ends with 64, the second with 1 and the message of macOS alone, the third with 64, the fourth with 2, and the fifth with 1 and the message that names `scripts/install.sh`

### Requirement: `vault otp open` says that the user is not enrolled when `sudo` asks for a password

The rule of `sudo` of an enrollment is what lets `sudo -n` start `vault-key-code open` without a password. When `sudo` writes that a password is required and starts nothing, `vault otp open` ends with the status of `sudo` and writes, after what `sudo` wrote, that this user is not enrolled for codes and that `vault otp enroll` enrolls. It writes no such line for another refusal of `sudo`, and none when `vault-key-code` was started. `vault otp open` starts `sudo` with `LC_ALL=C`, so that `sudo` writes that line as `sudo: a password is required`.

#### Scenario: No rule for the user

- **WHEN** `vault otp open 123456` is run by a user for whom no rule of `sudo` names the file, so that `sudo -n` writes `sudo: a password is required` and ends with 1
- **THEN** `vault otp open` ends with 1, and its last line says that this user is not enrolled and names `vault otp enroll`

#### Scenario: Another refusal of `sudo`

- **WHEN** `vault otp open 123456` is run, and `sudo` writes `sudo: unable to open /etc/sudoers` and ends with 1
- **THEN** `vault otp open` ends with 1, and writes nothing after the line of `sudo`

#### Scenario: A code that `vault-key-code` refuses

- **WHEN** `vault otp open 123456` is run by the enrolled user with a wrong code, so that `vault-key-code` says how many wrong codes are left and ends with 1
- **THEN** `vault otp open` ends with 1, and writes nothing after the message of `vault-key-code`

#### Scenario: The language of `sudo`

- **WHEN** `vault otp open 123456` is run with `LC_ALL=ko_KR.UTF-8` and `LANG=ko_KR.UTF-8`
- **THEN** what it starts has `LC_ALL=C`

### Requirement: What `vault-key-code` tells a person to start is a command of `vault otp`

Where a message of `vault-key-code` tells a person to start `vault-key-code`, to enroll or to open the keys, it gives the command of `vault otp` to type: `vault otp enroll`, `vault otp open <6자리 코드>` or `vault otp forget`. Such a message holds neither the word `sudo` nor the path of the file of `vault-key-code`. These are the forms that it shows for words that it does not take, and the messages of a start that is not by root, of a start by root without `sudo`, of a code of another user, of no enrollment, of the twentieth wrong code and of an enrollment that ended with 0. The message of a file of the vault that cannot be read names `vault where`, and does not say to write a path after `enroll`.

#### Scenario: Words that it does not take

- **WHEN** `vault-key-code` is run with no word, with `show`, with `open 12345` and with `forget now`
- **THEN** each message holds the three forms of `vault otp`, and holds neither `sudo` nor `vault-key-code enroll`

#### Scenario: A finished enrollment

- **WHEN** an enrollment ends with 0
- **THEN** its message says that the user opens the keys with `vault otp open <6자리 코드>`, and holds neither `sudo` nor the path of the file

#### Scenario: The messages that named `sudo` or the path

- **WHEN** an ordinary user starts `vault-key-code forget` without `sudo`, root starts `vault-key-code enroll <vault file>` without `sudo`, `vault-key-code open` is run with a right code and the id of another user than the enrolled one, `vault-key-code open 123456` is run without an enrollment, and a code is given after the twentieth wrong one
- **THEN** each message names a command of `vault otp`, the third names `vault otp open`, and none holds the word `sudo` or the path of the file of `vault-key-code`

#### Scenario: A file of the vault that cannot be read

- **WHEN** `vault-key-code enroll` is run with the path of a file that is not there
- **THEN** its message names `vault where`, and holds neither `그 한 줄만 적으세요` nor the word `sudo`

## MODIFIED Requirements

### Requirement: `vault-key-code` does its work as root alone

Each command of `vault-key-code` ends before it reads a file, a terminal or its standard input when the user that it runs as is not root. Its message then names the command of `vault otp` that starts it.

#### Scenario: Started by an ordinary user

- **WHEN** an ordinary user starts `vault-key-code enroll <vault file>`, `vault-key-code open 123456` or `vault-key-code forget` without `sudo`, with `SUDO_UID` set by hand to their own id and with a standard input into which nobody writes
- **THEN** each command ends with 1 at once, the message of each names its command of `vault otp`, no password is asked, and no file is read or written

### Requirement: `vault-key-code enroll` is started through `sudo` by an ordinary user

`vault-key-code enroll` takes the enrolled user from the variables `SUDO_UID` and `SUDO_USER` that `sudo` sets. It ends without asking for a password when `SUDO_UID` is missing, is no number, or is 0.

#### Scenario: Started by root without `sudo`

- **WHEN** `vault-key-code enroll <vault file>` is started as root with no `SUDO_UID`, with `SUDO_UID=0`, or with `SUDO_UID=abc`
- **THEN** the command ends with 1, its message says to run `vault otp enroll` as the user of the vault, and no password is asked

#### Scenario: The user that `sudo` names

- **WHEN** `vault-key-code enroll <vault file>` is started as root with `SUDO_UID=501` and `SUDO_USER=dana`, and the enrollment ends with 0
- **THEN** the enrollment file holds the id 501, and the address of the QR code names `vault:dana`

### Requirement: Twenty wrong codes end an enrollment

`vault-key-code open` counts each word of six digits that it does not take, from the enrollment on. A code that it takes does not lower the count. The message of each refusal says how many wrong codes are left. From the twentieth wrong code on it takes no code, right or wrong, and its message says to enroll again and names `vault otp enroll`. An enrollment starts the count at 0.

#### Scenario: A wrong code

- **WHEN** `open` is run with six digits that are no right code, on an enrollment without a wrong code
- **THEN** the command ends with 1, its message says that 19 wrong codes are left, and the keys are not opened

#### Scenario: A code that was used

- **WHEN** `open` took a code on an enrollment without a wrong code, and is run again with that code
- **THEN** the message of the second command says that 19 wrong codes are left

#### Scenario: A right code between wrong ones

- **WHEN** `open` refused one code, then took a right code, and is run with a wrong code again
- **THEN** the message of the last command says that 18 wrong codes are left

#### Scenario: The twentieth wrong code

- **WHEN** `open` is run with a wrong code on an enrollment with 19 wrong codes
- **THEN** the command ends with 1, and its message says to enroll again and names `vault otp enroll`

#### Scenario: A code after the twentieth

- **WHEN** `open` is run on an enrollment with 20 wrong codes, once with the right code of the step of now and once with a wrong code
- **THEN** each command ends with 1, its message says to enroll again and names `vault otp enroll`, the keys are not opened, and the count stays 20

#### Scenario: A new enrollment

- **WHEN** a person enrolls again on an enrollment with 20 wrong codes, and `open` is run with a wrong code and then with a right code
- **THEN** the message of the first command says that 19 wrong codes are left, and the second opens the keys

### Requirement: `vault-key-code open` works for the enrolled user alone

`vault-key-code open` ends without checking the code, and counts nothing, when no enrollment file exists, and when `SUDO_UID` is not the id of the enrolled user.

#### Scenario: No enrollment

- **WHEN** `vault-key-code open 123456` is run and no enrollment file exists
- **THEN** the command ends with 1, and its message names `vault otp enroll`

#### Scenario: Another user

- **WHEN** the enrolled user has the id 501, and `vault-key-code open` is run with a right code and with a wrong code, each with `SUDO_UID=502` and with no `SUDO_UID`
- **THEN** each command ends with 1, the keys are not opened, and the count of wrong codes is what it was

### Requirement: `vault-key-code forget` takes the enrollment away

`vault-key-code forget` deletes the rule of `sudo` and then the enrollment file. It ends with 0 also when neither exists. It does not close keys that are open, and its message says so and names `vault-key lock`.

#### Scenario: An enrolled Mac

- **WHEN** `vault-key-code forget` is run on an enrolled Mac, and `open` is run after it with a right code of the old secret
- **THEN** the first command ends with 0, neither the rule nor the enrollment file exists, and the second ends with 1 and names `vault otp enroll`

#### Scenario: No enrollment

- **WHEN** `vault-key-code forget` is run and neither the rule nor the enrollment file exists
- **THEN** the command ends with 0

#### Scenario: Keys that are open

- **WHEN** `open` opened the keys, and `vault-key-code forget` is run
- **THEN** `vault-key state` of the enrolled user says that the keys are open, and the message of `forget` says that open keys stay open and names `vault-key lock`

#### Scenario: The enrollment file cannot be deleted

- **WHEN** `vault-key-code forget` is run and the enrollment file cannot be deleted
- **THEN** the command ends with 1, and the rule does not exist
