## MODIFIED Requirements

### Requirement: What a program of the vault tells a person to type for a key is a command of `vault key`

Where a message of `vault`, of the extension or of a script of the install, or `README.md` or `extension/README.md`, names a command for one of the nine acts, it SHALL name it as `vault key <act>`, with `--environment` for the environment and `--scheme` for the scheme, and with `--vault` for a key of the file of the vault. None of them SHALL hold `vault-key` followed by one of the nine acts or by `added`.

#### Scenario: The texts of the programs and of the two documents

- **WHEN** the files under `crates/vault/src`, `crates/vault-file/src`, `crates/vault-update/src`, `crates/vault-key/src` and `scripts`, `crates/vault/presence/main.swift`, the files under `src`, `account`, `content`, `options` and `popup` of `extension`, `README.md` and `extension/README.md` are read
- **THEN** none holds `vault-key add`, `vault-key added`, `vault-key list`, `vault-key remove`, `vault-key run`, `vault-key stand`, `vault-key record`, `vault-key state`, `vault-key lock` or `vault-key enroll`, none holds `--in <`, `--in ` or `--key` after `vault key`, and none holds a command `vault key add`, `vault key list` or `vault key remove` with `--asked`, `--open` or `--maker` and without `--vault`

#### Scenario: The forms of a refusal of `vault key`

- **WHEN** `vault key run records ADDRESS TOKEN -- true` is run and no key `records` is there, `vault key add records` is run without a scheme and with a value piped into it, and `vault key run records` is run without a command
- **THEN** each message that names a command names it with `vault key`, the forms that the add and the run show hold `--scheme` and `--environment`, and none holds `--key` or `--in`

#### Scenario: A message of `vault key` and one after `vault otp open`

- **WHEN** `vault key add --vault` changes the level of a key, `vault key list --vault` is run on a vault without a key, `vault otp open` opened the keys, and the edit screen of a key at Neon is opened in a vault without a maker
- **THEN** the first message names `vault key lock`, the second `vault key add <이름> --vault`, the third `vault key state`, and the sentence of the screen names `vault key add --vault --maker`

### Requirement: A start of `vault` with other words does no act of the helper

On macOS the helper SHALL do nothing at a start of `vault` whose first two words are not `part` and `presence`: it SHALL read no file and no input, write nothing and ask nothing, and the start SHALL end as the requirements of its words say.

#### Scenario: Other words

- **WHEN** `vault version`, `vault key state`, `vault presence make`, `vault part agent x` and `vault key run records VALUE -- echo part presence make` of an added key of the scheme `variable` are run on macOS, each with a text in a pipe as its standard input
- **THEN** the first prints the version, the second prints that the keys are closed and ends with 3 while no process holds the keys, and the last prints `part presence make`, each as the one line of its standard output with nothing on the standard error, the third ends with 64 and the fourth with 2, each with one line on the standard error and nothing on the standard output, each of the first four leaves the whole text in the pipe, and no presence was asked

#### Scenario: What the helper does before it knows the words

- **WHEN** the function of `crates/vault/presence/main.swift` that the loader of macOS runs before `main` is read
- **THEN** it returns where the first two words of the start are not `part` and `presence`, and what it does before that opens no file, reads no input, writes nothing and asks nothing

### Requirement: The build of `vault` for macOS puts the helper into it

A build of the crate `vault` for macOS SHALL compile `crates/vault/presence/main.swift` for the processor that it builds `vault` for and for the lowest macOS that the spec `install-of-the-vault` gives, whatever macOS the Mac has that builds it, with `-swift-version 6 -warnings-as-errors -strict-memory-safety`, and link the whole of it into `vault`. It SHALL fail when the Swift compiler cannot be started or refuses the code. A build for another system SHALL start no Swift compiler.

#### Scenario: Both processors

- **WHEN** the crate is built on a Mac for `aarch64-apple-darwin` and for `x86_64-apple-darwin`, each `vault` is copied into an empty folder, the folder of the build is deleted, each copy is started with `part presence` and with `part presence` and each of `agree`, `sign` and `open` with an empty standard input, and the copy for the processor of that Mac, which has a Secure Enclave, also with `part presence make` and `part presence make-asking-keys`
- **THEN** without an act each ends with 2 and writes the line that names the five acts, with `agree`, `sign` and `open` each ends with 2 and says that the request is not the JSON that the act takes, and the last two end with 0 and write the keys that they made

#### Scenario: The lowest version of the helper

- **WHEN** the crate is built for both processors on a Mac whose macOS is newer than 11, and the load commands of the objects that the Swift compiler made are read
- **THEN** each object names macOS 11.0 as its lowest version

#### Scenario: Code that the compiler refuses

- **WHEN** the crate is built on a Mac while `crates/vault/presence/main.swift` holds an error of its language, in another run a variable that nothing reads, in a third a type with a `static var`, which version 6 of the language refuses and version 5 takes, and in a fourth a use of an unsafe pointer without the word `unsafe`
- **THEN** each build ends with a status other than 0 and writes what the compiler says

#### Scenario: No Swift compiler

- **WHEN** the crate is built on a Mac where the Swift compiler cannot be started
- **THEN** the build ends with a status other than 0, and its message names the Swift compiler

#### Scenario: Another system

- **WHEN** the crate is built on Linux and on Windows with a program named `swiftc` first on the `PATH`
- **THEN** each build ends with 0, and that program was not started

### Requirement: The lines that a person reads name no program `vault-key`

No text that `vault`, the extension or a script of the install writes for a person, and no answer that the address of a run itself makes, SHALL name a program `vault-key` or a program `vault-key-code`. In its place it SHALL name `vault`, or the command of `vault` that the person types. The names of the file `vault-key.json` and of the file of the rules of `sudo`, `/etc/sudoers.d/vault-key-code`, stay in such a text, and that of `vault-key-presence` in one that Linux alone writes.

#### Scenario: The texts of the programs

- **WHEN** each line is read in the files under `crates/vault/src`, `crates/vault-file/src`, `crates/vault-update/src`, `crates/vault-key/src` and `scripts`, in `crates/vault/presence/main.swift`, in the files under `src`, `account`, `content`, `options` and `popup` of `extension`, and in `extension/manifest.json`
- **THEN** no line that holds a letter of Hangul holds `vault-key` other than in `vault-key-presence`, `vault-key.json` and `/etc/sudoers.d/vault-key-code`, and each other line holds it in these alone, in the name `vault-key-code` of the file of the rules, in the name of another file that the vault keeps, such as `vault-key-record.jsonl`, in the name of a purpose of the cryptography and in the path of a file that a script looks for or deletes

#### Scenario: The texts that name `vault-key-presence`

- **WHEN** the same lines are read
- **THEN** outside `scripts/install-in-wsl.sh` no line with a letter of Hangul holds `vault-key-presence` but the one of `crates/vault/src` that says on Linux that the file is not installed, and no line of the extension and none of `crates/vault/presence/main.swift` holds that name

#### Scenario: What a text names in its place

- **WHEN** the command of a run sends a request with the method `CONNECT` to its address, `vault part hold` is started with the key of the vault while a process holds the keys open, and `vault otp open` is run with a right code while the enrolled vault file is gone
- **THEN** the answer to the first holds `vault 는 프록시가 아닙니다.`, the message of the second names `vault key lock`, and that of the third holds `키를 쥘 vault 프로세스가 키를 열지 못했습니다: `

#### Scenario: The names of the files that stay

- **WHEN** `vault key stand first` is started with a settings file without `standing`, `vault key list` is run on Linux where no file `vault-key-presence` is beside `vault`, and an ordinary user starts `vault part code open 123456` without `sudo`
- **THEN** the message of the first names `vault-key.json`, that of the second `vault-key-presence`, and that of the third holds no `vault-key`

#### Scenario: The first line of an answer of the address

- **WHEN** the command of a run sends a request with another token than that of the run, one with a full address as its target, one with `transfer-encoding: chunked` and one whose connection the service drops without an answer, and the command of a run of a key of the scheme `sigv4` one with a `content-length` over 64 MiB
- **THEN** the first lines of the answers are `HTTP/1.1 403 vault`, `HTTP/1.1 400 vault`, `HTTP/1.1 411 vault`, `HTTP/1.1 502 vault` and `HTTP/1.1 413 vault`, in that order

### Requirement: `scripts/install.sh` takes away the other programs of an earlier install

After `scripts/install.sh` put `vault` in place, it SHALL delete a file or a link `vault-key` in the folder that it installs `vault` into and in the code folder, a file or a link `vault-key-code` in the code folder, and a file or a link `vault-key-presence` in the folder that it installs `vault` into. It SHALL delete no file of these names in another folder, end no process, and with `VAULT_STAGE_ONLY` delete none. When a program cannot be built, these files SHALL be as they were. What the script does with the enrollment and the rule of `sudo` of an earlier install is said in the spec `keys-by-a-code`. `vault update` and the installer for macOS SHALL delete none of these files and leave that rule, so that `sudo` starts that `vault-key-code` as root without a password until the next enrollment, `vault otp forget` or `scripts/install.sh`. `vault` SHALL start none of these files. A run of the script that ends with an error after it put `vault` in place and before the deletion, such as at the connection of Chrome, leaves these files and that rule as they were, and the next run that ends with 0 deletes the files. The script deletes the file `vault-key-code` of the code folder after it did what the spec `keys-by-a-code` says of the enrollment of an earlier install.

#### Scenario: An install over an earlier one

- **WHEN** `scripts/install.sh` is run where the folder of `vault` holds a file `vault-key-presence` and a file `vault-key`, from which a process that holds the keys was started, and the code folder holds another `vault-key` and a `vault-key-code`, in another run a link stands in the place of each of the four files and leads to one of three programs of these names of somebody else in a folder of the `PATH`, and in a third a link whose target is gone stands in each of these places
- **THEN** each time the script ends with 0, the folder of `vault` holds neither a `vault-key` nor a `vault-key-presence`, the code folder holds neither a `vault-key` nor a `vault-key-code`, the process goes on, and the three programs of the other folder are as they were

#### Scenario: An install where there is none

- **WHEN** `scripts/install.sh` is run where neither folder holds a file of these names
- **THEN** the script ends with 0, and neither folder holds one after it

#### Scenario: A program that does not build

- **WHEN** the source of `vault`, and in another run `crates/vault/presence/main.swift` holds an error of its language, and `scripts/install.sh` is run over an earlier install with the four files
- **THEN** each time the script ends with a status other than 0, and `vault`, `vault-key-code`, `vault-key-presence` and the two files `vault-key` have the bytes that they had

#### Scenario: A program that is not put in place

- **WHEN** `scripts/install.sh` is run over an earlier install with the four files, and the program that `VAULT_SUDO` names ends with 1 when it is to install `vault`
- **THEN** the script ends with a status other than 0, and the four files have the bytes that they had

#### Scenario: The files of the signed update

- **WHEN** `scripts/install.sh` is run with `VAULT_STAGE_ONLY` where the folder of `vault` holds a `vault-key` and a `vault-key-presence` and the code folder a `vault-key` and a `vault-key-code`
- **THEN** the four files are as they were

#### Scenario: A run that ends at the connection of Chrome

- **WHEN** `scripts/install.sh` is run over an earlier install with a `vault-key` and a `vault-key-presence` beside `vault` and a `vault-key` and a `vault-key-code` in the code folder, the connection of Chrome fails, and the script is then run again and the connection succeeds
- **THEN** the first run ends with another status than 0 and the four files and the file of the rule are as they were, and after the second run, which ends with 0, none of the four exists

#### Scenario: The program of the codes is there while its enrollment is carried over

- **WHEN** `scripts/install.sh` is run by an administrator over an earlier install whose code folder holds a file `vault-key-code` and an enrollment
- **THEN** at the moment at which `adopt` is started, the file `vault-key-code` of the code folder exists, and when the script ended with 0 it does not

#### Scenario: Files of these names in another folder

- **WHEN** `scripts/install.sh` is run where the folder that it installs `vault` into holds a file `vault-key-code`, and the code folder a file `vault-key-presence`
- **THEN** it ends with 0, and both files are as they were

#### Scenario: An update without a script of the install

- **WHEN** `vault update`, and in another run the installer for macOS, puts a new `vault` in the place of that of an earlier install, whose folder holds a `vault-key` and a `vault-key-presence` and whose code folder a `vault-key` and a `vault-key-code`, `/etc/sudoers.d/vault-key-code` holds the rule by which `vault-key-code open` runs as root, `vault key list` and a run of a key for which no process holds the keys are started with the new `vault`, and the person gives their presence
- **THEN** each time the command of the run is started, the four files and the file of the rule are as they were, and none of the four was started
