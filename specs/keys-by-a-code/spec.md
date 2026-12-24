# keys-by-a-code

## Purpose

States how a person enrolls a Mac and an authenticator app with `vault-key-code`, what the enrollment keeps and who reads it, which code opens the keys and which is refused, how wrong codes are counted, what the process that is started receives, and how an enrollment is taken away.

A code is the one-time code of six digits that an authenticator app shows. The code folder is the folder that holds the file of `vault-key-code`. The enrolled user is the user who started `sudo` for the enrollment.

## Requirements

### Requirement: `vault-key-code` does its work as root alone

Each command of `vault-key-code` ends before it reads a file, a terminal or its standard input when the user that it runs as is not root.

#### Scenario: Started by an ordinary user

- **WHEN** an ordinary user starts `vault-key-code enroll <vault file>`, `vault-key-code open 123456` or `vault-key-code forget` without `sudo`, with `SUDO_UID` set by hand to their own id
- **THEN** each command ends with 1, its message says to start it through `sudo`, no password is asked, and no file is read or written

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
- **THEN** the command ends with 1, its message says to start it through `sudo` as the user of the vault, and no password is asked

#### Scenario: The user that `sudo` names

- **WHEN** `vault-key-code enroll <vault file>` is started as root with `SUDO_UID=501` and `SUDO_USER=dana`, and the enrollment ends with 0
- **THEN** the enrollment file holds the id 501, and the address of the QR code names `vault:dana`

### Requirement: `vault-key-code` refuses a file of the code folder that another user than root can replace

`vault-key-code enroll` and `vault-key-code open` end, before a password is asked and before a code is checked, when the file of `vault-key-code`, the file `vault-key` beside it, or a folder above the two up to the root of the disk, belongs to another user than root, or can be written by its group or by others. The file of `vault-key-code` is the file itself, with each link of the path that it was started by resolved.

#### Scenario: A file or a folder that another user can replace

- **WHEN** `vault-key-code enroll <vault file>` is started where one of these belongs to an ordinary user, has the mode 0775 or has the mode 0757: the file of `vault-key-code`, the file `vault-key` beside it, the code folder, or the folder two above the code folder
- **THEN** the command ends with 1, its message names that file or that folder, and no password is asked

#### Scenario: `open` after the code folder changed

- **WHEN** an enrollment ended with 0, the file `vault-key` of the code folder then belongs to the enrolled user, and `open` is run with a right code
- **THEN** the command ends with 1, its message names that file, `vault-key` was not started, the code is not used and no wrong code was counted

#### Scenario: Started by a link

- **WHEN** `vault-key-code enroll <vault file>` is started by a link in a folder of an ordinary user that points to the file in the code folder, and the enrollment ends with 0
- **THEN** the rule of `sudo` names the path of the file in the code folder, and not the path of the link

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

`vault-key-code open` counts each word of six digits that it does not take, from the enrollment on. A code that it takes does not lower the count. The message of each refusal says how many wrong codes are left. From the twentieth wrong code on it takes no code, right or wrong, and its message says to enroll again and gives the path of the file of `vault-key-code`. An enrollment starts the count at 0.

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
- **THEN** the command ends with 1, and its message says to enroll again and gives the path of the file of `vault-key-code`

#### Scenario: A code after the twentieth

- **WHEN** `open` is run on an enrollment with 20 wrong codes, once with the right code of the step of now and once with a wrong code
- **THEN** each command ends with 1, its message says to enroll again and gives the path of the file of `vault-key-code`, the keys are not opened, and the count stays 20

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
- **THEN** the command ends with 1, and its message names `vault-key-code enroll` and gives the path of the file of `vault-key-code`

#### Scenario: Another user

- **WHEN** the enrolled user has the id 501, and `vault-key-code open` is run with a right code and `SUDO_UID=502`, or with no `SUDO_UID`
- **THEN** the command ends with 1, the keys are not opened, and the count of wrong codes is what it was

### Requirement: A right code starts the process that holds the keys with the key of the vault on its standard input

After it took a code, `vault-key-code open` first writes the step of that code into the enrollment file. When the step cannot be written it starts nothing. Then it runs `vault-key lock` and starts `vault-key hold`, each from the file `vault-key` in the code folder and through `sudo -n -H -u` with `#` and the id of the enrolled user, with the path of the enrolled vault file in `VAULT_FILE`. It writes the key of the vault to the standard input of `hold`, and to no argument and no variable of a program that it starts. It gives `hold` none of its own standard input, standard output and standard error. It ends with 0 when `hold` wrote that the keys are open, and `hold` goes on after it. When `hold` ends without writing so, `open` ends with 1 and gives what `hold` wrote to its standard error, and the code stays used.

#### Scenario: The keys are closed

- **WHEN** no process holds the keys, and `open` is run with a right code
- **THEN** the command ends with 0, `vault-key state` of the enrolled user says that the keys are open, and a run of a key of the enrolled vault starts its command with no presence asked

#### Scenario: The keys are open

- **WHEN** a process holds the keys open since 400 minutes, with no `keyMinutes` in the settings file, and `open` is run with a right code
- **THEN** `vault-key lock` was run before `hold` was started, and a run 470 minutes after the code asks for no presence

#### Scenario: `hold` does not open the keys

- **WHEN** the enrolled vault file was taken away, and `open` is run with a right code and then again with the same code
- **THEN** the first command ends with 1 and gives the message of `hold`, and the second says that the code was used

#### Scenario: The step cannot be written

- **WHEN** the enrollment file cannot be written, and `open` is run with a right code
- **THEN** the command ends with 1, and neither `vault-key lock` nor `vault-key hold` was started

#### Scenario: A program named `vault-key` in another folder

- **WHEN** `open` is run with a right code, with another program named `vault-key` in the folder that is first in `PATH` and in the folder of `vault`
- **THEN** `lock` and `hold` were started from the file `vault-key` in the code folder, and neither of the other two was started

#### Scenario: What the started programs are given

- **WHEN** the enrolled user has the id 501, and `open` is run with a right code
- **THEN** `lock` and `hold` were each started by `sudo` with `-n`, `-H`, `-u` and `#501` and with the path of the enrolled vault file in `VAULT_FILE`, and no argument and no variable of `sudo`, of `vault-key lock` or of `vault-key hold` holds the key of the vault, the secret or the code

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

`vault-key-code forget` deletes the rule of `sudo` and then the enrollment file. It ends with 0 also when neither exists. It does not close keys that are open, and its message says so and names `vault-key lock`.

#### Scenario: An enrolled Mac

- **WHEN** `vault-key-code forget` is run on an enrolled Mac, and `open` is run after it with a right code of the old secret
- **THEN** the first command ends with 0, neither the rule nor the enrollment file exists, and the second ends with 1 and names `vault-key-code enroll`

#### Scenario: No enrollment

- **WHEN** `vault-key-code forget` is run and neither the rule nor the enrollment file exists
- **THEN** the command ends with 0

#### Scenario: Keys that are open

- **WHEN** `open` opened the keys, and `vault-key-code forget` is run
- **THEN** `vault-key state` of the enrolled user says that the keys are open, and the message of `forget` says that open keys stay open and names `vault-key lock`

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
