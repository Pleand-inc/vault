# Design

## Context

Line numbers are those of the commit that `base` names.

### The programs of today

| Program | Who starts it | What it does |
| --- | --- | --- |
| `vault` | a person, Chrome | the commands, the host of the extension; for `vault key` it replaces itself by `vault-key` |
| `vault-key` beside `vault` | `vault`, itself | the nine acts, the process that holds the keys, the connection of the commands, the asking of a login |
| `vault-key` in the code folder | `vault-key-code` through `sudo` | closes the keys, holds them after a code |
| `vault-key-code` in the code folder | `vault otp` through `sudo` | enrolls, checks a code, as root |
| `vault-key-presence` beside `vault` | `vault-key` | the Secure Enclave and the prompt of macOS; under WSL a script that starts the helper of Windows |

### Facts of the code

- `vault key <act>` ends in a call that puts the file `vault-key` into the process of `vault`: `vault/src/key/in_the_place_of_vault.rs:8-17`. The file is searched in the folder of the file of `vault`, after links were followed: `vault/src/key.rs:48-50`. `vault` hands the words on without reading them: `vault/src/command_line.rs:735-751`.
- Without that file, or with a link of its name whose target is gone, `vault key <act>` ends with 1 before it reads the words after the act, and names the script that installs it: `vault/src/key/in_the_place_of_vault.rs:10-13` and `vault/src/key.rs:12-16`, `:35-38`.
- `vault` reads whether it is started by Chrome before it reads the words of a person: `vault/src/lib.rs:222-230`. Its failures are printed after `vault: ` (`vault/src/main.rs:10-17`); those of `vault-key` without a word before them (`vault-key/src/main.rs:650-661`).
- `vault-key/src/main.rs` holds what is not yet in the library: the statuses 1, 2 and 3 (`:47-51`), the start of the process that holds the keys as its own file with the word `agent`, in a process group of its own (`:213-223`), the holding after a code (`:332-346`), the name of the program that started it, for the record (`:507-530`), and the end by a signal (`:650-661`).
- The host starts `vault-key asking-device <act>` and `vault-key login ask` with pipes: `vault/src/host/commands_of_the_mac.rs:52-67` and `vault/src/host/login_of_another_device.rs:64-76`. It drops the standard input of an asking to withdraw it: `login_of_another_device.rs:155-158`.
- The host says that the commands can be connected when `vault-key asking-device status` ended with 0: `commands_of_the_mac.rs:92-106`. That act reads the file of the connection and starts no `vault-key-presence`: `vault-key/src/main.rs:404-410`.
- `vault-key-presence` is searched beside the file of the program that needs it: `vault-key/src/main.rs:179-183`. `scripts/install.sh:76-90` puts it beside `vault` and not into the code folder, so the process that a code started finds none, before this unit and after it.
- `vault-key-code` depends on the library `vault-key` already. It checks its own file, the file `vault-key` beside it and the folders above for an owner other than root (`vault-key-code/src/code_folder.rs:64-72`), and starts that `vault-key` with `sudo -n -H -u #<id>` and `VAULT_FILE` (`vault-key-code/src/starter.rs:55-65`), with `part lock` (`:72`) and `hold` (`:117-121`).
- The rule of `sudo` names one command, `open` with six digits: `vault-key-code/src/rule.rs:51-56`.
- The process that holds the keys is found by its socket and by nothing of its file or its name: `vault-key/src/client.rs:194-214`. A process that answers a request with "unknown" is one of an older version: it is told to close, the command says that an update closed the keys, and goes on (`client.rs:340-349`, `:643-646`).
- The names of the files are in `vault-key/src/places.rs:133-143`. The names of the purposes are `vault-key` (`enclave.rs:16`), `vault-key/presence/v1` (`presence.rs:17`) and `vault-key/added-key/v1` (`added_keys.rs:29`), and the same bytes are in `vault-key-presence/main.swift:161`.
- An installed version refuses a bundle that holds anything but the file `vault` and the folder `extension`: `vault-update/src/bundle.rs:87-91`.
- `scripts/install.sh:54-62` ends for the files of a release before it builds and signs the programs of the keys (`:64-71`). `vault` itself is not signed there.
- By a reading of `Cargo.lock`, the library `vault-key` needs 24 crates that `vault` does not have today. The copy of each in the registry of a computer holds a file of its license, which the build of an installer asks for.

## Goals / Non-Goals

Goals:

- No file `vault-key` is built, installed or started, on macOS and on Linux.
- What a person types for a key and the status they get stay, and so do their keys and their enrollments. What they read stays but for the name of the program.
- One copy of each program on a computer.

Non-Goals:

- `vault-key-code` and `vault-key-presence` in a release, and an update that takes them. Two later units bring them.
- Another name for the crate `vault-key`, for the files `vault-key*.json` or for the purposes of the cryptography.
- The keys of a program on Windows outside WSL.

## Answers to the questions of the design levels

### Architecture

- **Who owns each piece of data and each rule?** The process that holds the socket owns the open keys and the held logins. The files of the added keys, of the enrollment for a presence, of the connection and of the record are read and written by the library `vault-key` alone, whichever program it is in. The words of an act are read by that library, and `vault` reads the group and the act before it. Where a `vault` and a `vault-key-code` of two installs stand on one computer, the process that holds the socket wins as long as it answers the eight requests; one that does not is ended. The scenarios are in "A process that an earlier install started serves the commands until it ends" and in "A run ends a process from before the environments and the levels and goes on" of `keys-for-commands`.
- **Do the dependencies point in the intended direction?** `vault` and `vault-key-code` depend on the library `vault-key`, and it on `vault-file`. The library names no program: what starts it gives it the path of its own file and the words that start the process that holds the keys. `vault` starts itself, `vault-key-presence`, and through `sudo` `vault-key-code`. `vault-key-code` starts itself, through `sudo`. Neither starts the other for a key. The scenarios are in "`vault` starts its own file with words that no person types" and "`vault-key-code` starts its own file as the enrolled user with words that no person types"; the dependencies of the crates are a step of the verification below.
- **What is compatible and what changed?** The eight requests, the files and the purposes keep their form, so a process, a key, an enrollment and a connection of an earlier install go on. The words `vault-key …` end. The scenarios are "Keys that are open over an install" and "Programs named `vault-key`".
- **How far does a partial failure reach?** An install builds each program before it changes a file, puts the new ones in place and deletes the old ones last. An install that ends between two of these leaves programs that work together, because each `vault` and each old `vault-key` speak the same eight requests. Running the script again finishes it. The scenarios are "A program that does not build" and "An install that fails".
- **Does a later step put right, in silence, what the product itself sent unfinished?** The end of an older process and the start of a new one is such a repair, and it says so in one line. It is kept for a process of an install from before the eight requests. `vault` and `vault-key-code` of this unit send no such process: a run after a code, and a run after an install over the version before this one, write no line on an update. The scenario is "Keys that are open over an install".

### Content

One thing has one name in all that the vault says: the program is `vault`, and the command is the one that a person types. The rest of each line and its ending stay: 합니다체 in the terminal, 해요체 in the extension and in what the host answers it. The line for a missing `vault-key-presence` says what is missing and which script installs it. The scenarios are "The texts of the programs" and "No file on macOS".

## Decisions

### `vault key <act>` is a call inside `vault`

The process that a person or a program started does the act and ends with its status. Reason: the code of the act and `vault` are always of one version. The parent of the process is the program that asked, so the line of an add in the record names it as before (`vault-key/src/main.rs:527-541`); the terminal, the streams and a signal need no code of their own.

Rejected: `vault` starts its own file with a word for the act. It would put `vault` between the caller and the act, and `vault` would have to hand on signals and be left out of the record.

What an act writes goes out as the library makes it, without `vault: ` before it, and a misuse keeps the status 2, while a misuse of the other commands of `vault` ends with 64. Reason: the form of the lines and the statuses of `vault key` stay as they are, and scripts read them.

Rejected: 64 for a misuse of an act of `vault key`. It would be one status for all of `vault`, and it would change what a script gets.

### An act of `vault key` begins only where `vault-key-presence` is beside `vault`

`vault` looks for the file where it looked for `vault-key`: after the word of the act and the system, and before the words after the act. Without it each of the nine acts ends with 1 and the line `vault-key-presence 가 설치되어 있지 않습니다. vault 저장소의 scripts/install.sh 로 설치하세요`, with `scripts/install-in-wsl.sh` on Linux. The line stands after `vault: `, as the one for a missing `vault-key` did, because `vault` writes it before the act begins. `add`, `list` and `remove` with `--vault` need no such file and go on.

Reason: the script that installs the helper is the one that installs the commands of the keys, so a computer without the helper is one on which they were not installed. Such a computer gets the status that it gets today and a line of the same form, and a person types no master password for an enrollment that cannot end.

The look is at `vault key` alone. The host tells of a missing helper with `installed` false, and `vault-key-code part hold` runs from a folder that never holds one.

Rejected: the failure where the helper is first needed. `vault key enroll` would ask for the master password and then end with `인증 도우미를 시작하지 못했습니다` (`vault-key/src/enroll.rs:32-44`). The same with the name of the script in that failure: the person would read what to do, and after a password that was asked for nothing.

### The lines that a person reads name `vault`

Where a line named `vault-key` as a program, it names `vault`. `vault-key-code` tells of the start of its own file with its own name, and with the words `part hold` where the line is about that start alone. The line for `vault part login` without `ask` says what may follow, because `login` with another act is a command of `vault`. Reason: no program `vault-key` is there after this unit, so nobody could look for what the line names.

| Code | Line before | Line after |
| --- | --- | --- |
| `vault-key/src/news.rs:42` | `vault-key 가 업데이트되어 열려 있던 키를 닫았습니다.` | `vault 가 업데이트되어 열려 있던 키를 닫았습니다.` |
| `vault-key/src/state.rs:13` | `업데이트하기 전의 vault-key 가 키를 쥐고 있습니다. vault-key 가 업데이트되어 다음 실행이 그 키를 닫습니다.` | `업데이트하기 전의 vault 가 키를 쥐고 있습니다. vault 가 업데이트되어 다음 실행이 그 키를 닫습니다.` |
| `vault-key/src/client.rs:107` | `업데이트하기 전의 vault-key 프로세스가 아직 키를 쥐고 있습니다. 잠시 뒤에 다시 실행하세요.` | `업데이트하기 전의 vault 프로세스가 아직 키를 쥐고 있습니다. 잠시 뒤에 다시 실행하세요.` |
| `vault-key/src/client.rs:110` | `다른 기기가 준 키를 쥔 vault-key 프로세스가 아직 끝나지 않았습니다. 잠시 뒤에 다시 실행하세요.` | `다른 기기가 준 키를 쥔 vault 프로세스가 아직 끝나지 않았습니다. 잠시 뒤에 다시 실행하세요.` |
| `vault-key/src/asking_for_a_login.rs:155` | `업데이트하기 전의 vault-key가 아직 키를 열어 두고 있어요. …` | `업데이트하기 전의 vault가 아직 키를 열어 두고 있어요. …` |
| `vault-key/src/policy.rs:50` | `vault-key 는 프록시가 아닙니다. 경로로 시작하는 요청만 받습니다.` | `vault 는 프록시가 아닙니다. 경로로 시작하는 요청만 받습니다.` |
| `vault-key/src/http.rs:169` | `HTTP/1.1 <status> vault-key` | `HTTP/1.1 <status> vault` |
| `vault-key/src/command.rs:104` | `login 는 vault-key 의 명령이 아닙니다.` | `login 뒤에는 ask 만 적습니다.` |
| `vault-key-code/src/act.rs:7` | `vault-key-code: 인증 앱의 일회용 코드로 vault-key 의 키를 엽니다` | `vault-key-code: 인증 앱의 일회용 코드로 vault 의 키를 엽니다` |
| `vault-key-code/src/starter.rs:31` | `sudo 로 vault-key 를 시작하지 못했습니다: …` | `sudo 로 vault-key-code 를 시작하지 못했습니다: …` |
| `vault-key-code/src/starter.rs:39` | `vault-key hold 의 답을 읽지 못했습니다: …` | `vault-key-code part hold 의 답을 읽지 못했습니다: …` |
| `vault-key-code/src/starter.rs:43` | `vault-key hold 가 키를 열지 못했습니다: …` | `vault-key-code part hold 가 키를 열지 못했습니다: …` |
| `vault/src/host/commands_of_the_mac.rs:79` | `이 Mac의 vault-key 가 답하지 않았어요: …` | `이 Mac의 vault 가 답하지 않았어요: …` |
| `vault/src/key.rs:37` | `vault-key 가 설치되어 있지 않습니다. vault 저장소의 <script> 로 설치하세요` | `vault-key-presence 가 설치되어 있지 않습니다. vault 저장소의 <script> 로 설치하세요` |
| `extension/src/words-of-an-asking.ts:13` | `이 Mac에 설치된 vault-key가 이전 버전이에요. 새 버전을 설치하거나 금고를 잠금 해제해 주세요` | `이 Mac에 설치된 vault가 이전 버전이에요. 새 버전을 설치하거나 금고를 잠금 해제해 주세요` |

Four lines go with what they were about: the help of `vault-key`, which stood behind a misuse too (`vault-key/src/command.rs:26`), the line of an old word (`vault-key/src/renamed.rs:46`), the one for a file `vault-key` that the system does not start (`vault/src/key.rs:39-43`), and `vault-key 의 위치를 읽지 못했습니다` (`vault-key/src/main.rs:88`), in whose place `vault 파일의 위치를 찾지 못했습니다` of `vault/src/key.rs:31` holds for an act too.

Where a requirement of the specs is about a line, it gives the new one. The others are held by "The lines that a person reads name no program `vault-key`" of `keys-for-commands`.

The names of the files `vault-key.json` and `vault-key-presence` stay in the lines that name them, because the files keep them.

Rejected: the lines as they were where they speak of a process of an earlier install. Such a process is one of a `vault-key`, and the person never started a program of that name.

Cost: a script that searches these texts for `vault-key` finds nothing. The statuses stay.

### The parts of `vault` begin with one word, `part`

| Words | What it is | Started by |
| --- | --- | --- |
| `vault part agent` | the process that holds the keys | an act of `vault key`, an asking of a login |
| `vault part asking-device status`, `keys`, `connect`, `forget` | an act on the connection of the commands | the host |
| `vault part login ask` | the asking of a login of another device | the host |

`vault` reads them after the origin of Chrome and before the words of a person, on macOS and Linux alone. Each other line that begins with `part` is a command that `vault` does not know, as before this unit. The words after `part` are those that `vault-key` had. The help lists none.

Reason: `login` is a group of commands that a person types (`vault/src/command_line.rs:39`), so `vault login ask` would be taken from that group, and a misuse of it would have two meanings. One word is taken from the names that a command can have, and not three.

Rejected: `vault agent`, `vault asking-device` and `vault login ask` as they were in `vault-key`, for the ground above. An environment variable in the place of the word: the command of a run would inherit it.

### The host starts the file of `vault` once more for each of its acts

Reason: closing the standard input of an asking withdraws it, also when the host is ended by a signal that it cannot hear, and the process that holds the keys has to outlive the host. Both hold today because these are processes of their own.

Rejected: the acts inside the host. An asking waits up to 10 minutes, so it would need a thread and a second way to withdraw it, and a host that is ended by SIGKILL would leave its approval waiting.

### A Mac can be connected when `vault-key-presence` is beside `vault`

`asking-device-status` gives `installed` true when the file is there and the status act answered. Reason: until now it said that `vault-key` is there, which was never without `vault-key-presence` beside it, because one script installs both. The code is now always there, and what can be missing is the program that makes the keys. A Mac that was installed from a release has none, and the page of the account would offer a connection that fails at its first step.

Rejected: `installed` true on each macOS. The press would end with an error on each Mac of a release until a later unit ships the program.

### `vault-key-code` starts its own file as the enrolled user, with `part lock` and `part hold`

It starts them with the same `sudo -n -H -u` and the same `VAULT_FILE`, and reads the words before it looks at its user, because `part` is the one thing that it does without root. Reason: one copy of each program lies on the computer, and the file that is started is the one that root has checked already.

The word is `part`, as in `vault`, because the two are the same kind of start. The word of the process is `hold`, as it was in `vault-key`.

Rejected: a second `vault` in the code folder, which would be two copies to keep equal. `/usr/local/bin/vault`, because that folder belongs to the user where Homebrew for Intel made it, and `vault-key-code` refuses to start a file that another user than root can replace.

The rule of `sudo` does not change. It allows `open` with six digits, so a program of the user cannot start `part` as root without a password. It can start `part` as itself, as it could start `vault-key hold`: `part hold` needs the key of the vault on its standard input, and `part lock` closes keys that `vault key lock` closes too.

### `vault-key` stays a crate, as a library

`vault` depends on it for unix alone. The acts that `vault-key/src/main.rs` holds become a module of the library, with the path of the program and the words of the start of the process that holds the keys as what is given to it. `vault` calls it for `vault key` and for its parts, `vault-key-code` for `lock` and `hold`.

Reason: two programs need the code, and `vault-key-code` runs as root and should not hold the code of `vault`. On Windows the crate does not build, and its acts are not offered there.

Rejected: the code as a module of `vault`. `vault-key-code` would depend on all of `vault`.

### `vault` is signed as soon as it is built, also for the files of a release

`scripts/install.sh` signs `vault` with an ad hoc signature and the hardened runtime where it puts it into its working folder, before the end for `VAULT_STAGE_ONLY`. Reason: the process that holds the keys runs from this file, and the hardened runtime is what keeps a program of the same user from attaching to it. Until now `vault update` replaced `vault` and left the signed `vault-key` in place; from this unit on it replaces the file that holds the keys. Signed in the install alone, the first update would bring a file without the hardened runtime.

The files that a release holds stay the same. The bytes of `vault` in it are signed.

Rejected: signing after the end for `VAULT_STAGE_ONLY`, for the ground above.

### The install deletes the old files last

`scripts/install.sh` deletes `vault-key` in the folder of `vault` and in the code folder, `scripts/install-in-wsl.sh` the one in the folder of the programs, each after the new programs are in place. Reason: a file that stays would answer with old code. Last, because an install that ends early then leaves a computer whose old `vault` still finds its `vault-key`.

Rejected: a file that stays and says the new command. It would be a file `vault-key` to build, to install and to ship, which this unit ends.

Cost: a script that starts `vault-key` gets the line of its shell, and not the name of the new command.

`vault update` deletes nothing. On a computer that was installed from a checkout and is only updated, the old files stay until the script runs again. `vault` does not start the one beside it. The old `vault-key-code` goes on starting the old `vault-key` of its folder, and both speak the eight requests.

### The process of the old file goes on, and the new programs use it

The install ends no process. A process that the old `vault-key` started holds the socket, answers the same eight requests and has what it needs in memory, so the first command of the new `vault` is served by it and no presence is asked. It ends as before: when its window and its runs ended, by `vault key lock`, or by the next code. The process after it is `vault part agent`.

A process that is older than the eight requests answers "unknown" to a request that it does not know. The path for that stays as it is: the command ends it, writes that the keys were closed by an update, and asks for a presence.

Two processes from before the install cannot start their file again:

- `vault key stand` keeps its address as long as the process that holds the keys goes on. When it has to start one, it finds no file, says so and tries again each 60 seconds (`vault-key/src/client.rs:442-463`). It serves again when another command started a process, and the person starts it again to have the new one.
- A host that Chrome started before the install answers `asking-device-status` with `installed` false and an asking with `failed`, until Chrome starts the host again.

Rejected: the install closes the keys. It would ask the person for a presence that nothing needs.

### The tests that start `vault` for a key stand in `vault/tests/keys`

Cargo gives a test the path of the programs of its own crate alone, so a test that starts `vault` has to be one of `vault`. They are compiled for unix and not for macOS alone, and the check that finds a test which one system leaves out reads that folder too. The tests that call the library stay in `vault-key/tests`. What both need, such as the vaults, the servers and the helpers of a test, stays in `vault-key/tests/scenarios`, and `vault/tests/keys` names those files with `#[path]`. A test there that does an act puts a program `vault-key-presence` beside the `vault` that it starts, because the act does not begin without one.

Reason: one copy of what both need, and no code of a test in a library that ships.

Rejected: a program `vault-key` that is built for the tests alone: the tests would then show a program that nobody has. A copy of the shared files in both crates.

### What tells a program from before the environments is what it asks

Where a requirement said "a `vault-key` from before the environments", it says "a process" or "a program" from before them. Reason: the process that holds the keys tells the age of a program by the requests that it sends or knows, and by no name, and a program named `vault-key` is no longer one of the vault.

### What the unit does not change stays as the code does it, and the requirement says it

The review of the scenarios returned behaviors that no sentence spoke of, in things that the unit does not change. Each stays as the code does it today, with a sentence and a scenario:

- `vault-key-code part hold` ends no process before the key opened the vault file and the minutes of the settings file were found within their ranges: `vault-key/src/main.rs:332-342` reads the key and opens the vault before it touches the socket.
- When `part lock` ends with another status than 0, `vault-key-code open` starts no `part hold`, ends with 1 and writes its line with what the lock wrote, and the code stays used: `vault-key-code/src/starter.rs`.
- `vault-key-code open` waits for as long as `part hold` neither writes that the keys are open nor ends. The code has no limit of time there.
- A word that is no UTF-8 gets its line where the act takes the words. Words that the act does not take are refused as such first: `vault-key/src/command.rs:582-592` reads the words before it looks for such a word. The main spec said "wherever it stands", which the code did not do.
- An option of `vault` before `key`, on a command line without `--vault`, is dropped without a word, such as `vault --environment staging key run`. It stays, because the unit leaves what a person types as it is. It is a fault, and not one of this unit.

Reason: the unit moves code. A change of what the keys do would be a second change in the same lines, which a reader of the unit could not tell from the move.

### A part is started from the file that stands at the path of `vault`

The file that a part is started from is the one that stands, when the part is started, at the path that `vault` was started from, with each link followed. A file that took the place of the first one is the one started. Reason: `vault` started the `vault-key` that stood beside it at that moment, so a process that goes on over an install started the new program before this unit too. `vault` reads its path when it starts, because Linux no longer gives the path of a file that was replaced. That Linux does so was not tried.

### `scripts/install-in-wsl.sh` changes no file when it may not write its folders

When the script may not write to the folder of the programs or to that of the copied helper, it ends with a status other than 0 and leaves the files of both as they were. Reason: the script copies the helper before it writes `vault` today, so an install that fails there leaves a new helper beside an old `vault`, which is two versions side by side.

Rejected: leave the order. It costs one check before the copy.

### `vault-key-code` looks at no other file of the code folder

`enroll` and `open` look at the owner and the mode of their own file and of the folders above it, and of no other file of the code folder. Reason: they start no other file. A `vault-key` of an earlier install that stays there, whoever owns it, is not started and does not stop them.

## What is accepted

- The old name ends without a line of its own, as said above.
- Until a later unit ships it, a Mac that was installed from a release has no `vault-key-presence`, and no act of `vault key` begins there but the three with `--vault`. That holds for `list`, `remove`, `record`, `state` and `lock` too, which start no `vault-key-presence`.
- `vault update` brings a new `vault` beside a `vault-key-presence` and a `vault-key-code` of an earlier install, which before this unit were always of the version of `vault-key`. Until the update brings all three, a change of the acts of `vault-key-presence` or of the eight requests has to go on serving the version before it.
- A person can type `vault part agent` and `vault-key-code part hold`. The words are there to tell programs apart, not to keep anyone out.
- The program `vault` for macOS and Linux gets larger by the library and its 24 crates. The size was not measured.
- `docs/platform-facts.md` keeps the name `vault-key` where it tells what was seen on a day.

## Risks / Trade-offs

- A fault in the reading of the first words of `vault` would touch each command. The parts are read by one comparison of the first word, and the scenarios of the unknown command `part` show the rest.
- The installer joins two signed files to the `vault` for both processors. With a program of macOS that was split, signed in this way and joined again, `lipo -create` kept the flags `adhoc,runtime` of each part and `codesign --verify --strict` took both. With `vault` itself it was not tried; the job that builds the installer shows it.
- `rustls` is in `vault-key` with its default features and in `vault` with chosen ones (`vault-key/Cargo.toml`, `vault/Cargo.toml`). In one program the features add up. The build shows whether one provider of the cryptography is still named.
- The hardened runtime of `vault` was not tried under Chrome and during an update. The job `bundle-macos` of `.github/workflows/ci.yml` shows both: it puts the files of each bundle into a folder with the code of the update and starts the `vault` that lies there, and it runs `extension/test/e2e/installed-host.ts`, in which Chrome starts the installed host. By a reading of the two, neither replaces a `vault` that is running: step 5 of the verification does so with the install, and no step with the update.

## Verification

1. `cargo test --locked` on macOS, and the three lines of the job on Linux: `cargo test --locked -p vault-key`, `-p vault-key-code` and `-p vault`. On Windows `cargo test --locked -p vault-file -p vault-update -p vault-release -p vault`.
2. The dependencies: `cargo tree -p vault -e normal --target x86_64-pc-windows-msvc` names no `vault-key`, the same for `aarch64-apple-darwin` and `x86_64-unknown-linux-gnu` names it once, and `cargo metadata --no-deps` lists no program `vault-key`.
3. The step of `.github/workflows/ci.yml` that installs into folders of the runner first puts a file `vault-key` into both folders, and then finds neither there, `vault`, `vault-key-presence` and `vault-key-code` with their modes, and the flags `adhoc,runtime` at the three and at `vault` of the files of a release.
4. The job that builds the installer: `codesign --verify` of the `vault` for both processors, and its notices with the new crates.
5. By hand on a Mac that has the version before: open the keys, run `scripts/install.sh`, run a key without a prompt, `vault key lock`, run a key with one prompt; then `vault otp open` with a code and a run; then the connection of the commands and a login from another device in Chrome.
6. By hand in a Linux under WSL: `scripts/install-in-wsl.sh`, `vault key list` with the keys that were added before, and a run of one.

## Order of the build

1. The acts of `vault-key/src/main.rs` become a module of the library, which gets the path of the program and the words of the start. The program `vault-key` still exists and calls it, and each test passes as it was.
2. `vault` gets the library for unix, its parts, and `vault key` as a call that begins only where `vault-key-presence` is beside `vault`. The host starts its own file. The tests that start the program move to `vault/tests/keys`.
3. `vault-key-code` gets `part lock` and `part hold`, and no longer checks or starts a second file.
4. The program `vault-key` goes: its `main.rs`, `part <act>`, the old words with their lines and its help. The old options `--in` and `--key` after `vault key` stay.
5. The lines of the table above, with a check of the texts beside those of `extension/test/checks/commands-of-the-keys.test.ts`.
6. The two install scripts, the workflow, and the tests of the extension that build or start `vault-key`.
7. `README.md`, `extension/README.md` and `docs/decisions.md`, where they name a program `vault-key`, and where they say which programs are installed, what an update leaves and which file to check on the `PATH`.

## Migration Plan

1. Merge. On a computer that is installed from a checkout, run `scripts/install.sh` or `scripts/install-in-wsl.sh` again. A standing address is started again after it.
2. A release after this unit brings `vault` with the commands of the keys, and no `vault-key-presence`. On a computer that has none, `vault key` names the script that installs it, until the two later units bring it.
3. To go back, install the version before: its script puts both files `vault-key` back. No file of a person changed its form, and a process that holds the keys goes on over this install too.

## Scenario review

Four runs searched the 94 requirements of the 17 deltas, with 352 scenarios, by a reading. They returned 533 clauses, 97 of them not shown or shown in part, and 25 behaviors that every scenario of their requirement passed.

Ended: 2026-12-28T01:17:42Z

Cut:

- `vault key` names the install when the file of `vault-key` cannot be started; No file is started for an act
- `vault-key part` does the act that `vault key` names; No program takes these words. Its scenarios "Each act behind `part`" and "The enrollment behind `part`" stand under "`vault key` does its act in the process of `vault`" as "Each act" and "The enrollment"; "A word that is no act behind `part`" as "`part` without a word that it takes"
- An old word of `vault-key` ends with the command of `vault key`; No program is there to write the line
- The help of `vault-key` names `vault key`; No program is there to print it
- `keys-for-commands`, `vault key` does its act in the process of `vault`; A word that is no UTF-8; It showed that `vault` hands the byte on. What the act makes of it is shown by "A word of a command that is no UTF-8"
- `keys-for-commands`, `vault key` takes no word that is no UTF-8; An old word before it; The old words went
- `logins-that-ask-another-device`, The host hands on what an asking says; A `vault-key` from before this spec; The host starts its own file, which knows the words
- `keys-for-commands`; `vault` starts its own file with words that no person types; The internal words of `vault`
- `keys-for-commands`; `scripts/install.sh` takes away the file `vault-key` of an earlier install; The removal, apart from what the install puts in place
- `keys-for-commands`; A process that an earlier install started serves the commands until it ends; The holder of the old file
- `keys-by-a-code`; `vault-key-code` starts its own file as the enrolled user with words that no person types; The internal words of `vault-key-code`
- `key-program-under-wsl`; `scripts/install-in-wsl.sh` takes away the file `vault-key` of an earlier install; As for the Mac, for the other script
- `vault key` does its act in the process of `vault`; The lines of a refusal; The clause that no line begins with `vault: `
- the same; The enrollment; From the requirement that was taken out
- A link to `vault-key` in another folder; A link to `vault` in another folder
- The answers that `vault-key` makes; The answers of the address of a run and of the process
- A run of an older `vault-key`; A run of a program from before the environments
- A standing address of an older `vault-key`; A standing address of a program from before the environments
- The status of `vault-key`; The status of an act
- A signal that ends `vault-key`; A signal that ends an act
- What `vault-key` has of `vault`; What an act has of `vault`
- Another `vault-key` on the `PATH`; Programs named `vault-key`
- The forms of a refusal of `vault-key`; The forms of a refusal of `vault key`
- Windows, and a computer without the file of `vault-key`; Windows, and a computer without the program of the presence
- A computer without a `vault-key` that can be connected; A computer whose commands cannot be connected
- A connected Mac that lost its `vault-key`; A connected Mac that lost its `vault-key-presence`
- A key that `vault-key` holds open; A key that the process holds open
- A program named `vault-key` in another folder; Programs of the vault in other folders
- The file as `vault-key` reads it; The file as `vault key run` uses it
- A `vault-key` that gives no last line; A process that gives no last line
- `vault-key hold`; `vault-key-code part hold`
- A question opened outside `vault-key`; A question opened outside the program
- `keys-for-commands`, `vault key` does its act in the process of `vault`: each scenario showed what `vault` gives to the file `vault-key`, and now shows what the act does, because no second program is there whose words a test could read.
- `keys-for-commands`, The refusals of `vault key` come in one order: the third refusal, the file that cannot be started, went.
- `keys-for-commands`, `--vault` makes a command one on the file of the vault: "`vault-key` is not started" became that the added keys are neither read nor written.
- `keys-by-a-code`, `open` after the code folder changed: the file that changes its owner is `vault-key-code`, the one file of the code folder.
- `key-program-under-wsl`, Files of those names that are there: `vault` and `vault-key-presence`.
- `commands-of-the-vault`, A `--help` among the words of an act: what the command of the run gets and what each removal ends with.
- `checks-of-the-extension`, A test that one system leaves out: the folder `vault/tests/keys` too.
- `keys-by-a-code`, `vault-key-code` does its work as root alone: "each command" became `enroll`, `open` and `forget`, because `part lock` and `part hold` run as the user.
- `keys-for-commands`, `vault key` names the install when `vault-key-presence` is not beside `vault`; Renamed and modified. The three scenarios of the main spec keep their names, with the helper as the file; What can be missing is the helper
- the same; "A file that may not be run" has another content: `list` goes on, `add` ends with 1; An act that starts no helper does not meet the file
- the same; Written: "An act that asks for the master password", "Acts that ask nothing", "An act with `--vault`"; The clauses that the act ends before it asks and before it reads, that it holds for an act without a helper, and the exception
- `keys-for-commands`, The refusals of `vault key` come in one order; The words that the act does not take are the fourth refusal, and the scenario has `vault key lock x`; The order against a misuse was in the code and in no sentence
- `keys-for-commands`, The lines that a person reads name no program `vault-key`; Requirement written, with "The texts of the programs" and "The first line of an answer of the address"; Lines that no requirement is about. The second scenario is there because that line holds no Hangul, by which the first finds its lines
- `keys-for-commands`, `vault` starts its own file with words that no person types; The line of `vault part login` stands in the requirement and in "A misuse after a word that it takes"; The line before named `vault-key`
- `keys-for-commands`, four modified requirements, and `runs-that-ask-another-device`, `logins-that-ask-another-device` and `keys-by-a-code`, one each; The new line in the sentence that is about it, and no scenario more; The scenarios point to the line
- `logins-that-ask-another-device`, The box says why an asking ended; Modified, with its six scenarios as they were; Its table holds the line of the extension
- `keys-by-a-code`, `vault-key-code` starts its own file as the enrolled user with words that no person types; "no message holds `vault-key-code part`" became that no message gives it as a command to type; Two lines on a failed start name `part hold`
- `keys-that-a-program-adds`, `vault key list` names the added keys; "A list" is started beside a helper that ends with 1 for each act, and not without one; Without the helper the list does not begin. The scenario still shows that it opens no key

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| `keys-for-commands`, `vault` starts its own file with words that no person types: it SHALL start the file that holds `vault` itself, with each link to it followed (shown for `part agent` alone. No scenario starts `part asking-device` or `part login ask` through a link.) | the clause | Extended "The acts of the host": the host was started through a link in a folder with other programs `vault` and `vault-key`, and none of them was started. |
| `keys-for-commands`, `vault` starts its own file with words that no person types: and so SHALL each `part` on Windows (`part` with no word, `part asking-device` with an act, and `part` with another word are not named for Windows.) | the clause | Extended "`part` without a word that it takes": on Windows also `vault part`, `vault part hold` and `vault part asking-device status`. |
| `keys-for-commands`, `vault` starts its own file with words that no person types: the line `login 뒤에는 ask 만 적습니다.` for `login` without `ask` after it (shown for `login` with no word. `login` with another word is not named.) | the clause | Extended "A misuse after a word that it takes": `vault part login add`, with the exact line for both forms of `login`. |
| `keys-for-commands`, `vault` starts its own file with words that no person types: its messages SHALL hold none of these forms (shown for `vault key show` and `vault key run`. The lines of a misuse of `part agent`, `part asking-device` and `part login ask x` are not named.) | the clause | Extended "The help and the forms": four misuses of the parts, whose standard error does not hold the word `part`. |
| `keys-for-commands`, `vault` starts its own file with words that no person types: WHEN an install or `vault update` replaces the file of `vault` while a process of `vault` goes on (the host of Chrome, `vault key stand`), and that process then needs a part THEN it starts the file of the new version, or on Linux fails because its own file is gone | no sentence speaks of it. Proposal 8 gives as a ground that two versions "have to understand each other's words". A reader would want settled what a running `vault` starts after its file was replaced. | New scenario "A file that took the place of the first one". Sentence: "Its own file is the one that stands, when the part is started, at the path that `vault` was started from, with each link to it followed, also when that file took the place of the one that `vault` was started as." |
| `keys-for-commands`, The lines that a person reads name no program `vault-key`: No text that `vault`, `vault-key-code`, the extension or a script of the install writes for a person … SHALL name a program `vault-key` (a text without a letter of Hangul, and a text of the extension that stands outside `extension/src`) | the clause | Extended "The texts of the programs": lines without Hangul, the folders `account`, `content`, `options` and `popup` of the extension, and its manifest. |
| `keys-for-commands`, The lines that a person reads name no program `vault-key`: no answer that the address of a run itself makes (only the answer 403 for another token is named. The first lines of the other answers (400, 411 and so on) are not.) | the clause | Extended "The first line of an answer of the address": 400, 411, 413 and 502 beside 403. |
| `keys-for-commands`, The lines that a person reads name no program `vault-key`: In its place it SHALL name `vault`, the command of `vault` that the person types, or … `vault-key-code` with the words of that start (only the first line of the 403 is named, and no scenario says what a text of a program names instead) | the clause | New scenario "What a text names in its place". |
| `keys-for-commands`, The lines that a person reads name no program `vault-key`: The names of the files `vault-key-code`, `vault-key-presence` and `vault-key.json` stay in such a text (no scenario. The first one allows these names and passes when they are gone.) | the clause | New scenario "The names of the files that stay". |
| `keys-for-commands`, `scripts/install.sh` takes away the file `vault-key` of an earlier install: it SHALL delete a file or a link `vault-key` (a link, in either folder) | the clause | Extended "An install over an earlier one": a link in each of the two folders, whose target stays as it was. |
| `keys-for-commands`, `scripts/install.sh` takes away the file `vault-key` of an earlier install: After `scripts/install.sh` put its programs in place (no scenario. A script that deletes after the build and before it installs passes all four.) | the clause | New scenario "A program that is not put in place". |
| `keys-for-commands`, `scripts/install.sh` takes away the file `vault-key` of an earlier install: end no process (no scenario) | the clause | Extended "An install over an earlier one": a process started from the file `vault-key` goes on. |
| `keys-for-commands`, `scripts/install.sh` takes away the file `vault-key` of an earlier install: When a program cannot be built, the files `vault-key` SHALL be as they were (only `vault-key-code` is named, not `vault` or `vault-key-presence`) | the clause | Extended "A program that does not build": an error in the source of `vault` and of `vault-key-presence` too. |
| `keys-for-commands`, `scripts/install.sh` takes away the file `vault-key` of an earlier install: WHEN `vault update`, and no install script, brings the new `vault` to a computer that was installed from a checkout THEN both files `vault-key` stay, and the `vault-key-code` of the earlier install goes on starting the one in the code folder | "No file `vault-key`. None is built, installed or started." (proposal 17). Proposal 25 and 36 leave `vault-key-code` out of the update, but no sentence says that this state is accepted. | New scenario "An update without a script of the install". Sentence: "`vault update` SHALL delete none of them, and `vault` SHALL start none." |
| `keys-for-commands`, A process that an earlier install started serves the commands until it ends: SHALL serve each command of `vault key` as a process that `vault` started does (`run` and `lock` alone are named, not `stand`, `state` or any other act) | the clause | Extended "Keys that are open over an install": `vault key state` and `vault key stand`. |
| `keys-for-commands`, The presence is asked by the program beside `vault`: A message that tells a person to run `vault key enroll` gives the path of the file of `vault` itself, as the command to run: `이 vault 의 경로는 <path> 입니다. 그 경로로 실행하세요.` (no scenario of this requirement. "The Mac is not enrolled" of the next one names the path, but neither the text nor a start through a link.) | the clause | New scenario "The path in a message that asks for an enrollment". |
| `keys-for-commands`, The presence is asked by the program beside `vault`: When that program ends with 3 the person cancelled the prompt (shown when the key is used, not when `vault key enroll` has it made) | the clause | Extended "The program ends with 3": `vault key enroll` ends with 1, with its line, and writes no presence file. |
| `keys-for-commands`, A run asks for the presence of a person when the keys are not open: with a reason that names the first key of the run that is no added key (no run names two keys that are no added keys, so a reason with the last of them passes) | the clause | Extended "An added key before a key of the vault": a third name, which the reason does not hold. |
| `keys-for-commands`, The open keys are those that the vault held at the presence: until the keys are opened again (no scenario opens the keys again after a change) | the clause | Extended "A key that was added after the presence" and "A key that was changed or taken out after the presence": a run after `vault key lock` and a new presence. |
| `keys-for-commands`, The open keys are those that the vault held at the presence: what that device gave until its minutes end (the scenario stays within the minutes, and none looks after their end) | the clause | Extended "A key that changes on the device that gave it": a run after the minutes ended adds an approval. |
| `keys-for-commands`, Nothing that the commands of the keys print or answer holds a secret: No command of `vault key` without `--vault` prints … (`enroll`, `run` and `lock` are named, not `add`, `list`, `remove`, `stand`, `record` and `state`) | the clause | Extended "The output of the commands": `add`, `list`, `record`, `state`, `stand` and `remove`. |
| `keys-for-commands`, Nothing that the commands of the keys print or answer holds a secret: WHEN `vault-key-code part hold` refuses the line that it read, or `vault part agent` or `vault part asking-device` fails THEN its message holds the key of the vault or the value of a key | no sentence speaks of it. The requirement before this change said "No command of `vault-key` prints …" (`specs/keys-for-commands/spec.md`, line 753), and `vault-key hold` was such a command. The new words leave the `part` forms out. | New scenario "The output of a part that fails". Sentence: "No command of `vault key` without `--vault`, no part that `vault` starts with `part` and neither `vault-key-code part lock` nor `vault-key-code part hold` prints the value of a key, …" |
| `keys-for-commands`, The process that holds the keys answers eight requests alone: It takes keys … only when each is of the form in which an entry of the vault is a key (the address and the scheme are named, not an `environment` or a `level` of another form, a maker among them) | the clause | Extended "Keys that the process does not take": the environment `Production` and the levels `maker` and `high`; by the code a level is refused as a request that the process does not know. |
| `keys-for-commands`, The process that holds the keys answers eight requests alone: its minutes are a whole number (of a key) (only values outside the range are named, no fraction) | the clause | Extended "Keys that the process does not take": 1.5 minutes. |
| `keys-for-commands`, The process that holds the keys answers eight requests alone: its minutes are a whole number within the range of `loginMinutes` (0 and 481 are named, no fraction) | the clause | Extended "Logins that the process does not take": 1.5 minutes. |
| `keys-for-commands`, The process that holds the keys answers eight requests alone: For each login that it gives, whichever program asked for it, it writes the line … before it answers (one asking program is named, and that the line is written before the answer has no scenario) | the clause | Extended "The requests to take and to give a login": a second program asks, one line each time. New scenario "A login that cannot be recorded". |
| `keys-for-commands`, `scripts/install.sh` installs the programs of the keys and signs them: it gives the folder `/Library/Application Support/vault` that owner and that mode too, whether the folder existed or not (the folder that did not exist) | the clause | Extended "The code folder of an install": the folder is not there. |
| `keys-for-commands`, `scripts/install.sh` installs the programs of the keys and signs them: It builds no file `vault-key` (the scenarios look at the installed folders. One that is built and not installed passes, against "None is built" (proposal 17).) | the clause | Extended "An install": an empty folder of the build, which holds no file `vault-key` after it. |
| `keys-for-commands`, `scripts/install.sh` installs the programs of the keys and signs them: with `VAULT_STAGE_ONLY` it builds neither `vault-key-presence` nor `vault-key-code` (the scenario looks at the folder of the stage. One that is built elsewhere passes.) | the clause | Extended "The files of the signed update": no `vault-key-code` in the folder of the build, and `swiftc` was not started. |
| `keys-for-commands`, `vault-key-code part hold` opens the keys with the key of the vault from its standard input: it holds the keys of the vault that are not asked keys open for the window (no scenario here has a vault with an asked key) | the clause | Extended "The window of a hold": the vault holds an asked key, whose run after 470 minutes ends with 1. |
| `keys-for-commands`, `vault-key-code part hold` opens the keys with the key of the vault from its standard input: ends with 1 when any other process that answers the eight requests holds the socket (one that holds the keys open is named, not one that holds no open key or a login alone) | the clause | Extended "Another process holds the socket": a process whose window ended during a run. A process with a login alone is in the scenario "`vault-key-code part hold`" of the delta of `logins-that-ask-another-device`, line 320. |
| `keys-for-commands`, `vault-key-code part hold` opens the keys with the key of the vault from its standard input: ends with 1 when the process that it ends has not ended within 10 seconds (a process with keys of a device is named, not one from before the environments and the levels) | the clause | Extended "A process that holds keys of another device and does not end": one that knows no environment, with its own line. |
| `keys-for-commands`, `vault-key-code part hold` opens the keys with the key of the vault from its standard input: WHEN it is started with a wrong key, an empty line or `keyMinutes: 0` while a process with keys of another device alone, or one from before the environments, holds the socket THEN it first ends that process, so its keys are closed, and then ends with 1 | no sentence speaks of it. A reader would want settled whether a call that is refused may close keys that were open. | New scenario "A refused start beside keys that it would close". Sentence: "It ends no process before the key opened the vault file and the minutes of the settings file were found within their ranges." |
| `keys-for-commands`, `vault key state` says whether the keys are open, and asks for no presence: until when the asked keys are open, in the same form (In part. No scenario names asked keys whose minutes end on another day, so a line without the date passes.) | the clause | Extended "Asked keys that a code opened": asked keys whose minutes end on the next day. |
| `keys-for-commands`, `vault key state` says whether the keys are open, and asks for no presence: writes `업데이트하기 전의 vault 가 키를 쥐고 있습니다. vault 가 업데이트되어 다음 실행이 그 키를 닫습니다.` (In part. The scenarios ask only that the output says the next run closes the keys because of an update. They do not name the first of the two sentences or the exact words.) | the clause | Extended "A process from before the environments and the levels": the exact line. |
| `keys-for-commands`, A run ends a process from before the environments and the levels and goes on: They write on their standard error the one line `vault 가 업데이트되어 열려 있던 키를 닫았습니다.` (In part. The scenarios ask for one line with that sense, not for these words.) | the clause | Extended "A process from before this change": the exact line. |
| `keys-for-commands`, A run ends a process from before the environments and the levels and goes on: They end no process that knows the environments and the levels (In part. Only a process that another run started in the meantime is named (Two runs at one time). A process of an earlier install that knows them is not named here; the added requirement at line 119 has a scenario for it with `vault key run`. `vault key stand` is named in neither.) | the clause | "Keys that are open over an install" of the added requirement names `vault key stand` now, and its process goes on. |
| `keys-for-commands`, A request that is answered with 429 is sent again with the next key of the run: The command receives the last answer alone (In part. Where each key was answered 429, both answers of the scenario "Each key is full" carry the same header, so handing over the first 429 passes.) | the clause | Extended "Each key is full": a different `retry-after` for each key. |
| `keys-for-commands`, A request that is answered with 429 is sent again with the next key of the run: and not when another request moved the run on in the meantime (In part. No scenario names a request that itself found the current key full, and that gets its answer from the next key after another request moved the run further. In the scenario "A slow answer of a key that the run has left", the request met no 429.) | the clause | Extended "A slow answer of a key that the run has left": a request that itself met 429. |
| `keys-for-commands`, A request that is answered with 429 is sent again with the next key of the run: When the service gives no answer to a try, no further key is tried (In part. No scenario names the first try of a request without an answer; only the try after a 429 is named.) | the clause | New scenario "A first key that gives no answer". |
| `keys-for-commands`, An asked key that was not approved ends its run and leaves the keys open: an approval that was given before holds (In part. Shown after a refused prompt only. Not named: no presence file, a presence file that no longer opens the vault, and a failing program of the presence.) | the clause | Extended "No presence can be given" and "The program that asks for the presence fails": a run of an approved asked key starts its command. |
| `keys-for-commands`, A run on a Mac without a presence file says to give a new code when it ended an older process: its message says to open the keys with a new code of the authenticator app (In part. No scenario names an older process that a presence opened; both name one that a code started.) | the clause | New scenario "A presence opened the keys and the presence file is gone". |
| `keys-for-commands`, An older process that does not end ends the run: has not ended within 10 seconds (In part. Only a run is shown to wait for a process that ends late. `vault key stand` and `vault-key-code part hold` may give up after one second and pass.) | the clause | Extended "A process that ends late": `vault key stand` and `vault-key-code part hold`. |
| `keys-for-commands`, A maker is given to no command: the process that holds the keys SHALL take the entry as no key (In part. No scenario names a vault with a key and a maker of one name. A process that refuses that run because two keys have the name passes.) | the clause | New scenario "A key and a maker of one name". |
| `keys-for-commands`, `vault key` does its act in the process of `vault`: `vault` SHALL read none of them before it (In part. No scenario names `--vault` after `--` in the command of a run, such as `vault key run records A T -- vault key list --vault`. A `vault` that looks for `--vault` in every word and refuses the run passes.) | the clause | Extended "The words of a run": a word `--vault` after `--` reaches the command. |
| `keys-for-commands`, `vault key` does its act in the process of `vault`: It SHALL start no file named `vault-key` (In part. Not named: `add`, `remove`, `stand`, `record`, `lock`, `enroll`, and a run that has to start the process that holds the keys. The scenario at line 56 shows that last one.) | the clause | Extended "Programs named `vault-key`": each of the nine acts, and a run that starts the process that holds the keys. |
| `keys-for-commands`, `vault key` is of macOS and of Linux: SHALL write `vault key 는 macOS 와 Linux 에서 씁니다. Windows 에서는 WSL 안에서 쓰세요.` (In part. The scenario asks for the sense and for the name WSL, not for the sentence.) | the clause | Extended "Windows": the sentence itself. |
| `keys-for-commands`, `vault key` is of macOS and of Linux: and start nothing (no scenario) | the clause | Extended "Windows": neither `vault-key-presence.exe` beside `vault` nor a `wsl.exe` first on the `PATH` was started. |
| `keys-for-commands`, `vault key` names the install when `vault-key-presence` is not beside `vault`: the folder that holds the file of `vault` itself (no scenario starts `vault` through a link. A `vault` that looks beside the link passes, and refuses each act where a link in the `PATH` leads to a complete install. The scenario with a link of the requirement at line 184 has no such program beside the file of `vault`, so it does not show this either.) | the clause | New scenario "A link to `vault`". |
| `keys-for-commands`, `vault key` takes no word that is no UTF-8: wherever it stands (In part. Only a word of the command of a run is named. Not named: a word before `--`, such as the name of the key, and a word of any other act.) | the clause | Extended "A word of a command that is no UTF-8" with the name of the key at `run` and at `stand`. Sentence changed: words that the act does not take are refused as such, whether one of them is UTF-8 or not. New scenario "Such a word where the act takes no word". |
| `keys-for-commands`, `vault key` takes no word that is no UTF-8: other than `add`, `list` and `remove` with `--vault` (no scenario) | the clause | New scenario "Such a word at a command on the file of the vault". |
| `keys-for-commands`, What a program of the vault tells a person to type for a key is a command of `vault key`: with `--environment` for the environment and `--scheme` for the scheme (In part. For `--scheme`, only the forms of `add` and `run` are named. The search of the texts looks for `--in`, not for the old `--key`, so `vault key add … --key` in `README.md`, `extension/README.md`, the extension or a script passes.) | the clause | Extended "The texts of the programs and of the two documents": no `--key` after `vault key`. |
| `keys-for-commands`, What a program of the vault tells a person to type for a key is a command of `vault key`: with `--vault` for a key of the file of the vault (In part. Only the screen of a key at Neon is named. The other messages and the two documents are not.) | the clause | Extended the same scenario (no level without `--vault`) and "A message of `vault` and one of `vault-key-code`" (the list of a vault without a key). |
| `vault` starts its own file with words that no person types: a behavior that was returned for another requirement and belongs here | the row of that behavior | Extended "The help and the forms": the misuses of `part agent`, `part asking-device`, `part login` and `part login ask x`. |
| `vault key` names the install when `vault-key-presence` is not beside `vault`: a behavior that was returned for another requirement and belongs here | the row of that behavior | Extended "Acts that ask nothing": the pipe still holds the whole value. Sentence: "also for one that starts no `vault-key-presence` and for `add`, which leaves the value on its standard input unread". |
| The presence is asked by the program beside `vault`: a behavior that was returned for another requirement and belongs here | the row of that behavior | New scenario "A presence file of an earlier install". Sentence: "A presence file that an earlier install wrote opens the keys as one that `vault` writes does." |
| `logins-that-ask-another-device`, The box says why an asking ended: the box stays "until ... the tab leaves the page" (no scenario) | the clause | Extended: A reason that nobody has read yet. The tab goes to another sign-in form, and the new page shows no box. |
| `logins-that-ask-another-device`, The host hands on what an asking says: start its own file with `part login ask` (in part: the deleted file shows "its own file", no scenario names the words `part login ask`) | the clause | Extended: An asking that is given (of the host). It started its own file with `part login ask` and no further word. |
| `logins-that-ask-another-device`, The host hands on what an asking says: hand it the page on its standard input (no scenario) | the clause | Extended: An asking that is given (of the host). No argument and no variable of the process holds the page, and the question of the approval holds it. |
| `logins-that-ask-another-device`, An asking does not outlive the host that asked: end with 0 without waiting for it (in part: the 1 second also holds for a host that waits when the process withdraws quickly. No scenario has a process that takes longer to end) | the clause | Extended: A port that is disconnected. In another run the server gives no answer to the `DELETE`, and the process of the asking still goes on when the host ended. |
| `logins-that-ask-another-device`, `vault part login ask` takes an origin alone: The `page` SHALL be an origin with the scheme `https` (in part: no scenario of this requirement has an `https` origin that is taken, with or without a port. Only the three `http` ones are) | the clause | New: A page of a site. |
| `logins-that-ask-another-device`, `vault part login ask` takes an origin alone: WHEN `vault part login ask` gets a line that holds no origin, or a word after `ask`, THEN it ends with 2 and writes `usage: vault part login ask` to its standard error | "the file of `vault` with a first word `part`, which no help and no message names" (`proposal.md` 15) | Extended: Lines that hold no origin; A page as an argument. The standard error holds no `part`. |
| `logins-that-ask-another-device`, An asking of a login speaks to the server as a run does: the server that the requests go to (in part: "Requests of one asking" shows that the server got them. No scenario names, for an asking, a redirect, a proxy or certificate of the environment, or a second server that gets none) | the clause | New: The server of the connection alone. |
| `logins-that-ask-another-device`, An asking that ended says why: WHEN an asking ends with `failed` THEN the fault on its standard error begins with the name of the old program, such as `vault-key: <the path of the settings file> ...` | "15 lines of the programs, of the host and of the extension named `vault-key` as a program, and none does after this unit" (`proposal.md` 20) | Extended: Another fault. The line names no `vault-key` outside the path of the settings file, and the sentence says that it names no program `vault-key`. |
| `logins-that-ask-another-device`, The process holds a given login for its minutes: it SHALL hand it to the process that holds the keys (in part: shown where there was no process. "A process that holds keys" has no later press, so a login that was never handed to the running process passes) | the clause | Extended: A process that holds keys. A second press fills the form and asks no device. |
| `logins-that-ask-another-device`, The process holds a given login for its minutes: hold it by the asked origin (no scenario presses the icon on another origin that the held login also fits, such as a host under `shop.example.com`) | the clause | Extended: Presses within and after the minutes. A page of a host under the asked one adds an approval. |
| `logins-that-ask-another-device`, The process holds a given login for its minutes: the login is taken away by `vault key lock`, by a `vault-key-code part hold` that opens the keys, and by the end of the connection (no scenario of this requirement. Other requirements of this file show the last two; `vault key lock` with a held login is in no scenario of the three files) | the clause | New: `vault key lock`. The other two ends of the clause are shown by `vault-key-code part hold` and A connection that was taken away. |
| `logins-that-ask-another-device`, A Mac that is no longer connected gives no held login: At the next request that it gets, the process SHALL drop a held login (in part: the next request is a request for the login each time. No scenario has another request come first) | the clause | Extended: A program that asks the process itself after the end. In another run the first request is the one whether the keys are open. |
| `logins-that-ask-another-device`, An asking ends a process that takes no login only when nothing uses it: WHEN the icon is pressed while a process that the `vault-key` of the install before this unit started, and that answers all eight requests, holds a key open by a presence THEN the asking ends that process and its open key, and starts one from `vault` | "A process that holds the keys goes on over the install." (`proposal.md` 87) | New: A process that another file started. Sentence added: `An asking SHALL end no process that answers the eight requests of the spec keys-for-commands, whichever file started it.` |
| `logins-that-ask-another-device`, Each asking of a login leaves a line in the record file: The process SHALL write the line of each held login that it gives ... before it answers (in part: that the line is written is shown, that it comes before the answer is in no scenario) | the clause | Extended: A program that asks the process itself. In another run the record file cannot be written, and the answer holds neither the user name nor the password. |
| `runs-that-ask-another-device`, A question is sealed for the devices of the account: 12 random bytes (no scenario compares two questions, so the same 12 bytes in each question pass) | the clause | Extended: A question opened outside the program. The questions of two runs differ in the 12 bytes after the first byte. |
| `runs-that-ask-another-device`, A run whose asking device ended asks at the Mac: "write to its standard error" the line (in part: both scenarios say "wrote that line", neither names the standard error) | the clause | Extended: A run after the end of its asking device; An ended asking device on a Mac whose clock is off. Both name the standard error. |
| `runs-that-ask-another-device`, A run sends the requests of an asking device to its server alone: It SHALL follow no redirect (in part: `GET` and `DELETE` are named, a `POST /api/approvals` that is answered with a redirect is not) | the clause | Extended: Answers that redirect. In another run the `POST /api/approvals` is answered with 307. |
| `runs-that-ask-another-device`, A run on a connected Mac ends a process that takes no key of an approval: WHEN a run on a connected Mac meets a process that the `vault-key` of the install before this unit started, that answers all eight requests and holds a key open by a presence, THEN the run ends it as `vault key lock` does and adds an approval | "A process that holds the keys goes on over the install." (`proposal.md` 87) | New: A process that another file started. Sentence added: `It SHALL end no process that answers the eight requests of the spec keys-for-commands, whichever file started it.` |
| `connection-of-the-commands`, The connection of the commands is read by its owner alone: each in a file of its own (in part: the connection is shown apart from the settings file. No scenario shows the waiting handles apart from the file of the connection, such as `asking-device-keys` on a Mac that is already connected) | the clause | Extended: The file of the keys that wait. In another run the Mac is connected, and the file of the connection has the bytes that it had. |
| `connection-of-the-commands`, The connection of the commands is read by its owner alone: WHEN `vault` of this unit keeps or reads the connection THEN it uses a file with a new name in the folder of the settings file, and a Mac that was connected before the install counts as not connected | under "What stays as it is": "The files that the keys, the record, the settings and the connection are kept in, with their names `vault-key.json`, `vault-key-record.jsonl` and the others" (`proposal.md` 33) | New: A connection that an earlier install kept. Sentence added: `The file of the connection SHALL be vault-key-connection.json.` |
| `connection-of-the-commands`, No argument, no variable and no file on the way carries a value of the connection: a value "SHALL go to a program that is started over its standard input alone" (in part: only `asking-device-keys` and `asking-device-connect` are named. The `device` of `asking-device-forget`, and a handle given to `vault-key-presence` for a signature or an agreement of an asking, are not) | the clause | Extended: What the started programs are given. It names `login-ask` and `asking-device-forget` too, and each signature. |
| `connection-of-the-commands`, No argument, no variable and no file on the way carries a value of the connection: and come from it over its standard output alone (in part: arguments, variables and files are named, the standard error is not) | the clause | Extended: What the started programs are given. It names the standard error too. |
| `connection-of-the-commands`, The key of the questions stands in clear nowhere on the Mac: The extension SHALL make the key from the key of the account whenever it needs it (no scenario: an extension that keeps the key in memory and in no storage passes) | the clause | New: The key at each use. |
| `approvals-in-the-extension`, The card and the answer pass over the old entry of a move: in the cases in which `vault` neither lists it nor opens a key from it (The circle is shown; an entry whose `movedTo` names no entry of the file is in no scenario.) | the clause | New: A mark that names no entry of the vault. |
| `checks-of-the-extension`, The tests of the keys run on Linux: The tests that start `vault` for a command of the keys without `--vault` SHALL stand in the folder `vault/tests/keys` (no scenario. One that stands elsewhere under `vault/tests` passes both.) | the clause | New: The folder of the tests that start `vault`. A file that is compiled for Windows alone is left out of it, because one there starts `vault key` today. |
| `checks-of-the-extension`, The tests of the keys run on Linux: No test of those two crates SHALL be compiled for one system alone or marked as ignored (The tests inside `vault-key/src` and `vault-key-code/src`, because the scenario reads the `tests` folders alone.) | the clause | Extended: A test that one system leaves out. It reads the two folders `src` too. |
| `checks-of-the-extension`, The tests of the keys run on Linux: WHEN the job runs `cargo test --locked -p vault-key` THEN the package still has a binary target and a file `vault-key` is built | "**No file `vault-key`.** None is built, installed or started." (proposal, line 17) | New: The programs of the packages. Sentence added: `The package vault-key SHALL have a library and no program.` |
| `checks-of-the-extension`, The tests of `vault` run on Linux: WHEN the step runs `cargo test --locked -p vault` THEN the files of `vault/tests/keys` belong to no test target, or to one that the step leaves out, and the step passes without running them | no sentence speaks of it. "What starts it moves to `vault/tests/keys`" (proposal, line 84) says where the tests of 18 files go; a reader would want settled that they still run. | New: The files that the step runs. Sentence added: `It SHALL run the tests of each file of vault/tests/keys.` |
| `commands-of-the-vault`, `vault` prints its help: other than for `vault update` with an old option … and for a command line with `--key` (no scenario of this requirement names a word of the help beside either (the unknown option is shown)) | the clause | New: A word of the help beside an old option. |
| `commands-of-the-vault`, `vault` refuses a command line that it does not know: Among the words after `otp` and after another act of `key` it is a word of that command (no scenario) | the clause | New: `--vault` as a word of another command. |
| `commands-of-the-vault`, `vault` refuses a command line that it does not know: WHEN `vault key add records --url` or `vault key lock --bogus` is run, without `--vault`, THEN `vault` names the option and ends with 64 | "What a person types, and the statuses of `vault key` and of `vault otp`, a misuse of `vault key` that ends with 2 among them." (proposal, line 32). | New: An option after an act of `key` without `--vault`. Rewritten: An option without its value, which names command lines that `vault` reads. |
| `commands-of-the-vault`, The old option `--key` ends with the option that took its place: An old word on the same command line ends with the line of that word (no scenario) | the clause | New: The old option beside an old word. |
| `commands-of-the-vault`, The old option `--key` ends with the option that took its place: The words after `otp`, and those after an act of `key` on a command line without `--vault` after the act, are no words that this requirement reads (The words after an act of `key`.) | the clause | New: The old option after an act of `key` without `--vault`. |
| `entries-of-a-company`, A device that is no longer in a company removes its entries and its keys: but those that it made or changed and did not send (no scenario) | the clause | Extended: A person who left. The file holds an entry that E1 made and did not send, and it stays. |
| `entries-of-a-company`, A device that is no longer in a company removes its entries and its keys: and each key, each agreement and the name of that company from its storage (For an enrollment that ended, where the scenario names the entries alone.) | the clause | Extended: An enrollment that an admin ended. It names the keys, the agreements and the name of the company. |
| `entries-of-a-company`, A device that is no longer in a company removes its entries and its keys: SHALL stay as they are until its window ends or `vault key lock` (The end of the window.) | the clause | Extended: A key that the process holds open. In another case the window ends. |
| `key-program-under-wsl`, `scripts/install-in-wsl.sh` takes away the file `vault-key` of an earlier install: it SHALL delete a file or a link `vault-key` (A link.) | the clause | Extended: An install over an earlier one. In another run a link `vault-key`. |
| `key-program-under-wsl`, `scripts/install-in-wsl.sh` takes away the file `vault-key` of an earlier install: WHEN a process started from the old `vault-key` holds the keys open and the script installs THEN the script ends that process before it deletes the file | "A process that holds the keys goes on over the install." (proposal, line 87) | New: A process of the earlier install. Sentence added to the requirement: the script ends no process. |
| `key-program-under-wsl`, `scripts/install-in-wsl.sh` installs `vault` and the helper without an administrator: It SHALL put its files in the place of files of those names that are there (The copied `vault-key-presence.ps1` on Windows.) | the clause | Extended: Files of those names that are there. It names the copied helper on Windows. |
| `key-program-under-wsl`, `scripts/install-in-wsl.sh` installs `vault` and the helper without an administrator: WHEN an earlier install is there and its folder of programs exists but may not be written THEN the script replaces the helper under `%LOCALAPPDATA%` with the new one, and then ends with a status other than 0 with the old `vault` in place (the present script copies the helper first) | no sentence speaks of it. The proposal gives two programs of different versions side by side as a reason for the unit (line 8); a reader would want settled whether a failed install may leave a new helper beside an old `vault`. | Extended: A folder that the person may not write. Sentence changed: when the script may not write to the folder of the programs or to that of the copied helper, it ends with a status other than 0 and leaves the files of both as they were. The script copies the helper first today. |
| `keys-by-a-code`, `vault-key-code` starts its own file as the enrolled user with words that no person types: `part hold`, which opens them as the spec `keys-for-commands` says (no scenario of this requirement) | the clause | New: `part hold` by an ordinary user. |
| `keys-by-a-code`, `vault-key-code` starts its own file as the enrolled user with words that no person types: It SHALL do both as the user that it was started as (`part hold`.) | the clause | New: `part hold` by an ordinary user. |
| `keys-by-a-code`, `vault-key-code` starts its own file as the enrolled user with words that no person types: for the vault file that `VAULT_FILE` names or that this user uses (no scenario sets `VAULT_FILE`) | the clause | New: `part hold` by an ordinary user. `VAULT_FILE` names another vault file than the one that the user uses. |
| `keys-by-a-code`, `vault-key-code` starts its own file as the enrolled user with words that no person types: SHALL read neither the enrollment nor the rule of `sudo` for them (no scenario) | the clause | New: `part hold` by an ordinary user. Extended: `part lock` by an ordinary user. The enrollment file and the file of the rule are named pipes into which nobody writes. |
| `keys-by-a-code`, `vault-key-code` starts its own file as the enrolled user with words that no person types: no message of `vault-key-code` or of `vault` SHALL give one of the two as a command to type (The messages of `vault`, and those of `vault-key-code` other than the one for wrong words.) | the clause | New: The messages of the programs. Two lines of `open` name `part hold` and are no command to type. |
| `keys-by-a-code`, `vault-key-code` refuses a file of the code folder that another user than root can replace: `vault-key-code open` end[s] … or a folder above it … belongs to another user than root, or can be written by its group or by others (For `open`, a folder and each of the two modes (its scenario names the owner of the file alone).) | the clause | Extended: `open` after the code folder changed. It names the file and the two folders, the owner and the two modes. |
| `keys-by-a-code`, `vault-key-code` refuses a file of the code folder that another user than root can replace: WHEN the code folder still holds a `vault-key` of an earlier install that belongs to an ordinary user THEN `enroll` and `open` end with 1 and name that file | "the start of its own file, and one file less to check" (proposal, line 83) | New: A `vault-key` of an earlier install in the code folder. Sentence added: `The two commands look at the owner and the mode of no other file of the code folder.` The code looks at `vault-key` today. |
| `keys-by-a-code`, A right code starts the process that holds the keys with the key of the vault on its standard input: It gives `hold` none of its own standard input, standard output and standard error (The standard input.) | the clause | Extended: What the started programs are given. `open` has a line on its standard input that neither program reads. |
| `keys-by-a-code`, A right code starts the process that holds the keys with the key of the vault on its standard input: WHEN `part lock` ends with a status other than 0, because a process that holds the keys does not end, THEN `open` starts `part hold` all the same and ends with 0 | no sentence speaks of it. "A process that holds the keys goes on over the install" (proposal, line 87) makes the case reachable; a reader would want settled whether `open` then fails, with which line, and whether the code is used. The present `starter.rs` ends there and starts no `hold`. | New: `lock` does not close the keys. Sentence added: when `lock` ends with another status than 0, `open` starts no `hold`, ends with 1 and writes its line with what `lock` wrote, and the code stays used. |
| `keys-by-a-code`, A right code starts the process that holds the keys with the key of the vault on its standard input: WHEN `part hold` neither writes that the keys are open nor ends THEN `open` waits without an end | no sentence speaks of it; a reader would want settled whether `open` gives up, and with what status. | New: `hold` neither writes nor ends. Sentence added: `It waits for as long as hold neither writes that the keys are open nor ends.` |
| `keys-that-a-program-adds`, An add ends with 0 only for a key that the Mac opens: else that this Mac does not open the added keys of the file, with the path of the file (The path when the Mac makes no key, and the words when the file came from another Mac.) | the clause | Extended: A file that came from another Mac; A Mac that makes no key. Both name the words and the path. |
| `keys-that-a-program-adds`, A run gives a key of the scheme `variable` to its command as the value of one variable: The command keeps the value that it got (no scenario) | the clause | New: A key that is replaced while the command goes on. |
| `keys-that-a-program-adds`, `vault key list` names the added keys: the day of its end, with a word that says so when that day has passed (A key whose day of the end has not passed.) | the clause | Extended: A list. `database` ends tomorrow and has no word for a key that ended. |
| `keys-that-a-program-adds`, `vault key list` names the added keys: SHALL say that the Mac has no added key when it has none (A file that is there and holds no key.) | the clause | Extended: No added key. In another run the only key of the file was removed. |
| `keys-that-a-program-adds`, `vault key list` names the added keys: WHEN no `vault-key-presence` is beside `vault` THEN `vault key list` prints the added keys, or says that there is none, and ends with 0 | "Without it each of the nine acts ends with 1, before it reads or asks anything, and names the script that installs it" (proposal, line 19). On a Mac with neither the helper nor the file, this scenario and that sentence ask for different statuses. | Extended: No added key. It names `vault-key-presence` beside `vault`. |
| `passkey-of-a-vault`, The keys of a vault without a master password open on a Mac that is enrolled: `vault key` and the process that holds the keys SHALL read a file of a vault without the field `password` (Acts of `vault key` other than `run`, such as `enroll`.) | the clause | New: Other acts on a file without a master password. It names `vault key enroll` and `vault key stand`. |
| `passkey-of-a-vault`, The keys of a vault without a master password open on a Mac that is enrolled: WHEN a Mac was enrolled by an install from before this unit, no passkey was added since and the master password is still there THEN the first `vault key run` or `vault-key-code open` after the new install opens nothing and asks for a new enrollment | "A key that was added and an enrollment stay good, by a presence and by a code." (proposal, line 34). | New, in keys-by-a-code: An enrollment of an earlier install, of the requirement `A right code starts the process that holds the keys with the key of the vault on its standard input`. The half on a presence file is the scenario "A presence file of an earlier install" of `keys-for-commands`. |
| `passwords-that-the-vault-changes`, Each program that writes the file keeps `connectedAt`: a restore SHALL write what the backup holds of it (A backup that holds another `connectedAt` than the file, or none. The scenario restores a backup of the same file, so a restore that keeps the value of the file passes.) | the clause | New: A backup with another time and one without a time. |
| `passwords-that-the-vault-changes`, Each program that writes the file keeps `connectedAt`: The vault program SHALL add it to no file (Each command that writes other than `vault login add`.) | the clause | Extended: A file without the field. It names each command that writes the file. |

Asked:

- Nothing was asked. Where no written sentence allowed or forbade a behavior, the decision of this design answers it: "What the unit does not change stays as the code does it, and the requirement says it", "A part is started from the file that stands at the path of `vault`", "`scripts/install-in-wsl.sh` changes no file when it may not write its folders" and "`vault-key-code` looks at no other file of the code folder".

Dropped:

- `keys-for-commands`, A process that an earlier install started serves the commands until it ends: WHEN the host that Chrome started from the `vault` of the earlier install goes on over the install and is asked for the connection of the commands or for a login THEN it looks for the deleted `vault-key` beside it and answers that `vault-key` is not installed, until Chrome starts the host again. No scenario: the proposal names it as what the install costs, and the process runs the code of the earlier install.
- `keys-for-commands`, A process that an earlier install started serves the commands until it ends: WHEN a standing address that was started before the install gets a request after the keys closed THEN it can start no process that holds the keys, and refuses each request without telling the person to start the address again. No scenario: the proposal names it as what the install costs, and the process runs the code of the earlier install.
- `keys-for-commands`, `vault key` does its act in the process of `vault`: WHEN an option of `vault` stands before the group, such as `vault --environment staging key run records A T -- <command>`, THEN `vault` drops it without a word and the run gets the key `records` without an environment.. No scenario: the proposal leaves what a person types as it is, and the code drops such an option today.
- `keys-for-commands`, `vault key` is of macOS and of Linux: This does not hold for `add`, `list` and `remove` with `--vault` (no scenario of this requirement. The one at line 1029 shows it.). Shown by "Windows, and a computer without the program of the presence" of "`--vault` makes a command of `vault key` one on the file of the vault".
- `keys-for-commands`, `vault key` names the install when `vault-key-presence` is not beside `vault`: and not for `add`, `list` and `remove` with `--vault` (In part. `add` and `remove` are not named here; the scenario at line 1029 names them.). Shown by "Windows, and a computer without the program of the presence" of "`--vault` makes a command of `vault key` one on the file of the vault".
- `keys-for-commands`, The refusals of `vault key` come in one order: it gives the first of these: the word that is no act, the system that is Windows, `vault-key-presence` that is not beside `vault`, the words that the act does not take (In part. No scenario sets the system that is Windows against the words that the act does not take, such as `vault key lock x` on Windows. The scenario at line 939 runs `vault key lock records` there.). Shown by "Windows" of "`vault key` is of macOS and of Linux", which runs `vault key lock records` there.
- `vault` starts its own file with words that no person types: a behavior that was returned for another requirement and belongs here. Checked by reading: "The help and the forms" rejects it.
- `vault` starts its own file with words that no person types: a behavior that was returned for another requirement and belongs here. For `vault part` that writes nothing and ends with 0. Checked by reading: "`part` without a word that it takes" rejects it.
- `logins-that-ask-another-device`, `loginMinutes` of the settings file says for how long a login is held: and 15 without it (no scenario of this requirement (the presses at 14 and 16 minutes in "The process holds a given login for its minutes" show it)). Shown by: Presses within and after the minutes, of the requirement `The process holds a given login for its minutes`.
- `commands-of-the-vault`, `vault` prints its help: WHEN `vault help` is run THEN it also prints a line for `part`. Rejected by: The help and the forms, of keys-for-commands. Read: no output holds `vault part`, `part agent`, `part asking-device` or `part login`.
- `commands-of-the-vault`, `vault` refuses a command line that it does not know: WHEN `vault part` is run with no word after it, or with a word that is no part, THEN it writes nothing and ends with 0. Rejected by: `part` without a word that it takes, of keys-for-commands. Read: it asks for the line of an unknown command and for 64.

Not searched: the scenarios and the sentences that this review added, which the table above names.
