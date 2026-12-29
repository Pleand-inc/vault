## Purpose

States how a person enrolls a Mac and an authenticator app with `vault otp`, what the enrollment keeps and who reads it, which code opens the keys and which is refused, how wrong codes are counted, what the process that is started receives, and how an enrollment is taken away.

A code is the one-time code of six digits that an authenticator app shows. The enrolled user is the user who started `sudo` for the enrollment. The account of the codes is the user `_vaultotp` of the Mac, which nobody signs in as and which is not root. The code folder is `/Library/Application Support/vault/code`.

A person types `vault otp enroll`, `vault otp open <code>` and `vault otp forget`. Each starts the file of `vault` once more through `sudo`, as `vault part code enroll <vault file>`, `vault part code open <code>` or `vault part code forget`. `vault part install`, the last step of an install that the spec `install-of-the-vault` describes, starts `vault part code adopt`. In this spec `enroll`, `open`, `forget` and `adopt` without `vault otp` before them are these four, `lock` is `vault part lock`, and `hold` is `vault part hold <vault file>`.

## ADDED Requirements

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

## RENAMED Requirements

- FROM: `### Requirement: `scripts/install.sh` carries the enrollment of an earlier install over`
- TO: `### Requirement: An install carries the enrollment of an earlier install over`

## MODIFIED Requirements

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
- **THEN** `vault part install` ends with 0 and its output is empty, the rules name `/Library/Application Support/vault/bin/vault`, and the keys are open

#### Scenario: An enrollment that cannot be carried over

- **WHEN** `vault part install` is run where the code folder holds `vault-key-code` and an enrollment file that is no JSON, and `/etc/sudoers.d/vault-key-code` holds the rule of an earlier install, by which `vault-key-code open` runs as root
- **THEN** it writes that line, ends with 0, the enrollment file has the bytes that it had, and neither `/etc/sudoers.d/vault-key-code` nor the `vault-key-code` of the code folder exists

#### Scenario: An install for the user alone

- **WHEN** `scripts/install.sh` is run with `VAULT_SUDO` empty, and in another run with `VAULT_BIN_DIR` set
- **THEN** neither starts `vault part code adopt`

#### Scenario: A staged install

- **WHEN** `scripts/install.sh` is run with `VAULT_STAGE_ONLY` set to a folder, where the code folder holds a file `vault-key-code`
- **THEN** it does not start `vault part code adopt`

#### Scenario: A link in the place of the program

- **WHEN** `vault part install` is run where `vault-key-code` in the code folder is a link to a file, `/etc/sudoers.d/vault-key-code` holds the rule of an earlier install, and the code folder holds an enrollment that root wrote, and in another run no enrollment
- **THEN** each time it ends with 0, the `vault-key-code` of the code folder is gone and the file that it led to is as it was, in the first run the enrollment is that of the account of the codes with its two rules, and in the second there is no `/etc/sudoers.d/vault-key-code` and the output is empty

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
