## Purpose

States how `vault` and the extension get onto a computer: by the scripts that build them from a clone, and by the installers that a person without tools for developers opens.

The install scripts are `scripts/install.sh` on macOS and `scripts/install.ps1` on Windows. `scripts/bundle-macos.sh` makes the files of a release for macOS, and `scripts/build-installer.ps1` the one for Windows. The program lies at `/usr/local/bin/vault` on macOS and at `C:\Program Files\vault\vault.exe` on Windows; the extension, which Chrome loads as an unpacked one, at `/Library/Application Support/vault/extension` and `C:\Program Files\vault\extension`.

The version of a build is the first two numbers of `version` in `extension/manifest.json` and the count of the commits of the clone. The name of a build is its version with the commit, `-dirty` when a file differs from it, and the time.

The spec `keys-for-commands` states how `scripts/install.sh` signs `vault`, how it installs `vault-key-presence` and `vault-key-code`, and what it does with the file `vault-key` of an earlier install, the spec `checks-of-the-extension` how an install script brings the submodule, and the spec `host-of-the-extension` what the registration of the host holds.
