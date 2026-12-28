# Design

## Context

Read from the repository at `f1c0950`:

- The root holds the folders `.cargo`, `.github`, `code-checks`, `docs`, `extension`, `ios`, `scripts`, `spec-units`, `specs`, `test-vectors`, `units`, `vault`, `vault-file`, `vault-key`, `vault-key-presence`, `vault-release` and `vault-update`.
- `Cargo.toml` names the members `vault`, `vault-file`, `vault-key`, `vault-release` and `vault-update`, and leaves `spec-units` out. git tracks 411 files under those five folders.
- `vault-key-presence` holds `main.swift`, which `vault/build.rs` compiles into `vault` for macOS, and `main.ps1` with `main.test.ps1`, the helper that `scripts/install-in-wsl.sh` copies beside `vault` under WSL and that a job of `ci.yml` tests on Windows.
- `test-vectors/account.json` is read by `extension/scripts/file-of-the-examples.ts` and by `ios/VaultCore`.
- `ci.yml`, `release.yml`, `scripts/install.sh` and `scripts/install-in-wsl.sh` build and test a crate by the name of its package. `ci.yml` names the folders of the crates for the check of comments and the folder of the helper for the lint of Swift, the check of comments and the test on Windows. `scripts/install-in-wsl.sh` names `vault-key-presence/main.ps1`.
- A crate reaches a neighbor by a relative path in its `Cargo.toml`, in `vault/build.rs` and in tests that read a script, a fixture or a document of the repository.
- 16 requirements of six specs name a path under one of the six folders.

## Goals / Non-Goals

Goals:

- A reader of the root tells from one rule which kind of thing a folder is, and where a new crate goes.
- A check keeps the rule.

Non-Goals:

- A change of a name of a package, of a program, of an installed file or of what a person types.
- A move inside `extension`, `ios`, `scripts` or `docs`.
- A change of the units under `units/filed`.

## Answers to the questions of the design levels

### Architecture

No boundary and no dependency changes: each crate keeps its package, its manifest and the crates that it depends on. The path by which one crate names another changes with the place of both, and stays `../<name>` between two crates.

## Decisions

### A crate of the workspace is the folder `crates/<the name of its package>`

`Cargo.toml` names the members as `crates/*`.

- Reason: the book of Cargo gives this layout for a workspace of several crates, and a glob takes a new crate without a line of its own.
- Rejected: the crates at the root, as now. The root then mixes crates with the parts for other platforms, and nothing says where a crate goes.
- Rejected: one folder for each kind, such as `platforms/extension` and `platforms/ios`. The two are named by path in the settings of the extension's packages and of Xcode, and their names already say what they are.

### The source of the helper lies in `crates/vault/presence`

`main.swift`, `main.ps1` and `main.test.ps1` move there together.

- Reason: `crates/vault/build.rs` compiles `main.swift` into `vault`, and `vault` starts the script of Windows as the same part. A folder at the root for three files that one crate builds or starts reads as a crate, and is none.
- Rejected: `main.ps1` under `scripts`, beside the script that installs it. The two files then answer the same nine acts from two places.
- The folder is named after the word `presence` of `vault part presence`. The name `vault-key-presence` stays for the file that `scripts/install-in-wsl.sh` installs and for the files of an earlier install that the scripts delete.

### `test-vectors` stays at the root

- Reason: the extension and the app for the iPhone read it, and it belongs to neither.

### The root holds the folders of one list, and a test of the checks reads it

The list: `.cargo`, `.github`, `code-checks`, `crates`, `docs`, `extension`, `ios`, `scripts`, `spec-units`, `specs`, `test-vectors`, `units`. The test reads the folders that git tracks at the root, the folders of `crates/` and the members of `Cargo.toml`.

- Reason: a rule that only a document holds is met again at the next crate. The checks of the repository already read its files in `extension/test/checks`.
- A folder that git ignores, such as `target` or `build`, is not read.

### `ci.yml` looks for comments in `crates` with one command

The lines that named a crate each, and the one for the folder of the helper, become one line with `--root crates`.

- Reason: every tracked file that the earlier lines read lies under `crates` now, and no other file does. A new crate is read without a line of its own.

### The filed units keep their paths

- Reason: a filed unit tells what held on its day.

## What is accepted

- A branch that was started before this unit meets the move when it is brought up to date.
- A message or a document outside the repository that names an old path is not followed.

## Risks / Trade-offs

- A path that a test builds at run time from parts is found by no search of the text. The tests of each crate, of the extension and of the app are run after the move, on macOS, Windows and Linux in `ci.yml`.

## Migration Plan

1. Move the five crates and the helper with `git mv`, and change `Cargo.toml`.
2. Change each path to a neighbor: the manifests, `crates/vault/build.rs`, the tests, `.gitattributes`.
3. Change `ci.yml`, `scripts/install-in-wsl.sh`, the scripts and the checks of the extension, `README.md` and the documents of `docs/`.
4. Write the test of the folders.
5. To go back, revert the commit: nothing that is installed or released changes.

## Scenario review

2 requirements with 3 scenarios were searched, the two that the delta adds. The run returned 6 clauses, 2 clauses shown in part and 3 behaviors. The 15 modified requirements are the text of the main specs with the paths changed, and were not searched.

Ended: 2026-12-28T16:11:33Z

Cut:

- none

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| A symbolic link at the root that leads to a folder, such as `vault` to `crates/vault` | "The root holds the folders of one list" of the proposal | The sentence "git SHALL track no symbolic link at the root" and the scenario "A link at the root" |
| "Each folder of `crates/` SHALL hold a `Cargo.toml`" and "`crates/` SHALL hold no file of its own", for a folder and a file that git does not track | | Both clauses now speak of what git tracks, as the scenario "The folders of `crates/`" reads it |
| A crate that depends by a path on a package outside `crates/`, which Cargo then takes as a member | "A test of the checks fails … at a member of the workspace outside `crates/`" of the proposal | The sentence on a package that a crate names by a path, and the scenario "A package that a crate names by a path" |
| An `exclude` of the root `Cargo.toml` that names a folder of `crates/` | "Each crate of the workspace is the folder `crates/<the name of its package>`" of the proposal | The sentence on `exclude`, and the scenario "A folder that the workspace leaves out" |

Asked:

- none

Dropped:

- none

Not searched: the two sentences and the three scenarios that this review added, and the 15 modified requirements.
