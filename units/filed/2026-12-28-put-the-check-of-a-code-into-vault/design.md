# Design

## Context

A Mac that opens its keys by a code of an authenticator app has two programs: `vault`, which a person types, and `vault-key-code` in `/Library/Application Support/vault/code`, which a rule of `sudo` runs as root. `vault otp` starts the second one. `scripts/install.sh` alone installs it, so a Mac that is installed from a release has no codes, and an update leaves the old check of a code beside a new `vault`.

### Facts of the code

Read at `f938171`:

- `vault otp` starts `/usr/bin/sudo` with the fixed path of `vault-key-code` (`vault/src/otp.rs`). It tells a user that is not enrolled by one line of `sudo` alone, `sudo: a password is required` (`vault/src/otp/through_sudo.rs:11`).
- `vault-key-code` has 1,985 lines of source. Its acts need root (`vault-key-code/src/program.rs`), but only two things need it: the file of the enrollment, which no process of the user may read, and the start of `part lock` and `part hold` as the enrolled user.
- The enrollment file holds the key of the vault, the secret of the codes, the step of the last code and the count of the wrong codes (`vault-key-code/src/enrollment.rs`).
- `part hold` finds the vault file by the variable `VAULT_FILE` (`vault-key/src/acts.rs:174`), which root passes through `sudo` (`vault-key-code/src/starter.rs`).
- `vault` knows the parts `agent`, `asking-device`, `login` and, on macOS, `presence` (`vault-key/src/command.rs:518`).
- `vault update` refuses a `vault` that another user than root can replace. It looks at the file and at the one folder that holds it (`vault-update/src/asking/of_macos.rs:80`). `vault-key-code` looks at each folder up to the root of the disk (`vault-key-code/src/code_folder.rs`).
- `vault update` puts the new `vault` in the place of the old one by a rename, so a rule that names the path goes on after it. The code that does so is that of the version that is replaced.
- `vault` has no `qrcodegen` and no `sha1` today. By a reading of `Cargo.lock`, `hmac` is in it already through `vault-key`. The package of `qrcodegen` 1.8.0 holds no file of a license; its text stands at the head of `src/lib.rs` alone.

### What a trial on a runner showed

On the image `macos-26-arm64` of GitHub, macOS 26.7.3:

- `sysadminctl -addUser <name> -roleAccount -UID 460` made an account with the group 20, `staff`, the shell `/usr/bin/false`, the home folder `/var/empty` and the mark that hides it. Eight `dscl . -create` commands made one with the group `nobody` and the same rest.
- An account without another rule of `sudo` ran the one command of its rule as the role account without a password. It was refused another word, and refused root.
- A file with the mode 0600 in a folder with the mode 0700 of the role account was refused to the caller, and read by a program that ran as the role account.
- A program that ran as the role account started one as the caller through a second rule, and was refused root.
- `/usr/local/bin` of the runner belongs to an ordinary user with the mode 775.

It did not show another version of macOS, the deletion of an account, an account that a script of a `.pkg` makes, and whether the settings of the system show a role account.

## Goals / Non-Goals

Goals:

- The repository builds one program for a person, `vault`, and no `vault-key-code` is built, installed or started.
- The check of a code runs under an account that is not root, and after an enrollment or a carry-over `sudo` runs nothing as root without a password.
- What a person types stays: `vault otp enroll`, `vault otp open <code>` and `vault otp forget`. The rights of an administrator are asked at the install, at the enrollment, at `forget` and at an update alone.
- A Mac that is enrolled goes on after `scripts/install.sh` without a new enrollment.

Non-Goals:

- The account of the codes holds the open keys. It would keep them out of the memory of every process of the user. It would also change who asks for a presence, who reads the vault file and who serves the address of a run.
- Codes on Linux, under WSL and on Windows. In WSL `wsl -u root` gives root to each process of the Windows user, by a reading of the documentation of Ubuntu, so an account there keeps none of them out.
- The folders of the repository. A later unit moves the crates.
- The names of the crate `vault-key`, of the files `vault-key*.json` and of the file of the rules.
- An installer for macOS that carries an enrollment over.

## Who runs each act

| Act | Before | After |
| --- | --- | --- |
| The enrollment | `vault otp enroll` → `sudo vault-key-code enroll <file>` as root | `vault otp enroll` → `sudo vault part code enroll <file>` as root |
| The check of a code | `vault otp open` → `sudo -n vault-key-code open <code>` as root | `vault otp open` → `sudo -n -u _vaultotp vault part code open <code>` as `_vaultotp` |
| Closing the open keys after a right code | root → `sudo -n -H -u #501 VAULT_FILE=<file> vault-key-code part lock` as the user | `_vaultotp` → `sudo -n -H -u #501 vault part lock` as the user |
| Holding the keys after a right code | root → `sudo -n -H -u #501 VAULT_FILE=<file> vault-key-code part hold` as the user | `_vaultotp` → `sudo -n -H -u #501 vault part hold <file>` as the user |
| The end of an enrollment | `vault otp forget` → `sudo vault-key-code forget` as root | `vault otp forget` → `sudo vault part code forget` as root |
| An install over an earlier version | none | `scripts/install.sh` → `sudo vault part code adopt` as root |

`sudo` asks for the password of an administrator at the first, the fifth and, as part of the script, the last. `vault` stands here for the whole path of its file.

## The files

| File | Owner | Mode | Before |
| --- | --- | --- | --- |
| `/usr/local/bin/vault` | root | 0755 | the same |
| `/Library/Application Support/vault/code` | root | 0755 | the same |
| `/Library/Application Support/vault/code/vault-key-code` | not there | | root, 0755 |
| `/Library/Application Support/vault/code/enrollment` | `_vaultotp` | 0700 | root, 0700 |
| `enrollment.json` and `enrollment.lock` in it | `_vaultotp` | 0600 | root, 0600 |
| `/etc/sudoers.d/vault-key-code` | root | 0440 | the same, with one rule for root |

The two rules, for the user 501 with the vault file `/Users/dana/vault.json`:

```
#501 ALL = (_vaultotp) NOPASSWD: /usr/local/bin/vault part code open [0-9][0-9][0-9][0-9][0-9][0-9]
_vaultotp ALL = (#501) NOPASSWD: /usr/local/bin/vault part lock, /usr/local/bin/vault part hold /Users/dana/vault.json
```

## Answers to the questions of the design levels

### Architecture

- **Who owns each piece of data and each rule?** The account of the codes owns the enrollment: the key of the vault, the secret, the step and the count. Root writes it at the enrollment and gives it away. The module of the codes in `vault` alone reads and writes it, and alone writes the rules. The process that holds the keys owns the open keys, as before. The scenarios are in "The enrollment file is read by its owner alone" and "`part lock` and `part hold` read neither the enrollment nor the rules".
- **Do the dependencies point in the intended direction?** `vault` depends on the library `vault-key`, which holds `part lock` and `part hold` and knows nothing of codes. The module of the codes starts these two as programs. The scenario is "Programs of the vault in other folders".
- **What is compatible and what changed?** The enrollment file keeps its form, and `vault otp` its words. The rule, the owner of the enrollment and the words of `vault-key-code` change. A `vault` of this unit beside an enrollment that was not carried over says that the user is not enrolled. The scenarios are "A Mac that was enrolled before" of the requirement on `scripts/install.sh`, "The rule of an earlier install" and "An enrollment of an earlier install that was not carried over".
- **How far does a partial failure reach?** `enroll` makes the account, then writes the enrollment, then the rules. One that ends between two of these leaves no rule or the rule from before, and a second run does each step again. `forget` deletes the rules first, so that nothing can start `open` while the rest is there. The scenarios are "The account cannot be made", "The rule cannot be written", "The enrollment file cannot be deleted", "The account cannot be deleted" and "A `forget` after one that could not delete".
- **Does a later step put right, in silence, what the product itself sent unfinished?** An enrollment gives an account that lacks a part the rest of it. It is kept, because an enrollment that ended in the middle, or an update of macOS, can leave one. A number that the product does not give is not put right: the enrollment ends and says so. The scenarios are "An account that is there", "An account that was made in part", "An account with the number of another user" and "An account with a number outside the range".

### Content

- **The words.** A person meets 등록, 코드 and 인증 앱, as before. No line names `part` or `vault-key-code`, because a person can do nothing with them. One line names the account, where its number is not kept: the person deletes it with `vault otp forget`.
- **The message of an error.** Each says what happened and what to type. The scenarios are in "What the acts of the codes tell a person to start is a command of `vault otp`".
- **One name.** The program is `vault` in each line. The process that is started after a code is `키를 쥘 vault 프로세스`, beside the lines that say `키를 쥔 vault 프로세스` of the one that is there.

## Decisions

### `vault` checks the code itself, through a rule of `sudo` to an account that is not root

The enrolled user may start `vault part code open` with six digits as `_vaultotp`, and nothing else without a password.

- Reason: the file of the enrollment has to be closed to each process of the user, and that needs another account, not root. An earlier unit kept the check in a program of its own because a rule for `vault` would let the user run all of it as root. A rule that fixes the words and names an account that is not root does not.
- Rejected: a daemon of launchd. It takes its socket by `launch_activate_socket`, a call of C, and the lints of the repository forbid `unsafe`. With a socket of its own a process would run all the time.
- Rejected: a copy of `vault` with the set-user-ID bit. It is a second installed file, which an update does not reach.
- Cost: `vault` runs as root as a whole at the enrollment and at `forget`, as it does at the last step of an update. The program that ran there before held less code.

### The process of the user holds the keys, and the vault file is a word of the rule

After a right code, `open` starts `part lock` and `part hold <vault file>` as the enrolled user through the second rule and writes the key of the vault to the standard input of `hold`.

- Reason: the runs, the presence and the address of a run stay as they are. A user that is not root passes no variable through `sudo` without the tag `SETENV`, which would let it pass others too. A word is fixed by the rule.
- Rejected: `open` gives the key of the vault to its caller, which starts `hold`. The caller is any process of the user, and it would then hold the key of the whole vault.
- Rejected for this unit: the account holds the keys, as the Non-Goals say.
- Cost: whoever gets to run code as `_vaultotp` reads the enrollment, and can start these two commands as the enrolled user, no other one and nothing as root.

### `vault` enrolls and opens only from a file that root alone can replace

`enroll`, `adopt` and `open` look at the owner and the mode of the file of `vault`, of the code folder and of each folder above the two. `vault otp enroll` looks at its own file and the folders above it first, before `sudo` asks for a password.

- Reason: the rule names a path. Who can put another file there runs it as the account that reads the enrollment. The record of decisions refused `/usr/local/bin/vault` for the check of a code for that reason; with this look the reason is met. The check goes up to the root of the disk, as that of `vault-key-code` did, and not to one folder as that of `vault update`.
- Reason for looking twice: the first look saves a password that would be typed for nothing, the second one is made by the process that writes the rule.
- Rejected: a look at `forget`. A Mac whose folder a user took over must be able to end its enrollment.
- Cost: on a Mac where Homebrew for Intel gave `/usr/local/bin` to the user, the enrollment ends with the line that names `scripts/install.sh`, which gives the folder to root.
- Cost: where a folder further above, such as `/usr/local`, belongs to the user, the person gives it to root by hand before an enrollment.
- Cost: the folder that holds `vault` can be given to a user after the enrollment, by such an install. The look at `open` ends the honest `vault`, and does not stop a file that was put in its place. The code folder that held `vault-key-code` was one that no other install touches. The next `vault otp open` with the honest file names the folder.

### The message names the script only for what the script gives to root

For the file of `vault`, the folder that holds it, the code folder and the folder `vault` that holds the code folder, the message names `scripts/install.sh`. For a folder further above it names that folder and says that root alone has to be able to write it.

- Reason: the script changes the folders that it installs into and none above them. A person whom the line sent to the script for `/usr/local` would run it and meet the same line again.
- Rejected: the script gives the folders above to root too. It would change folders that hold more than `vault`.

### `dscl` makes the account, with the name `_vaultotp` and the group `nobody`

`enroll` runs `/usr/bin/dscl . -create /Users/_vaultotp` with `UniqueID`, `PrimaryGroupID` 4294967294, `UserShell` `/usr/bin/false`, `NFSHomeDirectory` `/var/empty`, `RealName` `vault`, `IsHidden` 1 and `Password` `*`. The number is the highest free one from 499 down to 450.

- Reason: `sysadminctl` gave the account the group `staff`, to which the ordinary users of a Mac belong. A file of the account that its group may read would be read by them, and the account could read what they leave open to their group. `dscl` gave it `nobody`. Each command of `dscl` can be run again on an account that is there, so an enrollment that ended in the middle is finished by the next.
- Reason for the numbers: `sysadminctl` made a role account with 460 in the trial. macOS takes low numbers for its own accounts. No reason for the exact bounds was recorded beyond these two.
- Rejected: `sysadminctl` with an option for the group. The trial did not try it.
- Cost: an update of macOS can add an account with the same number, or take this one away. The rules name the account by its name, so that without it `sudo` starts nothing, and the person enrolls again.

### An account that is there is kept only with a number of its own from 450 to 499

A user `_vaultotp` with another number, or with one that another user has too, ends `enroll` and `adopt` with 1 before they write anything. One without a number gets the highest free one, and each other value that is missing or differs is set.

- Reason: a file belongs to a number and not to a name. With the number of another user, that user would read the folder of the enrollment, which this account alone and root are to read.
- Rejected: the account is kept with whatever number it has, for that reason.
- Rejected: the account gets another number in silence. The command does not know who made it and which files belong to its number. The person deletes it with `vault otp forget` and enrolls.

### The account is made after the first right code and deleted by `forget`

- Reason: both acts ask an administrator already. A Mac that opens no keys by a code gets no account, and neither does an enrollment that ends at a wrong password.
- Rejected: the install makes it. Each Mac would have an account that most do not use.

### `vault otp open` knows a Mac without the account by the line of `sudo`

Before an enrollment and after `forget` there is no `_vaultotp`, and `sudo` writes that the user is unknown, not that a password is required. A line that starts with `sudo: unknown user` counts as not enrolled too.

- Reason: the person gets the same line of `vault` as before. The words after `unknown user` differ between versions of `sudo`; this start of the line is the same in the two forms that are known. The first step of the build shows what the versions of macOS write.
- Rejected: ask for the account with `/usr/bin/id` first. It is one more program at each code, for a case that `sudo` tells.

### Both rules stand in the file of the old rule

The name `vault-key-code` in `/etc/sudoers.d` stays.

- Reason: one rename puts the two rules in and takes the rule for root away. With another name there would be a moment with both, and each act would have two files to delete.
- Cost: the file has the name of a program that is no more. No line that a person reads holds it, but for a message that names the file when it cannot be deleted.

### A path is written into a rule so that it means itself alone

In the path of the vault file, which is a word of the rule, a space and each of `,` `:` `=` `#` `!` `^` `*` `?` `[` `]` gets a backslash before it, and a backslash is written as four. In the path of the file of `vault`, which is the name of the program of the rule, a space and each of `,` `:` `=` `#` gets a backslash before it, `!` and `^` stand as they are, and a path that holds `*`, `?`, `[`, `]` or a backslash is refused. A path with a control character or one that is no UTF-8 is refused before a password is asked, and so is a path of the vault file that is not absolute. `vault otp enroll` makes that path absolute before it starts `sudo`.

- Reason: `sudo` reads the words of a command as a pattern. A `*` in the name of the vault file would allow other files, and a line break would begin another rule, which could name root. With a relative path `hold` would open whatever file of that name lies in the folder in which `open` is run.
- Reason of the two ways: `sudo` reads the name of a program by another grammar than its words. On the runners, with `sudo` 1.9.13p2 and 1.9.17p2, `visudo` refused a backslash before `!`, `^`, `*`, `?`, `[`, `]` and a backslash in the name of a program, and a rule that held `*`, `?` or `[a]` there as they are allowed another folder too.
- Rejected: leaving it to `visudo`. It says whether a text is a rule, and not whether it is the rule that was meant.

### Root follows no link in the folder of the enrollment

The folder belongs to an account that is not root. Root writes the file as a new one and renames it, opens the lock without following a link, and deletes the folder without leaving it. `adopt` gives the account the folder and the regular files in it, and neither a link nor what a link names.

- Reason: else that account could make root write or give away another file at the next enrollment.

### `scripts/install.sh` carries an enrollment over

Where the code folder held a file `vault-key-code` when the script began, the script starts `vault part code adopt` as root. It makes the account, gives it the folder and the files, and writes the two rules. The secret, the step and the count stay. Where `adopt` fails, and where a link stood in the place of that file, so that the script does not start `adopt`, the script deletes the file of the rules. It says to enroll again when `adopt` failed, and for a link when an enrollment is there.

- Reason: the person scans no new QR code and types nothing. The enrollment file has the same form.
- Reason for deleting the rule: it lets `sudo` start a program as root without a password, and the script deletes that program.
- Rejected: a new enrollment on each such Mac. It needs no act of its own, and asks the person once for the master password, a scan and a code.
- Rejected: `vault update` or the installer for macOS carries it over. An update is applied by the version that is replaced, which does not know the act. Of the installer no reason beyond the size of the unit was recorded.
- Cost: one act that each Mac needs once.

What a Mac that is enrolled today meets:

| How the new version comes | What its person does |
| --- | --- |
| `scripts/install.sh` | nothing |
| `scripts/install.sh`, and `adopt` fails or a link stood in the place of `vault-key-code` | `vault otp enroll` once, which the script says |
| `vault update` or the installer for macOS | `vault otp enroll` once, which `vault otp open` says, or `scripts/install.sh` |

In the last case the old program, its rule and its enrollment stay until then. The enrollment replaces the rule and the file. The program goes with the next `scripts/install.sh`; without a rule for it, it starts as root only with the password of an administrator.

### The parts of the codes begin with `part`, and only macOS has `part code`

`part lock` and `part hold` stand in the library beside `part agent`, on macOS and Linux. `part code` stands in `vault/src/otp/` and is compiled for macOS alone. The misuse of `part code` ends with 2, as that of `vault-key-code` did, and shows the forms of `vault otp`.

- Reason: the two parts of the library are of the keys and are tested on Linux with the others.
- Cost: the tests of the codes no longer run on Linux. They ran there although no Linux opens keys by a code.

### The lines that change

| Before | After |
| --- | --- |
| `vault-key-code 는 root 로만 일합니다. 이렇게 실행하세요: {command}` | `이 명령은 직접 실행하지 않습니다. 이렇게 실행하세요: {command}` |
| `vault-key-code 파일의 경로를 풀지 못했습니다: {cause}.` | `vault 파일의 경로를 풀지 못했습니다: {cause}.` |
| `… scripts/install.sh 가 코드 폴더를 그렇게 설치합니다.` | `… scripts/install.sh 가 그렇게 설치합니다.` |
| `sudo 로 vault-key-code 를 시작하지 못했습니다: {cause}` | `sudo 로 vault 를 시작하지 못했습니다: {cause}` |
| `vault-key-code part hold 가 키를 열지 못했습니다: {cause}` | `키를 쥘 vault 프로세스가 키를 열지 못했습니다: {cause}` |
| `vault-key-code part hold 의 답을 읽지 못했습니다: {cause}` | `키를 쥘 vault 프로세스의 답을 읽지 못했습니다: {cause}` |
| `visudo 가 sudo 규칙을 받지 않아 … 코드 폴더의 경로에 sudo 규칙에 쓸 수 없는 글자가 있는지 확인하고, scripts/install.sh 가 설치한 경로로 다시 등록하세요` | `visudo 가 sudo 규칙을 받지 않아 … vault 와 금고 파일의 경로에 sudo 규칙에 쓸 수 없는 글자가 있는지 확인하고 다시 등록하세요` |
| `코드로 키를 여는 프로그램이 설치되어 있지 않습니다. …` | taken away: the program is `vault` |
| none | `등록하지 못했습니다. 코드를 확인할 계정을 만들지 못했습니다: {cause}.` |
| none | `등록하지 못했습니다. _vaultotp 사용자의 번호 {number} 를 다른 사용자도 쓰거나, 그 번호가 450부터 499 사이가 아닙니다. vault otp forget 으로 그 사용자를 지운 뒤 다시 등록하세요.` |
| none, for a folder further above than the one that the script installs into | `… 이 폴더는 root 만 쓸 수 있어야 합니다. 그렇게 고친 뒤 다시 실행하세요.` |
| none | `등록과 sudo 규칙은 지웠지만 코드를 확인하던 계정을 지우지 못했습니다: {cause}. 다시 실행하세요.` |
| none | `등록하지 못했습니다. 금고 파일의 경로에 sudo 규칙에 쓸 수 없는 글자가 있습니다. 파일을 옮긴 뒤 다시 실행하세요.` |
| none | `등록하지 못했습니다. vault 의 경로에 sudo 규칙에 쓸 수 없는 글자가 있습니다. scripts/install.sh 로 다시 설치한 뒤 실행하세요.` |
| none | `hold 뒤에는 금고 파일의 경로 하나만 적습니다`, after `vault part hold` with another count of words |
| none, in `scripts/install.sh` | `이전 등록을 옮기지 못했습니다. vault otp enroll 로 다시 등록하세요.` |

`scripts/install.sh` ends with `코드: <folder>/vault otp` also when `VAULT_CODE_DIR` is set, where it named the file `vault-key-code`.

### The repository keeps the license of `qrcodegen`

The text from the head of its source lies in `extension/scripts/licenses-of-libraries/qrcodegen-1.8.0/LICENSE`, and the notices of the installer take it from there.

- Reason: the crate comes into the program that a release ships, and the build of an installer stops at a library without a file of its license.
- Rejected: another crate, or a drawing of the QR code in the repository. The one that is there works, and another was not looked at.

### What the tests put in the place of the system

The feature `stand-ins` of `vault`, with which its tests are built, gives `vault otp` and `vault part code` variables whose names start with `VAULT_OTP_`: `SUDO`, `VISUDO`, `DSCL`, `USER`, `TRUSTED_OWNER`, `CODE_FOLDER`, `RULE_FOLDER`, `TERMINAL_INPUT`, `TERMINAL_OUTPUT`, `SECONDS` and `SECRET`. The `sudo` of a test writes down its words and starts the rest of them as the user of the test, the `visudo` ends with the status that the test gives, and the `dscl` keeps its accounts in a file of the test. Each test that starts an act of the codes on macOS sets the first three. No test of the codes is marked as ignored, because no job would run it.

- Reason: `vault-key-code` had such variables behind a feature, and a test changes no account and no rule of the Mac that runs it.
- Rejected: the examples of `vault` that put another `sudo` in, for the acts of the codes too. A part starts the file of `vault` itself, so that the two hops need one program that knows the places of the test.
- Cost: what the real `sudo`, `visudo` and `dscl` do is shown by the first step of the build and by hand, and by no test.

### A scenario and a requirement that go

- "`vault otp` names the install when the file of `vault-key-code` is not there" goes: the file is `vault`, which runs. The place in the order of the refusals is taken by the file that can be replaced.
- In "The code folder" of `scripts/install.sh`, in "An install" and in "A program that does not build", what was said of an installed or built `vault-key-code` goes with the program.
- `vault part hold` and `vault part lock` were words that `vault` does not know, and leave the scenario "`part` without a word that it takes" for macOS.
- The scenario "`vault-key-code part hold`" of `logins-that-ask-another-device` keeps its name and tells of `vault part hold`.

## What is accepted

- A Mac that is installed from a release, or updated, has `vault otp`. Until now it had not. It follows from the one program.
- A `vault` in another folder than the enrolled one, such as a build of a checkout, says at `vault otp open` that the user is not enrolled, because the rule names the enrolled file.
- `VAULT_CODE_DIR` stays for `scripts/install.sh` as the folder in which it deletes the old files. An enrollment in such a folder is not carried over.
- The look at the file of `vault` and at the folders reads the owner and the mode, and no access control list of macOS, as `vault-key-code` did and `vault update` does. A list that lets another user write a folder of root passes. Only root or the owner sets a list on a folder of root.
- After `vault update` or the installer for macOS alone, `sudo` still starts the `vault-key-code` of an earlier install as root without a password. An update is applied by the version that is replaced and deletes nothing of root's. The state ends at the next enrollment, `vault otp forget` or `scripts/install.sh`.
- A run finds its key by its name among the keys that the process holds, also when a code opened another vault file than the one in use, and no line says so. The process is told the name of a key and no vault file. It was so before.
- A process that a code started finds the helper of the presence now, because it is in `vault`. Until now an installed one found none. The scenario "A process that holds keys of another device alone" of `keys-for-commands` then holds on an installed Mac too.
- A process that `vault-key-code` started before the install goes on until its window ends or `vault key lock`.
- A process of the user can use up the 20 wrong codes and so end the enrollment, as before.
- With `VAULT_SUDO` empty, `scripts/install.sh` carries no enrollment over and leaves the rule, also when root runs it over an enrolled install. It deletes the old `vault-key-code` all the same, so the rule then names a file that is not there, in a folder that root alone can write. `vault otp open` says that the user is not enrolled, and `vault otp enroll` enrolls again.
- A run of `scripts/install.sh` that ends with an error after it put `vault` in place, such as at the connection of Chrome, has carried nothing over and deleted none of the old programs. The next run that ends with 0 does both.
- Where two of the file of `vault` and the folders can be replaced, the message names one, and the person meets the second after the first is mended.

## Risks / Trade-offs

- macOS may ask the person whether the terminal may administer the computer when `dscl` makes or deletes an account. The runner showed no such window, and a runner has no person. A hand shows it.
- A window with a list of the users may show `_vaultotp`. It carries the mark that hides it. A hand shows it.
- `use_pty` or another setting of `sudo` on a version of macOS that was not tried could end `hold` with `open`, or when the terminal of `vault otp open` is closed. The first step looks at both.
- `vault` gets `qrcodegen`, `sha1` and what they need. The size was not measured.

## Verification

What a run shows:

1. The first step of the build, on the runners.
2. `cargo test --locked` on macOS, which holds the tests of the codes with the programs of the test in the place of `sudo`, `visudo` and `dscl`; `cargo test --locked -p vault-key` and `-p vault` on Linux; `cargo test --locked -p vault-file -p vault-update -p vault-release -p vault` on Windows.
3. `cargo metadata --no-deps` names no program `vault-key-code`, and `cargo tree -p vault -e normal` names no `qrcodegen` for Linux and Windows.
4. The step of `.github/workflows/ci.yml` that installs: it first puts a file `vault-key-code` into the code folder, and then finds none, `vault` with its mode and signature, and no `VAULT_OTP_` in `vault`.
5. The job that builds the installer, with the notice of `qrcodegen`.
6. The tests of `extension/test/checks` on the names of the programs, the workflow and the scripts.

What stays for a hand, on one Mac that is enrolled with the version before:

1. `scripts/install.sh`, `vault otp open` with a code without a scan, and a run of a key.
2. `vault otp forget`, then `vault otp open`, which says that the user is not enrolled, then `vault otp enroll` and `vault otp open`. Whether a window of macOS asks for the terminal, and whether the settings of the system show the account.
3. An update to a build of this unit on an enrolled Mac: what `vault otp open` says.

## Order of the build

Each step leaves the tree building and its tests passing.

1. **What the trial did not show.** A workflow of the branch, which is taken out before the pull request, on two images of GitHub with different versions of macOS, one of them for Intel. It uses programs of its own, and no test of the repository. It shows, and the build stops with a report when one of them fails:
   - `dscl . -delete` takes the account away, and `sudo` then starts nothing as it.
   - `visudo` takes a rule that names an account that is not there yet.
   - A rule with an escaped word that holds a space, Hangul, `,`, `:`, `=`, `#`, `!`, `^`, `*`, `?`, `[`, `]`, `"` and a backslash allows that word and refuses one that differs in one character, and which of those characters the name of a program can hold.
   - What `sudo -n -u` writes for an unknown user with `LC_ALL=C`.
   - A program of the second hop reads its standard input from a pipe, and goes on after the program that started it ended.
   - That program goes on after the terminal in which the first `sudo` ran was closed.
   - `open` can be started from a folder that the account cannot read.
2. `part lock` and `part hold <vault file>` in the library and in `vault`, with their tests in `vault/tests/keys`. `vault-key-code` goes on with its own two.
3. The code of the check moves into `vault/src/otp/` for macOS as `part code enroll`, `open` and `forget`, with the account, the two rules, the escaped path and the variables of the tests. Its tests move to `vault/tests/codes`. `vault otp` still starts `vault-key-code`.
4. `vault otp` starts its own file, with the look before `sudo` and the second line of `sudo`.
5. `part code adopt`, and `scripts/install.sh`: it carries over, builds no `vault-key-code` and deletes the old one.
6. The crate `vault-key-code` goes, with its lines in `Cargo.toml`, the workflow and the tests of the extension. The license of `qrcodegen` and the notices.
7. `README.md`, with the removal of `vault`, which begins with `vault otp forget`, and `docs/decisions.md`, where three entries name `vault-key-code` or refuse `/usr/local/bin/vault`.

## Migration Plan

1. Merge. On a Mac that is enrolled, run `scripts/install.sh`.
2. A release brings `vault otp` to each Mac. The notes of the release say that a Mac that is enrolled and takes it by an update enrolls once more.
3. To go back, run `vault otp forget`, install the version before with its script, and enroll again. The version before does not read an enrollment of the account through its own rule, because the rule was replaced.

## Scenario review

Two runs searched 56 requirements with 256 scenarios: one the 29 of `keys-by-a-code` that have a text, the other the 27 of the other deltas. They returned 273 clauses, 35 of them not shown or shown in part, and 12 behaviors that every scenario passed. The searches are readings, and no code ran.

A third run searched "A path in a rule of `sudo` allows itself alone" alone, after the trial on the runners changed it: 9 clauses, 5 of them shown in part, and 1 behavior.

A fourth run searched "`vault` enrolls and opens by a code only from a file that root alone can replace" and "`scripts/install.sh` takes away the other programs of an earlier install", after a reading of the built code against the deltas gave each of them one more sentence: 26 clauses, 15 of them not shown or shown in part, and 4 behaviors.

A fifth run searched "`vault` takes the programs and the places of a test of the codes only when it is built with `stand-ins`", after the tests that fill what the reading found got a variable that names the files and folders of another owner: 3 clauses, 2 of them shown in part, and 1 behavior.

Ended: 2026-12-28T10:59:21Z

Ended: 2026-12-28T11:40:31Z

Ended: 2026-12-28T13:34:39Z

Ended: 2026-12-28T14:02:49Z

Cut:

- Split, `keys-by-a-code`: "`scripts/install.sh` carries the enrollment of an earlier install over" also became "`vault part code adopt` gives the enrollment of an earlier install to the account of the codes", because what the act does and when the script starts it are two behaviors.
- Split, `keys-by-a-code`: "`vault` enrolls and opens by a code only from a file that root alone can replace" also became "`vault part code enroll` makes the code folder where there is none", because making a folder is no refusal.
- Split, `keys-by-a-code`: "The enrollment file is read by its owner alone" also became "Root follows no link in the folder of the enrollment", because the one keeps the enrollment from other users and the other keeps the files of root from the account.
- Split, `keys-by-a-code`: "Two rules of `sudo` allow `open` to the enrolled user, and `lock` and `hold` to the account of the codes" also became "A path in a rule of `sudo` allows itself alone", because what the rules allow and how a path is written or refused are two behaviors.
- Split, `checks-of-the-extension`: "The tests of the codes start no program of the system that changes the Mac" also became "The tests of the acts of the codes stand in a folder of their own for macOS alone" and "`vault` takes the programs and the places of a test of the codes only when it is built with `stand-ins`", because the place of the tests, the variables of a build and the ban on the programs of the system are three behaviors.
- Taken out: the clause "that of the account of the codes `part hold` for the enrolled vault file alone" of "`part lock` and `part hold` read neither the enrollment nor the rules", because "Two rules of `sudo` allow …" states it. No scenario was taken out.
- Written: "An enrollment that `vault-key-code` wrote" and "An `adopt` that fails" under `adopt`; "A code folder without `vault-key-code`" under the script that carries over; "A link in a folder that `forget` deletes" under the links; "What the enrolled user may start" under the two rules; "The rules cannot be deleted" under `forget`; "A link to `vault`" under the whole paths; "The folder of the tests of the codes" under the folder of the tests. Each showed an alternative that had no scenario.
- Written, two sentences: `adopt` ends with 1 when the enrollment file cannot be read, the account cannot be made or the rules cannot be written, on which two scenarios rested; and root follows no link when it deletes the folder of the enrollment, which the design alone said.
- Reworded, to name what the clause lists: "An account that is there", "A path that no rule can hold", "Started by the user of another act", "A file or a folder that another user can replace", "`open` after the code folder changed", "What the started programs are given", "A `forget` or an enrollment during an `open`", "The enrollment file cannot be deleted", "The output of the commands", and "A vault file that is not the one in use" of `keys-for-commands`.
- Reworded, to stand under the act: "A code that was used before the install" and "An earlier install without an enrollment" run `adopt` in the place of the script.
- Reworded, to keep the main spec: "The rule of `sudo`" names `part hold` and `part lock` alone, and "`vault-key-code part hold`" of `logins-that-ask-another-device` keeps its name.
- Reworded, two sentences: the folder of "The tests of the keys run on Linux" names `vault/tests/codes` for the tests of the codes, and `adopt` gives away "the folder of the enrollment with the files in it".

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| Behavior: an account `_vaultotp` with the number of another user is kept | An account that is there is kept only with a number of its own from 450 to 499 | "An account with the number of another user", "An account with a number outside the range", "An `adopt` beside an account with another number" |
| Behavior: an account that `dscl` made in part stays so | The next enrollment sets each value that is missing or differs | "An account that was made in part" |
| Behavior: the rule of the earlier install stays when `adopt` ends with 1 | `scripts/install.sh` deletes the file of the rules when it carried nothing over | "An enrollment that cannot be carried over", "A link in the place of the program" |
| Behavior: a link `vault-key-code` beside an enrollment is deleted without a word | The script writes the line of an enrollment that was not carried over | "A link in the place of the program" |
| Behavior: `adopt` gives a file of root to the account through a link | Root follows no link when it changes an owner | "A link in a folder that `adopt` gives away" |
| Behavior: a relative vault file stands in the rule | `vault otp enroll` gives `sudo` an absolute path, and `vault part code enroll` refuses another | "A relative path in `VAULT_FILE`", "A relative path at `vault part code enroll`" |
| Behavior: the keys close when the terminal of `vault otp open` is closed | `hold` goes on after that terminal was closed | "The terminal is closed after the code" |
| Behavior: `scripts/install.sh` leaves a folder further above to the user, and the enrollment names the script | The script changes no folder above the one that it installs into, and the message names the script only for what the script gives to root | "What the message says to do", "A folder further above that belongs to the user", "A folder above that belongs to the user" |
| Behavior: a test of the codes with `ignore` runs in no job | The ban on `ignore` names `vault/tests/codes` | "A test of the codes that no job runs" |
| Clause: `/usr/bin/dscl` by its whole path | | "The first enrollment" |
| Clause: the look at the file itself, at a folder further above and at one that others can write | | "The file itself, and a file or a folder that others can write" |
| Clause: characters of a rule in the path of `vault`, and more of them in that of the vault file | | "A vault file with characters of a rule", "A file of `vault` with characters of a rule" |
| Clause: a path of `vault` that is no UTF-8 | | "A file of `vault` that no rule can hold" |
| Clause: `adopt` looks at no other file, and `forget` works whoever can replace the file, the code folder and the folders above | | "A `vault-key` of an earlier install in the code folder", "`forget` from a folder of the user" |
| Clause: the screen is cleared at an end by Ctrl-C, a signal or a closed terminal | | "An enrollment that is ended while it waits for the first code" |
| Clause: the path of `vault` in the rules | | "The rules of an enrollment that a link started" |
| Clause: `enroll` takes the code of the step before as right | | "A first code of the step before", "A first code of two steps before" |
| Clause: `open` ends before it reads the enrollment file | | "A word of another form beside an enrollment file that cannot be read" |
| Clause: `open` ends for another user without checking the code | | "Another user" |
| Clause: no variable is given to `sudo`, one that holds no secret among them | | "What the started programs are given" |
| Clause: an `open` that starts while another act writes or deletes | | "An `open` during an enrollment, an `adopt` or a `forget`" |
| Clause: a later `forget` goes on after the rules or the folder could not be deleted | | "A `forget` after one that could not delete" |
| Clause: no word of an enrollment when the second `sudo` asks for a password | | "A second `sudo` that asks for a password" |
| Clause: no part prints a secret, `part code` among them | | "The output of a part that does its work" |
| Clause: `hold` ends no process before `askedMinutes` was found within its range | | "A refused start beside keys that it would close" |
| Clause: no text of the other programs and of the extension holds `vault-key` with an act | | "The texts of the programs and of the two documents" |
| Clause: each word that `part` takes, a word after an act of `presence`, and the forms after `code` | | "Each word that `part` takes", "A word after an act of the helper", "The help and the forms" |
| Clause: the name of the file of the rules stays in a line that a person reads | | "The texts of the programs" |
| Clause: tests of the acts of the codes outside `vault/tests` | | "The folder of the tests of the codes" |
| Clause: each variable that starts with `VAULT_OTP_` | | "Each variable of a test" |
| Clause: a test that starts `vault otp` without the variable of a program | | "The programs that `vault` starts in a test" |
| Clause: a test of another command in `vault/tests/codes`, and a test for Windows alone | | "A test of another command in that folder" |
| Clause: a kept text at the script for Windows and for the extension, and one of another version | | "A kept text at each script and for the extension", "Another version of a library whose text the repository keeps" |
| Behavior, third run: a path with a letter outside ASCII is refused | Each other character, a letter outside ASCII among them, stands as it is | "Paths with letters outside ASCII" |
| Clause, third run: the paths that `adopt` writes and refuses, a relative one among them | | "An `adopt` with a path that an enrollment refuses", "An `adopt` with characters of a rule" |
| Clause, third run: a vault file that no rule can hold, before `vault otp enroll` starts `sudo` | | "A vault file that no rule can hold, at `vault otp enroll`" |
| Clause, third run: the message says that the path is that of `vault` | | "A file of `vault` that no rule can hold", "A file of `vault` in a folder whose name a rule reads as a pattern" |
| Clause, fourth run: a folder more than two above, an owner such as `_vaultotp`, and the folder above the place of a code folder that is not there | | "A folder near the root of the disk", "A Mac without a code folder" |
| Clause, fourth run: the three end before a code is checked, for a wrong code | | "A wrong code where the code folder can be replaced" |
| Clause, fourth run: a link in a folder of root that leads to a file in a folder of a user | | "A link of root that leads into a folder of a user" |
| Clause, fourth run: what the messages of `adopt` and of `open` say to do, and a mode as the cause | | "The messages of `adopt` and of `open`" |
| Clause, fourth run: `forget` where a mode lets others write, from the folder `vault`, and the user `_vaultotp` after it | | "`forget` from a folder of the user" |
| Clause, fourth run: an `adopt` without an enrollment where a folder can be replaced, and what it writes | | "An `adopt` without an enrollment, from a file that another user can replace" |
| Behavior, fourth run: a link in the path of the code folder hides the folder of a user above its target | The code folder is the folder itself, with each link of its path resolved | "A link of root that leads into a folder of a user" |
| Behavior, fourth run: of two that can be replaced the message names one, and nothing says which | It names the first that the look meets, from the file of `vault` up and then from the code folder up | "Two that can be replaced at once" |
| Clause, fourth run: a run of the script that ends with an error leaves the rule | The run leaves the files and that rule as they were, and the next run deletes the files | "A run that ends at the connection of Chrome" |
| Behavior, fourth run: the script deletes `vault-key-code`, is ended before `adopt`, and the next run carries nothing over | The script deletes that file after it did what is said of the enrollment | "The program of the codes is there while its enrollment is carried over" |
| Clause, fourth run: no file of these names in another folder, for `vault-key-code` beside `vault` and `vault-key-presence` in the code folder | | "Files of these names in another folder" |
| Clause, fifth run: the acts take the things of a test, for `adopt` and `forget` and for a file of another owner | | "An `adopt` and a `forget` of a test", "A folder that a test takes as that of another owner" |
| Clause, fifth run: a `vault` without the feature reads none, for the one that the script installs | | "The `vault` that the script installs" |
| Behavior, fifth run: a `vault` without the feature takes another program for `sudo` from `VAULT_SUDO`, the variable of the script | A `vault` without the feature takes none of these from a variable, whatever its name | "The `vault` that the script installs" |

Asked:

- none

Dropped:

- Behavior: an access control list on a folder of root lets the user replace `vault`, and the look passes. The sentence that the look reads the owner and the mode, and no access control list, allows it; "An access control list on a folder" shows it, and "What is accepted" holds the limit.
- Behavior: a run gets the value of a key from another vault file than the one in use. It was so before this unit, and the sentence that the process is told the name of a key and no vault file allows it; "A run while the process holds the keys of another vault file" shows it.
- Behavior: after `vault update` or the installer alone, the rule of an earlier install stays. The sentence of `scripts/install.sh` takes away the other programs of an earlier install allows it until an enrollment, a `forget` or the script; "An update without a script of the install" names the rule, and "What is accepted" holds the limit.
- Clause: a part of a secret shorter than 8 characters. The clause and "A short part of a value" are as the main spec has them.
- Clause: the login is taken away by the end of the connection and by `vault part hold`. The sentence points to the requirements that show them, and the unit changes only the name of the program in it.
- Clause, fourth run: `sudo` starts the `vault-key-code` of an earlier install until the next enrollment, `vault otp forget` or the script. The scenarios "An enrollment that cannot be carried over", "The rule of an earlier install" and "An enrollment of an earlier install that was not carried over" of `keys-by-a-code` show the ends.
- Behavior, fourth run: root runs the script with `VAULT_SUDO` empty over an enrolled earlier install, and nothing is carried over or said. The sentence of "`scripts/install.sh` carries the enrollment of an earlier install over" that the script does none of this when `VAULT_SUDO` is empty allows it, and "What is accepted" holds the limit.
- Clause, fourth run, left shown in part: the three read no access control list, for `adopt`, for `open` and for a list on another folder than the one that holds the file. "An access control list on a folder" shows `enroll` and that folder; the three share one look, by a reading of the code.
- Clause, fourth run, left shown in part: `vault` starts none of the files of an earlier install, for other commands than `vault key list` and a run of a key; and the script deletes nothing in the default folders when `VAULT_BIN_DIR` or `VAULT_CODE_DIR` names others. Both sentences are as the main spec has them, and the unit adds the name `vault-key-code` to their list.

Not searched: the scenarios and the sentences that this review added, which the table and the list above name.
