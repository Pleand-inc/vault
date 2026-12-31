# signed-updates

## Purpose

States how `vault` finds a new version of itself, proves that it is one, and installs it with the consent of an administrator, how the tool of a release signs a version, and how this repository releases one.

A source is that of the spec `source-of-an-update`. A version is three numbers of at most 9 digits with dots between them, compared as numbers; a build without one has the version `dev`. The name of a platform is two words of lower-case letters and digits with a hyphen between them. A release holds a file for each of `darwin-arm64`, `darwin-amd64` and `windows-amd64`.

`latest.json` is a JSON object with `manifest` and `signature`, each in base64. The manifest is a JSON object with the `version`, `publishedAt`, a time of RFC 3339, and `assets`, which gives for a platform the `name`, the `sha256` in lower-case hexadecimal and the `size` of its file. The signature is that of Ed25519 over the text `vault-update/v1`, a line feed and the bytes of the manifest. The public key that proves it is a constant of the source of `vault`. A private key is written as the base64 of 64 bytes, its seed and its public key.

The file for macOS is `vault-<version>-darwin-<arm64 or amd64>.tar.gz`, a bundle that holds the program `vault` and the folder `extension`. The file for Windows is the installer `vault-setup-<version>.exe`. The spec `install-of-the-vault` says how the two are made.

An update has two sides. The side of the user finds, downloads and proves a version. The side of the administrator proves the file again and installs it. It is `vault update --apply <file> <latest.json>`, which the side of the user starts through the question of the system for an administrator, or, on a Mac with the rule of `sudo` that the spec `install-of-the-vault` describes, `vault part update`, which `sudo` starts without a question.

The workflow of a release is `.github/workflows/release.yml` of this repository. It builds a commit of `main`, signs the files with the tool of a release, and publishes them as the latest release of the repository that it runs in, which is the default source of the builds. The key of a release is the private key whose public key the source holds. A scenario on the workflow runs its steps with a repository, a version and a key of the tests in the place of those of this repository, and the builds then prove with the public key of the tests.

The host, a request and an answer are those of the spec `host-of-the-extension`. In the scenarios `vault` has the version `1.1.7`, the source holds a version `1.1.9` that is signed with the key of the tests, and `vault` proves with the public key of the tests, where a scenario does not say otherwise.

## Requirements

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

### Requirement: Versions are compared as numbers

A version SHALL be newer than another when its first number that differs is higher. A text that is no version SHALL be newer than none, and none newer than it.

#### Scenario: Pairs of versions

- **WHEN** `1.0.10` is compared with `1.0.9`, `1.1.1` with `1.0.45`, `1.0.45` with `1.1.1`, `1.1.7` with itself, `1.1.9` with `dev`, and `dev` with `1.1.9`
- **THEN** the first two are newer, and the other four are not

### Requirement: A build without a version is not updated

A build with the version `dev` SHALL send no request for an update, say that it is such a build, and end `vault update install` with 1.

#### Scenario: A build of a developer

- **WHEN** `vault update check` and `vault update install` run in a build without a version
- **THEN** each says `개발 빌드(dev)라 자동 업데이트를 하지 않습니다.`, ends with 1, and no request goes out

#### Scenario: The host of a build of a developer

- **WHEN** the host of a build without a version gets `update-status` with `refresh` true, and then `update-apply`
- **THEN** the first answer has `ok` true and that sentence in the `error` of `update`, the second is the error `update` with that sentence, and no request goes out

### Requirement: Only a version with the signature of the key is taken

`vault` SHALL take a version from a `latest.json` whose signature proves its manifest under the public key of the build, and from no other one.

#### Scenario: A manifest that was changed

- **WHEN** one byte of the manifest, or of the signature, was changed, the manifest was signed with another key, or it was signed without the text before it
- **THEN** each check says `latest.json 의 서명이 이 빌드의 공개키와 맞지 않습니다`, and nothing is downloaded

#### Scenario: A release from before

- **WHEN** `latest.json` was made and signed by the tool of a release that was written in Go
- **THEN** `vault` takes the version

### Requirement: A signed manifest of another form is refused

`vault` SHALL refuse a `latest.json` of more than 64 KiB, and a proven manifest of another form than the purpose of this spec gives, with a name of a file that holds a path or that one of the two sides of an update uses for a file of its own, or with a size above 200 MiB. Each file of the manifest SHALL be held to that form, that for a further platform too. A field that the purpose does not name, and a file for a further platform that has the form, SHALL count for nothing.

#### Scenario: A signed manifest of another form

- **WHEN** a manifest that the key signed names the file `../vault`, `latest.json`, `Apply.LOG`, `setup.log`, `osascript.log`, `sudo.log`, `handed-over` or `bundle`, has the `publishedAt` `yesterday`, a file for the platform `macOS`, no asset, a `sha256` in upper case or of 63 digits, the size 0 or 209,715,201, the version `dev`, `1.1`, `1.1.9.1` or `1.1.1000000000`, or lacks the `version`, the `publishedAt`, or the `name`, the `sha256` or the `size` of a file
- **THEN** each is refused, and nothing is downloaded

#### Scenario: A signed text that is no manifest

- **WHEN** the text that the key signed is `no json`, or `[]`
- **THEN** each is refused, and nothing is downloaded

#### Scenario: A faulty file for a further platform

- **WHEN** a manifest that the key signed holds a right file for the platform of the computer, and one of 209,715,201 bytes for `windows-arm64`
- **THEN** it is refused, and nothing is downloaded

#### Scenario: A manifest of a later release

- **WHEN** a manifest that the key signed holds a field `channel`, a further field in each asset, and a file for `windows-arm64` beside those of a release, `latest.json` holds a field `keyId`, and `vault update install --yes` runs
- **THEN** it prints `최신 버전: 1.1.9 (업데이트 있음)` and downloads the file of its platform

#### Scenario: A file that is too long

- **WHEN** the source gives a `latest.json` of 65,537 bytes
- **THEN** it is refused, and nothing is downloaded

### Requirement: The host answers with the last check

For `update-status` the host SHALL give as `update` the `current` and the `latest` version, whether one is `available`, `checkedAt`, `source` and `error`, and `ok` true also when the check failed. It SHALL ask the source again when the last check succeeded 6 hours ago or longer, when it failed a minute ago or longer, when its time lies in the future, when it was for another source or another version of the program, and when the request has `refresh` true.

#### Scenario: Two requests

- **WHEN** the host gets `update-status` twice within an hour, and then with `refresh` true
- **THEN** the source was asked by the first and by the third, and each answer has `ok` true and an `update` with `current` `1.1.7`, `latest` `1.1.9`, `available` true, the source as `source`, an empty `error`, and as `checkedAt` the time of the first request in the first two and of the third in the last

#### Scenario: A failure is forgotten sooner

- **WHEN** the source did not answer the first request, and the host gets `update-status` 30 seconds and 61 seconds later
- **THEN** the second answer has `ok` true and the `error` of the first without a request to the source, and the third asks the source

#### Scenario: A check of six hours ago

- **WHEN** the host gets `update-status` 5 hours and 59 minutes, and then 6 hours, after a check that succeeded
- **THEN** the source is asked for the second alone

#### Scenario: Another source and another version of the program

- **WHEN** a person sets another source after a check, and the host gets `update-status`, and in another run the program became `1.1.8` after a check
- **THEN** each time the source is asked, and the answer holds nothing of the check before

#### Scenario: A clock that was set back

- **WHEN** the host checked with success at 12:00, the clock of the computer is set back to 10:00, and the host gets `update-status`
- **THEN** the source is asked

### Requirement: A check that fails keeps the version that was found before

When a check fails, `vault` SHALL give as the latest version the one that the last check of the same source found, and SHALL not say that it is available.

#### Scenario: A failure after a success

- **WHEN** a check found `1.1.9`, the source stops answering, and the host gets `update-status` with `refresh` true
- **THEN** the answer has `latest` `1.1.9`, `available` false and an `error` that is not empty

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

`vault` SHALL ask the system for an administrator with its own path and the two files, on macOS through `osascript` where no rule of `sudo` let the update start before, and on Windows through the question of the User Account Control. Its own path is that of its file, with each link that it was started by followed. It SHALL refuse before the question, and before it starts `sudo`, when its program could be changed by the user: on macOS when the program, its folder or the folder that holds this one is not owned by root or can be written by another user, and on Windows when it does not lie in the folder `vault` of Program Files. On macOS the refusal SHALL say to install `vault` again, and name the installer and `scripts/install.sh`.

#### Scenario: A program of the user

- **WHEN** `vault update install --yes` runs from a folder of the user
- **THEN** it ends with 1, names the program, and no question of the system appeared

#### Scenario: A program of root that a user can exchange

- **WHEN** on macOS `vault update install --yes` runs from a program of root in a folder that the user owns, from a program of root that its group can write, from one in a folder of root that each user can write, from one in a folder of root that lies in a folder that the user owns or that its group can write, and from a program of the user in a folder of root
- **THEN** each ends with 1 and names the program or the folder that is at fault, says to install `vault` again with the installer or `scripts/install.sh`, `sudo` was not started, and no question of the system appeared

#### Scenario: An installed program

- **WHEN** `vault update install --yes` runs from the installed program on Windows, and on a Mac without a rule for the update
- **THEN** on macOS `/usr/bin/osascript` shows its question for an administrator and on Windows the User Account Control its own, and after a yes the installed program runs as an administrator with `update --apply` and the paths of the two downloaded files

#### Scenario: A link in a folder of the user

- **WHEN** on macOS `vault update install --yes` runs by a link in a folder that the user owns, which leads to a second link there and by it to the installed program in a folder of root
- **THEN** `sudo` and, where no rule lets the update start, the question of the system get the installed program and neither link, and the new version is installed, after a yes where the system asked

### Requirement: A path reaches the side of the administrator as it is

Each of the two paths SHALL arrive at the side of the administrator as one argument, whatever characters it holds.

#### Scenario: A path with characters of a shell

- **WHEN** the command for the administrator is made for files in a folder that is named `it's a "test" $HOME \ 금고`, and is read by the shell of macOS, and, for a folder with spaces, quotes and a `\` at its end, by the rules of Windows
- **THEN** each reads `update`, `--apply` and the two paths as they were

### Requirement: A declined question installs nothing

When the person declines the question of the system, `vault update install` SHALL say that the person cancelled, end with 130, and leave the installed files as they are.

#### Scenario: The question is declined

- **WHEN** a person declines the question of the system
- **THEN** `vault update install` says that the person cancelled and ends with 130, and the installed files stay

### Requirement: The extension starts an update

For `update-apply` the host SHALL check, download and start the side of the administrator, and answer with `stage` `launched`. Before this answer it SHALL wait on macOS for the end of that side for at most 3 seconds after it started `sudo`, and for at most 3 seconds more after the question of the system where that comes, and on Windows for the answer of the person to the question of the system, however long it takes. When one of these steps fails, and when the person declines while the host waits, the answer SHALL be the error `update` with the reason. On macOS the question and the side of the administrator SHALL go on when Chrome ends the host, and on Windows the side of the administrator after the person agreed.

#### Scenario: A press in the extension on macOS

- **WHEN** the host on macOS gets `update-apply`, and the question of the system waits for its answer
- **THEN** the answer has `stage` `launched` after about 3 seconds, the question stays when the host ends, and after a yes `1.1.9` is installed

#### Scenario: A press on a Mac with the rule

- **WHEN** the host on a Mac with the rule for the update gets `update-apply`, and `vault part update` ends within 3 seconds, in another run goes on for 5 seconds while Chrome ends the host after the answer, and in a third fails within 3 seconds
- **THEN** no question of the system appeared, the first two answers have `stage` `launched`, the second of them about 3 seconds after `sudo` was started, `1.1.9` is installed after both, and the third answer is `update` with the reason that `vault part update` gave

#### Scenario: A press while `sudo` does not answer

- **WHEN** the host on macOS gets `update-apply`, `sudo` neither ends nor starts `vault part update`, and Chrome ends the host after the answer
- **THEN** the question of the system appeared about 3 seconds after `sudo` was started, the answer has `stage` `launched` and comes about 3 seconds after the question, and after a yes `1.1.9` is installed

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

### Requirement: The side of the administrator proves the files again

`vault update --apply` SHALL copy the two files into a new folder that only an administrator writes, prove the copies as the side of the user did, and install from the copies alone. It SHALL refuse a version that is older than the installed one. It SHALL write what it did into `apply.log` of that folder. Without the rights of an administrator it SHALL install into no place of the system, and with another count of files than two it SHALL end with 64.

#### Scenario: Files that were exchanged

- **WHEN** the downloaded file, or `latest.json`, is exchanged for one that another key signed, after the side of the user proved it
- **THEN** the command ends with 1, the installed files stay, and `apply.log` holds the reason

#### Scenario: Files that are exchanged after they were copied

- **WHEN** the two downloaded files are exchanged for others as soon as `apply.log` says that the signature and the SHA-256 were confirmed
- **THEN** the installed files are those of the signed `1.1.9`

#### Scenario: The folder of the copies

- **WHEN** an administrator applies `1.1.9` on macOS and on Windows
- **THEN** the copies lie on macOS in a new folder under `/private/tmp` that root owns, with the mode 0700, and on Windows in a new one under `C:\Program Files\vault\update` in which a user without the rights of an administrator can make no file

#### Scenario: The record of an installation

- **WHEN** an administrator applies `1.1.9` on macOS
- **THEN** `apply.log` holds a line with `서명과 SHA-256 을 확인했습니다: 1.1.9` and the name of the file, then one for each file that was installed and each that was deleted, and `끝` in the last line

#### Scenario: An older version

- **WHEN** the two files are a signed version `1.0.45`
- **THEN** the command says that it does not install a version older than `1.1.7`, ends with 1, and the installed files stay

#### Scenario: The same version, and a build without one

- **WHEN** the two files are the signed version `1.1.7`, and a build with the version `dev` gets those of `1.1.9`
- **THEN** each is installed

#### Scenario: No administrator

- **WHEN** a user runs `vault update --apply` with two good files and without the rights of an administrator
- **THEN** it says so and ends with 1, and the installed files stay

#### Scenario: Another count of files

- **WHEN** `vault update --apply` runs with one file and with three
- **THEN** each says how the command is used and ends with 64

### Requirement: An update on macOS replaces the program and the extension

On macOS the side of the administrator SHALL put `vault` of the bundle into `/Library/Application Support/vault/bin` and its `extension` into `/Library/Application Support/vault/extension`, owned by root and written by nobody else, each file in one step, and delete the files that the bundle does not hold. It SHALL write `manifest.json` of the extension last, because the loaded extension reads from it that a new version is there. It SHALL give the folder `/Library/Application Support/vault` itself to root too. That folder, the folder of the program, the program and each folder of the extension SHALL have the mode 0755 and each file of the extension 0644, so that Chrome can read them. A link in the place of the folder of the program, of the program, of a folder of the extension or of one of its files SHALL give way to the folder or the file. No link and no other place SHALL be written, but for what the step that finishes the install writes.

#### Scenario: An installed version

- **WHEN** the bundle of `1.1.9` is applied over an installed `1.1.7` whose extension holds a file and a folder that the bundle does not, and a file where the bundle has a folder
- **THEN** `/Library/Application Support/vault/bin/vault version` prints `1.1.9`, the folder of the extension holds the files of the bundle and no other one, and `manifest.json` was the last to be written

#### Scenario: A program that runs

- **WHEN** the bundle is applied while Chrome holds a host that was started from the installed program
- **THEN** that host goes on, and the next one is `1.1.9`

#### Scenario: The owner and the modes

- **WHEN** an administrator applies a bundle whose files have the mode 0600 and another owner than root, where the folder `bin` is not there yet and `/Library/Application Support/vault` belongs to a user and has the mode 0777
- **THEN** root owns that folder, the folder `bin`, `vault`, the folder of the extension and all that it holds, `vault` and each folder have the mode 0755 and each file of the extension 0644, and a user who is no administrator reads `manifest.json`

#### Scenario: A file that is read while it is replaced

- **WHEN** a program reads the installed `vault` and the files of the installed extension again and again while the bundle is applied
- **THEN** each reading gives a whole file of the old version or a whole one of the new

#### Scenario: Links in the installed extension

- **WHEN** the installed extension holds a link in the place of a file and one in the place of a folder of the bundle, and both lead to a folder elsewhere
- **THEN** after the update the two are a file and a folder with the content of the bundle, and the folder elsewhere is as it was

#### Scenario: A link in the place of the program

- **WHEN** a link to a file `vault` of a folder elsewhere stands in the place of the program, and in another run a link to that folder in the place of the folder `bin`
- **THEN** each time after the update `/Library/Application Support/vault/bin` is a folder that holds the `vault` of the bundle as a file, and the folder elsewhere and its file are as they were

#### Scenario: Folders of the environment

- **WHEN** an administrator applies the bundle with `VAULT_BIN_DIR` and `VAULT_EXT_DIR` set to two other folders
- **THEN** the two places of the system hold `1.1.9`, and the other folders hold nothing new

### Requirement: A bundle holds the program and the extension alone

The side of the administrator SHALL refuse a bundle that is no gzip, that holds a path that is absolute, that has `..` or a `\`, that lies outside of `vault` and `extension/`, a link, a file twice, more than 5,000 files or more than 400 MiB, and one without `vault` or without `extension/manifest.json`. It SHALL install nothing of it.

#### Scenario: Each fault

- **WHEN** a signed bundle has one of these faults
- **THEN** the command names it and ends with 1, no file is written outside of its folder, and the installed files stay

#### Scenario: A bundle of `tar` of macOS

- **WHEN** the bundle that `scripts/bundle-macos.sh` made is applied
- **THEN** it is installed

### Requirement: An update on Windows runs the installer

On Windows the side of the administrator SHALL start the proven installer without questions, with its log `setup.log` in the folder of the copies, and end without waiting for it. The installer SHALL end each `vault.exe` that Chrome holds and put the new files in the place of the old. It SHALL be told to close by force a program that holds one of its files, and not to restart the computer.

#### Scenario: A host that holds the program

- **WHEN** `vault update --apply` runs on Windows as an administrator while a host holds `vault.exe`
- **THEN** the host ends, `vault version` prints the new version within 3 minutes, and `setup.log` in the folder of the copies says that the installation succeeded

#### Scenario: The command line of the installer

- **WHEN** the side of the administrator starts the installer from a folder with a space in its path
- **THEN** the command line of the installer holds `/SILENT`, `/SUPPRESSMSGBOXES`, `/NORESTART`, `/FORCECLOSEAPPLICATIONS` and `/LOG="<the folder of the copies>\setup.log"`

#### Scenario: The command ends first

- **WHEN** `vault update --apply` runs on Windows as an administrator with a signed installer of the tests that runs for 30 seconds
- **THEN** the command ends with 0 while that installer runs, and the installer goes on to its end

### Requirement: An update on Windows clears away the folders of the updates before it

On Windows the side of the administrator SHALL delete the folders of earlier updates in `C:\Program Files\vault\update` before it copies its files there. It SHALL leave what it cannot delete and go on.

#### Scenario: A second update

- **WHEN** an administrator applies `1.1.9` on a computer that was updated to `1.1.7` before
- **THEN** `C:\Program Files\vault\update` holds one folder, that of `1.1.9`

#### Scenario: An earlier folder that is held

- **WHEN** an administrator applies `1.1.9` while a program holds the `setup.log` of an earlier update open
- **THEN** `1.1.9` is installed, and that `setup.log` stays

### Requirement: Another platform installs no update

A build for a platform other than macOS and Windows SHALL check for a new version and refuse to install one.

#### Scenario: Linux

- **WHEN** `vault update check` and `vault update --apply` run on Linux
- **THEN** the first prints the latest version, and the second says that the platform has no automatic update and ends with 1

### Requirement: An installed vault of an earlier release becomes one of this repository

A `vault` of the release `1.0.45`, which was written in Go, SHALL update itself by `vault update install` to a release of this repository when its source holds one that is signed with the key that it knows. The file of the vault, the configuration and the registration of the host SHALL stay, and the extension SHALL go on without a step of the person.

#### Scenario: macOS

- **WHEN** the installed `1.0.45` on macOS, whose person named a file with `vault file use` and set a source and a token, applies a bundle of this repository with the version `1.1.9`
- **THEN** `vault version` prints `1.1.9`, `vault file where` names the file that it named before, `vault login list` opens it, the configuration file and the registration of the host have the bytes that they had, and the extension reads the file

#### Scenario: Windows

- **WHEN** the installed `1.0.45` on Windows, with the same settings, applies an installer of this repository with the version `1.1.9`
- **THEN** `vault version`, `vault file where`, `vault login list` and the extension give what they give on macOS, the configuration file has the bytes that it had, and the registry names the registration that it named, with the same program and the same origin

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
- **THEN** `vault update source` of the program in each file of the release prints `업데이트 출처: github:example/vault (기본값)` and `토큰: 없음`, and `server.json` of each extension holds `null`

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

### Requirement: The tool of a release makes a key pair

`release keygen --out <file>` SHALL write a new private key into a file that is not there yet, and print the public key on the standard output. The file SHALL have the mode 0600 on macOS and on Linux, and on Windows the rights that its folder gives to a new file. The tool SHALL print the private key nowhere and write over no file.

#### Scenario: A key pair

- **WHEN** `release keygen --out key` is run twice in one folder
- **THEN** the first prints a public key that proves what the private key of the file signs, the file has the mode 0600 on macOS, the second ends with 1 and leaves the file as it is, and neither the standard output nor the standard error of the two holds the private key

#### Scenario: A key pair on Windows

- **WHEN** `release keygen --out key` is run on Windows in a folder that its user alone can read
- **THEN** its user alone can read the file

### Requirement: The tool of a release signs a manifest

`release manifest --version <version> --asset <platform>=<file> …` SHALL print a `latest.json` with the name, the size and the SHA-256 of each file, signed with the private key of `--key-file`, and with that of `VAULT_UPDATE_SIGNING_KEY` when no `--key-file` is given. It SHALL print nothing and end with 1 without a key, with a private key whose two halves do not belong together, with a file that is not there, with a platform twice, and for a manifest of another form. A private key that the tool written in Go made SHALL be read.

#### Scenario: Three files

- **WHEN** the tool signs files for three platforms with a key of the environment, and with the same key in a file
- **THEN** each `latest.json` is proven by the public key of that key and gives for each platform the name of its file without the folder, its count of bytes and the SHA-256 that `shasum -a 256` prints of it

#### Scenario: Two keys

- **WHEN** the tool signs a file with one key in `--key-file` and another one in `VAULT_UPDATE_SIGNING_KEY`
- **THEN** the public key of the first proves the `latest.json`, and that of the second does not

#### Scenario: A key from before

- **WHEN** the tool signs a file with a private key that the tool written in Go made
- **THEN** the public key that the Go tool printed proves the `latest.json`

#### Scenario: Each fault

- **WHEN** the tool is run without a key, with half a key, with the seed of one key and the public key of another, with a platform twice, with the version `v1.1.9` and with a file that is not there
- **THEN** each ends with 1, prints nothing on the standard output, and no key in its message

### Requirement: The tool of a release proves a manifest

`release verify [--pubkey <key>] <latest.json>` SHALL print the manifest and end with 0 when the signature is that of the given key, or of the key of the source when none is given, and the manifest has the form that the purpose of this spec gives. Otherwise it SHALL print nothing on the standard output and end with 1. An empty `--pubkey` SHALL end with 1 and not count as none.

#### Scenario: Each key

- **WHEN** a `latest.json` is proven with its own key, with another one, and with `--pubkey ""`
- **THEN** the first prints the manifest and ends with 0, and the other two end with 1

#### Scenario: The key of the source

- **WHEN** `release verify` runs without `--pubkey` on a `latest.json` that the private key of the constant in the source signed, and on one that another key signed
- **THEN** the first prints the manifest and ends with 0, and the second ends with 1

#### Scenario: A signed manifest of another form

- **WHEN** a manifest with the version `dev` is signed with a key, and `release verify` runs with the public key of that key
- **THEN** it names the version on the standard error, prints nothing on the standard output, and ends with 1

#### Scenario: A command that is none

- **WHEN** `release` and `release publish` are run
- **THEN** each prints the three commands on the standard error and ends with 64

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

### Requirement: An update on macOS has the new `vault` finish the install

On macOS the side of the administrator SHALL start `vault part install` of the new `vault`, which the spec `install-of-the-vault` describes, after it put `vault` in place and before it writes a file of the extension. It SHALL give this step none of the variables of its own environment. It SHALL tell each line that this step writes on its standard output as one of its own steps, in the record and on its output. When the step cannot be started or ends with another status than 0, the update SHALL end with 1 with what the step wrote on its standard error, and leave the extension as it was. Its message SHALL then say to install `vault` again with the installer or with `scripts/install.sh`, because the new `vault` is in its place and a second update finds no newer version. With the folders of the environment, which a user who is no administrator names, it SHALL start no such step.

#### Scenario: The step of the new program

- **WHEN** an administrator applies the bundle, and `vault part install` of the new `vault` writes two lines and ends with 0
- **THEN** the step was started once, after the new `vault` was in its place and before a file of the extension was written, and the record and the output of the update hold the two lines in their order between the step of the program and those of the extension

#### Scenario: A step that fails

- **WHEN** an administrator applies the bundle, and `vault part install` of the new `vault` writes a line on its standard error and ends with 1, and in another run the new `vault` is no program that the Mac can start
- **THEN** each time the update ends with 1, its message holds that line or names the program that was not started, says to install `vault` again with the installer or `scripts/install.sh`, and the extension has the files that it had

#### Scenario: A user who is no administrator

- **WHEN** a user applies the bundle into folders of the environment
- **THEN** the folders hold `1.1.9`, and `vault part install` was not started

#### Scenario: The environment of the step

- **WHEN** an administrator applies the bundle with `HOME`, `SUDO_USER`, `VAULT_BIN_DIR` and a variable `OF_THE_UPDATE` set and a `PATH` of their own, and `vault part install` of the new `vault` writes each variable that it got
- **THEN** none of the four is among them, and no `PATH` holds a folder of that one

### Requirement: An update on macOS starts through a rule of `sudo` before the system is asked

On macOS, after the download was proved, `vault` SHALL start `/usr/bin/sudo` with `-n`, its own path and the words `part update`, and give it the two files as `vault part update` takes them. `vault` SHALL ask the system for an administrator as it does without `sudo`, whatever `sudo` wrote, where `sudo` cannot be started, where it ended before `vault part update` said that it began, and where `vault part update` did not say so within 10 seconds, or in the host within the 3 seconds that it waits. Where `vault part update` said in this time that it began, `vault` SHALL ask the system for nothing, and the end of `vault part update` is that of the installation. The process SHALL go on when the terminal is interrupted and when Chrome ends the host. `vault update install` SHALL print `관리자 확인 창이 뜨면 허용하세요.` right before it asks the system, on Windows too, and not where it does not ask.

#### Scenario: A Mac with the rule

- **WHEN** a person runs `vault update install --yes` on a Mac with the rule that `vault part install` writes, and the first folder of the `PATH` holds another program `sudo`
- **THEN** `/usr/bin/sudo` got `-n`, the path of the installed `vault`, `part` and `update` and no other word, the other `sudo` was not started, no question of the system appeared, the output holds `vault 1.1.9: 서명과 SHA-256 을 확인했습니다.` and the path of `apply.log`, and neither `관리자 확인 창` nor the line by which `vault part update` says that it began, it ends with 0, and `1.1.9` is installed

#### Scenario: A Mac without the rule

- **WHEN** a person runs `vault update install --yes` where `sudo` writes `sudo: a password is required` and ends with 1, in another run where it writes that the user is not in its file, and in a third where the program `sudo` cannot be started
- **THEN** each time the output holds `관리자 확인 창이 뜨면 허용하세요.` at the moment when the question of the system appears and nothing that `sudo` wrote, the question appears once, and after a yes `1.1.9` is installed

#### Scenario: A `sudo` that does not answer

- **WHEN** a person runs `vault update install --yes`, and `sudo` neither ends nor starts `vault part update`
- **THEN** the question of the system appears after about 10 seconds, and after a yes `1.1.9` is installed and `vault update install` ends with 0

#### Scenario: A download that is not the signed one

- **WHEN** a person runs `vault update install --yes` on a Mac with the rule, and the source gives a file that differs from the signed one
- **THEN** it ends with 1 with the reason, and neither `sudo` nor the question of the system was started

#### Scenario: An installation that fails after it began

- **WHEN** `vault part update` was let in and says that the bundle holds a link
- **THEN** `vault update install` ends with 1 with `관리자 권한 설치가 실패했습니다: ` and that reason, and no question of the system appeared

#### Scenario: An installation that takes longer than the wait

- **WHEN** `vault part update` began and has not ended after 15 minutes
- **THEN** `vault update install` prints the sentence on the start of the installation and ends with 0, no question of the system appeared, and `vault part update` goes on

#### Scenario: A terminal that is interrupted

- **WHEN** a person presses Ctrl-C in the terminal while `vault part update` replaces files
- **THEN** `vault update install` ends, and `1.1.9` is installed

### Requirement: `vault part update` takes the two files from its standard input

`vault part update` SHALL read `latest.json` and the file from its standard input: a line with the count of the bytes of `latest.json` in decimal digits, these bytes, and then the file up to the end. It SHALL first write the line `관리자 권한으로 설치를 시작했습니다.` on its standard output, before it reads. It SHALL then do with the two what `vault update --apply` does with those that it reads by their paths, and end as that does. It SHALL read a count of at most five digits, nothing of the file before the signature of `latest.json` held, and of the file at most one byte more than the signed size, and SHALL leave no copy of a file that is not the signed one. It SHALL take no path and no other word, and SHALL open no file and no folder that its user names. Without the rights of an administrator it SHALL install into no place of the system. With a word after `update` it SHALL end with 2.

#### Scenario: The two files

- **WHEN** `vault part update` runs as an administrator, gets nothing on its standard input until it wrote its first line, and then gets the signed `1.1.9`
- **THEN** that line is `관리자 권한으로 설치를 시작했습니다.`, it ends with 0, `1.1.9` is installed, the copies of the two files lie in the new folder of the administrator, and `apply.log` names `part update` in its first line

#### Scenario: Files that are not the signed ones

- **WHEN** `vault part update` gets a file that differs in one byte from the signed one, a `latest.json` that another key signed, a signed version `1.0.45`, a file that ends one byte early, and one with a byte more
- **THEN** each time it ends with 1 with the reason, `apply.log` holds the reason, the folder of the administrator holds no copy of the file, and the installed files stay

#### Scenario: An input that does not end

- **WHEN** the standard input of `vault part update` stays open and gives a line of digits without an end, in another run a `latest.json` that another key signed, and in a third the signed `latest.json` and a file that goes on after the signed size
- **THEN** each time it ends with 1 without the end of the input, and the installed files stay

#### Scenario: Folders of the environment

- **WHEN** an administrator starts `vault part update` with `VAULT_BIN_DIR`, `VAULT_EXT_DIR` and `TMPDIR` set to folders of a user, and it gets the signed `1.1.9`
- **THEN** `1.1.9` is installed in the places of the system, and the three folders are empty

#### Scenario: A standard input of another form

- **WHEN** the standard input is empty, begins with a line that is no count, with the count 65537, or with a count that is larger than what follows
- **THEN** each time `vault part update` ends with 1 and says that it did not get the files of an update, and the installed files stay

#### Scenario: No administrator

- **WHEN** a user starts `vault part update` with the two good files and without the rights of an administrator
- **THEN** it says so and ends with 1, and the installed files stay

#### Scenario: A word after it

- **WHEN** `vault part update now` and `vault part update /tmp/latest.json /tmp/vault.tar.gz` are run
- **THEN** each writes one line on the standard error, ends with 2, and reads nothing

### Requirement: An update on macOS puts no older version in the place of a newer one

On macOS an update that an administrator applies SHALL ask the installed program for its version right before it replaces the first file, and refuse a version that is older than that one, also when the program that applies the update is itself older. It SHALL ask no program that a user who is no administrator could have put there: one is asked only where it and its folder are no links, belong to root, and can be written by no other user. Where it can ask none, or gets no version within 10 seconds, it SHALL go on. It SHALL not look for an installer or a `scripts/install.sh` that a person runs at the same moment.

#### Scenario: An update that waited while a newer one was installed

- **WHEN** a `vault part update` of the installed `1.1.7` waits for its standard input, `1.1.11` is installed meanwhile, and the first then gets the signed `1.1.9`
- **THEN** it ends with 1 and says that it does not install a version older than `1.1.11`, and the installed files are those of `1.1.11`

#### Scenario: The version that is installed

- **WHEN** a `vault part update` of the installed `1.1.7` waits for its standard input, `1.1.9` is installed meanwhile, and the first then gets the signed `1.1.9`
- **THEN** it ends with 0, and `1.1.9` is installed

#### Scenario: A program that a user put there

- **WHEN** an administrator applies `1.1.9` where the installed program says `1.1.11` and belongs to a user, in other runs where its group or each user can write it or the folder `bin`, in another where it is a link to such a program, and in another where the folder `bin` is a link to a folder of a user that holds one
- **THEN** none of these programs was started, and `1.1.9` is installed each time

#### Scenario: No version to compare with

- **WHEN** an administrator applies `1.1.9` where no program is installed, and in other runs where the installed one cannot be started, writes `dev`, ends with 1, and has not ended after 10 seconds
- **THEN** each time `1.1.9` is installed

### Requirement: One update at a time replaces files on macOS

On macOS an update that an administrator applies SHALL be the only one that replaces files, from the moment after it proved the two files and before it looks at the installed version until its last file is written. When another one goes on, it SHALL end with 1 and say so, and leave the installed files as they are. An update that has not proved its files yet, and one whose process ended, SHALL hold no other one back. A user who is no administrator SHALL not be able to hold an update back.

#### Scenario: Two updates at once

- **WHEN** `vault part update` gets the signed `1.1.9` while another update replaces files
- **THEN** it ends with 1 and says that another update is being installed, did not ask the installed program for its version, and changes no installed file; and a third one after the end of the second installs `1.1.9`

#### Scenario: An update that waits for its files

- **WHEN** a `vault part update` got nothing on its standard input yet, and another one gets the signed `1.1.9`
- **THEN** the second installs `1.1.9` and ends with 0

#### Scenario: An update that was ended

- **WHEN** an update is ended by a signal while it replaces files, and another one is started after it
- **THEN** the second installs `1.1.9`

#### Scenario: The file by which updates wait for each other

- **WHEN** an update that an administrator applies finds nothing in the place of the file that it holds, in other runs a file that each user can open and that a program of a user holds, a link to a file elsewhere, and a folder with a file in it
- **THEN** each time `1.1.9` is installed, a file of root that no other user can open stands there after it, and the file elsewhere is as it was
