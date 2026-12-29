## ADDED Requirements

### Requirement: An update on macOS has the new `vault` finish the install

On macOS the side of the administrator SHALL start `vault part install` of the new `vault`, which the spec `install-of-the-vault` describes, after it put `vault` in place and before it writes a file of the extension. It SHALL tell each line that this step writes on its standard output as one of its own steps, in the record and on its output. When the step cannot be started or ends with another status than 0, the update SHALL end with 1 with what the step wrote on its standard error, and leave the extension as it was. Its message SHALL then say to install `vault` again with the installer or with `scripts/install.sh`, because the new `vault` is in its place and a second update finds no newer version. With the folders of the environment, which a user who is no administrator names, it SHALL start no such step.

#### Scenario: The step of the new program

- **WHEN** an administrator applies the bundle, and `vault part install` of the new `vault` writes two lines and ends with 0
- **THEN** the step was started once, after the new `vault` was in its place and before a file of the extension was written, and the record and the output of the update hold the two lines in their order between the step of the program and those of the extension

#### Scenario: A step that fails

- **WHEN** an administrator applies the bundle, and `vault part install` of the new `vault` writes a line on its standard error and ends with 1, and in another run the new `vault` is no program that the Mac can start
- **THEN** each time the update ends with 1, its message holds that line or names the program that was not started, says to install `vault` again with the installer or `scripts/install.sh`, and the extension has the files that it had

#### Scenario: A user who is no administrator

- **WHEN** a user applies the bundle into folders of the environment
- **THEN** the folders hold `1.1.9`, and `vault part install` was not started

## MODIFIED Requirements

### Requirement: The side of the administrator is started from an installed program alone

`vault` SHALL ask the system for an administrator with its own path and the two files, on macOS through `osascript` and on Windows through the question of the User Account Control. Its own path is that of its file, with each link that it was started by followed. It SHALL refuse before the question when its program could be changed by the user: on macOS when the program, its folder or the folder that holds this one is not owned by root or can be written by another user, and on Windows when it does not lie in the folder `vault` of Program Files. On macOS the refusal SHALL say to install `vault` again, and name the installer and `scripts/install.sh`.

#### Scenario: A program of the user

- **WHEN** `vault update install --yes` runs from a folder of the user
- **THEN** it ends with 1, names the program, and no question of the system appeared

#### Scenario: A program of root that a user can exchange

- **WHEN** on macOS `vault update install --yes` runs from a program of root in a folder that the user owns, from a program of root that its group can write, from one in a folder of root that each user can write, from one in a folder of root that lies in a folder that the user owns or that its group can write, and from a program of the user in a folder of root
- **THEN** each ends with 1 and names the program or the folder that is at fault, says to install `vault` again with the installer or `scripts/install.sh`, and no question of the system appeared

#### Scenario: An installed program

- **WHEN** `vault update install --yes` runs from the installed program on macOS and on Windows
- **THEN** on macOS `/usr/bin/osascript` shows its question for an administrator and on Windows the User Account Control its own, and after a yes the installed program runs as an administrator with `update --apply` and the paths of the two downloaded files

#### Scenario: A link in a folder of the user

- **WHEN** on macOS `vault update install --yes` runs by a link in a folder that the user owns, which leads to the installed program in a folder of root
- **THEN** the question of the system names the installed program and not the link, and after a yes the new version is installed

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
