# passkeys-of-services

## MODIFIED Requirements

### Requirement: The copies of an entry keep its passkey

The vault program and the extension SHALL leave the field `passkey` of each entry as it was, a member that they do not know among them, when they write the file for another reason than a creation. A match, a backup and a restore SHALL carry it as each other field of the entry. `vault key run` and `vault otp` SHALL read a file with such an entry as they read one without.

#### Scenario: The vault program writes the file

- **WHEN** an entry holds a passkey with a member that no program knows, and `vault login add` changes the password of that entry and adds another one, `vault key add --vault` adds a key, `vault login remove` and `vault key remove --vault` each take another one out, and `vault master change` and `vault master recovery-key` are run
- **THEN** after each the field has the value that it had before, and it signs in at the service

#### Scenario: The popup changes the entry

- **WHEN** an entry holds a passkey with a member that the extension does not know, and its title, its user name, its password and its note are changed in the popup
- **THEN** the field has the value that it had before, with that member

#### Scenario: Another device of the person

- **WHEN** a passkey is kept on one device, it matches and then a second device of the account does, and a page makes a sign-in on the second
- **THEN** the service accepts the assertion that the second device gives

#### Scenario: A backup

- **WHEN** a backup with an entry with a passkey is restored
- **THEN** a sign-in with the passkey is accepted by the service

#### Scenario: A command that uses a key

- **WHEN** a file holds a key and a login with a passkey, `vault key run` names the key, and in a second run on a Mac that `vault otp enroll` enrolled with that file the keys are opened with `vault otp open` and a code
- **THEN** each time the command is served with the key
