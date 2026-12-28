## ADDED Requirements

### Requirement: The root of the repository holds the folders of one list

The folders at the root of the repository that git tracks, a submodule among them, SHALL be `.cargo`, `.github`, `code-checks`, `crates`, `docs`, `extension`, `ios`, `scripts`, `spec-units`, `specs`, `test-vectors` and `units`, and no other. git SHALL track no symbolic link at the root.

#### Scenario: The folders at the root

- **WHEN** the paths that git tracks in the repository are read
- **THEN** the folders at its root are those twelve, and none of them is missing

#### Scenario: A link at the root

- **WHEN** the paths that git tracks at the root are read with their kinds
- **THEN** none is a symbolic link

### Requirement: A crate of the workspace is the folder of `crates/` with the name of its package

`Cargo.toml` at the root SHALL name `crates/*` as the members of the workspace and no other member, and its `exclude` SHALL name no path under `crates/`. Each folder of `crates/` in which git tracks a file SHALL hold a `Cargo.toml` whose package has the name of the folder, and git SHALL track no file that lies in `crates/` itself. A `Cargo.toml` of a crate SHALL name by a path no package but its own and one of another folder of `crates/`.

#### Scenario: The members of the workspace

- **WHEN** `Cargo.toml` at the root is read
- **THEN** its `members` are the one entry `crates/*`

#### Scenario: A folder that the workspace leaves out

- **WHEN** `exclude` of `Cargo.toml` at the root is read
- **THEN** no entry of it names `crates` or a path under it

#### Scenario: The folders of `crates/`

- **WHEN** the paths that git tracks under `crates/` are read
- **THEN** each lies in a folder of `crates/`, and each such folder holds a `Cargo.toml` whose `name` under `[package]` is the name of the folder

#### Scenario: A package that a crate names by a path

- **WHEN** each `path` of a dependency in the `Cargo.toml` files of the folders of `crates/` is read
- **THEN** each is `.`, or `../` followed by the name of a folder of `crates/`

## MODIFIED Requirements

### Requirement: The tests of the keys run on Linux

A job of `.github/workflows/ci.yml` on `ubuntu-latest` SHALL run `cargo test --locked -p vault-key`, which is the library of the commands of the keys. A step of it that fails SHALL fail the job, and the job SHALL have no condition. The package `vault-key` SHALL have a library and no program. The tests that start `vault` for a command of the keys without `--vault` SHALL stand in the folder `crates/vault/tests/keys`, but for those that are compiled for Windows alone and those of the acts of the codes, which stand in `crates/vault/tests/codes`. No test of that crate SHALL be compiled for one system alone or marked as ignored, none of `crates/vault/tests/keys` SHALL be marked as ignored or compiled for less than macOS and Linux, and none of `crates/vault/tests/codes` SHALL be marked as ignored.

#### Scenario: The job on Linux

- **WHEN** `.github/workflows/ci.yml` is read
- **THEN** one job runs on `ubuntu-latest`, runs `cargo test --locked -p vault-key`, and no step of it continues on an error or hides the status of its command behind another one, and the job has no `if`

#### Scenario: A test that one system leaves out

- **WHEN** the Rust files under `crates/vault-key/tests`, `crates/vault/tests/keys` and `crates/vault-key/src` are read
- **THEN** none holds the attribute `ignore`, none under the first holds an attribute `cfg` or `cfg_attr` other than `cfg(test)`, and in `crates/vault/tests/keys` other than `cfg(unix)`, and in `crates/vault-key/src` no attribute `cfg` or `cfg_attr` at a test, or at a module that holds one, names a system

#### Scenario: A test of the codes that no job runs

- **WHEN** the Rust files under `crates/vault/tests/codes` are read
- **THEN** none holds the attribute `ignore`, alone or in a `cfg_attr`

#### Scenario: The folder of the tests that start `vault`

- **WHEN** the Rust files under `crates/vault/tests` outside `crates/vault/tests/keys` are read
- **THEN** none starts `vault` with `key` and one of the nine acts as its first words and with neither `--vault` nor a word of the help after them, but one that is compiled for Windows alone and those of `crates/vault/tests/codes`

#### Scenario: The programs of the packages

- **WHEN** `cargo metadata --no-deps` is run in the repository
- **THEN** the package `vault-key` has a target of the kind `lib` and none of the kind `bin`, and no package has a target of the kind `bin` with the name `vault-key` or `vault-key-code`

### Requirement: The tests of `vault` run on Linux

The job of `.github/workflows/ci.yml` on `ubuntu-latest` that tests the crate `vault-key` SHALL also run `cargo test --locked -p vault`. That step SHALL fail the job when it fails. It SHALL run the tests of each file of `crates/vault/tests/keys`.

#### Scenario: The step on Linux

- **WHEN** `.github/workflows/ci.yml` is read
- **THEN** the job on `ubuntu-latest` that runs `cargo test --locked -p vault-key` also runs `cargo test --locked -p vault`, in a step that neither continues on an error nor hides the status of its command behind another one

#### Scenario: The files that the step runs

- **WHEN** `.github/workflows/ci.yml`, the targets that `cargo metadata --no-deps` gives for the package `vault`, and the Rust files under `crates/vault/tests/keys` are read
- **THEN** each of these files is the root of a target of the kind `test` or a module that such a root names, each of these targets is tested and requires no feature, and the command of the step names no target and leaves out no test

### Requirement: A test of `vault` puts a program of its own in the place of the helper

The crate `vault` SHALL have a feature `stand-ins`, which is no default one. The helper of a `vault` that is built with it SHALL be the file `vault-key-presence` beside it, on macOS as on Linux. The tests of the crate SHALL be built with it. No `vault` that a script of the folder `scripts` builds SHALL be built with it.

#### Scenario: The helper of a test

- **WHEN** a `vault` that is built with the feature is run on macOS and on Linux as `vault key add records --scheme variable` with a value piped into it, beside a file `vault-key-presence` that answers as the helper does with keys of the test, and with another file of that name first on the `PATH`
- **THEN** each time the add ends with 0, the file beside `vault` was started with `make-asking-keys` and then with `open`, and neither the other file nor `vault` itself was started for an act of the helper

#### Scenario: Where the feature is named

- **WHEN** `crates/vault/Cargo.toml`, the files under `scripts`, `.github/workflows/ci.yml` and `.github/workflows/release.yml` are read
- **THEN** the crate gives its own tests the feature and names it under no default feature, and none of the scripts and none of the workflows names `stand-ins` or `--all-features`

### Requirement: The tests of the acts of the codes stand in a folder of their own for macOS alone

The tests of the acts of `vault part code` SHALL stand in the folder `crates/vault/tests/codes` and be compiled for macOS alone. That folder SHALL hold tests of these acts and no other.

#### Scenario: The folder of the tests of the codes

- **WHEN** the Rust files under `crates/vault/tests`, and the test modules under `crates/vault/src`, such as one in `crates/vault/src/otp`, are read
- **THEN** none outside `crates/vault/tests/codes` starts `vault` on macOS with `part code` and words that one of its acts takes, and the tests of that folder are compiled for macOS alone

#### Scenario: A test of another command in that folder

- **WHEN** the Rust files under `crates/vault/tests/codes` are read
- **THEN** each test that starts `vault key` with one of the nine acts also starts an act of the codes, by `vault otp` or by `vault part code`

### Requirement: The tests of the codes start no program of the system that changes the Mac

No test SHALL start `/usr/bin/sudo`, `/usr/sbin/visudo` or `/usr/bin/dscl`. Each test that starts `vault otp` or `vault part code` on macOS, with words that one of its acts takes, SHALL set `VAULT_OTP_SUDO`, `VAULT_OTP_VISUDO` and `VAULT_OTP_DSCL`, so that `vault` starts none of the three either.

#### Scenario: The programs that a test names

- **WHEN** the Rust files under `crates/vault/tests` are read
- **THEN** none starts `/usr/bin/sudo`, `/usr/sbin/visudo` or `/usr/bin/dscl`

#### Scenario: The programs that `vault` starts in a test

- **WHEN** the Rust files under `crates/vault/tests` are read
- **THEN** each start of `vault` on macOS with `otp` or `part code`, and words that one of its acts takes, is given `VAULT_OTP_SUDO`, `VAULT_OTP_VISUDO` and `VAULT_OTP_DSCL`
