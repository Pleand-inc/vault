# install-of-the-vault

## Purpose

States how `vault` and the extension get onto a computer: by the scripts that build them from a clone, and by the installers that a person without tools for developers opens.

The install scripts are `scripts/install.sh` on macOS and `scripts/install.ps1` on Windows. `scripts/bundle-macos.sh` makes the files of a release for macOS, and `scripts/build-installer.ps1` the one for Windows. The program lies at `/usr/local/bin/vault` on macOS and at `C:\Program Files\vault\vault.exe` on Windows; the extension, which Chrome loads as an unpacked one, at `/Library/Application Support/vault/extension` and `C:\Program Files\vault\extension`.

The version of a build is the first two numbers of `version` in `extension/manifest.json` and the count of the commits of the clone. The name of a build is its version with the commit, `-dirty` when a file differs from it, and the time.

The spec `keys-for-commands` states what the build puts into the `vault` of macOS, how `scripts/install.sh` signs `vault`, and what it does with the files `vault-key`, `vault-key-code` and `vault-key-presence` of an earlier install, the spec `keys-by-a-code` what it does with an enrollment of an earlier install, the spec `checks-of-the-extension` how an install script brings the submodule, and the spec `host-of-the-extension` what the registration of the host holds.

## Requirements

### Requirement: An install script gives the program and the extension one version

An install script SHALL build both from the clone and give each the version of the build, and the extension the name of the build as `version_name`, or the value of `VAULT_VERSION_NAME`. The `key` of the extension SHALL stay, so that its identifier stays.

#### Scenario: An install

- **WHEN** an install script runs in a clone with 12 commits whose `extension/manifest.json` holds a version that begins with `1.1`
- **THEN** `vault version` prints `1.1.12`, the installed `manifest.json` holds `version` `1.1.12`, a `version_name` of the form `1.1.12 (0a1b2c3 2026-12-24T02:05Z)` with the short name of the commit and the minute of the install in UTC, and the `key` of the clone

#### Scenario: A clone with a change

- **WHEN** a file of the clone differs from its commit
- **THEN** the `version_name` holds `-dirty`

#### Scenario: A name that is given

- **WHEN** an install script runs with `VAULT_VERSION_NAME` as `1.1.12 (trial)`
- **THEN** the installed `manifest.json` holds this text as `version_name`, and `version` as the count of the commits gives it

### Requirement: An install script puts the program and the extension where another user cannot change them

An install script SHALL install the two into the places that the purpose of this spec names, on macOS owned by root and written by no other user, and SHALL ask for the rights of an administrator for that step alone. It SHALL delete the files of an earlier extension that the new one does not have, and write `manifest.json` of the extension last. It SHALL then register the host for the user.

#### Scenario: macOS

- **WHEN** a person runs `scripts/install.sh` over an earlier install whose extension holds a file more
- **THEN** `vault` and each file of the extension are owned by root and written by no other user, the file is gone, the registration of the host of the user names `/usr/local/bin/vault`, and the script ends with 0

#### Scenario: Windows

- **WHEN** a person runs `scripts/install.ps1` over an earlier install whose extension holds a file more
- **THEN** `vault.exe` and the extension lie in `C:\Program Files\vault`, the file is gone, the registry of the user names the registration of the host, and the `PATH` of the user holds that folder once

#### Scenario: The step of an administrator

- **WHEN** a person runs each script in a terminal without the rights of an administrator, and gives them when the script asks
- **THEN** the script asks after the two were built, and the files of the build in the clone and the registration of the host belong to the person

#### Scenario: The order of the files

- **WHEN** each script installs over an earlier install whose extension holds a file more, while a program of the tests watches the folder of the extension
- **THEN** `manifest.json` is written after each other file was written and after the file was deleted

### Requirement: An install script installs into the folders that it is given

An install script SHALL install into the folders that `VAULT_BIN_DIR`, `VAULT_EXT_DIR` and `VAULT_HOST_DIR` name on macOS, and `VAULT_INSTALL_DIR` and `VAULT_HOST_DIR` on Windows. It SHALL ask for no administrator with an empty `VAULT_SUDO` on macOS and with `VAULT_NO_ELEVATE` on Windows.

#### Scenario: Folders of a test

- **WHEN** `scripts/install.sh` runs with `VAULT_SUDO` empty and folders of the user as `VAULT_BIN_DIR`, `VAULT_EXT_DIR` and `VAULT_HOST_DIR`, and `scripts/install.ps1` with `VAULT_INSTALL_DIR`, `VAULT_HOST_DIR` and `VAULT_NO_ELEVATE`
- **THEN** each writes the program, the extension and the registration into these folders and asks for no administrator

### Requirement: An install script that fails changes nothing that is installed

An install script SHALL end with a status other than 0 when the program or the extension cannot be built, before it changes an installed file.

#### Scenario: A program that does not build

- **WHEN** the source of the program holds an error of its language, and an install script runs over an earlier install
- **THEN** the script ends with a status other than 0, and the installed program, its extension and the registration of the host are as they were

#### Scenario: An extension that does not build

- **WHEN** a module of the extension imports a file that is not there, and an install script runs over an earlier install
- **THEN** the script ends with a status other than 0, and the installed program, its extension and the registration of the host are as they were

### Requirement: An install script prepares files without installing them

With `VAULT_STAGE_ONLY`, which on macOS names a folder and on Windows is set beside `VAULT_INSTALL_DIR`, an install script SHALL put `vault` and the extension with their version into that folder, delete the files of an earlier extension there that the new one does not have, and SHALL register no host and ask for no administrator.

#### Scenario: Each platform

- **WHEN** `scripts/install.sh` runs with a new folder as `VAULT_STAGE_ONLY`, and `scripts/install.ps1` with one as `VAULT_INSTALL_DIR` and with `VAULT_STAGE_ONLY`
- **THEN** each folder holds the program and `extension/` with one version, the installed files and the registration of the host are as they were, and nobody was asked for an administrator

#### Scenario: A folder that was used before

- **WHEN** each script prepares files in a folder whose `extension/` holds an earlier extension with a file and a folder more
- **THEN** `extension/` holds the files of the new extension and no other one

### Requirement: The program for macOS is built for the processor that is chosen

`scripts/install.sh` SHALL build the program for the processor that `VAULT_GOARCH` names, `arm64` or `amd64`, and for that of the Mac without it. For another word it SHALL name these two, end with a status other than 0, and install and prepare nothing.

#### Scenario: Both processors

- **WHEN** `scripts/install.sh` runs with `VAULT_STAGE_ONLY` and with `VAULT_GOARCH` `arm64`, and then with `amd64`, on a Mac with an Apple processor
- **THEN** `lipo -archs` says `arm64` of the first `vault` and `x86_64` of the second, and no registration was written

#### Scenario: The processor of the Mac

- **WHEN** `scripts/install.sh` runs with `VAULT_STAGE_ONLY` and without `VAULT_GOARCH` on a Mac with an Apple processor
- **THEN** `lipo -archs` says `arm64` of `vault`

#### Scenario: A word that names no processor

- **WHEN** `scripts/install.sh` runs with `VAULT_GOARCH` `x86_64` and a new folder as `VAULT_STAGE_ONLY`
- **THEN** it names `arm64` and `amd64` on the standard error, ends with a status other than 0, and the folder holds no `vault`

### Requirement: The files of a release for macOS hold one version

`scripts/bundle-macos.sh <folder>` SHALL make `vault-<version>-darwin-arm64.tar.gz`, `vault-<version>-darwin-amd64.tar.gz` and the installer `vault-setup-<version>.pkg`. Each bundle SHALL hold `vault` for its processor and `extension/`, and nothing else, and the installer a `vault` for both.

#### Scenario: The three files

- **WHEN** `scripts/bundle-macos.sh build` runs
- **THEN** `build` holds the three files with one version, each bundle holds `vault` and `extension/` alone, without a file whose name begins with `._`, `vault version` of each processor prints that version, and `lipo -archs` says `x86_64 arm64` of the `vault` that the installer holds

### Requirement: The installer for macOS installs for each user of the Mac

`vault-setup-<version>.pkg` SHALL install the program and the extension as the install script does, and the registration of the host into `/Library/Google/Chrome/NativeMessagingHosts`, owned by root. It SHALL leave the owner of a folder `/usr/local/bin` that is there as it is. The installed files SHALL carry no mark of the quarantine that the installer had.

#### Scenario: An install from a download

- **WHEN** the installer carries the mark of a file that a browser downloaded, and is installed
- **THEN** `/usr/local/bin/vault`, the extension and the registration are owned by root and written by no other user, none carries the mark, `lipo -archs` says `x86_64 arm64` of the program, and Chrome starts the host by that registration

#### Scenario: An install over an earlier one

- **WHEN** the installer runs over an earlier install whose extension holds a file more, while a program of the tests watches the folder of the extension
- **THEN** the file is gone, and `manifest.json` is written after each other file was written and after the file was deleted

#### Scenario: A folder of the user

- **WHEN** the installer runs on a Mac whose `/usr/local/bin` belongs to a user
- **THEN** the folder still belongs to that user, and `/usr/local/bin/vault` to root

### Requirement: The installer for Windows installs for each user of the computer

`vault-setup-<version>.exe` SHALL install the program, the extension and the registration of the host into `C:\Program Files\vault`, name the registration in the registry for each user, and add the folder to the `PATH` of the computer once.

#### Scenario: Two installs without questions

- **WHEN** the installer runs with `/VERYSILENT`, and runs again
- **THEN** the program prints the version, `C:\Program Files\vault\extension\manifest.json` holds the same one beside each other file of the extension, the registry names the registration, Chrome starts the host by it, and the `PATH` holds the folder once

#### Scenario: Another user of the computer

- **WHEN** one user installed the vault, and another one, who never ran `vault chrome connect`, loads the extension from `C:\Program Files\vault\extension` in Chrome
- **THEN** Chrome starts the host, and the extension gets the answer to `ping`

### Requirement: The removal of the installer for Windows leaves the file of the vault

The removal SHALL take away what the installer put on the computer and the folders of the updates, and SHALL leave the file of the vault and the configuration file.

#### Scenario: A removal without questions

- **WHEN** an installed vault that was updated once is removed with `/VERYSILENT`
- **THEN** there is no `C:\Program Files\vault`, no name of the host in the registry of the computer and no such folder in the `PATH`, and the file of the vault is as it was

#### Scenario: An install after a removal

- **WHEN** a person who named a file in another folder with `vault file use` removes the vault and installs it again
- **THEN** the configuration file has the bytes that it had, and `vault file where` names that file

### Requirement: The program for Windows needs no runtime

`vault.exe` SHALL run on a Windows on which no runtime was installed.

#### Scenario: A fresh Windows

- **WHEN** the libraries that the installed `vault.exe` loads are listed
- **THEN** each of them is a part of Windows, and none is a runtime that is installed by itself

### Requirement: The build of an installer writes the notices of the libraries

`scripts/bundle-macos.sh` and `scripts/build-installer.ps1` SHALL write a file `THIRD-PARTY-NOTICES.txt`. For each library whose code is in the program or in the extension that they pack it SHALL hold the name, the version, the license and the whole text of each file of a license or of a notice that the library carries. For a library that carries no file of a license it SHALL hold the text that the repository keeps for that library and that version. For a library that names no version its commit SHALL stand in the place of the version. A library that a test or a build alone uses SHALL not stand in it.

#### Scenario: The libraries of the program

- **WHEN** the two scripts run, and the crates that `cargo tree` names as normal dependencies of `vault` for the platform are read
- **THEN** the file holds each of them with its name, its version, its license and the whole texts of its files, the standard library of Rust too, and none of the crates that `cargo tree` names for the tests alone or for the build alone

#### Scenario: The libraries of the extension

- **WHEN** the file of either script is read
- **THEN** it holds `zod` with its version and `code-checks` with its commit, each with its license and the whole text of each file of a license or of a notice in its folder, and `public_suffix_list.dat` with the Mozilla Public License 2.0 and the address of its source, and no package of `devDependencies` of the extension

#### Scenario: A crate whose license stands in its code alone

- **WHEN** `scripts/bundle-macos.sh` runs, and `vault` for macOS holds the crate `qrcodegen`, whose package holds no file of a license
- **THEN** the file holds `qrcodegen` with its version, the license `MIT` and the text that the repository keeps for that version, with the line of its copyright

#### Scenario: A kept text at each script and for the extension

- **WHEN** the `vault` of Windows depends on a crate whose package holds no file of a license, `dependencies` of `extension/package.json` names a package whose folder holds none, the repository keeps a text for the version of each, `scripts/build-installer.ps1` runs, and in another run `scripts/bundle-macos.sh`
- **THEN** the file of the first holds the crate and the package, and that of the second the package, each with its name, its version, its license and the text that the repository keeps for that version

### Requirement: A library without a text of its license stops the build of an installer

The build of an installer SHALL end with a status other than 0, name the library and write no installer when a library whose code it packs carries no file of a license and the repository keeps no text for that library and that version.

#### Scenario: A crate without such a file

- **WHEN** the program depends on a crate whose package holds no file of a license, for which the repository keeps no text, and each of the two scripts runs
- **THEN** each names that crate, ends with a status other than 0, and leaves no installer and no bundle in its folder

#### Scenario: A package of the extension without such a file

- **WHEN** `dependencies` of `extension/package.json` names a package whose folder holds no file of a license, for which the repository keeps no text, and each of the two scripts runs
- **THEN** each names that package, ends with a status other than 0, and leaves no installer and no bundle in its folder

#### Scenario: Another version of a library whose text the repository keeps

- **WHEN** the program depends on a version of a crate, and in another run `dependencies` of `extension/package.json` names a version of a package, that holds no file of a license and for which the repository keeps a text of another version alone, and each of the two scripts runs
- **THEN** each names that library with the version that it packs, ends with a status other than 0, and leaves no installer and no bundle in its folder

### Requirement: The notices of the libraries are installed with the program

The installer for Windows SHALL put `THIRD-PARTY-NOTICES.txt` beside `vault.exe`. The installer and the bundles for macOS SHALL hold it in the folder of the extension, the one folder beside the program that an update by the release `1.0.45` replaces.

#### Scenario: An install on each platform

- **WHEN** the installer for Windows and the one for macOS are installed
- **THEN** `C:\Program Files\vault\THIRD-PARTY-NOTICES.txt` and `/Library/Application Support/vault/extension/THIRD-PARTY-NOTICES.txt` have the bytes of the file that the build wrote

#### Scenario: An update by the release `1.0.45`

- **WHEN** an installed `1.0.45` on macOS applies a bundle of this repository
- **THEN** the folder of the extension holds the file

### Requirement: The installer for macOS changes the rights of what it installs alone

`vault-setup-<version>.pkg` SHALL give the folder `/Library/Application Support/vault` itself to root with the mode 0755, and SHALL leave each file and each folder of the extension owned by root, read by each user and written by no other user. Under that folder it SHALL change the owner and the mode of no file or folder other than the extension and the files that it writes.

#### Scenario: A closed file and a closed folder beside the extension

- **WHEN** the installer runs on a Mac whose `/Library/Application Support/vault` holds, beside the extension, a file of root with the mode 0600, and a folder `code` of the mode 0700 with a folder `enrollment` of the mode 0700 and in it a file of the mode 0600, the three of a user other than root
- **THEN** the file beside the extension still belongs to root and has the mode 0600, and `code`, `enrollment` and the file in it still belong to that user and have the modes 0700, 0700 and 0600

#### Scenario: A folder of the vault that others can write

- **WHEN** the installer runs on a Mac whose `/Library/Application Support/vault` belongs to a user and has the mode 0777
- **THEN** that folder belongs to root and has the mode 0755

#### Scenario: The rights of the extension

- **WHEN** the installer runs
- **THEN** each file and each folder of the extension is owned by root, each user reads each of them and enters each folder, and no other user writes one

### Requirement: The program for macOS is built for macOS 11 and later

`vault` for macOS SHALL be built for macOS 11 as the lowest version, for both processors, the part that is written in Swift and the part that is written in Rust alike.

#### Scenario: The lowest version of both processors

- **WHEN** `scripts/bundle-macos.sh build` ran, and the load commands of the `vault` of each bundle, and of each processor of the `vault` that the installer holds, are read
- **THEN** each names macOS 11.0 as the lowest version

#### Scenario: The lowest version of the part in Swift

- **WHEN** `scripts/bundle-macos.sh build` ran, and the load commands of each object file that the Swift compiler made of `crates/vault/presence/main.swift`, for the one processor and for the other, are read
- **THEN** each names macOS 11.0 as the lowest version
