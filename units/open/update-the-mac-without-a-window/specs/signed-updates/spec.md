## MODIFIED Requirements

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

## ADDED Requirements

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
