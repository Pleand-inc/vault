# keys-by-a-code

## Purpose

States how a person enrolls a Mac and an authenticator app with `vault-key-code`, what the enrollment keeps and who reads it, which code opens the keys and which is refused, how wrong codes are counted, what the process that is started receives, and how an enrollment is taken away.

A code is the one-time code of six digits that an authenticator app shows. The code folder is the folder that holds the file of `vault-key-code`. The enrolled user is the user who started `sudo` for the enrollment.

## Requirements

### Requirement: `vault-key-code` does its work as root alone

`vault-key-code enroll`, `vault-key-code open` and `vault-key-code forget` each end before they read a file, a terminal or their standard input when the user that they run as is not root. The message then names the command of `vault otp` that starts it.

#### Scenario: Started by an ordinary user

- **WHEN** an ordinary user starts `vault-key-code enroll <vault file>`, `vault-key-code open 123456` or `vault-key-code forget` without `sudo`, with `SUDO_UID` set by hand to their own id and with a standard input into which nobody writes
- **THEN** each command ends with 1 at once, the message of each names its command of `vault otp`, no password is asked, and no file is read or written

### Requirement: `vault-key-code enroll` keeps the key of the vault and a new secret after a right first code

`vault-key-code enroll <vault file>`, started through `sudo` by a person in a terminal, reads the master password, or for a vault file without a master password its recovery key with the prompt `복구 키: `, from the controlling terminal alone. With a password or a recovery key that opens the vault file it makes a secret of 20 random bytes, shows it on the terminal, and reads a first code from the terminal. With a right first code it writes the enrollment file, which holds the id of the user who started `sudo`, the path and the id of the vault file, the key of the vault, the secret, and the step of the first code as the step of the last code that was taken. An enrollment that exists is replaced whole.

#### Scenario: The right password and a right first code

- **WHEN** a person runs `sudo vault-key-code enroll <vault file>` in a terminal, types the master password of that vault, and types the code that the shown secret gives for the step of now
- **THEN** the terminal showed a QR code and a secret of 32 letters, the command ends with 0, the enrollment file holds the id of that person's user, the path and the id of the vault file, and an `open` with the code of the next step opens the keys

#### Scenario: The recovery key of a vault without a master password

- **WHEN** a person runs `sudo vault-key-code enroll <vault file>` on a vault file with a passkey and no master password, types its recovery key in lower case with spaces in place of the hyphens, and types a right first code
- **THEN** the terminal showed `복구 키: ` and no prompt for a master password, the command ends with 0, and an `open` with the code of the next step opens the keys

#### Scenario: A wrong password

- **WHEN** a person types a password that does not open the vault file
- **THEN** the command ends with 1, no secret was shown, and no enrollment file is written or changed

#### Scenario: A wrong recovery key

- **WHEN** a person types, for a vault file without a master password, the recovery key of another vault, and the master password that the vault had before
- **THEN** each time the command ends with 1, no secret was shown, and no enrollment file is written or changed

#### Scenario: A wrong first code

- **WHEN** a person types the right master password and then six digits that are no right code
- **THEN** the command ends with 1, and no enrollment file is written or changed

#### Scenario: No terminal

- **WHEN** `vault-key-code enroll <vault file>` is started without a controlling terminal, with a password on its standard input
- **THEN** the command ends with 2 and reads nothing from its standard input

#### Scenario: A password on the standard input

- **WHEN** `vault-key-code enroll <vault file>` is started in a terminal with a wrong password and a wrong code as two lines on its standard input, and a person types the right password and a right code at the terminal
- **THEN** the command ends with 0, and nothing was read from its standard input

#### Scenario: A recovery key on the standard input

- **WHEN** `vault-key-code enroll <vault file>` is started in a terminal on a vault file without a master password, with the recovery key of another vault and a wrong code as two lines on its standard input, and a person types the right recovery key and a right code at the terminal
- **THEN** the command ends with 0, and nothing was read from its standard input

#### Scenario: The first code again

- **WHEN** a person enrolled with a right first code, and `vault-key-code open` is run with the same code
- **THEN** the code is refused, and the keys are not open

#### Scenario: No vault file, or a word after it

- **WHEN** `vault-key-code enroll` is run with no word after `enroll`, or with two
- **THEN** the command ends with 2, shows how it is used, and asks for no password

#### Scenario: A Mac that was enrolled before

- **WHEN** a person enrolls, as another user and with another vault file, where an enrollment file exists
- **THEN** the enrollment file holds a new secret and the user, the path, the id and the key of the vault of the second enrollment, it holds nothing of the first, and an `open` with a code of the old secret is refused

### Requirement: `vault-key-code enroll` is started through `sudo` by an ordinary user

`vault-key-code enroll` takes the enrolled user from the variables `SUDO_UID` and `SUDO_USER` that `sudo` sets. It ends without asking for a password when `SUDO_UID` is missing, is no number, or is 0.

#### Scenario: Started by root without `sudo`

- **WHEN** `vault-key-code enroll <vault file>` is started as root with no `SUDO_UID`, with `SUDO_UID=0`, or with `SUDO_UID=abc`
- **THEN** the command ends with 1, its message says to run `vault otp enroll` as the user of the vault, and no password is asked

#### Scenario: The user that `sudo` names

- **WHEN** `vault-key-code enroll <vault file>` is started as root with `SUDO_UID=501` and `SUDO_USER=dana`, and the enrollment ends with 0
- **THEN** the enrollment file holds the id 501, and the address of the QR code names `vault:dana`

### Requirement: `vault-key-code` refuses a file of the code folder that another user than root can replace

`vault-key-code enroll` and `vault-key-code open` end, before a password is asked and before a code is checked, when the file of `vault-key-code`, or a folder above it up to the root of the disk, belongs to another user than root, or can be written by its group or by others. The file of `vault-key-code` is the file itself, with each link of the path that it was started by resolved. The two commands look at the owner and the mode of no other file of the code folder.

#### Scenario: A file or a folder that another user can replace

- **WHEN** `vault-key-code enroll <vault file>` is started where one of these belongs to an ordinary user, has the mode 0775 or has the mode 0757: the file of `vault-key-code`, the code folder, or the folder two above the code folder
- **THEN** the command ends with 1, its message names that file or that folder, and no password is asked

#### Scenario: `open` after the code folder changed

- **WHEN** an enrollment ended with 0, one of these then belongs to the enrolled user, has the mode 0775 or has the mode 0757, and `open` is run with a right code: the file of `vault-key-code`, the code folder, or the folder two above the code folder
- **THEN** the command ends with 1, its message names that file or that folder, neither `vault-key-code part lock` nor `vault-key-code part hold` was started, the code is not used and no wrong code was counted

#### Scenario: Started by a link

- **WHEN** `vault-key-code enroll <vault file>` is started by a link in a folder of an ordinary user that points to the file in the code folder, and the enrollment ends with 0
- **THEN** the rule of `sudo` names the path of the file in the code folder, and not the path of the link

#### Scenario: A `vault-key` of an earlier install in the code folder

- **WHEN** the code folder holds a file `vault-key` with the mode 0777, which its group and others can write, and `vault-key-code enroll <vault file>` and then `open` with a right code are run
- **THEN** each ends with 0, and the keys are open

### Requirement: The enrollment file is read by its owner alone

The enrollment file is `enrollment.json` in the folder `enrollment` of the code folder. `vault-key-code` gives the folder the mode 0700 and the file the mode 0600 each time it writes the file.

#### Scenario: After an enrollment

- **WHEN** an enrollment ended with 0
- **THEN** the folder `enrollment` has the mode 0700, and `enrollment.json` has the mode 0600

#### Scenario: A folder that was wider

- **WHEN** the folder `enrollment` exists with the mode 0755, and an enrollment ends with 0
- **THEN** the folder has the mode 0700

#### Scenario: After an `open`

- **WHEN** the folder `enrollment` was given the mode 0755 and `enrollment.json` the mode 0644 after an enrollment, and `open` is run with a wrong code
- **THEN** the folder has the mode 0700, and the file has the mode 0600

### Requirement: The secret is shown for an authenticator app, on the terminal alone

`vault-key-code enroll` writes to the controlling terminal, and not to its standard output or its standard error, a QR code of the address `otpauth://totp/vault:<name of the enrolled user>?secret=<secret>&issuer=vault&algorithm=SHA1&digits=6&period=30`, and under it the secret. The secret is written in base32 without padding, in the address as one word and under the QR code in groups of four letters. It shows the two on the alternate screen of the terminal, and clears that screen and leaves it before it ends, with whichever status.

#### Scenario: The address of the QR code

- **WHEN** a person enrolls as the user `dana`, and the secret is the 20 bytes of the text `12345678901234567890`
- **THEN** the QR code on the terminal holds `otpauth://totp/vault:dana?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ&issuer=vault&algorithm=SHA1&digits=6&period=30`, and the line under it holds `GEZD GNBV GY3T QOJQ GEZD GNBV GY3T QOJQ`

#### Scenario: The output is sent to a file

- **WHEN** a person enrolls with the standard output and the standard error of the command sent to a file
- **THEN** the QR code and the secret appear on the terminal, and the file holds neither

#### Scenario: What the terminal keeps

- **WHEN** an enrollment ends, with a right first code or with a wrong one
- **THEN** what the command wrote to the terminal holds the sequence that enters the alternate screen before the QR code, and the sequences that clear the screen and leave the alternate screen after the secret, and nothing of the QR code or of the secret outside the two

### Requirement: The rule of `sudo` lets the enrolled user start `open` with six digits, and nothing else

After it wrote the enrollment file, `vault-key-code enroll` writes the rule of `sudo`: the file `vault-key-code` in `/etc/sudoers.d`, with the mode 0440. The rule names the enrolled user by its id, root as the user that the command runs as, no password, and one command: the path of the file of `vault-key-code`, with each space of the path after a backslash, then `open` and six times `[0-9]`. The path is the one that the requirement on a file of the code folder gives. Before it writes the enrollment file, `vault-key-code` has `visudo` check the text of the rule, and ends without writing either file when `visudo` refuses it.

#### Scenario: The rule of an enrollment

- **WHEN** the user with the id 501 enrolls with the file `/Library/Application Support/vault/code/vault-key-code`
- **THEN** the rule is the one line `#501 ALL = (root) NOPASSWD: /Library/Application\ Support/vault/code/vault-key-code open [0-9][0-9][0-9][0-9][0-9][0-9]`, in the file `vault-key-code` of `/etc/sudoers.d`, and that file has the mode 0440

#### Scenario: The rule cannot be written

- **WHEN** `visudo` takes the text of the rule, and the folder of the rule cannot be written
- **THEN** the command ends with 1, its message names that folder, and the enrollment file holds the new enrollment

#### Scenario: A rule that `visudo` refuses

- **WHEN** `visudo` ends with another status than 0 for the text of the rule
- **THEN** the command ends with 1, and neither the rule nor the enrollment file is written or changed

#### Scenario: A second enrollment by another user

- **WHEN** the user with the id 502 enrolls where the rule names the user with the id 501
- **THEN** the rule names the user with the id 502 alone

### Requirement: A code is right for the step of now, the one before and the one after

A code is the six digits that RFC 6238 gives for the secret with HMAC-SHA-1 and a step of 30 seconds counted from the start of 1970. `vault-key-code` takes as right the code of the step of now, of the step before it and of the step after it, and no other.

#### Scenario: The code of the step of now

- **WHEN** the secret is the 20 bytes of the text `12345678901234567890`, the clock stands at 59 seconds after the start of 1970, and `open 287082` is run
- **THEN** the code is taken as right

#### Scenario: The code of the step before or after

- **WHEN** the clock stands in the step 100, and `open` is run with the code that the secret gives for the step 99, or for the step 101
- **THEN** the code is taken as right

#### Scenario: A code two steps away

- **WHEN** the clock stands in the step 100, and `open` is run with the code that the secret gives for the step 98, or for the step 102
- **THEN** the command ends with 1, and the keys are not opened

### Requirement: A code opens the keys once

`vault-key-code open` refuses a right code whose step is not later than the step of the last code that it took. It counts the refused code as a wrong code.

#### Scenario: The same code a second time

- **WHEN** `open` took the code of the step 100, and `open` is run again with that code within the same step
- **THEN** the second command ends with 1, its message says that the code was used, the keys are not opened again, and one wrong code was counted

#### Scenario: The code of an earlier step

- **WHEN** `open` took the code of the step 101 while the clock stood in the step 100, and `open` is run with the code of the step 100
- **THEN** the command ends with 1, and the keys are not opened again

#### Scenario: The first code of the enrollment

- **WHEN** an enrollment took the first code of the step 100, and `open` is run with that code within the step 100
- **THEN** the command ends with 1, its message says that the code was used, and the keys are not opened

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

### Requirement: `vault-key-code open` takes one word of six digits

`vault-key-code open` with no word after `open`, with two words, or with a word that is not six digits ends before it reads the enrollment file, and counts nothing.

#### Scenario: A word of another form

- **WHEN** `vault-key-code open` is run with `12345`, with `1234567`, with `12345a`, with no word, or with `123456 123456`
- **THEN** the command ends with 2, shows how it is used, and the count of wrong codes is what it was

### Requirement: `vault-key-code open` works for the enrolled user alone

`vault-key-code open` ends without checking the code, and counts nothing, when no enrollment file exists, and when `SUDO_UID` is not the id of the enrolled user.

#### Scenario: No enrollment

- **WHEN** `vault-key-code open 123456` is run and no enrollment file exists
- **THEN** the command ends with 1, and its message names `vault otp enroll`

#### Scenario: Another user

- **WHEN** the enrolled user has the id 501, and `vault-key-code open` is run with a right code and with a wrong code, each with `SUDO_UID=502` and with no `SUDO_UID`
- **THEN** each command ends with 1, the keys are not opened, and the count of wrong codes is what it was

### Requirement: A right code starts the process that holds the keys with the key of the vault on its standard input

After it took a code, `vault-key-code open` first writes the step of that code into the enrollment file. When the step cannot be written it starts nothing. Then it runs `vault-key-code part lock` and starts `vault-key-code part hold`, each from its own file and through `sudo -n -H -u` with `#` and the id of the enrolled user, with the path of the enrolled vault file in `VAULT_FILE`. When `lock` ends with another status than 0, `open` starts no `hold`, ends with 1 and writes `열려 있던 키를 vault key lock 으로 닫지 못했습니다: ` with what `lock` wrote to its standard error after it, and the code stays used. It writes the key of the vault to the standard input of `hold`, and to no argument and no variable of a program that it starts. It gives `hold` none of its own standard input, standard output and standard error. It waits for as long as `hold` neither writes that the keys are open nor ends. It ends with 0 when `hold` wrote so, and `hold` goes on after it. When `hold` ends without writing so, `open` ends with 1 and writes `vault-key-code part hold 가 키를 열지 못했습니다: ` with what `hold` wrote to its standard error after it, and the code stays used.

#### Scenario: The keys are closed

- **WHEN** no process holds the keys, and `open` is run with a right code
- **THEN** the command ends with 0, `vault key state` of the enrolled user says that the keys are open, and a run of a key of the enrolled vault starts its command with no presence asked

#### Scenario: The keys are open

- **WHEN** a process holds the keys open since 400 minutes, with no `keyMinutes` in the settings file, and `open` is run with a right code
- **THEN** `vault-key-code part lock` was run before `hold` was started, and a run 470 minutes after the code asks for no presence

#### Scenario: `hold` does not open the keys

- **WHEN** the enrolled vault file was taken away, and `open` is run with a right code and then again with the same code
- **THEN** the first command ends with 1 and writes that line with the message of `hold`, and the second says that the code was used

#### Scenario: `lock` does not close the keys

- **WHEN** `vault-key-code part lock` ends with 1 and writes a reason to its standard error, and `open` is run with a right code and then again with the same code
- **THEN** the first command ends with 1 and writes that line with the reason, `vault-key-code part hold` was not started, and the second says that the code was used

#### Scenario: `hold` neither writes nor ends

- **WHEN** `vault-key-code part hold` writes nothing for 30 seconds after `open` started it and then writes that the keys are open, and in another run then ends with 1
- **THEN** each time `open` still waits after those 30 seconds, and it then ends with 0, and in the other run with 1

#### Scenario: An enrollment of an earlier install

- **WHEN** the enrollment file is as the `vault-key-code` of an install with a file `vault-key` wrote it, with the fields `user`, `vaultFile`, `vaultId`, `vaultKey`, `secret`, `lastStep` and `wrongCodes`, and `open` is run with a right code
- **THEN** the command ends with 0, and the keys are open

#### Scenario: The step cannot be written

- **WHEN** the enrollment file cannot be written, and `open` is run with a right code
- **THEN** the command ends with 1, and neither `vault-key-code part lock` nor `vault-key-code part hold` was started

#### Scenario: Programs of the vault in other folders

- **WHEN** `open` is run with a right code, with other programs named `vault-key-code` and `vault-key` in the folder that is first in `PATH` and in the folder of `vault`, and a program named `vault-key` in the code folder
- **THEN** `lock` and `hold` were started from the file of `vault-key-code` in the code folder, and none of the others was started

#### Scenario: What the started programs are given

- **WHEN** the enrolled user has the id 501, and `open` is run with a right code and with a line of the test on its standard input
- **THEN** neither `lock` nor `hold` reads that line from its standard input, `lock` and `hold` were each started by `sudo` with `-n`, `-H`, `-u` and `#501` and with the path of the enrolled vault file in `VAULT_FILE`, and no argument and no variable of `sudo`, of `vault-key-code part lock` or of `vault-key-code part hold` holds the key of the vault, the secret or the code

#### Scenario: A program that reads what `open` writes

- **WHEN** a program starts `open` with a right code, with pipes as its standard output and its standard error, and reads both to their end
- **THEN** the program reaches the end of both when `open` ended, while `hold` goes on

### Requirement: One `open` checks a code at a time

`vault-key-code open` holds a lock on the enrollment from before it reads the enrollment file until after it wrote it. `vault-key-code enroll` holds that lock while it writes the enrollment file, and `vault-key-code forget` while it deletes it.

#### Scenario: The same right code twice at one time

- **WHEN** two `open` commands are started at one time with the same right code
- **THEN** one ends with 0, the other ends with 1 and says that the code was used, and one wrong code was counted

#### Scenario: A `forget` or an enrollment during an `open`

- **WHEN** `forget`, or the writing of a new enrollment, starts while an `open` holds the lock
- **THEN** it waits until that `open` wrote the file, and after both ended the enrollment file does not exist, or holds the new enrollment alone

### Requirement: `vault-key-code forget` takes the enrollment away

`vault-key-code forget` deletes the rule of `sudo` and then the enrollment file. It ends with 0 also when neither exists. It does not close keys that are open, and its message says so and names `vault key lock`.

#### Scenario: An enrolled Mac

- **WHEN** `vault-key-code forget` is run on an enrolled Mac, and `open` is run after it with a right code of the old secret
- **THEN** the first command ends with 0, neither the rule nor the enrollment file exists, and the second ends with 1 and names `vault otp enroll`

#### Scenario: No enrollment

- **WHEN** `vault-key-code forget` is run and neither the rule nor the enrollment file exists
- **THEN** the command ends with 0

#### Scenario: Keys that are open

- **WHEN** `open` opened the keys, and `vault-key-code forget` is run
- **THEN** `vault key state` of the enrolled user says that the keys are open, and the message of `forget` says that open keys stay open and names `vault key lock`

#### Scenario: The enrollment file cannot be deleted

- **WHEN** `vault-key-code forget` is run and the enrollment file cannot be deleted
- **THEN** the command ends with 1, and the rule does not exist

### Requirement: Nothing that `vault-key-code` writes to its output holds a secret

No command of `vault-key-code` writes the master password, the recovery key, the key of the vault or the secret to its standard output or its standard error, and none writes a code that it was given.

#### Scenario: The output of the commands

- **WHEN** a person enrolls, `open` is run with a wrong code and then with a right one, and `forget` is run
- **THEN** the standard output and the standard error of the four commands hold no part of 8 characters or more of the master password, of the key of the vault in base64 or in hexadecimal, or of the secret in base32, in base64 or in hexadecimal, and none of the first code and the two codes of `open`

#### Scenario: The output of commands that fail

- **WHEN** an enrollment ends at a wrong password, another at a wrong first code, and an `open` with a right code ends with 1 because `hold` did not open the keys
- **THEN** the standard output and the standard error of the three commands hold none of those parts and none of those codes

#### Scenario: The output of an enrollment with a recovery key

- **WHEN** a person enrolls a vault file without a master password with a wrong recovery key, and then with the right one
- **THEN** the standard output and the standard error of the two commands hold no part of 8 characters or more of either key, with its hyphens and without them, of the key of the vault in base64 or in hexadecimal, or of the secret in base32, in base64 or in hexadecimal

### Requirement: `vault otp` starts `vault-key-code` through `sudo`

On macOS, `vault otp enroll` starts `sudo` with the file of `vault-key-code`, `enroll` and the path of the file of the vault that the first line of `vault file where` gives. `vault otp open <code>` starts `sudo -n` with that file, `open` and the code. `vault otp forget` starts `sudo` with that file and `forget`. It gives `sudo` no other word. When `vault file where` names no file of a vault, `vault otp enroll` says what `vault file where` says, ends with 1 and starts nothing.

#### Scenario: Enroll

- **WHEN** `vault otp enroll` is run in a terminal, and `vault file where` names `/Volumes/safe/vault.json` on its first line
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

Where more than one refusal of `vault otp` holds, it gives the first of these: the words that no act takes, the system that is not macOS, the missing controlling terminal, the missing file of `vault-key-code`, the file of the vault that `vault file where` does not name.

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

Where a message of `vault-key-code` tells a person to start `vault-key-code`, to enroll or to open the keys, it gives the command of `vault otp` to type: `vault otp enroll`, `vault otp open <6자리 코드>` or `vault otp forget`. Such a message holds neither the word `sudo` nor the path of the file of `vault-key-code`. These are the forms that it shows for words that it does not take, and the messages of a start that is not by root, of a start by root without `sudo`, of a code of another user, of no enrollment, of the twentieth wrong code and of an enrollment that ended with 0. The message of a file of the vault that cannot be read names `vault file where`, and does not say to write a path after `enroll`.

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
- **THEN** its message names `vault file where`, and holds neither `그 한 줄만 적으세요` nor the word `sudo`

### Requirement: `vault-key-code` starts its own file as the enrolled user with words that no person types

`vault-key-code` SHALL take, as its first words, `part lock`, which closes the keys as `vault key lock` does, and `part hold`, which opens them as the spec `keys-for-commands` says. It SHALL do both as the user that it was started as, for the vault file that `VAULT_FILE` names or that this user uses, and SHALL read neither the enrollment nor the rule of `sudo` for them. `part` with no word after it, with another word, or with a word after `lock` SHALL do nothing and end with 2. The rule of `sudo` SHALL allow neither of the two, and no message of `vault-key-code` or of `vault` SHALL give one of the two as a command to type.

#### Scenario: `part lock` by an ordinary user

- **WHEN** a process holds the keys of an ordinary user open, that user starts `vault-key-code part lock` without `sudo` where the enrollment file and the file of the rule are named pipes into which nobody writes, and `vault key state` is run
- **THEN** the first ends with 0 at once, and the second says that the keys are closed and ends with 3

#### Scenario: `part hold` by an ordinary user

- **WHEN** an ordinary user starts `vault-key-code part hold` without `sudo` where the enrollment file and the file of the rule are named pipes into which nobody writes, with `VAULT_FILE` set to another vault file than the one that this user uses and the key of that other vault on its standard input, and a run of a key of that vault is started with the same `VAULT_FILE`
- **THEN** `part hold` writes at once that the keys are open, no presence is asked, and the command of the run is started

#### Scenario: Words that it does not take

- **WHEN** `vault-key-code part`, `vault-key-code part agent`, `vault-key-code part open 123456`, `vault-key-code part lock now` and `vault-key-code lock` are run while a process holds the keys open
- **THEN** each ends with 2, its message holds the three forms of `vault otp` and no `vault-key-code part`, and the keys are still open

#### Scenario: The rule of `sudo`

- **WHEN** the enrolled user runs `sudo -n` with the path of the file of `vault-key-code` and `part hold`, and with `part lock`
- **THEN** `sudo` starts neither without a password

#### Scenario: The messages of the programs

- **WHEN** each line with a letter of Hangul in the Rust files of `vault/src`, `vault-key/src` and `vault-key-code/src` is read
- **THEN** the only ones that hold `part lock` or `part hold` are the two of `vault-key-code open` that say that `vault-key-code part hold` did not open the keys and that its answer could not be read
