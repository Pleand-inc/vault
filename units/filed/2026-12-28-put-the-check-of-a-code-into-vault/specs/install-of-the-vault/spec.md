# install-of-the-vault

## Purpose

States how `vault` and the extension get onto a computer: by the scripts that build them from a clone, and by the installers that a person without tools for developers opens.

The install scripts are `scripts/install.sh` on macOS and `scripts/install.ps1` on Windows. `scripts/bundle-macos.sh` makes the files of a release for macOS, and `scripts/build-installer.ps1` the one for Windows. The program lies at `/usr/local/bin/vault` on macOS and at `C:\Program Files\vault\vault.exe` on Windows; the extension, which Chrome loads as an unpacked one, at `/Library/Application Support/vault/extension` and `C:\Program Files\vault\extension`.

The version of a build is the first two numbers of `version` in `extension/manifest.json` and the count of the commits of the clone. The name of a build is its version with the commit, `-dirty` when a file differs from it, and the time.

The spec `keys-for-commands` states what the build puts into the `vault` of macOS, how `scripts/install.sh` signs `vault`, and what it does with the files `vault-key`, `vault-key-code` and `vault-key-presence` of an earlier install, the spec `keys-by-a-code` what it does with an enrollment of an earlier install, the spec `checks-of-the-extension` how an install script brings the submodule, and the spec `host-of-the-extension` what the registration of the host holds.

## MODIFIED Requirements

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
