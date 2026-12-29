## Purpose

States how `vault` and the extension get onto a computer: by the scripts that build them from a clone, and by the installers that a person without tools for developers opens.

The install scripts are `scripts/install.sh` on macOS and `scripts/install.ps1` on Windows. `scripts/bundle-macos.sh` makes the files of a release for macOS, and `scripts/build-installer.ps1` the one for Windows. The program lies at `/Library/Application Support/vault/bin/vault` on macOS, where `/usr/local/bin/vault` is a link to it, and at `C:\Program Files\vault\vault.exe` on Windows; the extension, which Chrome loads as an unpacked one, at `/Library/Application Support/vault/extension` and `C:\Program Files\vault\extension`.

The version of a build is the first two numbers of `version` in `extension/manifest.json` and the count of the commits of the clone. The name of a build is its version with the commit, `-dirty` when a file differs from it, and the time.

On macOS `vault part install` is the last step of an install that needs the rights of an administrator. The `vault` that was just put in place does it. `scripts/install.sh`, the installer for macOS and, as the spec `signed-updates` says, an update start it. The spec `keys-by-a-code` states what it does with an enrollment, and the spec `keys-for-commands` what it does with the files `vault-key`, `vault-key-code` and `vault-key-presence` of an earlier install.

The spec `keys-for-commands` states what the build puts into the `vault` of macOS and how `scripts/install.sh` signs `vault`, the spec `checks-of-the-extension` how an install script brings the submodule, and the spec `host-of-the-extension` what the registration of the host holds.

## ADDED Requirements

### Requirement: `vault part install` links the command to the installed `vault`

`vault part install` SHALL make `/usr/local/bin/vault` a link to `/Library/Application Support/vault/bin/vault`, in one step, whatever file or link stood there. It SHALL make the folder `/usr/local/bin` where there is none, owned by root and with the mode 0755, and SHALL leave the owner and the mode of one that is there. It SHALL do so before each other thing that it does. When the link cannot be written, it SHALL end with 1, name the place and the cause, and do nothing else.

#### Scenario: A program of an earlier install

- **WHEN** `vault part install` is run where `/usr/local/bin/vault` is the program of an earlier install, in another run a link to another file, and in a third the link that this act wrote before
- **THEN** each time it ends with 0, `/usr/local/bin/vault` is a link that names `/Library/Application Support/vault/bin/vault`, the file to which the other link led is as it was, and `/usr/local/bin` holds no other new file

#### Scenario: The command while the link is written

- **WHEN** a program opens `/usr/local/bin/vault` again and again while `vault part install` puts the link into the place of the program of an earlier install, and while `vault part install` is then run again 19 times
- **THEN** each time it gets the program of the earlier install or the installed `vault`, and the link that the first run wrote is the one that stands there after the last

#### Scenario: A folder of the user

- **WHEN** `vault part install` is run where `/usr/local/bin` belongs to a user and has the mode 0775
- **THEN** it ends with 0, the folder still belongs to that user and has the mode 0775, and the link is there

#### Scenario: No folder for the link

- **WHEN** `vault part install` is run where there is no `/usr/local/bin`
- **THEN** it ends with 0, and the folder belongs to root, has the mode 0755 and holds the link

#### Scenario: A link that cannot be written

- **WHEN** `vault part install` is run where `/usr/local/bin/vault` is a folder that holds a file, on a Mac with an enrollment and the programs of an earlier install
- **THEN** it ends with 1, its message names `/usr/local/bin/vault` and the cause that the system gave, and that folder, the enrollment, the file of the rules and the programs are as they were

### Requirement: `vault part install` is done by the installed `vault` as root alone

`vault part install` SHALL end with 1 and change nothing when it is not started as root, and when its own file, with each link of its path followed, is not `/Library/Application Support/vault/bin/vault`. Its message SHALL say that an install starts this step. With a word after `install` it SHALL end with 2 and change nothing.

#### Scenario: An ordinary user

- **WHEN** a user who is not root runs `vault part install` from the installed file
- **THEN** it ends with 1, its message says that an install starts this step, and neither a link nor a file is written or deleted

#### Scenario: A `vault` of another place

- **WHEN** `vault part install` is run as root from the build of a clone, and in another run from a link at `/Library/Application Support/vault/bin/vault` that leads to that build
- **THEN** each time it ends with 1, its message says that an install starts this step, and neither a link nor a file is written or deleted

#### Scenario: The link that an earlier step wrote

- **WHEN** `vault part install` is run as root by `/usr/local/bin/vault`, which is a link to the installed file
- **THEN** it ends with 0, and the link names the installed file

#### Scenario: A word after it

- **WHEN** `vault part install now` is run as root from the installed file
- **THEN** it ends with 2 and writes one line on the standard error, and neither a link nor a file is written or deleted

## MODIFIED Requirements

### Requirement: An install script puts the program and the extension where another user cannot change them

An install script SHALL install the two into the places that the purpose of this spec names, on macOS owned by root and written by no other user, and SHALL ask for the rights of an administrator for the steps that need them alone. On macOS a link or a file that stands in the place of the folder `bin` SHALL give way to a folder, and what the link led to SHALL stay as it was. The script SHALL delete the files of an earlier extension that the new one does not have, and write `manifest.json` of the extension last. It SHALL then register the host for the user. On macOS it SHALL then start `vault part install` of the `vault` that it installed, as root, and write what that step wrote on its standard output after the line `설치했습니다.`. When that step ends with another status than 0, the script SHALL write what the step wrote and end with another status than 0 too.

#### Scenario: macOS

- **WHEN** a person runs `scripts/install.sh` over an earlier install whose extension holds a file more
- **THEN** `vault`, the folder `bin` that holds it and each file and each folder of the extension are owned by root and written by no other user, the file is gone, the registration of the host of the user names `/Library/Application Support/vault/bin/vault`, `/usr/local/bin/vault` is a link to that file, and the script ends with 0

#### Scenario: Windows

- **WHEN** a person runs `scripts/install.ps1` over an earlier install whose extension holds a file more
- **THEN** `vault.exe` and the extension lie in `C:\Program Files\vault`, the file is gone, the registry of the user names the registration of the host, and the `PATH` of the user holds that folder once

#### Scenario: The step of an administrator

- **WHEN** a person runs each script in a terminal without the rights of an administrator, and gives them when the script asks
- **THEN** the script asks after the two were built, and the files of the build in the clone and the registration of the host belong to the person

#### Scenario: The order of the files

- **WHEN** each script installs over an earlier install whose extension holds a file more, while a program of the tests watches the folder of the extension
- **THEN** `manifest.json` is written after each other file was written and after the file was deleted, and the registration of the host is written after `manifest.json`

#### Scenario: A link in the place of the folder of the program

- **WHEN** `scripts/install.sh` is run where `/Library/Application Support/vault/bin` is a link to a folder elsewhere that holds a file `vault`
- **THEN** it ends with 0, `/Library/Application Support/vault/bin` is a folder that holds the new `vault`, and the folder elsewhere and its file are as they were

#### Scenario: What the last step says

- **WHEN** `scripts/install.sh` is run with an administrator, and `vault part install` writes two lines and ends with 0
- **THEN** the script started it once, after the host was registered, ends with 0, and writes the two lines after `설치했습니다.`

#### Scenario: A last step that fails

- **WHEN** `scripts/install.sh` is run with an administrator, and `vault part install` writes a line on its standard output and one on its standard error and ends with 1
- **THEN** the script ends with another status than 0, writes both lines, and does not write `설치했습니다.`

### Requirement: An install script installs into the folders that it is given

An install script SHALL install into the folders that `VAULT_BIN_DIR`, `VAULT_EXT_DIR` and `VAULT_HOST_DIR` name on macOS, and `VAULT_INSTALL_DIR` and `VAULT_HOST_DIR` on Windows. It SHALL ask for no administrator with an empty `VAULT_SUDO` on macOS and with `VAULT_NO_ELEVATE` on Windows. On macOS it SHALL start no `vault part install` when `VAULT_SUDO` is empty or `VAULT_BIN_DIR` is set.

#### Scenario: Folders of a test

- **WHEN** `scripts/install.sh` runs with `VAULT_SUDO` empty and folders of the user as `VAULT_BIN_DIR`, `VAULT_EXT_DIR` and `VAULT_HOST_DIR`, and `scripts/install.ps1` with `VAULT_INSTALL_DIR`, `VAULT_HOST_DIR` and `VAULT_NO_ELEVATE`
- **THEN** each writes the program, the extension and the registration into these folders and asks for no administrator

#### Scenario: No last step for a folder that is given

- **WHEN** `scripts/install.sh` runs with an administrator and `VAULT_BIN_DIR`, and in another run with `VAULT_SUDO` empty
- **THEN** neither starts `vault part install`

### Requirement: The installer for macOS installs for each user of the Mac

`vault-setup-<version>.pkg` SHALL install the program and the extension as the install script does, and the registration of the host into `/Library/Google/Chrome/NativeMessagingHosts`, owned by root. The registration SHALL name `/Library/Application Support/vault/bin/vault`. Between the program and the extension the installer SHALL start `vault part install` of the `vault` that it installed, and it SHALL fail when that step ends with another status than 0. What that step writes SHALL stand in `/var/log/install.log`, because the installer of macOS shows no output of a step on its screens. A link or a file in the place of the folder `bin` SHALL give way to a folder, as the install script does it. The installer SHALL leave the owner of a folder `/usr/local/bin` that is there as it is. The installed files SHALL carry no mark of the quarantine that the installer had.

#### Scenario: An install from a download

- **WHEN** the installer carries the mark of a file that a browser downloaded, and is installed
- **THEN** `/Library/Application Support/vault/bin/vault`, the extension and the registration are owned by root and written by no other user, none carries the mark, `lipo -archs` says `x86_64 arm64` of the program, `/usr/local/bin/vault` is a link to it, the registration in `/Library/Google/Chrome/NativeMessagingHosts` names the file and not the link, and Chrome starts the host by it

#### Scenario: An install over an earlier one

- **WHEN** the installer runs over an earlier install whose extension holds a file more, while a program of the tests watches the folder of the extension
- **THEN** the file is gone, and `manifest.json` is written after each other file was written and after the file was deleted

#### Scenario: A folder of the user

- **WHEN** the installer runs on a Mac whose `/usr/local/bin` belongs to a user and holds a file `vault-key` of an earlier install
- **THEN** the folder still belongs to that user, `/usr/local/bin/vault` is a link to the installed `vault`, and `vault-key` is gone

#### Scenario: A link in the place of the folder of the program

- **WHEN** the installer runs on a Mac whose `/Library/Application Support/vault/bin` is a link to a folder elsewhere that holds a file `vault`
- **THEN** `/Library/Application Support/vault/bin` is a folder of root that holds the new `vault`, and the folder elsewhere and its file are as they were

#### Scenario: A line of the last step

- **WHEN** the installer runs on a Mac whose `/usr/local/bin` holds a file `vault-key-presence` of an earlier install
- **THEN** `/var/log/install.log` holds the line on the keys of an earlier install that `vault part install` writes

#### Scenario: A step that fails

- **WHEN** the installer runs on a Mac whose `/usr/local/bin/vault` is a folder that holds a file, whose `/usr/local/bin` holds a `vault-key` of an earlier install, and whose `/etc/sudoers.d/vault-key-code` holds a rule
- **THEN** the installer says that it failed, and the extension of the earlier install, `vault-key` and the file of the rules are as they were

### Requirement: The installer for macOS changes the rights of what it installs alone

`vault-setup-<version>.pkg` SHALL give the folder `/Library/Application Support/vault` itself and the folder `bin` in it to root with the mode 0755, and SHALL leave each file and each folder of the extension owned by root, read by each user and written by no other user. Under that folder it SHALL change the owner and the mode of no other file or folder than `bin`, the extension and the files that it writes, but for an enrollment that is carried over as the spec `keys-by-a-code` says.

#### Scenario: A closed file and a closed folder beside the extension

- **WHEN** the installer runs on a Mac whose `/Library/Application Support/vault` holds, beside the extension, a file of root with the mode 0600, and a folder `code` of the mode 0700 with a folder `enrollment` of the mode 0700 and in it a file of the mode 0600, the three of a user other than root
- **THEN** the file beside the extension still belongs to root and has the mode 0600, and `code`, `enrollment` and the file in it still belong to that user and have the modes 0700, 0700 and 0600

#### Scenario: A folder of the vault that others can write

- **WHEN** the installer runs on a Mac whose `/Library/Application Support/vault` and the folder `bin` in it belong to a user and have the mode 0777
- **THEN** both folders belong to root and have the mode 0755

#### Scenario: The rights of the extension

- **WHEN** the installer runs
- **THEN** each file and each folder of the extension is owned by root, each user reads each of them and enters each folder, and no other user writes one
