## RENAMED Requirements

- FROM: `### Requirement: `scripts/install.sh` takes away the other programs of an earlier install`
- TO: `### Requirement: An install takes away the other programs of an earlier install`
- FROM: `### Requirement: `scripts/install.sh` says how the keys of an earlier install are closed when it took its helper away`
- TO: `### Requirement: An install says how the keys of an earlier install are closed when it took its helper away`

## MODIFIED Requirements

### Requirement: `scripts/install.sh` installs `vault` for the keys and signs it

`scripts/install.sh` signs `vault` with an ad hoc signature and the hardened runtime. `vault` and the folder that it installs `vault` into have the mode 0755 after the script, owned by root, or by the user who runs the script when `VAULT_SUDO` is empty. When `VAULT_BIN_DIR` is not set, the script gives the folder `/Library/Application Support/vault`, in which that folder lies, the same owner and mode, whether it existed or not. A folder further above keeps its owner and its mode, and so does a folder `/usr/local/bin` that is there. The script makes no code folder, which is `/Library/Application Support/vault/code`, and leaves one that is there as it is. It builds and installs neither a file `vault-key`, nor a file `vault-key-code`, nor a file `vault-key-presence`. With `VAULT_STAGE_ONLY`, which makes the files of the signed update, it signs `vault` in the same way.

#### Scenario: An install

- **WHEN** `scripts/install.sh` is run on a Mac with an empty folder of the build
- **THEN** `vault` and the folder that holds it are owned by root and have the mode 0755, `codesign -dv` of `vault` names `adhoc` and `runtime`, and neither that folder nor the folder of the build holds a program `vault-key`, `vault-key-code` or `vault-key-presence`

#### Scenario: A folder above that belongs to the user

- **WHEN** `scripts/install.sh` is run on a Mac where `/usr/local` belongs to the user who runs it and has the mode 0775, and `/usr/local/bin` too
- **THEN** it ends with 0, both folders belong to that user and have the mode 0775, and `vault` and the folder that holds it are owned by root and have the mode 0755

#### Scenario: The code folder of an install

- **WHEN** `scripts/install.sh` is run on a Mac where `/Library/Application Support/vault` belongs to the user who runs it and holds a folder `code` of root with the mode 0700, and in another run where it is not there
- **THEN** each time `/Library/Application Support/vault` is owned by root and has the mode 0755, `/Library/Application Support` has the owner and the mode that it had, in the first run `code` has the owner and the mode that it had, and in the second there is no folder `code`

#### Scenario: An install without sudo

- **WHEN** `scripts/install.sh` is run with `VAULT_SUDO` empty and `VAULT_BIN_DIR` set to a folder of the user
- **THEN** `vault` is in that folder and no `vault-key-presence`, the file and the folder are owned by that user and have the mode 0755, and `codesign -dv` of `vault` names `adhoc` and `runtime`

#### Scenario: The code folder

- **WHEN** `scripts/install.sh` is run with `VAULT_SUDO` empty and `VAULT_BIN_DIR` set to a folder of the user
- **THEN** neither that folder nor the folder above it holds a folder `code`

#### Scenario: The files of the signed update

- **WHEN** `scripts/install.sh` is run with `VAULT_STAGE_ONLY` set to a folder and with an empty folder of the build
- **THEN** that folder holds `vault` and the extension, and neither `vault-key-presence` nor `vault-key-code`, the folder of the build holds no file `vault-key-code`, and `codesign -dv` of `vault` names `adhoc` and `runtime`

### Requirement: An install takes away the other programs of an earlier install

`vault part install`, which the spec `install-of-the-vault` describes, SHALL delete a file or a link `vault-key` and a file or a link `vault-key-presence` in `/usr/local/bin`, and a file or a link `vault-key` and a file or a link `vault-key-code` in the code folder. It SHALL do so after it did what the spec `keys-by-a-code` says of an enrollment. It SHALL delete no file of these names in another folder and not what a link leads to, and end no process. When one of the four cannot be deleted, it SHALL end with 1 and name it. Nothing else of an install SHALL delete one of the four, so that they are as they were when a program cannot be built, and when `scripts/install.sh` ends before that step, such as at the connection of Chrome. `vault` SHALL start none of these files.

#### Scenario: An install over an earlier one

- **WHEN** `vault part install` is run where `/usr/local/bin` holds a file `vault-key-presence` and a file `vault-key`, from which a process that holds the keys was started, and the code folder holds another `vault-key` and a `vault-key-code`, in another run a link stands in the place of each of the four files and leads to one of three programs of these names of somebody else in another folder, and in a third a link whose target is gone stands in each of these places
- **THEN** each time it ends with 0, `/usr/local/bin` holds neither a `vault-key` nor a `vault-key-presence`, the code folder holds neither a `vault-key` nor a `vault-key-code`, the process goes on, and the three programs of the other folder are as they were

#### Scenario: An install where there is none

- **WHEN** `vault part install` is run where neither folder holds a file of these names, and in another run where there is no code folder
- **THEN** each time it ends with 0, and there is no such file and no code folder more than before

#### Scenario: A program that does not build

- **WHEN** the source of `vault`, and in another run `crates/vault/presence/main.swift` holds an error of its language, and `scripts/install.sh` is run over an earlier install with the four files
- **THEN** each time the script ends with a status other than 0, and `vault`, `vault-key-code`, `vault-key-presence` and the two files `vault-key` have the bytes that they had

#### Scenario: A program that is not put in place

- **WHEN** `scripts/install.sh` is run over an earlier install with the four files, and the program that `VAULT_SUDO` names ends with 1 when it is to install `vault`
- **THEN** the script ends with a status other than 0, and the four files have the bytes that they had

#### Scenario: The files of the signed update

- **WHEN** `scripts/install.sh` is run with `VAULT_STAGE_ONLY` where `/usr/local/bin` holds a `vault-key` and a `vault-key-presence` and the code folder a `vault-key` and a `vault-key-code`
- **THEN** the four files are as they were

#### Scenario: A run that ends at the connection of Chrome

- **WHEN** `scripts/install.sh` is run over an earlier install with the four files, the connection of Chrome fails, and the script is then run again and the connection succeeds
- **THEN** the first run ends with another status than 0, did not start `vault part install` and left the four files as they were, and the second starts it and ends with 0

#### Scenario: The program of the codes is there while its enrollment is carried over

- **WHEN** `vault part install` is run where the code folder holds a file `vault-key-code` and an enrollment
- **THEN** at the moment at which `adopt` is started, the file `vault-key-code` of the code folder exists, and when `vault part install` ended with 0 it does not

#### Scenario: Files of these names in another folder

- **WHEN** `vault part install` is run where `/usr/local/bin` holds a file `vault-key-code`, and the code folder a file `vault-key-presence`
- **THEN** it ends with 0, and both files are as they were

#### Scenario: A file that cannot be deleted

- **WHEN** `vault part install` is run where a folder that holds a file stands at `vault-key` in `/usr/local/bin`, and in other runs at `vault-key-presence` there, at `vault-key` in the code folder and at `vault-key-code` in the code folder
- **THEN** each time it ends with 1, its message names that folder, and the folder and its file are as they were

#### Scenario: An update without a script of the install

- **WHEN** an update, and in another run the installer for macOS, installs a new `vault` over an earlier install with the four files and the rule by which `vault-key-code open` runs as root
- **THEN** each time none of the four files exists, and no rule of `sudo` names `vault-key-code open`

### Requirement: An install says how the keys of an earlier install are closed when it took its helper away

When `vault part install` deleted a file or a link `vault-key-presence`, its standard output SHALL hold, once, the line `이전 설치가 연 키가 아직 열려 있으면 vault key lock 으로 닫으세요. 닫기 전에는 Touch ID 를 묻는 실행이 실패합니다.` When it deleted none, its output SHALL hold no such line.

#### Scenario: An install that took the helper away

- **WHEN** `vault part install` is run where `/usr/local/bin` holds a file `vault-key-presence`, and in another run a link of that name
- **THEN** each time it ends with 0, and its standard output holds that line once

#### Scenario: An install that took no helper away

- **WHEN** `vault part install` is run where `/usr/local/bin` holds no `vault-key-presence`, once where it holds a `vault-key` and once where it holds neither
- **THEN** each time it ends with 0, and its output is empty

### Requirement: The lines that a person reads name no program `vault-key`

No text that `vault`, the extension or a script of the install writes for a person, and no answer that the address of a run itself makes, SHALL name a program `vault-key` or a program `vault-key-code`. In its place it SHALL name `vault`, or the command of `vault` that the person types. The names of the file `vault-key.json` and of the file of the rules of `sudo`, `/etc/sudoers.d/vault-key-code`, stay in such a text, and that of `vault-key-presence` in one that Linux alone writes. The path of a program of an earlier install stays in the text that says that an install could not delete it.

#### Scenario: The texts of the programs

- **WHEN** each line is read in the files under `crates/vault/src`, `crates/vault-file/src`, `crates/vault-update/src`, `crates/vault-key/src` and `scripts`, in `crates/vault/presence/main.swift`, in the files under `src`, `account`, `content`, `options` and `popup` of `extension`, and in `extension/manifest.json`
- **THEN** no line that holds a letter of Hangul holds `vault-key` other than in `vault-key-presence`, `vault-key.json` and `/etc/sudoers.d/vault-key-code`, and each other line holds it in these alone, in the name `vault-key-code` of the file of the rules, in the name of another file that the vault keeps, such as `vault-key-record.jsonl`, in the name of a purpose of the cryptography and in the name of a program of an earlier install that `vault part install` or `scripts/install-in-wsl.sh` deletes

#### Scenario: The texts that name `vault-key-presence`

- **WHEN** the same lines are read
- **THEN** outside `scripts/install-in-wsl.sh` no line with a letter of Hangul holds `vault-key-presence` but the one of `crates/vault/src` that says on Linux that the file is not installed, and no line of the extension and none of `crates/vault/presence/main.swift` holds that name

#### Scenario: What a text names in its place

- **WHEN** the command of a run sends a request with the method `CONNECT` to its address, `vault part hold` is started with the key of the vault while a process holds the keys open, `vault otp open` is run with a right code while the enrolled vault file is gone, `scripts/install.sh` ends with 0, and the edit screen of a key at Neon is opened in a vault without a maker
- **THEN** the answer to the first holds `vault 는 프록시가 아닙니다.`, the message of the second names `vault key lock`, that of the third holds `키를 쥘 vault 프로세스가 키를 열지 못했습니다: `, the output of the script names the path of the command `vault` followed by `key` and by `otp`, and the sentence of the screen names `vault key add --vault --maker`

#### Scenario: The names of the files that stay

- **WHEN** `vault key stand first` is started with a settings file without `standing`, `vault key list` is run on Linux where no file `vault-key-presence` is beside `vault`, an ordinary user starts `vault part code open 123456` without `sudo`, and `vault part install` is run where a folder that holds a file stands at the file of the rules of `sudo`, and in another run at `vault-key-code` in the code folder
- **THEN** the message of the first names `vault-key.json`, that of the second `vault-key-presence`, that of the third holds no `vault-key`, that of the fourth names the path of the file of the rules, and that of the fifth the path of `vault-key-code` in the code folder

#### Scenario: The first line of an answer of the address

- **WHEN** the command of a run sends a request with another token than that of the run, one with a full address as its target, one with `transfer-encoding: chunked` and one whose connection the service drops without an answer, and the command of a run of a key of the scheme `sigv4` one with a `content-length` over 64 MiB
- **THEN** the first lines of the answers are `HTTP/1.1 403 vault`, `HTTP/1.1 400 vault`, `HTTP/1.1 411 vault`, `HTTP/1.1 502 vault` and `HTTP/1.1 413 vault`, in that order

### Requirement: `vault` starts its own file with words that no person types

On macOS and on Linux `vault` SHALL take, as its first words, `part agent` for the process that holds the keys, `part asking-device` with one of `status`, `keys`, `connect` and `forget` for an act of the host on the connection of the commands, `part login ask` for the asking of a login, `part lock` to close the keys, and `part hold` with the path of a vault file to open them with the key of the vault. On macOS it SHALL also take `part presence` with one of `make`, `agree`, `make-asking-keys`, `sign` and `open` for an act of the helper, and `part code` with one of `enroll`, `open`, `forget` and `adopt` for an act of the codes, which the spec `keys-by-a-code` describes, and `part install` for the last step of an install, which the spec `install-of-the-vault` describes. Where it needs one of these it SHALL start its own file and no program that it finds by a name. Its own file is the one that stands, when the part is started, at the path that `vault` was started from, with each link to it followed, also when that file took the place of the one that `vault` was started as. `part` with no word after it, or with another word than `agent`, `asking-device`, `login`, `lock`, `hold` and, on macOS, `presence`, `code` and `install`, SHALL end as a command that `vault` does not know, and so SHALL each `part` on Windows. A misuse after one of these words, which a word after an act of `presence` is not, SHALL end with 2 and write one line on the standard error, which is `login 뒤에는 ask 만 적습니다.` for `login` without `ask` after it, and which names the five acts for `presence` without one of them after it. After `code` it SHALL write the forms that the spec `keys-by-a-code` gives in the place of that line. The help of `vault` and its messages SHALL hold none of these forms.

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

- **WHEN** on macOS `vault part agent`, `vault part asking-device` with each of `status`, `keys`, `connect` and `forget`, `vault part login ask`, `vault part lock`, `vault part hold <vault file>` and `vault part presence` with each of its five acts are run, each with what it takes on its standard input, and an ordinary user runs `vault part code enroll <vault file>`, `vault part code open 123456`, `vault part code forget`, `vault part code adopt` and `vault part install`, and in another run those before `vault part presence` are run on Linux
- **THEN** none ends with 2, as a misuse does, or with 64, as a command that `vault` does not know does

#### Scenario: A word after an act of the helper

- **WHEN** `vault part presence make x` is run on macOS
- **THEN** it ends with 0, writes the answer of `make` on the standard output, and nothing on the standard error

#### Scenario: `part` without a word that it takes

- **WHEN** `vault part`, `vault part run records ADDRESS TOKEN -- true` and `vault part Agent` are run on macOS, `vault part presence`, `vault part presence make`, `vault part code forget` and `vault part install` on Linux, and `vault part`, `vault part hold`, `vault part lock`, `vault part code forget`, `vault part install`, `vault part agent`, `vault part asking-device status`, `vault part login ask` and `vault part presence make` on Windows
- **THEN** each says `vault: 알 수 없는 명령 "part". vault help 를 보세요.` on the standard error, writes nothing on the standard output, ends with 64, and no process holds the keys after it

#### Scenario: A misuse after a word that it takes

- **WHEN** `vault part agent x`, `vault part asking-device`, `vault part asking-device show`, `vault part asking-device status x`, `vault part login`, `vault part login add`, `vault part login ask x`, `vault part lock x`, `vault part hold` and, on macOS, `vault part install now` are run
- **THEN** each ends with 2, writes one line on the standard error, which is `login 뒤에는 ask 만 적습니다.` for `vault part login` and `vault part login add`, and nothing on the standard output, and no process holds the keys after it

#### Scenario: A word that is no act of the helper

- **WHEN** `vault part presence`, `vault part presence show` and `vault part presence Make` are run on macOS
- **THEN** each ends with 2, writes nothing on the standard output and one line on the standard error, which names `make`, `agree`, `make-asking-keys`, `sign` and `open` and no `vault-key-presence`

#### Scenario: The help and the forms

- **WHEN** `vault help`, `vault part --help`, `vault key --help`, `vault otp --help`, `vault key show`, `vault key run`, `vault part agent x`, `vault part asking-device show`, `vault part login`, `vault part login ask x`, `vault part lock x`, `vault part hold` and, on macOS, `vault part install now`, `vault part presence show` and `vault part code show` are run
- **THEN** no output holds `vault part`, `part agent`, `part asking-device`, `part login`, `part lock`, `part hold`, `part install`, `part presence` or `part code`, the standard error of those from `vault part agent x` on does not hold the word `part`, and that of `vault part code show` holds `vault otp enroll`, `vault otp open <6자리 코드>` and `vault otp forget`

