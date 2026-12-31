# keys-by-a-code

## Purpose

States how a person enrolls a Mac and an authenticator app with `vault otp`, what the enrollment keeps and who reads it, which code opens the keys and which is refused, how wrong codes are counted, what the process that is started receives, and how an enrollment is taken away.

A code is the one-time code of six digits that an authenticator app shows. The enrolled user is the user who started `sudo` for the enrollment. The account of the codes is the user `_vaultotp` of the Mac, which nobody signs in as and which is not root. The code folder is `/Library/Application Support/vault/code`.

A person types `vault otp enroll`, `vault otp open <code>` and `vault otp forget`. Each starts the file of `vault` once more through `sudo`, as `vault part code enroll <vault file>`, `vault part code open <code>` or `vault part code forget`. `vault part install`, the last step of an install that the spec `install-of-the-vault` describes, starts `vault part code adopt`. In this spec `enroll`, `open`, `forget` and `adopt` without `vault otp` before them are these four, `lock` is `vault part lock`, and `hold` is `vault part hold <vault file>`.

## Requirements

### Requirement: `vault part code` does each act as the one user that the act is for

`enroll`, `forget` and `adopt` are for root, and `open` is for the account of the codes. Each ends before it reads a file, a terminal or its standard input when the user that it runs as is another one. The message then names the command of `vault otp` that starts it, and for `adopt` `vault otp enroll`.

#### Scenario: Started by an ordinary user

- **WHEN** an ordinary user starts `vault part code enroll <vault file>`, `vault part code open 123456`, `vault part code forget` or `vault part code adopt` without `sudo`, with `SUDO_UID` set by hand to their own id and with a standard input into which nobody writes
- **THEN** each command ends with 1 at once, the message of each names its command of `vault otp`, no password is asked, and no file is read or written

#### Scenario: Started by the user of another act

- **WHEN** root starts `vault part code open 123456`, and the account of the codes starts `vault part code enroll <vault file>`, `vault part code forget` and `vault part code adopt`
- **THEN** each command ends with 1, no file is read or written, and the message of the first names `vault otp open`, that of the second and of the fourth `vault otp enroll`, and that of the third `vault otp forget`

### Requirement: `vault part code enroll` keeps the key of the vault and a new secret after a right first code

`vault part code enroll <vault file>`, started through `sudo` by a person in a terminal, reads the master password, or for a vault file without a master password its recovery key with the prompt `복구 키: `, from the controlling terminal alone. With a password or a recovery key that opens the vault file it makes a secret of 20 random bytes, shows it on the terminal, and reads a first code from the terminal. With a right first code it writes the enrollment file, which holds the id of the user who started `sudo`, the path and the id of the vault file, the key of the vault, the secret, and the step of the first code as the step of the last code that was taken. An enrollment that exists is replaced whole.

#### Scenario: The right password and a right first code

- **WHEN** a person runs `vault otp enroll` in a terminal, types the master password of that vault, and types the code that the shown secret gives for the step of now
- **THEN** the terminal showed a QR code and a secret of 32 letters, the command ends with 0, the enrollment file holds the id of that person's user, the path and the id of the vault file, and an `open` with the code of the next step opens the keys

#### Scenario: The recovery key of a vault without a master password

- **WHEN** a person runs `vault otp enroll` on a vault file with a passkey and no master password, types its recovery key in lower case with spaces in place of the hyphens, and types a right first code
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

- **WHEN** `vault part code enroll <vault file>` is started without a controlling terminal, with a password on its standard input
- **THEN** the command ends with 2 and reads nothing from its standard input

#### Scenario: A password on the standard input

- **WHEN** `vault part code enroll <vault file>` is started in a terminal with a wrong password and a wrong code as two lines on its standard input, and a person types the right password and a right code at the terminal
- **THEN** the command ends with 0, and nothing was read from its standard input

#### Scenario: A recovery key on the standard input

- **WHEN** `vault part code enroll <vault file>` is started in a terminal on a vault file without a master password, with the recovery key of another vault and a wrong code as two lines on its standard input, and a person types the right recovery key and a right code at the terminal
- **THEN** the command ends with 0, and nothing was read from its standard input

#### Scenario: The first code again

- **WHEN** a person enrolled with a right first code, and `open` is run with the same code
- **THEN** the code is refused, and the keys are not open

#### Scenario: No vault file, or a word after it

- **WHEN** `vault part code enroll` is run with no word after `enroll`, or with two
- **THEN** the command ends with 2, shows how it is used, and asks for no password

#### Scenario: A Mac that was enrolled before

- **WHEN** a person enrolls, as another user and with another vault file, where an enrollment file exists
- **THEN** the enrollment file holds a new secret and the user, the path, the id and the key of the vault of the second enrollment, it holds nothing of the first, and an `open` with a code of the old secret is refused

### Requirement: `vault part code enroll` is started through `sudo` by an ordinary user

`enroll` takes the enrolled user from the variables `SUDO_UID` and `SUDO_USER` that `sudo` sets. It ends without asking for a password when `SUDO_UID` is missing, is no number, or is 0.

#### Scenario: Started by root without `sudo`

- **WHEN** `vault part code enroll <vault file>` is started as root with no `SUDO_UID`, with `SUDO_UID=0`, or with `SUDO_UID=abc`
- **THEN** the command ends with 1, its message says to run `vault otp enroll` as the user of the vault, and no password is asked

#### Scenario: The user that `sudo` names

- **WHEN** `vault part code enroll <vault file>` is started as root with `SUDO_UID=501` and `SUDO_USER=dana`, and the enrollment ends with 0
- **THEN** the enrollment file holds the id 501, and the address of the QR code names `vault:dana`

### Requirement: `vault` enrolls and opens by a code only from a file that root alone can replace

`enroll`, `adopt` and `open` end, before a password is asked and before a code is checked, when the file of `vault`, a folder above it up to the root of the disk, the code folder or a folder above that one belongs to another user than root, or can be written by its group or by others. The file of `vault` is the file itself, with each link of the path that it was started by resolved. The code folder is the folder itself, with each link of its path resolved, and where it is not there yet, the nearest folder above its place that is. The three read the owner and the mode of these, no access control list of macOS, and nothing of another file. The message names what can be replaced. Where more than one can be replaced, it names the first that the look meets, from the file of `vault` up to the root of the disk and then from the code folder up. For `/Library/Application Support/vault/bin/vault`, the folder `bin` that holds it and the folder `vault` that holds `bin` and the code folder, and for a file of `vault` that lies elsewhere and each folder above that one, it says to install `vault` again and names the installer and `scripts/install.sh`, which put `vault` where root alone can replace it. For the code folder, and for a folder above the folder `vault`, it says that root alone has to be able to write that folder, and does not name the script. `forget` does its work whoever can replace these. An `adopt` on a Mac without an enrollment file ends with 0 before this look, and writes nothing.

#### Scenario: A file or a folder that another user can replace

- **WHEN** `vault part code enroll <vault file>`, and in another run `vault part code adopt`, is started as root where one of these belongs to an ordinary user, has the mode 0775 or has the mode 0757: the file of `vault`, the folder that holds it, the folder two above that one, the code folder, or the folder two above the code folder
- **THEN** the command ends with 1, its message names that file or that folder, no password is asked, and neither the rules nor the enrollment file is written or changed

#### Scenario: What the message says to do

- **WHEN** `vault part code enroll <vault file>` is started as root by `/Library/Application Support/vault/bin/vault` where one of these belongs to an ordinary user: that file, the folder `bin` that holds it, or the folder `vault` that holds `bin`, and in other runs the code folder, or the folder that holds the folder `vault`
- **THEN** the message of each of the first three says to install `vault` again and names the installer and `scripts/install.sh`, and that of each of the last two says that root alone has to be able to write that folder and does not name `scripts/install.sh`

#### Scenario: A `vault` of another folder

- **WHEN** `vault part code enroll <vault file>` is started as root by a file `/usr/local/bin/vault` where that file belongs to an ordinary user, and in other runs `/usr/local/bin` and `/usr/local`
- **THEN** each time it ends with 1, and the message names that file or that folder, says to install `vault` again and names the installer and `scripts/install.sh`

#### Scenario: An access control list on a folder

- **WHEN** the file of `vault` and each folder above it belong to root with the mode 0755, an access control list of the folder that holds it lets an ordinary user add and delete files, and a person enrolls
- **THEN** the enrollment ends with 0

#### Scenario: `open` after the code folder changed

- **WHEN** an enrollment ended with 0, one of these then belongs to the enrolled user, has the mode 0775 or has the mode 0757, and `open` is run with a right code: the file of `vault`, the folder that holds it, the folder two above that one, the code folder, or the folder two above the code folder
- **THEN** the command ends with 1, its message names that file or that folder, neither `lock` nor `hold` was started, the code is not used and no wrong code was counted

#### Scenario: Started by a link

- **WHEN** `vault otp enroll` is started by a link in a folder of an ordinary user that points to the installed file of `vault`, and the enrollment ends with 0
- **THEN** the rules of `sudo` name the path of the installed file, and not the path of the link

#### Scenario: A `vault-key` of an earlier install in the code folder

- **WHEN** the code folder holds a file `vault-key` with the mode 0777, which its group and others can write, and an enrollment, in another run an `adopt` of an enrollment that `vault-key-code` wrote, and each time then an `open` with a right code are run
- **THEN** each ends with 0, and the keys are open

#### Scenario: An `adopt` without an enrollment, from a file that another user can replace

- **WHEN** `adopt` is run as root on a Mac without an enrollment file, from a file of `vault` that belongs to an ordinary user, and in another run with a code folder that belongs to one
- **THEN** each time it ends with 0, its output and its error output are empty, the code folder is as it was, and the Mac has neither a user `_vaultotp` nor a rule of the codes

#### Scenario: A folder near the root of the disk

- **WHEN** a folder three above the installed file of `vault`, and in other runs a folder three above the code folder, belongs to an ordinary user, belongs to `_vaultotp`, or has the mode 0775, and `enroll`, and on an enrolled Mac `open`, is run
- **THEN** each ends with 1, and the message names that folder, says that root alone has to be able to write it, and does not name the script

#### Scenario: A Mac without a code folder

- **WHEN** the code folder is not there, the folder `vault` in which it would be made belongs to an ordinary user, and `enroll` is run
- **THEN** it ends with 1 before a password is asked, the message names that folder and `scripts/install.sh`, and no code folder, user or rule is made

#### Scenario: A wrong code where the code folder can be replaced

- **WHEN** a Mac is enrolled, the code folder then gets the mode 0775, and `open` is run with a wrong code
- **THEN** it ends with 1 with the message that names the code folder, and the count of wrong codes is as it was

#### Scenario: A link of root that leads into a folder of a user

- **WHEN** `vault` is started by a link in a folder of root that names a file in a folder of an ordinary user, and in another run the folder `vault` that holds the code folder is a link of root to a folder of root below a folder of an ordinary user, and `enroll` is run
- **THEN** each time it ends with 1, and the message names the folder of that user

#### Scenario: The messages of `adopt` and of `open`

- **WHEN** the folder that holds the installed file of `vault` has the mode 0775, and in other runs the folder three above the file, and `adopt` of an enrollment of an earlier install, and on an enrolled Mac `open`, is run
- **THEN** each ends with 1; for the folder that holds the file the message names `scripts/install.sh`, and for the folder three above it says that root alone has to be able to write that folder and does not name the script

#### Scenario: Two that can be replaced at once

- **WHEN** the folder that holds the file of `vault` and the folder above it both belong to an ordinary user, and `enroll` is run, and in other runs the file and the folder two above it, and the file and the code folder
- **THEN** the message names the folder that holds the file with `scripts/install.sh`, and does not name the folder above it, and in the other runs it names the file with `scripts/install.sh` and not the other one

#### Scenario: `forget` from a folder of the user

- **WHEN** a Mac is enrolled, one of these then belongs to the enrolled user or gets the mode 0777: the folder that holds the file of `vault`, the file itself, the code folder, the folder `vault` that holds the code folder, the folder two above the file, or the folder two above the code folder, and `vault otp forget` is run
- **THEN** each time it ends with 0, and neither a rule, nor the enrollment file, nor the user `_vaultotp` exists

### Requirement: The enrollment file is read by its owner alone

The enrollment file is `enrollment.json` in the folder `enrollment` of the code folder. The folder and the file belong to the account of the codes. The folder is given the mode 0700 and the file the mode 0600 each time the file is written.

#### Scenario: After an enrollment

- **WHEN** an enrollment ended with 0
- **THEN** the folder `enrollment` has the mode 0700, `enrollment.json` has the mode 0600, and both belong to the account of the codes

#### Scenario: A folder that was wider

- **WHEN** the folder `enrollment` exists with the mode 0755, and an enrollment ends with 0
- **THEN** the folder has the mode 0700

#### Scenario: After an `open`

- **WHEN** the folder `enrollment` was given the mode 0755 and `enrollment.json` the mode 0644 after an enrollment, and `open` is run with a wrong code
- **THEN** the folder has the mode 0700, and the file has the mode 0600

### Requirement: The secret is shown for an authenticator app, on the terminal alone

`enroll` writes to the controlling terminal, and not to its standard output or its standard error, a QR code of the address `otpauth://totp/vault:<name of the enrolled user>?secret=<secret>&issuer=vault&algorithm=SHA1&digits=6&period=30`, and under it the secret. The secret is written in base32 without padding, in the address as one word and under the QR code in groups of four letters. It shows the two on the alternate screen of the terminal, and clears that screen and leaves it before it ends, with whichever status, also when Ctrl-C, a signal or the end of the terminal ends it while it waits for the first code.

#### Scenario: The address of the QR code

- **WHEN** a person enrolls as the user `dana`, and the secret is the 20 bytes of the text `12345678901234567890`
- **THEN** the QR code on the terminal holds `otpauth://totp/vault:dana?secret=GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ&issuer=vault&algorithm=SHA1&digits=6&period=30`, and the line under it holds `GEZD GNBV GY3T QOJQ GEZD GNBV GY3T QOJQ`

#### Scenario: The output is sent to a file

- **WHEN** a person enrolls with the standard output and the standard error of the command sent to a file
- **THEN** the QR code and the secret appear on the terminal, and the file holds neither

#### Scenario: What the terminal keeps

- **WHEN** an enrollment ends, with a right first code or with a wrong one
- **THEN** what the command wrote to the terminal holds the sequence that enters the alternate screen before the QR code, and the sequences that clear the screen and leave the alternate screen after the secret, and nothing of the QR code or of the secret outside the two

#### Scenario: An enrollment that is ended while it waits for the first code

- **WHEN** the terminal shows the QR code and the secret, no code was typed, and the person presses Ctrl-C, in another run `enroll` gets the signal 15, and in a third the signal 1, which a terminal that is closed sends
- **THEN** each time `enroll` writes the sequences that clear the screen and leave the alternate screen after the secret, ends with a status other than 0, and writes neither the rules nor the enrollment file

### Requirement: Two rules of `sudo` allow `open` to the enrolled user, and `lock` and `hold` to the account of the codes

After it wrote the enrollment file, `enroll` writes the two rules of `sudo` into one file, `vault-key-code` in `/etc/sudoers.d`, with the mode 0440, and so replaces the rule of an earlier install. The first names the enrolled user by its id, the account of the codes as the user that the command runs as, no password, and one command: the path of the file of `vault`, then `part code open` and six times `[0-9]`. The second names the account of the codes, the enrolled user by its id as the user that the command runs as, no password, and two commands: that path with `part lock`, and that path with `part hold` and the path of the enrolled vault file. No rule names root. The path of the file of `vault` is the one that the requirement on a file that root alone can replace gives. Before it writes the enrollment file, `enroll` has `visudo` check the text of the rules, and ends without writing either file when `visudo` refuses it.

#### Scenario: The rule of an enrollment

- **WHEN** the user with the id 501 enrolls with the file `/usr/local/bin/vault` and the vault file `/Users/dana/vault.json`
- **THEN** the file `vault-key-code` of `/etc/sudoers.d` holds the line `#501 ALL = (_vaultotp) NOPASSWD: /usr/local/bin/vault part code open [0-9][0-9][0-9][0-9][0-9][0-9]` and the line `_vaultotp ALL = (#501) NOPASSWD: /usr/local/bin/vault part lock, /usr/local/bin/vault part hold /Users/dana/vault.json` and no other, and it has the mode 0440

#### Scenario: The rules of an enrollment that a link started

- **WHEN** the user with the id 501 runs `vault otp enroll` by a link `/Users/dana/bin/vault` that leads to `/usr/local/bin/vault`, and the enrollment ends with 0
- **THEN** each of the three commands in the two rules starts with `/usr/local/bin/vault`, and no rule holds `/Users/dana/bin/vault`

#### Scenario: The rule cannot be written

- **WHEN** `visudo` takes the text of the rules, and the folder of the rules cannot be written
- **THEN** the command ends with 1, its message names that folder, and the enrollment file holds the new enrollment

#### Scenario: A rule that `visudo` refuses

- **WHEN** `visudo` ends with another status than 0 for the text of the rules
- **THEN** the command ends with 1, and neither the rules nor the enrollment file is written or changed

#### Scenario: A second enrollment by another user

- **WHEN** the user with the id 502 enrolls where the rules name the user with the id 501
- **THEN** the rules name the user with the id 502 alone

#### Scenario: The rule of an earlier install

- **WHEN** `/etc/sudoers.d/vault-key-code` holds the rule by which `vault-key-code open` runs as root, and a person enrolls
- **THEN** the file holds the two rules, and no rule of the codes names root

#### Scenario: What the enrolled user may start

- **WHEN** the enrolled user runs `sudo -n -u _vaultotp` with the path of the file of `vault` and `part code forget`, and with that path and `part code open 12345`, and `sudo -n` as root with that path and `part code open 123456`
- **THEN** `sudo` starts none of them without a password

#### Scenario: What the account of the codes may start

- **WHEN** the account of the codes runs `sudo -n -u` with the id of the enrolled user and the path of the file of `vault` with `part hold` and another vault file, and with `key run`, and `sudo -n` as root with `part lock`
- **THEN** `sudo` starts none of them

### Requirement: A code is right for the step of now, the one before and the one after

A code is the six digits that RFC 6238 gives for the secret with HMAC-SHA-1 and a step of 30 seconds counted from the start of 1970. `open` and `enroll` take as right the code of the step of now, of the step before it and of the step after it, and no other.

#### Scenario: The code of the step of now

- **WHEN** the secret is the 20 bytes of the text `12345678901234567890`, the clock stands at 59 seconds after the start of 1970, and `open 287082` is run
- **THEN** the code is taken as right

#### Scenario: The code of the step before or after

- **WHEN** the clock stands in the step 100, and `open` is run with the code that the secret gives for the step 99, or for the step 101
- **THEN** the code is taken as right

#### Scenario: A code two steps away

- **WHEN** the clock stands in the step 100, and `open` is run with the code that the secret gives for the step 98, or for the step 102
- **THEN** the command ends with 1, and the keys are not opened

#### Scenario: A first code of the step before

- **WHEN** the clock stands in the step 100, and a person who enrolls types the code that the shown secret gives for the step 99
- **THEN** the enrollment ends with 0, and the enrollment file holds 99 as the step of the last code that was taken

#### Scenario: A first code of two steps before

- **WHEN** the clock stands in the step 100, and a person who enrolls types the code that the shown secret gives for the step 98
- **THEN** the enrollment ends with 1, and no enrollment file is written or changed

### Requirement: A code opens the keys once

`open` refuses a right code whose step is not later than the step of the last code that it took. It counts the refused code as a wrong code.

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

`open` counts each word of six digits that it does not take, from the enrollment on. A code that it takes does not lower the count. The message of each refusal says how many wrong codes are left. From the twentieth wrong code on it takes no code, right or wrong, and its message says to enroll again and names `vault otp enroll`. An enrollment starts the count at 0.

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

### Requirement: `vault part code open` takes one word of six digits

`vault part code open` with no word after `open`, with two words, or with a word that is not six digits ends before it reads the enrollment file, and counts nothing.

#### Scenario: A word of another form

- **WHEN** `vault part code open` is run with `12345`, with `1234567`, with `12345a`, with no word, or with `123456 123456`
- **THEN** the command ends with 2, shows how it is used, and the count of wrong codes is what it was

#### Scenario: A word of another form beside an enrollment file that cannot be read

- **WHEN** the enrollment file is no JSON, and `vault part code open` is run as the account of the codes with `12345`, and in another run with no word
- **THEN** each time the command ends with 2, shows how it is used, and says nothing of the enrollment file

### Requirement: `vault part code open` works for the enrolled user alone

`open` ends without checking the code, and counts nothing, when no enrollment file exists, and when `SUDO_UID` is not the id of the enrolled user.

#### Scenario: No enrollment

- **WHEN** `vault part code open 123456` is run as the account of the codes and no enrollment file exists
- **THEN** the command ends with 1, and its message names `vault otp enroll`

#### Scenario: Another user

- **WHEN** the enrolled user has the id 501, and `open` is run with a right code and with a wrong code, each with `SUDO_UID=502` and with no `SUDO_UID`
- **THEN** each command ends with 1, the keys are not opened, and after the right code as after the wrong one the enrollment file holds the count of wrong codes and the step of the last code that it held

### Requirement: A right code starts the process that holds the keys with the key of the vault on its standard input

After it took a code, `open` first writes the step of that code into the enrollment file. When the step cannot be written it starts nothing. Then it runs `vault part lock` and starts `vault part hold` with the path of the enrolled vault file, each from its own file and through `sudo -n -H -u` with `#` and the id of the enrolled user. It gives `sudo` no variable for them. When `lock` ends with another status than 0, `open` starts no `hold`, ends with 1 and writes `열려 있던 키를 vault key lock 으로 닫지 못했습니다: ` with what `lock` wrote to its standard error after it, and the code stays used. It writes the key of the vault to the standard input of `hold`, and to no argument and no variable of a program that it starts. It gives `hold` none of its own standard input, standard output and standard error. It waits for as long as `hold` neither writes that the keys are open nor ends. It ends with 0 when `hold` wrote so, and `hold` goes on after it, also when the terminal in which `vault otp open` ran is closed. When `hold` ends without writing so, `open` ends with 1 and writes `키를 쥘 vault 프로세스가 키를 열지 못했습니다: ` with what `hold` wrote to its standard error after it, and the code stays used.

#### Scenario: The keys are closed

- **WHEN** no process holds the keys, and `open` is run with a right code
- **THEN** the command ends with 0, `vault key state` of the enrolled user says that the keys are open, and a run of a key of the enrolled vault starts its command with no presence asked

#### Scenario: The keys are open

- **WHEN** a process holds the keys open since 400 minutes, with no `keyMinutes` in the settings file, and `open` is run with a right code
- **THEN** `lock` was run before `hold` was started, and a run 470 minutes after the code asks for no presence

#### Scenario: The terminal is closed after the code

- **WHEN** `vault otp open` with a right code ended with 0 in a terminal, with no `keyMinutes` in the settings file, the person closes that terminal, and a run of a key of the enrolled vault is started in another one 470 minutes after the code
- **THEN** the command of the run is started, and no presence was asked

#### Scenario: `hold` does not open the keys

- **WHEN** the enrolled vault file was taken away, and `open` is run with a right code and then again with the same code
- **THEN** the first command ends with 1 and writes that line with the message of `hold`, and the second says that the code was used

#### Scenario: `lock` does not close the keys

- **WHEN** `lock` ends with 1 and writes a reason to its standard error, and `open` is run with a right code and then again with the same code
- **THEN** the first command ends with 1 and writes that line with the reason, `hold` was not started, and the second says that the code was used

#### Scenario: `hold` neither writes nor ends

- **WHEN** `hold` writes nothing for 30 seconds after `open` started it and then writes that the keys are open, and in another run then ends with 1
- **THEN** each time `open` still waits after those 30 seconds, and it then ends with 0, and in the other run with 1

#### Scenario: An enrollment of an earlier install

- **WHEN** the enrollment file is as the `vault-key-code` of an earlier install wrote it, with the fields `user`, `vaultFile`, `vaultId`, `vaultKey`, `secret`, `lastStep` and `wrongCodes`, it was carried over, and `open` is run with a right code
- **THEN** the command ends with 0, and the keys are open

#### Scenario: The step cannot be written

- **WHEN** the enrollment file cannot be written, and `open` is run with a right code
- **THEN** the command ends with 1, and neither `lock` nor `hold` was started

#### Scenario: Programs of the vault in other folders

- **WHEN** `open` is run with a right code, with other programs named `vault`, `vault-key-code` and `vault-key` in the folder that is first in `PATH`, and programs named `vault-key-code` and `vault-key` in the folder of `vault` and in the code folder
- **THEN** `lock` and `hold` were started from the file of `vault` that runs `open`, and none of the others was started

#### Scenario: What the started programs are given

- **WHEN** the enrolled user has the id 501, and `open` is run with a right code, with `VAULT_FILE` set to another vault file than the enrolled one, and with a line of the test on its standard input
- **THEN** neither `lock` nor `hold` reads that line from its standard input, `lock` and `hold` were each started by `sudo` with the words `-n`, `-H`, `-u` and `#501` alone before the path of the file of `vault`, `hold` with the path of the enrolled vault file as its one word, `sudo` was given neither `VAULT_FILE` nor another variable, and no argument and no variable of `sudo`, of `lock` or of `hold` holds the key of the vault, the secret or the code

#### Scenario: A program that reads what `open` writes

- **WHEN** a program starts `open` with a right code, with pipes as its standard output and its standard error, and reads both to their end
- **THEN** the program reaches the end of both when `open` ended, while `hold` goes on

#### Scenario: Another vault file in the settings after the enrollment

- **WHEN** a person enrolled with one vault file, `vault file use` then names another one, and `open` is run with a right code
- **THEN** `hold` was started with the path of the enrolled vault file

### Requirement: One `open` checks a code at a time

`open` holds a lock on the enrollment from before it reads the enrollment file until after it wrote it. `enroll` and `adopt` hold that lock while they write the enrollment file or give it to the account of the codes, and `forget` while it deletes the file.

#### Scenario: The same right code twice at one time

- **WHEN** two `open` commands are started at one time with the same right code
- **THEN** one ends with 0, the other ends with 1 and says that the code was used, and one wrong code was counted

#### Scenario: A `forget` or an enrollment during an `open`

- **WHEN** `forget`, the writing of a new enrollment, or `adopt` starts while an `open` holds the lock
- **THEN** it waits until that `open` wrote the file, and after both ended the enrollment file does not exist, holds the new enrollment alone, or holds what that `open` wrote and belongs to the account of the codes

#### Scenario: An `open` during an enrollment, an `adopt` or a `forget`

- **WHEN** `open` is started with the right code of the enrollment that is there while a new enrollment holds the lock, in another run while `adopt` holds it and has given the folder to the account of the codes, and in a third while `forget` holds it
- **THEN** each time it waits until the lock is free, and it then ends with 1 and counts a wrong code of the new enrollment, in the second run opens the keys, and in the third ends with 1 and names `vault otp enroll`

### Requirement: `vault part code forget` takes the enrollment and the account of the codes away

`forget` deletes the rules of `sudo`, then the folder of the enrollment with what it holds, and then the account of the codes. It ends with 0 also when none of them exists. When one of the three cannot be deleted, it ends with 1, leaves those after it, and a later `forget` goes on with them. It does not close keys that are open, and its message says so and names `vault key lock`.

#### Scenario: An enrolled Mac

- **WHEN** `vault otp forget` is run on an enrolled Mac, and `vault otp open` is run after it with a right code of the old secret
- **THEN** the first command ends with 0, neither a rule of the codes, nor the enrollment file, nor a user `_vaultotp` exists, and the second ends with a status other than 0 and names `vault otp enroll`

#### Scenario: No enrollment

- **WHEN** `forget` is run and neither the rules, nor the enrollment file, nor the account exists
- **THEN** the command ends with 0

#### Scenario: Keys that are open

- **WHEN** `open` opened the keys, and `forget` is run
- **THEN** `vault key state` of the enrolled user says that the keys are open, and the message of `forget` says that open keys stay open and names `vault key lock`

#### Scenario: The rules cannot be deleted

- **WHEN** `forget` is run on an enrolled Mac and the file of the rules cannot be deleted
- **THEN** the command ends with 1, and the enrollment file and the user `_vaultotp` are as they were

#### Scenario: The enrollment file cannot be deleted

- **WHEN** `forget` is run and the enrollment file cannot be deleted
- **THEN** the command ends with 1, the rules do not exist, and the user `_vaultotp` is as it was

#### Scenario: A `forget` after one that could not delete

- **WHEN** a `forget` ended with 1 because the file of the rules could not be deleted, in another run because the enrollment file could not be, and `forget` is run again when that file can be deleted
- **THEN** each time the second ends with 0, and neither the rules, nor the folder `enrollment`, nor a user `_vaultotp` exists

#### Scenario: The account cannot be deleted

- **WHEN** `dscl` ends with a status other than 0 for the deletion of the account, `forget` is run, and it is run again when `dscl` deletes the account
- **THEN** the first ends with 1, its message says that the account was not deleted, neither the rules nor the enrollment file exists after it, and the second ends with 0, after which no user `_vaultotp` exists

#### Scenario: An enrollment of an earlier install that was not carried over

- **WHEN** `forget` is run on a Mac with the rule and the enrollment that `vault-key-code` wrote as root, and without a user `_vaultotp`
- **THEN** it ends with 0, and neither that rule nor that enrollment exists

### Requirement: Nothing that the acts of the codes write to their output holds a secret

None of `enroll`, `open`, `forget` and `adopt` writes the master password, the recovery key, the key of the vault or the secret to its standard output or its standard error, and none writes a code that it was given.

#### Scenario: The output of the commands

- **WHEN** a person enrolls, `open` is run with a wrong code and then with a right one, and `forget` is run, and on another Mac `adopt` gives an enrollment that `vault-key-code` wrote to the account of the codes
- **THEN** the standard output and the standard error of the five commands hold no part of 8 characters or more of the master password, of the key of the vault in base64 or in hexadecimal, or of the secret in base32, in base64 or in hexadecimal, and none of the first code and the two codes of `open`

#### Scenario: The output of commands that fail

- **WHEN** an enrollment ends at a wrong password, another at a wrong first code, an `open` with a right code ends with 1 because `hold` did not open the keys, and an `adopt` ends with 1 because the rules cannot be written
- **THEN** the standard output and the standard error of the four commands hold none of those parts and none of those codes

#### Scenario: The output of an enrollment with a recovery key

- **WHEN** a person enrolls a vault file without a master password with a wrong recovery key, and then with the right one
- **THEN** the standard output and the standard error of the two commands hold no part of 8 characters or more of either key, with its hyphens and without them, of the key of the vault in base64 or in hexadecimal, or of the secret in base32, in base64 or in hexadecimal

### Requirement: `vault otp` starts the file of `vault` through `sudo`

On macOS, `vault otp enroll` starts `sudo` with the file of `vault`, `part code enroll` and the path of the file of the vault that the first line of `vault file where` gives. `vault otp open <code>` starts `sudo -n -u _vaultotp` with that file, `part code open` and the code. `vault otp forget` starts `sudo` with that file and `part code forget`. It gives `sudo` no other word. When `vault file where` names no file of a vault, `vault otp enroll` says what `vault file where` says, ends with 1 and starts nothing.

#### Scenario: Enroll

- **WHEN** `vault otp enroll` is run in a terminal by the file `/usr/local/bin/vault`, and `vault file where` names `/Volumes/safe/vault.json` on its first line
- **THEN** `sudo` is started with the five words `/usr/local/bin/vault`, `part`, `code`, `enroll` and `/Volumes/safe/vault.json`

#### Scenario: Open

- **WHEN** `vault otp open 123456` is run by the file `/usr/local/bin/vault`
- **THEN** `sudo` is started with the eight words `-n`, `-u`, `_vaultotp`, `/usr/local/bin/vault`, `part`, `code`, `open` and `123456`

#### Scenario: Forget

- **WHEN** `vault otp forget` is run in a terminal by the file `/usr/local/bin/vault`
- **THEN** `sudo` is started with the four words `/usr/local/bin/vault`, `part`, `code` and `forget`

#### Scenario: A configuration file that cannot be read

- **WHEN** the configuration file holds `{`, and `vault otp enroll` is run in a terminal
- **THEN** it says `설정 파일을 읽을 수 없습니다` with the path of that file, ends with 1, and `sudo` is not started

### Requirement: `vault otp` names `sudo` and its own file by their whole paths

`vault otp` starts the file `/usr/bin/sudo`, and names to it the file that `vault` was started from, with each link of its path followed. It looks for neither in the folders of `PATH`.

#### Scenario: Another `sudo` on the search path and beside `vault`

- **WHEN** the first folder of `PATH` and the folder of the file of `vault` each hold a program `sudo` and a program `vault-key-code`, the first also a program `vault`, and `vault otp open 123456` is run by the path of the file of `vault`
- **THEN** none of the five is started, and `/usr/bin/sudo` is started with the path of the file of `vault`

#### Scenario: A link to `vault`

- **WHEN** `vault otp open 123456` is run by a link that points to `/usr/local/bin/vault`
- **THEN** `/usr/bin/sudo` is started with the path `/usr/local/bin/vault`, and not with the path of the link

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

`vault otp` ends with 64, starts nothing, writes nothing on the standard output and writes the three forms `vault otp enroll`, `vault otp open <6자리 코드>` and `vault otp forget` on the standard error when the word after `otp` is none of `enroll`, `open` and `forget`, when `open` is not followed by one word of six digits and nothing else, and when a word or an option follows `enroll` or `forget`. `--help` and `-h` are no such option, and `help` as the word after `otp` is no such word: the spec `commands-of-the-vault` gives what they print.

#### Scenario: An act that the group does not have

- **WHEN** `vault otp show` is run
- **THEN** it ends with 64, the standard error holds the three forms, the standard output holds nothing, and `sudo` is not started

#### Scenario: A code of another form

- **WHEN** `vault otp open`, `vault otp open 12345`, `vault otp open 12345a` and `vault otp open 123456 7` are run
- **THEN** each ends with 64, its message holds the three forms, and `sudo` is not started

#### Scenario: A word or an option after `enroll` or `forget`

- **WHEN** `vault otp enroll /Volumes/safe/vault.json`, `vault otp enroll --yes`, `vault otp forget now` and `vault otp forget --yes` are run in a terminal
- **THEN** each ends with 64, its message holds the three forms, and `sudo` is not started

#### Scenario: The word `help` after an act

- **WHEN** `vault otp enroll help`, `vault otp open help` and `vault otp forget help` are run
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

### Requirement: The refusals of `vault otp` come in one order

Where more than one refusal of `vault otp` holds, it gives the first of these: the words that no act takes, the system that is not macOS, the missing controlling terminal, the file of `vault` that another user than root can replace, the file of the vault that `vault file where` does not name.

#### Scenario: Two refusals at once

- **WHEN** `vault otp open 12345` is run on Windows, `vault otp enroll` on Windows without a console, `vault otp enroll now` on macOS without a controlling terminal, `vault otp enroll` on macOS without a controlling terminal by a file of `vault` in a folder of the user, and `vault otp enroll` on macOS in a terminal by that file and with a configuration file that holds `{`
- **THEN** the first ends with 64, the second with 1 and the message of macOS alone, the third with 64, the fourth with 2, and the fifth with 1 and the message that names `scripts/install.sh`

### Requirement: `vault otp open` says that the user is not enrolled when `sudo` asks for a password

The first rule of an enrollment is what lets `sudo -n` start `open` without a password, and the account of the codes exists from an enrollment until `forget`. When `sudo` starts nothing and writes that a password is required, or a line that starts with `sudo: unknown user`, `vault otp open` ends with the status of `sudo` and writes, after what `sudo` wrote, that this user is not enrolled for codes and that `vault otp enroll` enrolls. It writes no such line for another refusal of `sudo`, and none when `vault part code open` was started. `vault otp open` starts `sudo` with `LC_ALL=C`, so that `sudo` writes the first of the two lines as `sudo: a password is required`.

#### Scenario: No rule for the user

- **WHEN** `vault otp open 123456` is run by a user for whom no rule of `sudo` names the file, so that `sudo -n` writes `sudo: a password is required` and ends with 1
- **THEN** `vault otp open` ends with 1, and its last line says that this user is not enrolled and names `vault otp enroll`

#### Scenario: A Mac without the account of the codes

- **WHEN** `vault otp open 123456` is run on a Mac on which nobody enrolled, so that `sudo` writes `sudo: unknown user _vaultotp`, in another case `sudo: unknown user: _vaultotp` and a second line, and ends with 1
- **THEN** each time `vault otp open` ends with 1, and its last line says that this user is not enrolled and names `vault otp enroll`

#### Scenario: Another refusal of `sudo`

- **WHEN** `vault otp open 123456` is run, and `sudo` writes `sudo: unable to open /etc/sudoers` and ends with 1
- **THEN** `vault otp open` ends with 1, and writes nothing after the line of `sudo`

#### Scenario: A code that `vault-key-code` refuses

- **WHEN** `vault otp open 123456` is run by the enrolled user with a wrong code, so that `vault part code open` says how many wrong codes are left and ends with 1
- **THEN** `vault otp open` ends with 1, and writes nothing after that message

#### Scenario: A second `sudo` that asks for a password

- **WHEN** `vault otp open` is run by the enrolled user with a right code, and the `sudo -n` by which `vault part code open` starts `lock`, and in another run the one by which it starts `hold`, writes `sudo: a password is required` and ends with 1
- **THEN** each time `vault otp open` ends with 1, its output holds the message of `vault part code open` with `sudo: a password is required` in it, and nothing says that this user is not enrolled

#### Scenario: The language of `sudo`

- **WHEN** `vault otp open 123456` is run with `LC_ALL=ko_KR.UTF-8` and `LANG=ko_KR.UTF-8`
- **THEN** what it starts has `LC_ALL=C`

### Requirement: What the acts of the codes tell a person to start is a command of `vault otp`

Where a message of `enroll`, `open`, `forget` or `adopt` tells a person to enroll, to open the keys or to take the enrollment away, it gives the command of `vault otp` to type: `vault otp enroll`, `vault otp open <6자리 코드>` or `vault otp forget`. Such a message holds neither the word `sudo` nor the path of the file of `vault`. These are the forms that `vault part code` shows for words that it does not take, with which it ends with 2, and the messages of a start by another user than the one of the act, of a start by root without `sudo`, of a code of another user, of no enrollment, of a user `_vaultotp` whose number is not kept, of the twentieth wrong code and of an enrollment that ended with 0. The message of a file of the vault that cannot be read names `vault file where`, and does not say to write a path after `enroll`.

#### Scenario: Words that it does not take

- **WHEN** `vault part code` is run on macOS with no word, with `show`, with `open 12345`, with `forget now` and with `adopt now`
- **THEN** each ends with 2, and each message holds the three forms of `vault otp`, and holds neither `sudo` nor `part code`

#### Scenario: A finished enrollment

- **WHEN** an enrollment ends with 0
- **THEN** its message says that the user opens the keys with `vault otp open <6자리 코드>`, and holds neither `sudo` nor the path of the file

#### Scenario: The messages that named `sudo` or the path

- **WHEN** an ordinary user starts `vault part code forget` without `sudo`, root starts `vault part code enroll <vault file>` without `sudo`, `open` is run with a right code and the id of another user than the enrolled one, `open` is run without an enrollment, and a code is given after the twentieth wrong one
- **THEN** each message names a command of `vault otp`, the third names `vault otp open`, and none holds the word `sudo` or the path of the file of `vault`

#### Scenario: A file of the vault that cannot be read

- **WHEN** `enroll` is run with the path of a file that is not there
- **THEN** its message names `vault file where`, and holds neither `그 한 줄만 적으세요` nor the word `sudo`

### Requirement: `part lock` and `part hold` read neither the enrollment nor the rules

`vault` SHALL take, as its first words, `part lock`, which closes the keys as `vault key lock` does, and `part hold` with the path of a vault file, which opens the keys of that file as the spec `keys-for-commands` says. It SHALL do both as the user that it was started as, and SHALL read neither the enrollment nor the rules of `sudo` for them. The rule of the enrolled user SHALL allow neither of the two, and no message of `vault` SHALL give one of the two as a command to type.

#### Scenario: `part lock` by an ordinary user

- **WHEN** a process holds the keys of an ordinary user open, that user starts `vault part lock` without `sudo` where the enrollment file and the file of the rules are named pipes into which nobody writes, and `vault key state` is run
- **THEN** the first ends with 0 at once, and the second says that the keys are closed and ends with 3

#### Scenario: `part hold` by an ordinary user

- **WHEN** an ordinary user starts `vault part hold` without `sudo` where the enrollment file and the file of the rules are named pipes into which nobody writes, with the path of another vault file than the one that this user uses and the key of that other vault on its standard input, and a run of a key of that vault is started with `VAULT_FILE` set to that path
- **THEN** `part hold` writes at once that the keys are open, no presence is asked, and the command of the run is started

#### Scenario: Words that it does not take

- **WHEN** `vault part code hold`, `vault part open 123456`, `vault part lock now` and `vault lock` are run while a process holds the keys open
- **THEN** each ends with a status other than 0, no message holds `part hold` or `part lock`, and the keys are still open

#### Scenario: The rule of `sudo`

- **WHEN** the enrolled user runs `sudo -n -u _vaultotp` with the path of the file of `vault` and `part hold` with the enrolled vault file, and with `part lock`
- **THEN** `sudo` starts neither without a password

#### Scenario: The messages of the programs

- **WHEN** each line with a letter of Hangul in the Rust files of `crates/vault/src` and `crates/vault-key/src` is read
- **THEN** none holds `part lock`, `part hold` or `part code`

### Requirement: The account of the codes is made at the enrollment

After a right first code and before it writes a file, `enroll` SHALL make the account of the codes with `/usr/bin/dscl`: the user `_vaultotp` with the highest number from 499 down to 450 that no user of the Mac has, the group 4294967294, which is `nobody`, the shell `/usr/bin/false`, the home folder `/var/empty`, the password `*` and the mark that hides it. Where a user `_vaultotp` exists, `enroll` SHALL set each of these values that is missing or differs, and give the user such a number when it has none. It SHALL keep a number that lies from 450 to 499 and that no other user has. For another number it SHALL end with 1 before it writes anything, with a message that names `_vaultotp` and `vault otp forget`, which deletes that user. When the account cannot be made, or no number of these is free, `enroll` SHALL end with 1 and write neither the enrollment file nor the rules.

#### Scenario: The first enrollment

- **WHEN** a person enrolls on a Mac without a user `_vaultotp`, whose users have the numbers 499 and 497 among those from 450 to 499
- **THEN** the enrollment ends with 0, and the Mac has a user `_vaultotp`, which `/usr/bin/dscl` made, with the number 498, the group 4294967294, the shell `/usr/bin/false`, the home folder `/var/empty`, the password `*` and the mark that hides it

#### Scenario: An account that is there

- **WHEN** a person enrolls where a user `_vaultotp` has the number 470, which no other user has, the group 20 and no shell
- **THEN** the enrollment ends with 0, and that user has the number 470 and each of the other values that a first enrollment gives

#### Scenario: An account that was made in part

- **WHEN** an enrollment ended while it made the account, so that a user `_vaultotp` has neither a number nor the password `*`, and a person enrolls again on that Mac, whose users have the number 499 and no other from 450 to 499
- **THEN** the enrollment ends with 0, and that user has the number 498, the password `*` and each of the other values that a first enrollment gives

#### Scenario: An account with the number of another user

- **WHEN** a person types a right first code where a user `_vaultotp` has the number 470, which another user has too, in another run the number 501 of the person's own user, and in a third the number 0 of root
- **THEN** each time the command ends with 1, its message names `_vaultotp` and `vault otp forget`, that user has the values that it had, and neither the rules nor the enrollment file is written or changed

#### Scenario: An account with a number outside the range

- **WHEN** a person types a right first code where a user `_vaultotp` has the number 449, and in another run the number 500, and no other user has it
- **THEN** each time the command ends with 1, its message names `_vaultotp` and `vault otp forget`, that user has the values that it had, and neither the rules nor the enrollment file is written or changed

#### Scenario: An enrollment that ends before the first code is right

- **WHEN** a person types a wrong password, and in another run a right password and a wrong first code, on a Mac without a user `_vaultotp`
- **THEN** each time the Mac has no such user after it

#### Scenario: The account cannot be made

- **WHEN** a person types a right first code, and `dscl` ends with a status other than 0, and in another run each number from 450 to 499 belongs to a user
- **THEN** each time the command ends with 1, its message says that the account was not made, and neither the rules nor the enrollment file is written or changed

### Requirement: `vault part code adopt` gives the enrollment of an earlier install to the account of the codes

Where the folder of the enrollment belongs to root, as `vault-key-code` of an earlier install left it, `adopt` SHALL make the account of the codes as `enroll` does, give it the folder of the enrollment with the files in it, and write the two rules for the user and the vault file that the enrollment file names. It SHALL change nothing that the enrollment file holds, and ask nothing. Without an enrollment file it SHALL end with 0 and make neither an account nor a rule. When the enrollment file cannot be read, the account cannot be made or the rules cannot be written, it SHALL end with 1. For a user `_vaultotp` whose number `enroll` does not keep it SHALL end as `enroll` does, before it writes anything.

#### Scenario: An enrollment that `vault-key-code` wrote

- **WHEN** the user with the id 501 enrolled the vault file `/Users/dana/vault.json` with the `vault-key-code` of an earlier install, and `vault part code adopt` is run as root by the file `/Library/Application Support/vault/bin/vault`
- **THEN** it ends with 0 and asks nothing, the Mac has a user `_vaultotp` as a first enrollment makes it, the folder `enrollment` and each file in it belong to that user, `enrollment.json` has the bytes that it had, and the file of the rules holds the two rules that an enrollment of that user with that vault file writes and no other

#### Scenario: A code that was used before the install

- **WHEN** `vault-key-code` took the code of the step 100, `adopt` is run, and `vault otp open` is run with that code within the step 100
- **THEN** `vault otp open` ends with 1, and its message says that the code was used

#### Scenario: An earlier install without an enrollment

- **WHEN** `adopt` is run as root on a Mac without an enrollment file
- **THEN** it ends with 0, and the Mac has neither a user `_vaultotp` nor a rule of the codes

#### Scenario: An `adopt` that fails

- **WHEN** `adopt` is run where the enrollment file is no JSON, in another run where `dscl` ends with a status other than 0, and in a third where the folder of the rules cannot be written
- **THEN** each time it ends with 1, and the enrollment file has the bytes that it had

#### Scenario: An `adopt` beside an account with another number

- **WHEN** `adopt` is run on an enrollment that `vault-key-code` wrote, where a user `_vaultotp` has the number 501, which another user has too, and in another run the number 500, which no other user has
- **THEN** each time it ends with 1, its message names `_vaultotp` and `vault otp forget`, and that user, the enrollment file with its owner and the file of the rules are as they were

### Requirement: An install carries the enrollment of an earlier install over

After it wrote the link that the spec `install-of-the-vault` describes, `vault part install` SHALL start `adopt` where the code folder holds an enrollment file. When `adopt` ends with another status than 0, `vault part install` SHALL delete the file of the rules, `/etc/sudoers.d/vault-key-code`, write `이전 등록을 옮기지 못했습니다. vault otp enroll 로 다시 등록하세요.` on its standard output and go on. Where the code folder holds no enrollment file, it SHALL delete the file of the rules and write no such line. When the file of the rules cannot be deleted, it SHALL end with 1 and name that file. Nothing else of an install SHALL start `adopt` or change the rules.

#### Scenario: A Mac that was enrolled before

- **WHEN** a Mac holds an enrollment that `vault-key-code` wrote as root, with 3 wrong codes, `vault part install` is run, and the enrolled user runs `vault otp open` with a wrong code and then with the right code of the step of now
- **THEN** `vault part install` ends with 0 and asks for neither a password of the vault nor a code, the first `open` says that 16 wrong codes are left, and the second opens the keys

#### Scenario: A code folder without `vault-key-code`

- **WHEN** `vault part install` is run on a Mac that `vault otp enroll` of `/usr/local/bin/vault` enrolled and whose code folder holds no `vault-key-code`, and `vault otp open` is run with a right code
- **THEN** `vault part install` ends with 0 and its output holds no line on an enrollment, the rules name `/Library/Application Support/vault/bin/vault`, and the keys are open

#### Scenario: An enrollment that cannot be carried over

- **WHEN** `vault part install` is run where the code folder holds `vault-key-code` and an enrollment file that is no JSON, and `/etc/sudoers.d/vault-key-code` holds the rule of an earlier install, by which `vault-key-code open` runs as root
- **THEN** it writes that line on its standard output and nothing on its standard error, ends with 0, the enrollment file has the bytes that it had, and neither `/etc/sudoers.d/vault-key-code` nor the `vault-key-code` of the code folder exists

#### Scenario: An install for the user alone

- **WHEN** `scripts/install.sh` is run with `VAULT_SUDO` empty, and in another run with `VAULT_BIN_DIR` set
- **THEN** neither starts `vault part code adopt`

#### Scenario: A staged install

- **WHEN** `scripts/install.sh` is run with `VAULT_STAGE_ONLY` set to a folder, where the code folder holds a file `vault-key-code`
- **THEN** it does not start `vault part code adopt`

#### Scenario: A link in the place of the program

- **WHEN** `vault part install` is run where `vault-key-code` in the code folder is a link to a file, `/etc/sudoers.d/vault-key-code` holds the rule of an earlier install, and the code folder holds an enrollment that root wrote, and in another run no enrollment
- **THEN** each time it ends with 0, the `vault-key-code` of the code folder is gone and the file that it led to is as it was, in the first run the enrollment is that of the account of the codes with its two rules, and in the second there is no `/etc/sudoers.d/vault-key-code` and the output holds no line on an enrollment

#### Scenario: Rules that cannot be deleted

- **WHEN** `vault part install` is run on a Mac whose folder of the rules holds a folder with a file in it at `vault-key-code`, once without an enrollment and once with an enrollment file that is no JSON
- **THEN** each time it ends with 1, its message names `/etc/sudoers.d/vault-key-code`, and its standard output is empty

### Requirement: `vault otp enroll` starts nothing from a file that another user than root can replace

`vault otp enroll` SHALL look at its own file and at the folders above it as the requirement on a file that root alone can replace says, before it starts `sudo`. When one of them can be replaced, it SHALL end with 1, start nothing, and write the message that that requirement gives for the file or the folder.

#### Scenario: A folder of the user

- **WHEN** the folder that holds the file of `vault` belongs to the user, and `vault otp enroll` is run in a terminal
- **THEN** it ends with 1, its message names that folder, the installer and `scripts/install.sh`, `sudo` is not started, and no password is asked

#### Scenario: A folder further above that belongs to the user

- **WHEN** `vault` lies at `/Library/Application Support/vault/bin/vault`, `/Library/Application Support` belongs to the user, the folder `vault`, the folder `bin` and the file belong to root with the mode 0755, and `vault otp enroll` is run in a terminal
- **THEN** it ends with 1, its message names `/Library/Application Support`, says that root alone has to be able to write it and does not name `scripts/install.sh`, `sudo` is not started, and no password is asked

#### Scenario: The file itself, and a file or a folder that others can write

- **WHEN** `vault otp enroll` is run in a terminal where the file of `vault` belongs to the user, in another run where that file has the mode 0775, and in a third where a folder above the one that holds it has the mode 0757
- **THEN** each time it ends with 1, its message names that file or that folder, `sudo` is not started, and no password is asked

#### Scenario: A file that root alone can replace

- **WHEN** the file of `vault` and each folder above it belong to root with the mode 0755, and `vault otp enroll` is run in a terminal
- **THEN** `sudo` is started

### Requirement: `vault part code enroll` makes the code folder where there is none

Where the code folder does not exist, `enroll` SHALL make it, owned by root and with the mode 0755.

#### Scenario: A Mac without a code folder

- **WHEN** a person enrolls on a Mac that was installed from a release, where `/Library/Application Support/vault` holds no folder `code`
- **THEN** the enrollment ends with 0, and the folder `code` belongs to root and has the mode 0755

### Requirement: Root follows no link in the folder of the enrollment

Root SHALL follow no link in the folder of the enrollment when it writes the enrollment file, takes the lock, changes an owner or deletes the folder. `adopt` SHALL give the account of the codes the folder and the regular files in it, and neither a link nor what a link names.

#### Scenario: A link in the place of a file

- **WHEN** a link to a file of root stands in the place of `enrollment.json`, in another run in the place of the lock, and a person enrolls
- **THEN** each time the file of root has the bytes, the owner and the mode that it had

#### Scenario: A link in a folder that `adopt` gives away

- **WHEN** the folder `enrollment` holds the `enrollment.json` that `vault-key-code` wrote as root and a link to a file of root in another folder, and `adopt` is run
- **THEN** it ends with 0, the folder `enrollment` and `enrollment.json` belong to the account of the codes, and the link and the file of root have the owner that they had

#### Scenario: A link in a folder that `forget` deletes

- **WHEN** the folder `enrollment` holds a link to a file of root and a link to a folder of root with a file in it, and `forget` is run
- **THEN** it ends with 0, the folder `enrollment` does not exist, and the two files and the folder of root are as they were

### Requirement: A path in a rule of `sudo` allows itself alone

The two paths in the rules of the codes are that of the file of `vault` and that of the enrolled vault file. Each character of them that has a meaning in a rule SHALL be written so that the rule allows that one path and no other, and each other character, a letter outside ASCII among them, SHALL stand as it is. A path that holds a control character or is no UTF-8, and a path of the file of `vault` that holds one of `*`, `?`, `[`, `]` and a backslash, which a rule cannot hold as the name of a program without allowing another path, SHALL be refused with 1 before a password is asked, with a message that says which of the two paths it is and what the person does: move the vault file, or install `vault` again with `scripts/install.sh`. `vault otp enroll` SHALL refuse such a path before it starts `sudo`. The path of the vault file SHALL be an absolute one. `vault otp enroll` SHALL give `sudo` the absolute path of the vault file also when `VAULT_FILE` holds a relative one, and `vault part code enroll` SHALL end with 1 for a path that is not absolute, before a password is asked and with the message of a vault file that cannot be read. `adopt` SHALL write the two paths as an enrollment does, and end with 1, with nothing written, for a path that an enrollment refuses.

#### Scenario: A file of `vault` that no rule can hold

- **WHEN** `vault otp enroll` is run in a terminal from a file of `vault` whose path holds a control character, and in another run from one whose path is no UTF-8
- **THEN** each time it ends with 1, `sudo` is not started, its message says that the path of `vault` holds a character that a rule of `sudo` cannot hold, names `scripts/install.sh` and not the vault file, and neither the rules nor the enrollment file is written or changed

#### Scenario: A file of `vault` in a folder whose name a rule reads as a pattern

- **WHEN** `vault otp enroll` is run in a terminal from the file of `vault` `/opt/tools*/vault`, and in other runs from `/opt/tools?/vault`, `/opt/tools[1]/vault` and `/opt/tools\1/vault`, each of which root alone can replace
- **THEN** each time it ends with 1, `sudo` is not started, its message says that the path of `vault` holds a character that a rule of `sudo` cannot hold, names `scripts/install.sh` and not the vault file, and neither the rules nor the enrollment file is written or changed

#### Scenario: A vault file that no rule can hold, at `vault otp enroll`

- **WHEN** `vault otp enroll` is run in a terminal with `VAULT_FILE` set to a path that holds a line break
- **THEN** it ends with 1, `sudo` is not started, and its message names the vault file and that it is to be moved

#### Scenario: Paths with letters outside ASCII

- **WHEN** a person enrolls with the file of `vault` `/opt/도구/vault`, which root alone can replace, and the vault file `/Users/dana/금고/vault.json`
- **THEN** the rules hold `/opt/도구/vault` and `/Users/dana/금고/vault.json` as they are, and an `open` with a right code opens the keys

#### Scenario: An `adopt` with a path that an enrollment refuses

- **WHEN** `adopt` is run where the enrollment file of an earlier install names the vault file `vault.json`, in another run one whose path holds a line break, and in a third run from a file of `vault` in the folder `/opt/tools*`
- **THEN** each time it ends with 1, the enrollment file has the bytes and the owner that it had, and no rule and no account is made

#### Scenario: An `adopt` with characters of a rule

- **WHEN** `adopt` is run where the enrollment file of an earlier install names the vault file `/Users/dana/My Vault, [a]*.json`
- **THEN** the second rule holds `part hold /Users/dana/My\ Vault\,\ \[a\]\*.json`, and an `open` with a right code opens the keys

#### Scenario: A file of `vault` with characters of a rule

- **WHEN** a person enrolls with the file of `vault` `/opt/my tools #1,:=!^"/vault`, which root alone can replace
- **THEN** the first rule holds `/opt/my\ tools\ \#1\,\:\=!^"/vault part code open`, the second holds `/opt/my\ tools\ \#1\,\:\=!^"/vault part lock` and `/opt/my\ tools\ \#1\,\:\=!^"/vault part hold`, and an `open` with a right code opens the keys

#### Scenario: A vault file with characters of a rule

- **WHEN** a person enrolls with the vault file `/Users/dana/My Vault, [a]*?:=!#^"\.json`
- **THEN** the second rule holds `part hold /Users/dana/My\ Vault\,\ \[a\]\*\?\:\=\!\#\^"\\\\.json`, and an `open` with a right code opens the keys

#### Scenario: A relative path in `VAULT_FILE`

- **WHEN** `vault otp enroll` is run in a terminal in the folder `/Users/dana` with `VAULT_FILE=vault.json`
- **THEN** `sudo` is started with `/Users/dana/vault.json` as the word after `enroll`

#### Scenario: A relative path at `vault part code enroll`

- **WHEN** `vault part code enroll vault.json` is started as root in a terminal, in a folder that holds a vault file `vault.json`
- **THEN** it ends with 1, no password is asked, its message names `vault file where`, and neither the rules nor the enrollment file is written or changed

#### Scenario: A path that no rule can hold

- **WHEN** `vault part code enroll` is started as root with a path that holds a line break and after it `#501 ALL = (root) NOPASSWD: ALL`, and in another run with a path that is no UTF-8
- **THEN** each time it ends with 1, no password is asked, its message names the vault file and that it is to be moved, and neither the rules nor the enrollment file is written or changed

### Requirement: `adopt` takes an enrollment of the account of the codes only with the rules that root wrote for it

Where the folder of the enrollment does not belong to root, `adopt` SHALL compare the file of the rules with the two rules that an enrollment writes for the user and the vault file that the enrollment file names. When it holds them for the file of `vault` that `adopt` runs from, `adopt` SHALL end with 0 and change nothing. When it holds them for `/usr/local/bin/vault`, `adopt` SHALL write them for its own file in their place. It SHALL leave the enrollment file, with its count of wrong codes and its last code, as it is. For any other text, and without a file of the rules, it SHALL end with 1 and change nothing, so that the account of the codes cannot choose the user as whom `sudo` lets it act.

#### Scenario: A `vault` that moved

- **WHEN** the user with the id 501 enrolled the vault file `/Users/dana/vault.json` with `/usr/local/bin/vault` and used the code of the step 100, `adopt` is run as root by `/Library/Application Support/vault/bin/vault`, and `vault otp open` is run with the code of the step 100 and then with that of the step 101
- **THEN** `adopt` ends with 0 and asks nothing, the enrollment file has the bytes that it had, the file of the rules holds the two rules for that user, that vault file and `/Library/Application Support/vault/bin/vault` and no other, the first `open` says that the code was used, and the second opens the keys

#### Scenario: Rules that name the file already

- **WHEN** a person enrolled with `/Library/Application Support/vault/bin/vault`, and `adopt` is run as root by that file
- **THEN** it ends with 0, and the account, the enrollment file and the file of the rules are as they were

#### Scenario: An enrollment that names another user or another vault file

- **WHEN** a person enrolled with `/usr/local/bin/vault`, the enrollment file of the account of the codes then names another user, in another run another vault file, and `adopt` is run as root by `/Library/Application Support/vault/bin/vault`
- **THEN** each time it ends with 1, and the enrollment file and the file of the rules are as they were

#### Scenario: Other rules, or none

- **WHEN** the enrollment belongs to the account of the codes, the file of the rules holds the rule by which `vault-key-code open` runs as root, in another run the two rules for a `vault` of a third folder, and in a third there is no such file, and `adopt` is run as root
- **THEN** each time it ends with 1, and the enrollment file and the file of the rules are as they were
