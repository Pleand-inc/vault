# Proposal

## Why

The root of the repository holds 15 folders side by side, and no rule says which kind of thing gets one. Five are crates of the workspace of Cargo (`vault`, `vault-file`, `vault-key`, `vault-release`, `vault-update`). One holds the source of the helper that the crate `vault` builds and starts (`vault-key-presence`). Two are the parts for another platform (`extension`, `ios`). The others are scripts, documents, specs, units, the examples that two platforms share, and two submodules. A reader of the root cannot tell a crate from a platform, and a new crate has no place that is given.

## What Changes

- **The crates lie under `crates/`.** Each crate of the workspace is the folder `crates/<the name of its package>`: `crates/vault`, `crates/vault-file`, `crates/vault-key`, `crates/vault-release` and `crates/vault-update`. `Cargo.toml` at the root names them as `crates/*`.
- **The helper lies in the crate that builds it.** `vault-key-presence/main.swift`, `main.ps1` and `main.test.ps1` become `crates/vault/presence/main.swift`, `main.ps1` and `main.test.ps1`.
- **The root holds the folders of one list.** `crates`, `extension`, `ios`, `scripts`, `docs`, `specs`, `units`, `test-vectors`, the submodules `code-checks` and `spec-units`, and the folders `.cargo` and `.github` that their tools read. A test of the checks fails at another folder, at a folder of `crates/` that is no crate of its name, and at a member of the workspace outside `crates/`.
- **Each text that names a moved path names the new one**: the workflows, the scripts of the install and of a release, the tests, `README.md`, the documents of `docs/`, `.gitattributes` and the specs.

What stays as it is:

- The names of the packages, of the programs and of each file that is installed. A person types what they typed, and a release holds the files that it held.
- `extension`, `ios`, `scripts`, `docs`, `specs`, `units`, `test-vectors`, `code-checks` and `spec-units`, with what they hold.
- The units under `units/filed`, which tell the paths of their day.
- The dependencies of each crate, and `Cargo.lock`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `checks-of-the-extension`: a new requirement on the folders at the root and on the crates under `crates/`; the paths in five requirements.
- `keys-for-commands`, `key-program-under-wsl`, `keys-by-a-code`, `install-of-the-vault`, `approvals-on-a-phone`: the paths that their requirements name.

## Impact

- 411 files of five crates and 3 files of the helper move. Their content does not change, apart from the paths to a neighbor.
- A branch that was started before this unit and changes a file of a crate meets the move when it is brought up to date. git follows a file that was moved and not changed.
- `release.yml` is not changed: it and the shell scripts that it runs name a crate by its package. A script of `extension/scripts` that a release runs is changed where it names the path of a crate.
