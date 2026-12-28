## ADDED Requirements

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
