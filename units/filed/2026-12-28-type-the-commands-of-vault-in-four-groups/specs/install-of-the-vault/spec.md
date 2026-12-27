## MODIFIED Requirements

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
