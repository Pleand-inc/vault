# source-of-an-update

## Purpose

States from where `vault` reads a new version of itself: the default source that a build gives it, the source that a person sets in its place, and what a build without a default source does.

A source is a folder at an `https` address that holds `latest.json` and the files that it names, or the releases of a repository of GitHub, written `github:<owner>/<repository>`. The access token of a build is the text that `VAULT_UPDATE_ACCESS_TOKEN` gives the binary, with which a folder behind Cloudflare Access lets it in. A person sets a source and a token of their own with `vault update-source`, which writes them into the configuration file.

An install script is `scripts/install.sh` on macOS and `scripts/install.ps1` on Windows. In the scenarios `vault` was built by an install script, which gives it a version, and the configuration file names no source and no token, where a scenario does not say otherwise.

## Requirements

### Requirement: The default source of an update is a value of the build

An install script SHALL give the binary the value of `VAULT_UPDATE_SOURCE` of its environment as the default source. `vault` SHALL read its updates from the source of the configuration file, and from the default source when the file names none.

#### Scenario: A build with a default source

- **WHEN** `vault` was built with `VAULT_UPDATE_SOURCE` as the address of a folder of the tests, and a person runs `vault update-source` and then `vault update --check`
- **THEN** the first prints that address with `(기본값)`, and the second reads `latest.json` from that folder

#### Scenario: A source that a person set

- **WHEN** a person sets another folder with `vault update-source <address>` in that build, runs `vault update --check`, and does both again with `vault update-source default`
- **THEN** the first check reads from the folder that the person set and sends nothing to the default source, and the second reads from the default source

#### Scenario: A value that is no source

- **WHEN** `vault` was built with `VAULT_UPDATE_SOURCE=http://updates.example.com/`, and a person runs `vault update --check`
- **THEN** it ends with 1, names the two forms of a source, and sends no request

### Requirement: A build without a default source looks for no update until a person sets a source

While a build has no default source and the configuration file names none, `vault update`, with `--check` and without it, SHALL send no request, give `이 빌드에는 업데이트 출처가 없습니다. 출처를 정하려면: vault update-source <출처>` as its error and end with 1. The host SHALL answer `update-status` with that error and without a new version, and `update-apply` with that error.

#### Scenario: The terminal

- **WHEN** `vault` was built without `VAULT_UPDATE_SOURCE`, and a person runs `vault update --check`, `vault update` and `vault update-source`
- **THEN** the first two give that error, end with 1 and send no request, and the third prints `업데이트 출처: 없음` and ends with 0

#### Scenario: The extension

- **WHEN** the popup and the options page of an extension are opened whose host was built without `VAULT_UPDATE_SOURCE`, and `지금 확인` is pressed on the options page
- **THEN** the popup shows no band of a new version, the options page shows that error and no button that installs, and the host sent no request

#### Scenario: The host

- **WHEN** a host that was built without `VAULT_UPDATE_SOURCE` gets `update-status` with `refresh` true, and then `update-apply`
- **THEN** the first answer has `ok` true, that error in the `error` of `update`, an empty `latest` and `available` false, the second is the error `update` with that sentence, and no request goes out

#### Scenario: A source that is set later

- **WHEN** a person sets a folder with `vault update-source <address>` in that build, and runs `vault update --check`
- **THEN** it reads `latest.json` from that folder

### Requirement: The access token of a build goes to its default source alone

`vault` SHALL send the access token of the build to the folder that is its default source, whether or not `VAULT_UPDATE_SOURCE` ends with `/`, and to no other source. A token that a person set SHALL take its place.

#### Scenario: The default source

- **WHEN** `vault` was built with an access token and with `VAULT_UPDATE_SOURCE` as the address of a folder of the tests, once with `/` at its end and once without it, and `vault update --check` runs
- **THEN** each request to the folder carries the token of the build

#### Scenario: A source and a token that a person set

- **WHEN** a person sets another folder in that build and runs `vault update --check`, and then sets a token and runs it again
- **THEN** the first request carries no token, and the second the token of the person

#### Scenario: A token that a person set for the default source

- **WHEN** a person sets a token in that build and no source, and runs `vault update --check`
- **THEN** each request to the default source carries the token of the person and not that of the build

#### Scenario: A build with a token and no default source

- **WHEN** `vault` was built with an access token and without `VAULT_UPDATE_SOURCE`, a person sets a folder, and `vault update --check` runs
- **THEN** the request to the folder carries no token

### Requirement: `vault update-source` sets, shows and takes away a source

`vault update-source <source>` SHALL write the source into the configuration file and keep the other settings, `vault update-source default` SHALL take it out, and each form SHALL print the source and where it comes from. The address of a folder SHALL be an `https` address without a user, a query and a fragment, and SHALL be kept with `/` at its end. For another text, and for more than one, the command SHALL change nothing and end with 64.

#### Scenario: A folder and a repository

- **WHEN** a person runs `vault update-source https://updates.example.com/vault` and then `vault update-source github:example/vault`
- **THEN** the first prints `업데이트 출처: https://updates.example.com/vault/ (설정 파일 <the path>)`, the second the same with `github:example/vault`, and `vaultFile` of the configuration file stays

#### Scenario: Texts that are no source

- **WHEN** a person runs `vault update-source` with `http://updates.example.com/`, `https://name@updates.example.com/`, `https://updates.example.com/?a=1`, `https://updates.example.com/#a`, `github:example` and `github:../vault`, and with two sources
- **THEN** each ends with 64 after a sentence that names the forms of a source, which for a text that begins with `github:` is the form `github:소유자/저장소` alone, and the configuration file stays

#### Scenario: The default source again

- **WHEN** a person who named a file with `vault use` and set a folder runs `vault update-source default`, in a build with a default source and in one without
- **THEN** the first prints `업데이트 출처: ` with the default source and `(기본값)`, the second `업데이트 출처: 없음`, and the configuration file of each names no source and the same `vaultFile`

### Requirement: `vault update-source` leaves a configuration file that it cannot read

When the configuration file is no JSON, `vault update-source` SHALL change nothing of it, say `설정 파일을 읽을 수 없습니다` with its path, and end with 1.

#### Scenario: A broken configuration file

- **WHEN** the configuration file holds `{"vaultFile": broken`, and a person runs `vault update-source https://updates.example.com/`, `vault update-source default` and `vault update-source`
- **THEN** each says that sentence with the path of the file and ends with 1, and the file has the bytes that it had

### Requirement: One command sets a source and asks for a token

`vault update-source <source> --token` SHALL write the source, and then do what `vault update-source --token` does. The source SHALL stay when no token is set.

#### Scenario: A source with a token

- **WHEN** a person runs `vault update-source https://updates.example.com/vault --token` and types a token
- **THEN** the command asks for the token alone, prints that source and `토큰: 있음`, ends with 0, and the configuration file holds the two

#### Scenario: A source without a terminal

- **WHEN** the same command runs without a controlling terminal
- **THEN** it ends with 2, and the configuration file holds the source and no token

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

- **WHEN** a build with a token, a configuration file with another and `VAULT_UPDATE_TOKEN` with a third one run `vault update --check`, `vault update --yes`, `vault update-source` and `vault where`, and the host gets `update-status` and `update-apply`, while the source answers 403 and while it answers with a new version
- **THEN** no output, no answer and no file but the program and the configuration file holds one of the three tokens

### Requirement: `vault update-source` says which token is used

`vault` SHALL use the token of `VAULT_UPDATE_TOKEN` of its environment, else that of the configuration file, else, at the default source, that of the build, and `vault update-source` SHALL say from where the token comes, and that there is none.

#### Scenario: No token

- **WHEN** `vault update-source` is run in a build without a token, with none in the configuration file and none in the environment
- **THEN** it says `토큰: 없음`

#### Scenario: Each token

- **WHEN** `vault update-source` is run in a build with a token and a default source, then with a token in the configuration file, then with `VAULT_UPDATE_TOKEN` as well
- **THEN** it says `토큰: 이 빌드에 들어 있음 (기본 출처용)`, `토큰: 있음`, and `토큰: VAULT_UPDATE_TOKEN 환경변수`

#### Scenario: The token that a request carries

- **WHEN** `vault update --check` is run at the default source in a build with the token `build:1`, then with `file:2` in the configuration file, then with `VAULT_UPDATE_TOKEN` as `environment:3` as well
- **THEN** the requests carry `build:1`, `file:2` and `environment:3`, each one alone

### Requirement: A folder is read without following it elsewhere

From a folder `vault` SHALL ask for `latest.json` and for the file that it needs at the address of the folder alone, over TLS with the roots that the computer trusts, and SHALL follow no redirect.

#### Scenario: A redirect to another host

- **WHEN** a folder answers `latest.json` with 302 to another host, and `vault update --check` runs with a token
- **THEN** no request goes to the other host, the check ends with 1, and its error names the address and the other one

#### Scenario: A redirect of the file

- **WHEN** a folder gives `latest.json` with a newer version and answers the file with 302 to another host, and `vault update --yes` runs with a token
- **THEN** no request goes to the other host, the command ends with 1, and no administrator was asked

#### Scenario: A certificate that the computer does not trust

- **WHEN** a folder answers with a certificate that no root of the computer signed, and `vault update --check` runs with a token
- **THEN** the check ends with 1, and the folder got no request and no token

#### Scenario: A root that was added to the computer

- **WHEN** a folder answers with a certificate that a root of the tests signed, and an administrator added that root to the ones that the computer trusts
- **THEN** `vault update --check` reads `latest.json` from the folder

### Requirement: The requests of an update go through the proxy of the environment

`vault` SHALL send its requests to a source through the proxy that `HTTPS_PROXY`, or else `https_proxy`, of its environment names, and SHALL send a request to a host that `NO_PROXY`, or else `no_proxy`, names without it. It SHALL take a proxy from no other variable. The proxy SHALL see the host of the source and no token.

#### Scenario: A proxy

- **WHEN** `vault update --check` runs with a token and with `HTTPS_PROXY` as the address of a proxy of the tests, and in another run with `https_proxy`
- **THEN** each time the proxy gets a `CONNECT` with the host and the port of the folder, nothing that it gets holds the token in a readable form, and `latest.json` is read through it

#### Scenario: A host that needs no proxy

- **WHEN** the same runs with `NO_PROXY` as the host of the folder too
- **THEN** the proxy gets no request, and the folder is asked

#### Scenario: Variables for other requests

- **WHEN** `vault update --check` runs with `ALL_PROXY` and `HTTP_PROXY` as the address of the proxy, and without `HTTPS_PROXY` and `https_proxy`
- **THEN** the proxy gets no request, and the folder is asked

### Requirement: A folder gets a token as the headers of Cloudflare Access

To a folder a token of the form `<identifier>:<secret>` SHALL go as the headers `CF-Access-Client-Id` and `CF-Access-Client-Secret`, and a token of another form SHALL not be sent.

#### Scenario: A token of each form

- **WHEN** a folder is asked with the token `name:secret`, and with `name`
- **THEN** the first request has the two headers with `name` and `secret`, and the second neither

### Requirement: The error of a folder says what a person can do

`vault` SHALL tell an access that was refused, which is 401, 403 or a redirect to the sign-in of Cloudflare Access, with the command `vault update-source --token`, a check for bots of Cloudflare, which is the header `cf-mitigated: challenge`, as one that no token mends, and a folder that cannot be reached or does not answer with its host.

#### Scenario: Each answer

- **WHEN** a folder answers `latest.json` with 401, with 403, with 302 to `example.cloudflareaccess.com`, with 403 and `cf-mitigated: challenge`, and with 500, a further one is at a port at which nothing listens, and a last one takes the connection and sends nothing
- **THEN** the first three errors name `vault update-source --token`, the fourth the check for bots and no token, the fifth the address with `HTTP 500`, the sixth its host, and the last its host with `응답이 없습니다 (시간 초과)`

### Requirement: The releases of a repository of GitHub are a source

From `github:<owner>/<repository>` `vault` SHALL read `latest.json` and the file from the latest release over the API of GitHub. A file SHALL come from the release from which `latest.json` came.

#### Scenario: A release

- **WHEN** the latest release of a repository holds `latest.json` with a newer version and the file for the platform, and `vault update --yes` runs
- **THEN** the file that was downloaded is that of the release

#### Scenario: A release that came between the two

- **WHEN** a newer release appears after `latest.json` was read and before the file is asked for
- **THEN** the file is that of the release that was read

### Requirement: A token of GitHub goes to its API alone

For `github:<owner>/<repository>` a token SHALL go to `api.github.com` alone, also when GitHub sends the download to another host, and a file whose address is not of that API SHALL not be asked for.

#### Scenario: A download that GitHub sends to another host

- **WHEN** the API answers the file with 302 to another host, and `vault` downloads with a token
- **THEN** the requests to the API carry the token, and the one to the other host carries none

#### Scenario: A file at another address

- **WHEN** the API names an address of another host for the file of a release
- **THEN** the download ends with an error, and that host gets no request

### Requirement: The error of GitHub says what a person can do

`vault` SHALL tell apart a token that GitHub refuses, a limit of requests with the time at which it ends, in the time zone of the computer, a reading that GitHub refuses while requests are left, a repository that is not found without a token and with one, and a release without `latest.json`.

#### Scenario: Errors of GitHub

- **WHEN** GitHub answers 401, 403 with no request left, 404 without a token, and 404 with one, and a release has no `latest.json`
- **THEN** the errors name the token, the limit with the time at which it ends, a token that a private repository needs, the right of the token to read, and the release without `latest.json`

#### Scenario: The time at which a limit ends

- **WHEN** GitHub answers 403 with no request left and with 06:00 UTC as the end of the limit, on a computer whose time zone is that of Seoul
- **THEN** the error holds `GitHub API 사용 한도를 넘었습니다 (15:00 에 풀림)`

#### Scenario: A refusal while requests are left

- **WHEN** GitHub answers 403 for `github:example/vault` with 12 requests left
- **THEN** the error is `GitHub 이 github:example/vault 읽기를 거부했습니다 (HTTP 403). 토큰의 권한을 확인하세요`
