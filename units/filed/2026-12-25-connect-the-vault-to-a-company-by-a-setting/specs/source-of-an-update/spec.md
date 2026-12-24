## Purpose

States from where `vault` reads a new version of itself: the default source that a build gives it, the source that a person sets in its place, and what a build without a default source does.

A source is a folder at an `https` address that holds `latest.json` and the files that it names, or the releases of a repository of GitHub, written `github:<owner>/<repository>`. A person sets a source and a token of their own with `vault update-source`, which writes them into the configuration file. A build holds no token.

An install script is `scripts/install.sh` on macOS and `scripts/install.ps1` on Windows. In the scenarios `vault` was built by an install script, which gives it a version, and the configuration file names no source and no token, where a scenario does not say otherwise.

## REMOVED Requirements

### Requirement: The access token of a build goes to its default source alone

## MODIFIED Requirements

### Requirement: The token of a person is typed in a terminal and shown nowhere

`vault update-source --token` SHALL ask for the token in the controlling terminal without showing it, write it into the configuration file, and take it out for an empty input. On macOS the configuration file SHALL have the mode 0600 after it. Without a terminal it SHALL end with 2. No command SHALL print a token.

#### Scenario: A token is set and taken out

- **WHEN** a person runs `vault update-source --token`, types a token, runs `vault update-source`, and then runs the first again with an empty input
- **THEN** the terminal and the outputs never held the token, the second command says `토큰: 있음` with the path of the configuration file, and the third `토큰을 지웠습니다.`

#### Scenario: No terminal

- **WHEN** `vault update-source --token` is run without a controlling terminal with a token on its standard input
- **THEN** it ends with 2, and the configuration file holds no token

#### Scenario: The mode of the file

- **WHEN** on macOS the configuration file has the mode 0644, and a person sets a token with `vault update-source --token`
- **THEN** the file has the mode 0600

#### Scenario: The other commands

- **WHEN** `vault update --check`, `vault update --yes`, `vault update-source` and `vault where` run with a token in the configuration file and another in `VAULT_UPDATE_TOKEN`, and the host gets `update-status` and `update-apply`, while the source answers 403 and while it answers with a new version
- **THEN** no output, no answer and no file but the configuration file holds one of the two tokens

### Requirement: `vault update-source` says which token is used

`vault` SHALL use the token of `VAULT_UPDATE_TOKEN` of its environment, else that of the configuration file, and no other one, and `vault update-source` SHALL say from where the token comes, and that there is none. An install script SHALL give the binary no token.

#### Scenario: No token

- **WHEN** `vault update-source` is run with no token in the configuration file and none in the environment, in a build that was made with `VAULT_UPDATE_ACCESS_TOKEN` as `build:1`
- **THEN** it says `토큰: 없음`, and the program does not hold the text `build:1`

#### Scenario: Each token

- **WHEN** `vault update-source` is run with a token in the configuration file, and then with `VAULT_UPDATE_TOKEN` as well
- **THEN** it says `토큰: 있음`, and `토큰: VAULT_UPDATE_TOKEN 환경변수`

#### Scenario: The token that a request carries

- **WHEN** `vault update --check` is run at a default source that is a folder without a token, then with `file:2` in the configuration file, then with `VAULT_UPDATE_TOKEN` as `environment:3` as well
- **THEN** the first request carries no token, and the others `file:2` and `environment:3`, each one alone

### Requirement: A token of GitHub goes to its API alone

For `github:<owner>/<repository>` a token SHALL go to `api.github.com` alone, also when GitHub sends the download to another host, and a file whose address is not of that API SHALL not be asked for. A token of the form `<identifier>:<secret>`, which is one of a folder, SHALL not be sent to GitHub, and the repository SHALL be read as without a token.

#### Scenario: A token of a folder

- **WHEN** a person set the token `name:secret` while the default source was a folder, the program is replaced by a build whose default source is `github:example/vault`, and `vault update --check` and `vault update --yes` run
- **THEN** no request to GitHub carries a token, and the release is read and installed

#### Scenario: A download that GitHub sends to another host

- **WHEN** the API answers the file with 302 to another host, and `vault` downloads with a token
- **THEN** the requests to the API carry the token, and the one to the other host carries none

#### Scenario: A file at another address

- **WHEN** the API names an address of another host for the file of a release
- **THEN** the download ends with an error, and that host gets no request
