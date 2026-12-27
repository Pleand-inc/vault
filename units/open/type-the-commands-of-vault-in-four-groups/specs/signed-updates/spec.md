## RENAMED Requirements

- FROM: `### Requirement: `vault update --check` says whether there is a new version`
- TO: `### Requirement: `vault update check` says whether there is a new version`
- FROM: `### Requirement: `vault update` asks before it installs`
- TO: `### Requirement: `vault update install` asks before it installs`
- FROM: `### Requirement: `vault update` says how the installation ended`
- TO: `### Requirement: `vault update install` says how the installation ended`

## MODIFIED Requirements

### Requirement: `vault update check` says whether there is a new version

`vault update check` SHALL ask the source and print the version of the program, the latest version, whether that is a newer one, the source and the time of the check. It SHALL end with 0, and with 1 and the reason when the check failed. It SHALL ask nothing and install nothing.

#### Scenario: A newer version, the same and an older one

- **WHEN** `vault update check` runs while the source holds `1.1.9`, `1.1.7` and `1.0.45`
- **THEN** it prints `현재 버전: 1.1.7` each time, then `최신 버전: 1.1.9 (업데이트 있음)`, `최신 버전: 1.1.7` and `최신 버전: 1.0.45`, then a line that starts with `출처: ` and holds the source and one that starts with `확인: ` and holds the time of the check, and ends with 0

#### Scenario: Nothing is asked and nothing is installed

- **WHEN** `vault update check` runs from an installed program, in a terminal in which nobody types, while the source holds `1.1.9`
- **THEN** it ends with 0 without a question in the terminal or of the system, the source was asked for `latest.json` alone, and `vault version` prints `1.1.7`

#### Scenario: A check that fails

- **WHEN** the source does not answer
- **THEN** the command prints a line that starts with `오류: `, ends within 10 seconds with 1, and names no new version

### Requirement: A build without a version is not updated

A build with the version `dev` SHALL send no request for an update, say that it is such a build, and end `vault update install` with 1.

#### Scenario: A build of a developer

- **WHEN** `vault update check` and `vault update install` run in a build without a version
- **THEN** each says `개발 빌드(dev)라 자동 업데이트를 하지 않습니다.`, ends with 1, and no request goes out

#### Scenario: The host of a build of a developer

- **WHEN** the host of a build without a version gets `update-status` with `refresh` true, and then `update-apply`
- **THEN** the first answer has `ok` true and that sentence in the `error` of `update`, the second is the error `update` with that sentence, and no request goes out

### Requirement: A signed manifest of another form is refused

`vault` SHALL refuse a `latest.json` of more than 64 KiB, and a proven manifest of another form than the purpose of this spec gives, with a name of a file that holds a path or that the side of the administrator uses for a file of its own, or with a size above 200 MiB. A field that the purpose does not name, and a file for a further platform, SHALL count for nothing.

#### Scenario: A signed manifest of another form

- **WHEN** a manifest that the key signed names the file `../vault`, `latest.json`, `Apply.LOG`, `setup.log`, `osascript.log` or `bundle`, has the `publishedAt` `yesterday`, a file for the platform `macOS`, no asset, a `sha256` in upper case or of 63 digits, the size 0 or 209,715,201, or the version `dev`
- **THEN** each is refused, and nothing is downloaded

#### Scenario: A manifest of a later release

- **WHEN** a manifest that the key signed holds a field `channel`, a further field in each asset, and a file for `windows-arm64` beside those of a release, and `vault update install --yes` runs
- **THEN** it prints `최신 버전: 1.1.9 (업데이트 있음)` and downloads the file of its platform

#### Scenario: A file that is too long

- **WHEN** the source gives a `latest.json` of 65,537 bytes
- **THEN** it is refused, and nothing is downloaded

### Requirement: `vault update install` asks before it installs

`vault update install` SHALL ask `1.1.9 로 업데이트할까요?` with the new version, install after a yes, and end with 130 after another answer. With `--yes` it SHALL not ask. Without a terminal and without `--yes` it SHALL end with 2 and name `vault update install --yes`. When there is no newer version it SHALL say `이미 최신 버전입니다.` and end with 0.

#### Scenario: Each answer

- **WHEN** `vault update install` runs in a terminal with the answer `n`, without a terminal, and with the source at `1.1.7`
- **THEN** the first alone asks `1.1.9 로 업데이트할까요?`, and they end with 130, with 2 after a sentence that names `vault update install --yes`, and with 0 after `이미 최신 버전입니다.`, and nothing was downloaded

#### Scenario: Yes

- **WHEN** a person answers `y`, and in another run gives `--yes` without a terminal
- **THEN** each downloads the file of the platform and starts the side of the administrator

### Requirement: `vault update install` says how the installation ended

On macOS `vault update install` SHALL wait for the side of the administrator for at most 15 minutes, print what that side printed, and end with 0 when it succeeded and with 1 when it failed. When that side has not ended by then, and on Windows as soon as the person agreed, `vault update install` SHALL print `설치를 시작했습니다. 끝나면 vault version 이 1.1.9 를 보여줍니다.` with the new version and end with 0.

#### Scenario: An installation on macOS that fails

- **WHEN** a person on macOS agrees in the question of the system, and the signed bundle holds a link
- **THEN** `vault update install` prints on its standard error a line with `관리자 권한 설치가 실패했습니다: ` and the reason that the side of the administrator printed, and ends with 1

#### Scenario: An installation on macOS that succeeds

- **WHEN** a person on macOS agrees after 5 minutes, and the installation succeeds
- **THEN** `vault update install` prints `vault 1.1.9: 서명과 SHA-256 을 확인했습니다.` and the path of `apply.log`, which that side printed, and ends with 0

#### Scenario: A question that stays unanswered

- **WHEN** a person on macOS leaves the question of the system unanswered for 15 minutes
- **THEN** `vault update install` prints the sentence on the start of the installation and ends with 0, and the question stays

#### Scenario: Windows

- **WHEN** a person on Windows agrees in the question of the system
- **THEN** `vault update install` prints that sentence and ends with 0 while the installer runs

### Requirement: A file that is not the signed one is not kept

`vault` SHALL download the file of its platform into a folder of the user's cache that nobody else reads, compare its size and its SHA-256 with the manifest, and delete the folder when one differs. It SHALL stop at the first byte that is more than the signed size.

#### Scenario: Another file

- **WHEN** the source gives a file with one byte changed, a shorter one and a longer one in the place of the signed one
- **THEN** each time `vault update install --yes` ends with 1 and says that the file differs from the signed manifest or is larger, the folder is gone, and no administrator was asked

#### Scenario: A platform without a file

- **WHEN** the manifest has no file for the platform
- **THEN** the command ends with 1, names the platform, and downloads nothing

#### Scenario: The folder of a download

- **WHEN** `vault update install --yes` downloaded the file on macOS, and the question of the system waits for its answer
- **THEN** the file and `latest.json` lie in a new folder under `~/Library/Caches/vault/update`, the folder has the mode 0700, and each of the two files 0600

#### Scenario: One byte too many

- **WHEN** the source gives the file with one byte more than its signed size, and then holds the connection open without a further byte
- **THEN** `vault update install --yes` ends with 1 at that byte, says that the file is larger than in the signed manifest, and the folder is gone

### Requirement: A download ends after three minutes

`vault` SHALL give up a download that has not ended 3 minutes after it began, and delete its folder. `vault update install` SHALL then end with 1, and the host SHALL answer `update-apply` with the error `update`.

#### Scenario: A source that stops in the middle

- **WHEN** the source sends a part of the file and then nothing, to `vault update install --yes` and to a host that got `update-apply`
- **THEN** after about 3 minutes the command ends with 1 and the host answers `update`, each with the name of the file in its sentence, the folder of each download is gone, and no question of the system appeared

### Requirement: A download clears away the ones before it

At a download `vault` SHALL delete each folder of an earlier download that is older than an hour, and SHALL leave a younger one, from which the side of the administrator may still copy.

#### Scenario: Two folders from before

- **WHEN** `vault update install --yes` downloads while the cache holds the folder of a download from 61 minutes ago and one from 10 minutes ago
- **THEN** the first is gone, and the second is there

### Requirement: The side of the administrator is started from an installed program alone

`vault` SHALL ask the system for an administrator with its own path and the two files, on macOS through `osascript` and on Windows through the question of the User Account Control. It SHALL refuse before the question when its program could be changed by the user: on macOS when the program or its folder is not owned by root or can be written by another user, and on Windows when it does not lie in the folder `vault` of Program Files.

#### Scenario: A program of the user

- **WHEN** `vault update install --yes` runs from a folder of the user
- **THEN** it ends with 1, names the program, and no question of the system appeared

#### Scenario: A program of root that a user can exchange

- **WHEN** on macOS `vault update install --yes` runs from a program of root in a folder that the user owns, from a program of root that its group can write, and from one in a folder of root that each user can write
- **THEN** each ends with 1 and names the program or the folder that is at fault, and no question of the system appeared

#### Scenario: An installed program

- **WHEN** `vault update install --yes` runs from the installed program on macOS and on Windows
- **THEN** on macOS `/usr/bin/osascript` shows its question for an administrator and on Windows the User Account Control its own, and after a yes the installed program runs as an administrator with `update --apply` and the paths of the two downloaded files

### Requirement: A declined question installs nothing

When the person declines the question of the system, `vault update install` SHALL say that the person cancelled, end with 130, and leave the installed files as they are.

#### Scenario: The question is declined

- **WHEN** a person declines the question of the system
- **THEN** `vault update install` says that the person cancelled and ends with 130, and the installed files stay

### Requirement: The extension starts an update

For `update-apply` the host SHALL check, download and start the side of the administrator, and answer with `stage` `launched`. Before this answer it SHALL wait on macOS for the end of that side for at most 3 seconds, and on Windows for the answer of the person to the question of the system, however long it takes. When one of these steps fails, and when the person declines while the host waits, the answer SHALL be the error `update` with the reason. On macOS the question and the side of the administrator SHALL go on when Chrome ends the host, and on Windows the side of the administrator after the person agreed.

#### Scenario: A press in the extension on macOS

- **WHEN** the host on macOS gets `update-apply`, and the question of the system waits for its answer
- **THEN** the answer has `stage` `launched` after about 3 seconds, and the question stays when the host ends

#### Scenario: A press in the extension on Windows

- **WHEN** the host on Windows gets `update-apply`, the person agrees after 10 seconds, and Chrome then ends the host
- **THEN** the answer has `stage` `launched` and comes after the person agreed, and `1.1.9` is installed

#### Scenario: A question that is declined later on Windows

- **WHEN** the host on Windows gets `update-apply`, and the person declines the question of the system after 10 seconds
- **THEN** the one answer is `update` with `사용자가 취소했습니다`, and the installed files stay

#### Scenario: A step that fails

- **WHEN** the host gets `update-apply` while the source does not answer, while it gives a file that differs from the signed one, and in a program that lies in a folder of the user
- **THEN** each answer is `update` with the reason that `vault update install --yes` gives in the same case, and no question appeared

#### Scenario: A question that is declined at once

- **WHEN** the host gets `update-apply`, and the person declines the question of the system within 2 seconds
- **THEN** the answer is `update` with `사용자가 취소했습니다`, and the installed files stay

#### Scenario: Nothing to install

- **WHEN** the host gets `update-apply` while the source holds `1.1.7`
- **THEN** the answer is `update` with `이미 최신 버전입니다 (1.1.7)`, and no question appeared

### Requirement: Another platform installs no update

A build for a platform other than macOS and Windows SHALL check for a new version and refuse to install one.

#### Scenario: Linux

- **WHEN** `vault update check` and `vault update --apply` run on Linux
- **THEN** the first prints the latest version, and the second says that the platform has no automatic update and ends with 1

### Requirement: An installed vault of an earlier release becomes one of this repository

A `vault` of the release `1.0.45`, which was written in Go, SHALL update itself by `vault update install` to a release of this repository when its source holds one that is signed with the key that it knows. The file of the vault, the configuration and the registration of the host SHALL stay, and the extension SHALL go on without a step of the person.

#### Scenario: macOS

- **WHEN** the installed `1.0.45` on macOS, whose person named a file with `vault file use` and set a source and a token, applies a bundle of this repository with the version `1.1.9`
- **THEN** `vault version` prints `1.1.9`, `vault file where` names the file that it named before, `vault list` opens it, the configuration file and the registration of the host have the bytes that they had, and the extension reads the file

#### Scenario: Windows

- **WHEN** the installed `1.0.45` on Windows, with the same settings, applies an installer of this repository with the version `1.1.9`
- **THEN** `vault version`, `vault file where`, `vault list` and the extension give what they give on macOS, the configuration file has the bytes that it had, and the registry names the registration that it named, with the same program and the same origin

### Requirement: A release reads its updates from this repository and holds no value of a company

The workflow of a release SHALL give the builds `VAULT_UPDATE_SOURCE` as `github:` with the repository that it runs in, and no other variable that the builds read but those of the version. It SHALL fail before it signs `latest.json` when a `vault` that it built names no default source or another one, and when `server.json` of an extension that it built holds anything but `null`.

#### Scenario: A build without a source, and one with an address

- **WHEN** the workflow of a release runs once with a build that got no `VAULT_UPDATE_SOURCE`, once with one that got `github:example/another`, and once with one that got `VAULT_SERVER_ADDRESS`
- **THEN** each run fails and names what is missing, what is another or what is too much, no `latest.json` was signed, and the releases are as they were

#### Scenario: The files of a release

- **WHEN** the workflow of a release ran to its end in the repository `example/vault`
- **THEN** `vault update source` of the program in each file of the release prints `업데이트 출처: github:example/vault (기본값)` and `토큰: 없음`, and `server.json` of each extension holds `null`

### Requirement: A release appears as a whole

The workflow SHALL put `latest.json`, the two bundles for macOS, the installer for macOS and the installer for Windows into a draft, prove the files of the draft with the public key that the source holds, and then publish the draft as the latest release, with the version as its tag at the commit that it built. When a step fails, the latest release SHALL stay the one that it was. Before it makes a draft, the workflow SHALL delete a draft of the same version that an earlier run left.

#### Scenario: A release

- **WHEN** the workflow runs to its end for the version `1.1.9`
- **THEN** the latest release has the tag `v1.1.9` at the commit, holds these five files, and `vault update check` of an installed `1.1.7` without a token gives `최신 버전: 1.1.9 (업데이트 있음)`

#### Scenario: A file that cannot be uploaded

- **WHEN** the upload of the installer for Windows fails
- **THEN** the run fails, `vault update check` still names the release before it, and no published release lacks a file

#### Scenario: A second run after one that failed

- **WHEN** a run for the version `1.1.9` failed after it made its draft, and a person starts the workflow again for the same commit
- **THEN** the second run publishes `v1.1.9` with its five files, and no draft is left

#### Scenario: A key that is not that of the source

- **WHEN** the environment holds another private key than the one whose public key the source holds
- **THEN** the run fails before the draft is published
