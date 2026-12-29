# checks-of-the-specs

## Purpose

States which version of the tool `spec-units` checks the specs of this repository, which step of `ci.yml` starts it, and that git holds nothing of the tool.

## Requirements

### Requirement: `released-tools.json` names the version of `spec-units`

`released-tools.json` at the root SHALL hold the entry `spec-units`, with the repository `Pleand-inc/spec-units`, a version, and the checksums that the release of that version gives for its archives. The form of the file is the one that `code-checks/scripts/released-tool.ts` reads.

#### Scenario: The entry of the tool

- **WHEN** `released-tools.json` is read
- **THEN** it holds the entry `spec-units` with the repository `Pleand-inc/spec-units`, a version of three numbers and a checksum for each of `darwin-arm64`, `darwin-amd64`, `linux-arm64` and `linux-amd64`

#### Scenario: The checksums of the release

- **WHEN** `node code-checks/scripts/write-a-released-tool.ts spec-units --repository Pleand-inc/spec-units --version <the version of the entry>` is run at the root
- **THEN** it ends with 0, and `released-tools.json` is as it was

### Requirement: git holds nothing of `spec-units`

git SHALL track no path `spec-units` and no path under it, and `.gitmodules` SHALL name no submodule `spec-units`. A folder `spec-units/` at the root, which a checkout kept from the time when the tool was a submodule, SHALL be ignored by git. git SHALL ignore a folder of that name at the root alone.

#### Scenario: No submodule of the tool

- **WHEN** `.gitmodules` is read and `git ls-files spec-units` is run at the root
- **THEN** `.gitmodules` names no `spec-units`, and the command prints nothing

#### Scenario: A folder that a checkout kept

- **WHEN** a checkout holds a folder `spec-units/` at its root with files in it, as git leaves it when a pull takes the submodule out
- **THEN** `git status --short` prints no line for it

#### Scenario: A folder of that name below the root

- **WHEN** a file is written into a new folder `specs/spec-units/`, and `git status --short` is run
- **THEN** it prints a line for that folder

### Requirement: A job of `ci.yml` checks the specs with the program of the named version

The job `vault-key` of `.github/workflows/ci.yml` SHALL run `node code-checks/scripts/run-a-released-tool.ts spec-units check` at the root, after the step that installs the packages of `code-checks`, and SHALL fail when the command ends with a status other than 0. Neither the step, its job nor the workflow SHALL hold what keeps the step from running at the root or a failed step from failing the run: the step no `if`, no `continue-on-error`, no `working-directory` and no `shell`, the job no `if` and no `continue-on-error`, and the job and the workflow no `defaults`. No other step of a workflow of the repository names `spec-units`: none builds the tool or puts it on a runner.

#### Scenario: The step of the job

- **WHEN** the files of `.github/workflows/` are read
- **THEN** one step alone names `spec-units`, it stands in the job `vault-key` of `ci.yml` after the step that installs the packages of `code-checks`, and its `run` is `node code-checks/scripts/run-a-released-tool.ts spec-units check` and nothing else

#### Scenario: What the step may not hold

- **WHEN** that step, its job and the workflow are read
- **THEN** the step holds no `continue-on-error`, no `if`, no `working-directory` and no `shell`, the job holds no `if` and no `continue-on-error`, and neither the job nor the workflow holds `defaults`

#### Scenario: The specs of the branch

- **WHEN** the command of that step is run at the root on the files of the branch
- **THEN** it says how many specs and open units it read, and ends with 0
