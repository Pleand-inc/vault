## RENAMED Requirements

- FROM: `### Requirement: The tests of the two key programs run on Linux`
- TO: `### Requirement: The tests of the keys run on Linux`

## ADDED Requirements

### Requirement: A test of `vault` puts a program of its own in the place of the helper

The crate `vault` SHALL have a feature `stand-ins`, which is no default one. The helper of a `vault` that is built with it SHALL be the file `vault-key-presence` beside it, on macOS as on Linux. The tests of the crate SHALL be built with it. No `vault` that a script of the folder `scripts` builds SHALL be built with it.

#### Scenario: The helper of a test

- **WHEN** a `vault` that is built with the feature is run on macOS and on Linux as `vault key add records --scheme variable` with a value piped into it, beside a file `vault-key-presence` that answers as the helper does with keys of the test, and with another file of that name first on the `PATH`
- **THEN** each time the add ends with 0, the file beside `vault` was started with `make-asking-keys` and then with `open`, and neither the other file nor `vault` itself was started for an act of the helper

#### Scenario: Where the feature is named

- **WHEN** `vault/Cargo.toml`, the files under `scripts`, `.github/workflows/ci.yml` and `.github/workflows/release.yml` are read
- **THEN** the crate gives its own tests the feature and names it under no default feature, and none of the scripts and none of the workflows names `stand-ins` or `--all-features`

### Requirement: The job that makes the files for macOS fails when their `vault` starts a program of a test

The job of `.github/workflows/ci.yml` that runs `scripts/bundle-macos.sh` SHALL fail when the `vault` of a bundle starts a file `vault-key-presence` beside it, or when `vault part presence` of it does not end with 2 and the line that names the five acts of the helper. It SHALL NOT fail for a key that the runner does not make.

#### Scenario: The step

- **WHEN** `.github/workflows/ci.yml` is read
- **THEN** a step of that job, after the one that makes the bundles, puts a program `vault-key-presence` that leaves a mark beside the `vault` of each bundle, runs `vault key add records --scheme variable` with a value piped into it, `vault part asking-device keys` and `vault part presence`, looks for the mark after each, for the status of the third and for its line, and does not continue on an error

#### Scenario: A `vault` that holds the feature

- **WHEN** the commands of that step are run with a `vault` that is built with the feature `stand-ins`, and with one that `scripts/install.sh` prepared with `VAULT_STAGE_ONLY`
- **THEN** they end with a status other than 0 for the first and with 0 for the second

#### Scenario: A runner that makes no key

- **WHEN** the commands of that step are run with a program in the place of `vault` that starts no other program, ends with 1 at `vault key add`, and at `vault part presence` writes the line that names the five acts and ends with 2
- **THEN** they end with 0

## MODIFIED Requirements

### Requirement: The tests of the keys run on Linux

A job of `.github/workflows/ci.yml` on `ubuntu-latest` SHALL run `cargo test --locked -p vault-key`, which is the library of the commands of the keys, and `cargo test --locked -p vault-key-code` with `TMPDIR` set to a folder of the home of the runner that it makes with the mode 700. A step of it that fails SHALL fail the job, and the job SHALL have no condition. The package `vault-key` SHALL have a library and no program. The tests that start `vault` for a command of the keys without `--vault` SHALL stand in the folder `vault/tests/keys`. No test of those two crates SHALL be compiled for one system alone or marked as ignored, and none of that folder SHALL be marked as ignored or compiled for less than macOS and Linux.

#### Scenario: The job on Linux

- **WHEN** `.github/workflows/ci.yml` is read
- **THEN** one job runs on `ubuntu-latest`, runs `cargo test --locked -p vault-key`, makes a folder of the home with the mode 700 and runs `cargo test --locked -p vault-key-code` with `TMPDIR` set to that folder only when the folder was made, and no step of it continues on an error or hides the status of its command behind another one, and the job has no `if`

#### Scenario: A test that one system leaves out

- **WHEN** the Rust files under `vault-key/tests`, `vault-key-code/tests`, `vault/tests/keys`, `vault-key/src` and `vault-key-code/src` are read
- **THEN** none holds the attribute `ignore`, none under the first three holds an attribute `cfg` or `cfg_attr` other than `cfg(test)`, and in `vault/tests/keys` other than `cfg(unix)`, and in the two folders `src` no attribute `cfg` or `cfg_attr` at a test, or at a module that holds one, names a system

#### Scenario: The folder of the tests that start `vault`

- **WHEN** the Rust files under `vault/tests` outside `vault/tests/keys` are read
- **THEN** none starts `vault` with `key` and one of the nine acts as its first words and with neither `--vault` nor a word of the help after them, but one that is compiled for Windows alone

#### Scenario: The programs of the packages

- **WHEN** `cargo metadata --no-deps` is run in the repository
- **THEN** the package `vault-key` has a target of the kind `lib` and none of the kind `bin`, and no package has a target of the kind `bin` with the name `vault-key`

### Requirement: The tests of `vault` run on Linux

The job of `.github/workflows/ci.yml` on `ubuntu-latest` that tests the crates `vault-key` and `vault-key-code` SHALL also run `cargo test --locked -p vault`. That step SHALL fail the job when it fails. It SHALL run the tests of each file of `vault/tests/keys`.

#### Scenario: The step on Linux

- **WHEN** `.github/workflows/ci.yml` is read
- **THEN** the job on `ubuntu-latest` that runs `cargo test --locked -p vault-key` also runs `cargo test --locked -p vault`, in a step that neither continues on an error nor hides the status of its command behind another one

#### Scenario: The files that the step runs

- **WHEN** `.github/workflows/ci.yml`, the targets that `cargo metadata --no-deps` gives for the package `vault`, and the Rust files under `vault/tests/keys` are read
- **THEN** each of these files is the root of a target of the kind `test` or a module that such a root names, each of these targets is tested and requires no feature, and the command of the step names no target and leaves out no test
