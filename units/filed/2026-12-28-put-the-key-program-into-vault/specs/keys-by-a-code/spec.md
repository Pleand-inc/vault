## ADDED Requirements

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

## MODIFIED Requirements

### Requirement: `vault-key-code` does its work as root alone

`vault-key-code enroll`, `vault-key-code open` and `vault-key-code forget` each end before they read a file, a terminal or their standard input when the user that they run as is not root. The message then names the command of `vault otp` that starts it.

#### Scenario: Started by an ordinary user

- **WHEN** an ordinary user starts `vault-key-code enroll <vault file>`, `vault-key-code open 123456` or `vault-key-code forget` without `sudo`, with `SUDO_UID` set by hand to their own id and with a standard input into which nobody writes
- **THEN** each command ends with 1 at once, the message of each names its command of `vault otp`, no password is asked, and no file is read or written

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
