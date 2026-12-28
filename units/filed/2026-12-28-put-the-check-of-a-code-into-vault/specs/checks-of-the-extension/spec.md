# checks-of-the-extension

## ADDED Requirements

### Requirement: The tests of the acts of the codes stand in a folder of their own for macOS alone

The tests of the acts of `vault part code` SHALL stand in the folder `vault/tests/codes` and be compiled for macOS alone. That folder SHALL hold tests of these acts and no other.

#### Scenario: The folder of the tests of the codes

- **WHEN** the Rust files under `vault/tests`, and the test modules under `vault/src`, such as one in `vault/src/otp`, are read
- **THEN** none outside `vault/tests/codes` starts `vault` on macOS with `part code` and words that one of its acts takes, and the tests of that folder are compiled for macOS alone

#### Scenario: A test of another command in that folder

- **WHEN** the Rust files under `vault/tests/codes` are read
- **THEN** each test that starts `vault key` with one of the nine acts also starts an act of the codes, by `vault otp` or by `vault part code`

### Requirement: `vault` takes the programs and the places of a test of the codes only when it is built with `stand-ins`

In a `vault` that is built with the feature `stand-ins`, the acts of `vault part code` and `vault otp` SHALL take from variables whose names start with `VAULT_OTP_` the programs that stand in the place of `sudo`, `visudo` and `dscl`, the user that they run as, the owner that is trusted beside root, the files and folders that are taken as those of another owner, the code folder, the folder of the rules, the terminal, the clock and the secret. A `vault` that is built without the feature SHALL take none of these from a variable, whatever its name.

#### Scenario: An enrollment and a code of a test

- **WHEN** a `vault` that is built with the feature enrolls and opens the keys with a code, with programs of the test in the place of `sudo`, `visudo` and `dscl` and folders of the test for the enrollment and the rules
- **THEN** each of the programs of the test was started, and the enrollment and the rules are in the folders of the test

#### Scenario: Each variable of a test

- **WHEN** a `vault` that is built with the feature enrolls and opens the keys with `VAULT_OTP_SUDO`, `VAULT_OTP_VISUDO`, `VAULT_OTP_DSCL`, `VAULT_OTP_CODE_FOLDER`, `VAULT_OTP_RULE_FOLDER`, `VAULT_OTP_USER`, `VAULT_OTP_TRUSTED_OWNER`, `VAULT_OTP_TERMINAL_INPUT`, `VAULT_OTP_TERMINAL_OUTPUT`, `VAULT_OTP_SECONDS` and `VAULT_OTP_SECRET` set, from a file and folders that belong to the user of the test
- **THEN** it started the three programs that the first three name and wrote into the two folders that the next two name, `enroll` took the user of `VAULT_OTP_USER` as the one that it runs as and refused no file or folder of the owner of `VAULT_OTP_TRUSTED_OWNER`, it read the password and the first code from the file of `VAULT_OTP_TERMINAL_INPUT` and wrote the QR code into that of `VAULT_OTP_TERMINAL_OUTPUT`, and it took the code that the secret of `VAULT_OTP_SECRET` gives for the time of `VAULT_OTP_SECONDS`

#### Scenario: A folder that a test takes as that of another owner

- **WHEN** a `vault` that is built with the feature enrolls with `VAULT_OTP_OWNER_OF_PLACES` set to the number of another user and the path of the file of `vault`, and in another run that of a folder above it, where both belong to the user of the test and have the mode 0755
- **THEN** each time it ends with 1, and the message names that file or folder as one of the user with that number

#### Scenario: An `adopt` and a `forget` of a test

- **WHEN** a `vault` that is built with the feature runs `vault part code adopt` on an enrollment of an earlier install, and `vault otp forget` on a Mac that the test enrolled, with programs of the test in the place of `sudo`, `visudo` and `dscl` and folders of the test for the enrollment and the rules
- **THEN** the programs of the test were started, the rules were written into and deleted from the folder of the test, and each ends with 0

#### Scenario: The `vault` that the script installs

- **WHEN** the bytes of the `vault` that `scripts/install.sh` installed are read
- **THEN** they hold no text `VAULT_OTP_`, and no text `VAULT_SUDO`, the variable by which the script takes another program for `sudo`

#### Scenario: The files of a release

- **WHEN** the bytes of the `vault` of each bundle that `scripts/bundle-macos.sh` makes are read
- **THEN** they hold no text `VAULT_OTP_`

### Requirement: The tests of the codes start no program of the system that changes the Mac

No test SHALL start `/usr/bin/sudo`, `/usr/sbin/visudo` or `/usr/bin/dscl`. Each test that starts `vault otp` or `vault part code` on macOS, with words that one of its acts takes, SHALL set `VAULT_OTP_SUDO`, `VAULT_OTP_VISUDO` and `VAULT_OTP_DSCL`, so that `vault` starts none of the three either.

#### Scenario: The programs that a test names

- **WHEN** the Rust files under `vault/tests` are read
- **THEN** none starts `/usr/bin/sudo`, `/usr/sbin/visudo` or `/usr/bin/dscl`

#### Scenario: The programs that `vault` starts in a test

- **WHEN** the Rust files under `vault/tests` are read
- **THEN** each start of `vault` on macOS with `otp` or `part code`, and words that one of its acts takes, is given `VAULT_OTP_SUDO`, `VAULT_OTP_VISUDO` and `VAULT_OTP_DSCL`

## MODIFIED Requirements

### Requirement: The tests of the keys run on Linux

A job of `.github/workflows/ci.yml` on `ubuntu-latest` SHALL run `cargo test --locked -p vault-key`, which is the library of the commands of the keys. A step of it that fails SHALL fail the job, and the job SHALL have no condition. The package `vault-key` SHALL have a library and no program. The tests that start `vault` for a command of the keys without `--vault` SHALL stand in the folder `vault/tests/keys`, but for those that are compiled for Windows alone and those of the acts of the codes, which stand in `vault/tests/codes`. No test of that crate SHALL be compiled for one system alone or marked as ignored, none of `vault/tests/keys` SHALL be marked as ignored or compiled for less than macOS and Linux, and none of `vault/tests/codes` SHALL be marked as ignored.

#### Scenario: The job on Linux

- **WHEN** `.github/workflows/ci.yml` is read
- **THEN** one job runs on `ubuntu-latest`, runs `cargo test --locked -p vault-key`, and no step of it continues on an error or hides the status of its command behind another one, and the job has no `if`

#### Scenario: A test that one system leaves out

- **WHEN** the Rust files under `vault-key/tests`, `vault/tests/keys` and `vault-key/src` are read
- **THEN** none holds the attribute `ignore`, none under the first holds an attribute `cfg` or `cfg_attr` other than `cfg(test)`, and in `vault/tests/keys` other than `cfg(unix)`, and in `vault-key/src` no attribute `cfg` or `cfg_attr` at a test, or at a module that holds one, names a system

#### Scenario: A test of the codes that no job runs

- **WHEN** the Rust files under `vault/tests/codes` are read
- **THEN** none holds the attribute `ignore`, alone or in a `cfg_attr`

#### Scenario: The folder of the tests that start `vault`

- **WHEN** the Rust files under `vault/tests` outside `vault/tests/keys` are read
- **THEN** none starts `vault` with `key` and one of the nine acts as its first words and with neither `--vault` nor a word of the help after them, but one that is compiled for Windows alone and those of `vault/tests/codes`

#### Scenario: The programs of the packages

- **WHEN** `cargo metadata --no-deps` is run in the repository
- **THEN** the package `vault-key` has a target of the kind `lib` and none of the kind `bin`, and no package has a target of the kind `bin` with the name `vault-key` or `vault-key-code`

### Requirement: The tests of `vault` run on Linux

The job of `.github/workflows/ci.yml` on `ubuntu-latest` that tests the crate `vault-key` SHALL also run `cargo test --locked -p vault`. That step SHALL fail the job when it fails. It SHALL run the tests of each file of `vault/tests/keys`.

#### Scenario: The step on Linux

- **WHEN** `.github/workflows/ci.yml` is read
- **THEN** the job on `ubuntu-latest` that runs `cargo test --locked -p vault-key` also runs `cargo test --locked -p vault`, in a step that neither continues on an error nor hides the status of its command behind another one

#### Scenario: The files that the step runs

- **WHEN** `.github/workflows/ci.yml`, the targets that `cargo metadata --no-deps` gives for the package `vault`, and the Rust files under `vault/tests/keys` are read
- **THEN** each of these files is the root of a target of the kind `test` or a module that such a root names, each of these targets is tested and requires no feature, and the command of the step names no target and leaves out no test
