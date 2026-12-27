## ADDED Requirements

### Requirement: The tests of the two key programs run on Linux

A job of `.github/workflows/ci.yml` on `ubuntu-latest` SHALL run `cargo test --locked -p vault-key`, and `cargo test --locked -p vault-key-code` with `TMPDIR` set to a folder of the home of the runner that it makes with the mode 700. A step of it that fails SHALL fail the job, and the job SHALL have no condition. No test of those two crates SHALL be compiled for one system alone or marked as ignored.

#### Scenario: The job on Linux

- **WHEN** `.github/workflows/ci.yml` is read
- **THEN** one job runs on `ubuntu-latest`, runs `cargo test --locked -p vault-key`, makes a folder of the home with the mode 700 and runs `cargo test --locked -p vault-key-code` with `TMPDIR` set to that folder only when the folder was made, and no step of it continues on an error or hides the status of its command behind another one, and the job has no `if`

#### Scenario: A test that one system leaves out

- **WHEN** the Rust files under `vault-key/tests` and `vault-key-code/tests` are read
- **THEN** none holds the attribute `ignore`, or an attribute `cfg` or `cfg_attr` other than `cfg(test)`
