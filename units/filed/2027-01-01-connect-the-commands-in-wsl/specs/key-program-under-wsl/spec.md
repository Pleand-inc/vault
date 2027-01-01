## ADDED Requirements

### Requirement: `scripts/install-in-wsl.sh` writes how Windows starts the installed `vault`

After `scripts/install-in-wsl.sh` put `vault` and `vault-key-presence` in place, it SHALL write the file `vault\vault-in-wsl.json` in the folder that `%LOCALAPPDATA%` names, in the place of one that is there. The file SHALL be one JSON object whose `start` is the list of the words that start the installed `vault` from Windows: the path of `System32\wsl.exe` in the folder that `%SystemRoot%` names, `-d` with the value of `WSL_DISTRO_NAME`, `-u` with the name of the user who runs the script, `--exec`, and the absolute path of the installed `vault`. Without a value of `WSL_DISTRO_NAME` the script SHALL write no such file, delete one that is there, and say that the page of the account does not find this `vault`. An install that ends before that SHALL leave the file as it was.

#### Scenario: The words of an install

- **WHEN** the script runs in the distribution `Ubuntu-26.04` where `%SystemRoot%` and `%LOCALAPPDATA%` name folders of the test and the folder of the programs has a space, a quote, a double quote and a backslash in its path, and in another run with `VAULT_KEY_BIN_DIR` as a path that is relative to the folder in which the script was started
- **THEN** each time the file is JSON, and its `start` is the path of `wsl.exe` as Windows writes it, `-d`, `Ubuntu-26.04`, `-u`, the name of the user, `--exec` and the absolute path of the file `vault` that was installed

#### Scenario: A second install

- **WHEN** the file of an earlier install is there with another distribution, and the script runs
- **THEN** the file holds the words of the second install alone

#### Scenario: A shell without the name of its distribution

- **WHEN** the file of an earlier install is there, and the script runs without `WSL_DISTRO_NAME`, and in another run with an empty one
- **THEN** each time the script ends with 0, `vault` is installed, the file is gone, and the output says that the page of the account does not find this `vault`

#### Scenario: An install that fails

- **WHEN** the file of an earlier install is there, and in one run `cargo` ends with 101 and in another the folder of the programs may not be written to
- **THEN** each time the script ends with a status other than 0, and the file has the bytes that it had
