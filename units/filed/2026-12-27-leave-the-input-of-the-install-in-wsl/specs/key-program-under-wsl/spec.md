## MODIFIED Requirements

### Requirement: `scripts/install-in-wsl.sh` installs `vault-key` and the helper without an administrator

`scripts/install-in-wsl.sh`, run in a Linux under WSL from a checkout, SHALL build `vault-key` with `cargo build --release --locked --package vault-key` and put it into `~/.local/bin`, or into the folder that `VAULT_KEY_BIN_DIR` names. It SHALL copy `vault-key-presence/main.ps1` to `vault\vault-key-presence.ps1` in the folder that `%LOCALAPPDATA%` names on Windows. It SHALL write beside `vault-key` the program `vault-key-presence`, which starts `System32\WindowsPowerShell\v1.0\powershell.exe` of the folder that `%SystemRoot%` names with the copied helper, gives it the act and the standard input, and ends with its status. It SHALL say when the folder of the programs is not on the `PATH`. When that PowerShell is not there, it SHALL end with 1 and build and install nothing. When the build fails, it SHALL end with the status of the build and install nothing. It SHALL NOT ask for an administrator: when it may not write to a folder, it ends with a status other than 0. The script and the programs that it starts SHALL read nothing of the standard input of the script.

#### Scenario: The files of an install

- **WHEN** the script runs in a checkout with a `cargo` that builds, on a computer whose `%LOCALAPPDATA%` names a folder with a space and a quote in its name
- **THEN** it ends with 0, `cargo` was asked for `build --release --locked --package vault-key`, `~/.local/bin/vault-key` is the built program with the mode 755, `vault/vault-key-presence.ps1` of that folder is `vault-key-presence/main.ps1`, and the output says that the folder is not on the `PATH`

#### Scenario: The installed helper

- **WHEN** the installed `vault-key-presence` is started with `open` and an input, and another `powershell.exe` is on the `PATH`
- **THEN** the PowerShell of the folder that `%SystemRoot%` names gets `-NoLogo -NoProfile -NonInteractive -ExecutionPolicy Bypass -File`, the Windows path of the copied helper and `open`, it gets the input, the program ends with the status of that PowerShell, and the one on the `PATH` is not started

#### Scenario: A named folder on the `PATH`

- **WHEN** `VAULT_KEY_BIN_DIR` names a folder of the `PATH`
- **THEN** both programs are in that folder, nothing is under `~/.local`, and the output does not speak of the `PATH`

#### Scenario: No PowerShell

- **WHEN** no `powershell.exe` is at its place under the folder that `%SystemRoot%` names
- **THEN** the script ends with 1 and says so, `cargo` was not asked, and neither folder was made

#### Scenario: A build that fails

- **WHEN** `cargo` ends with 101, and `target/release/vault-key` of an earlier build is there
- **THEN** the script ends with 101, does not say that it installed, and neither folder was made

#### Scenario: A folder that the person may not write

- **WHEN** `VAULT_KEY_BIN_DIR` names a folder that cannot be made, and a `sudo` is on the `PATH`
- **THEN** the script ends with a status other than 0, does not say that it installed, and `sudo` was not started

#### Scenario: A shell that reads its commands from its standard input

- **WHEN** a shell reads from its standard input a command that starts the script and a command after it, and `cmd.exe`, `wslpath` and `cargo` each read their standard input to the end
- **THEN** the script installs and says so, and the shell runs the command after it and ends with 0

#### Scenario: A folder of Windows that cannot be written

- **WHEN** the folder that `%LOCALAPPDATA%` names is there and the person may not write to it
- **THEN** the script ends with a status other than 0, does not say that it installed, and neither the helper nor `vault-key` is installed
