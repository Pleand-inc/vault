## Purpose

States how `vault` and the extension get onto a computer: by the scripts that build them from a clone, and by the installers that a person without tools for developers opens.

The install scripts are `scripts/install.sh` on macOS and `scripts/install.ps1` on Windows. `scripts/bundle-macos.sh` makes the files of a release for macOS, and `scripts/build-installer.ps1` the one for Windows. The program lies at `/usr/local/bin/vault` on macOS and at `C:\Program Files\vault\vault.exe` on Windows; the extension, which Chrome loads as an unpacked one, at `/Library/Application Support/vault/extension` and `C:\Program Files\vault\extension`.

The version of a build is the first two numbers of `version` in `extension/manifest.json` and the count of the commits of the clone. The name of a build is its version with the commit, `-dirty` when a file differs from it, and the time.

The spec `keys-for-commands` states what the build puts into the `vault` of macOS, how `scripts/install.sh` signs `vault`, how it installs `vault-key-code`, and what it does with the files `vault-key` and `vault-key-presence` of an earlier install, the spec `checks-of-the-extension` how an install script brings the submodule, and the spec `host-of-the-extension` what the registration of the host holds.

## ADDED Requirements

### Requirement: The program for macOS is built for macOS 11 and later

`vault` for macOS SHALL be built for macOS 11 as the lowest version, for both processors, the part that is written in Swift and the part that is written in Rust alike.

#### Scenario: The lowest version of both processors

- **WHEN** `scripts/bundle-macos.sh build` ran, and the load commands of the `vault` of each bundle, and of each processor of the `vault` that the installer holds, are read
- **THEN** each names macOS 11.0 as the lowest version

#### Scenario: The lowest version of the part in Swift

- **WHEN** `scripts/bundle-macos.sh build` ran, and the load commands of each object file that the Swift compiler made of `vault-key-presence/main.swift`, for the one processor and for the other, are read
- **THEN** each names macOS 11.0 as the lowest version
