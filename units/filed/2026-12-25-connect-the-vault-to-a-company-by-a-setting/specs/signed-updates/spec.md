## Purpose

States how `vault` finds a new version of itself, proves that it is one, and installs it with the consent of an administrator, how the tool of a release signs a version, and how this repository releases one.

A source is that of the spec `source-of-an-update`. A version is three numbers of at most 9 digits with dots between them, compared as numbers; a build without one has the version `dev`. The name of a platform is two words of lower-case letters and digits with a hyphen between them. A release holds a file for each of `darwin-arm64`, `darwin-amd64` and `windows-amd64`.

`latest.json` is a JSON object with `manifest` and `signature`, each in base64. The manifest is a JSON object with the `version`, `publishedAt`, a time of RFC 3339, and `assets`, which gives for a platform the `name`, the `sha256` in lower-case hexadecimal and the `size` of its file. The signature is that of Ed25519 over the text `vault-update/v1`, a line feed and the bytes of the manifest. The public key that proves it is a constant of the source of `vault`. A private key is written as the base64 of 64 bytes, its seed and its public key.

The file for macOS is `vault-<version>-darwin-<arm64 or amd64>.tar.gz`, a bundle that holds the program `vault` and the folder `extension`. The file for Windows is the installer `vault-setup-<version>.exe`. The spec `install-of-the-vault` says how the two are made.

An update has two sides. The side of the user finds, downloads and proves a version. The side of the administrator is `vault update --apply <file> <latest.json>`, which the side of the user starts through the question of the system for an administrator; it proves the file again and installs it.

The workflow of a release is `.github/workflows/release.yml` of this repository. It builds a commit of `main`, signs the files with the tool of a release, and publishes them as the latest release of the repository that it runs in, which is the default source of the builds. The key of a release is the private key whose public key the source holds. A scenario on the workflow runs its steps with a repository, a version and a key of the tests in the place of those of this repository, and the builds then prove with the public key of the tests.

The host, a request and an answer are those of the spec `host-of-the-extension`. In the scenarios `vault` has the version `1.1.7`, the source holds a version `1.1.9` that is signed with the key of the tests, and `vault` proves with the public key of the tests, where a scenario does not say otherwise.

## RENAMED Requirements

- FROM: `### Requirement: A release holds the source and the server of its build`
- TO: `### Requirement: A release reads its updates from this repository and holds no value of a company`

## ADDED Requirements

### Requirement: A release starts by hand alone

The workflow of a release SHALL start when a person starts it, and at nothing else.

#### Scenario: What starts the workflow

- **WHEN** a commit is pushed to `main`, a tag is pushed, a pull request is opened from a fork, and then a person starts the workflow
- **THEN** a run of the workflow starts at the last of these alone

### Requirement: A release builds a commit of `main` whose checks succeeded

The workflow of a release SHALL build the newest commit of `main`. It SHALL end with a failure before it builds when it was started from another branch, and when the workflow `ci.yml` has no run for that commit on `main` whose jobs all succeeded.

#### Scenario: Another branch and a commit with a failed check

- **WHEN** a person starts the workflow from a work branch, and starts it from `main` while a check of its newest commit failed, while one still runs, and when none was started for it
- **THEN** each run ends with a failure that names the cause, no file was built, and the releases are as they were

#### Scenario: A commit whose checks succeeded

- **WHEN** a person starts the workflow from `main` after each check of its newest commit succeeded
- **THEN** the files of the release are built from that commit

### Requirement: The key of a release is given to one job of `main` alone

The workflow SHALL give the key of a release to the job that signs alone, from the environment `release` of the repository, which gives its secrets to `main` alone, and within that job to the one step that runs the tool of a release. That job SHALL use no action but those of GitHub itself, under `actions/`, each named by the hash of its commit. No other workflow of the repository SHALL name that environment or the key.

#### Scenario: The jobs that get the key

- **WHEN** each file of `.github/workflows` is read
- **THEN** one job of `release.yml` names the environment `release`, one step of that job names the secret of the key, that step runs the tool of a release and nothing else, and each action of that job starts with `actions/` and ends with the 40 characters of the hash of a commit

#### Scenario: A run of another branch

- **WHEN** a work branch holds a workflow with a job that names the environment `release`, and it is started from that branch
- **THEN** the job does not start, and gets no secret

### Requirement: A release leaves the key nowhere

The workflow SHALL print the key of a release nowhere, and SHALL put it into no file that it keeps.

#### Scenario: The outputs of a release

- **WHEN** a release was made, and its log, its artifacts and its files are read
- **THEN** none holds the key

### Requirement: A release appears as a whole

The workflow SHALL put `latest.json`, the two bundles for macOS, the installer for macOS and the installer for Windows into a draft, prove the files of the draft with the public key that the source holds, and then publish the draft as the latest release, with the version as its tag at the commit that it built. When a step fails, the latest release SHALL stay the one that it was. Before it makes a draft, the workflow SHALL delete a draft of the same version that an earlier run left.

#### Scenario: A release

- **WHEN** the workflow runs to its end for the version `1.1.9`
- **THEN** the latest release has the tag `v1.1.9` at the commit, holds these five files, and `vault update --check` of an installed `1.1.7` without a token gives `최신 버전: 1.1.9 (업데이트 있음)`

#### Scenario: A file that cannot be uploaded

- **WHEN** the upload of the installer for Windows fails
- **THEN** the run fails, `vault update --check` still names the release before it, and no published release lacks a file

#### Scenario: A second run after one that failed

- **WHEN** a run for the version `1.1.9` failed after it made its draft, and a person starts the workflow again for the same commit
- **THEN** the second run publishes `v1.1.9` with its five files, and no draft is left

#### Scenario: A key that is not that of the source

- **WHEN** the environment holds another private key than the one whose public key the source holds
- **THEN** the run fails before the draft is published

## MODIFIED Requirements

### Requirement: A release was applied on Windows before it is written

The workflow of a release SHALL install the installer for Windows that it built, apply a signed update to that installed version while a host holds `vault.exe`, and publish the release after the update succeeded and not before.

#### Scenario: An update that succeeds

- **WHEN** the workflow of a release runs in a repository without a release, and the update on Windows succeeds
- **THEN** the host that held `vault.exe` was ended by the installer, the installed `vault version` prints the version of the release, and the release was published after that

#### Scenario: An update that fails

- **WHEN** the workflow of a release runs in a repository whose latest release is `1.1.9`, and the installer that the update starts ends with a failure
- **THEN** the run fails, and the latest release is `1.1.9` with the files that it had

### Requirement: A release reads its updates from this repository and holds no value of a company

The workflow of a release SHALL give the builds `VAULT_UPDATE_SOURCE` as `github:` with the repository that it runs in, and no other variable that the builds read but those of the version. It SHALL fail before it signs `latest.json` when a `vault` that it built names no default source or another one, and when `server.json` of an extension that it built holds anything but `null`.

#### Scenario: A build without a source, and one with an address

- **WHEN** the workflow of a release runs once with a build that got no `VAULT_UPDATE_SOURCE`, once with one that got `github:example/another`, and once with one that got `VAULT_SERVER_ADDRESS`
- **THEN** each run fails and names what is missing, what is another or what is too much, no `latest.json` was signed, and the releases are as they were

#### Scenario: The files of a release

- **WHEN** the workflow of a release ran to its end in the repository `example/vault`
- **THEN** `vault update-source` of the program in each file of the release prints `업데이트 출처: github:example/vault (기본값)` and `토큰: 없음`, and `server.json` of each extension holds `null`

### Requirement: A release is newer than the one before it

The workflow of a release SHALL count the version of its files from the whole history of the commit that it builds, and SHALL publish nothing when that version is not newer than the one of `latest.json` of the latest release. In a repository without a release it SHALL publish each version that is newer than `1.0.45`, the last one that was built from the earlier source.

#### Scenario: Two releases in a row

- **WHEN** the workflow of a release runs in a repository without a release for a commit with 11 commits before it, and then for the commit after that one
- **THEN** `latest.json` of the latest release names a version that ends with `.12` after the first run and one that ends with `.13` after the second

#### Scenario: The first release

- **WHEN** the workflow of a release has built `1.0.45` in a repository without a release, and in another run `1.1.6`
- **THEN** the first run ends without publishing, and the second publishes `1.1.6`

#### Scenario: A version that is not newer

- **WHEN** the workflow of a release has built `1.1.9`, and the latest release is `1.1.9`, and in another run `1.1.12`
- **THEN** each run ends without publishing, and each file of the latest release has the bytes that it had
