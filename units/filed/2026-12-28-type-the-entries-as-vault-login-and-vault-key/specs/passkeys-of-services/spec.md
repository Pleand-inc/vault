## RENAMED Requirements

- FROM: `### Requirement: `vault add` makes no key of a login with a passkey`
- TO: `### Requirement: `vault key add --vault` makes no key of a login with a passkey`
- FROM: `### Requirement: `vault rm` says that the passkey goes too`
- TO: `### Requirement: `vault login remove` says that the passkey goes too`
- FROM: `### Requirement: `vault list` says nothing of a passkey`
- TO: `### Requirement: `vault login list` says nothing of a passkey`

## MODIFIED Requirements

### Requirement: A passkey goes into the entry of its account

An entry fits a creation when it is no key, its address fits the page as at a fill, its user name is that of the call without regard to case, and it has no field `passkey`. `보관할 항목` SHALL be a choice of each entry that fits, by its name and the name of its company and in the order of the names of the entries, and of `새 항목`. It SHALL stand at the first entry of the person that fits, or at the first of a company when none of the person does. Without an entry that fits, the question SHALL show `새 항목` and no choice. For an entry of a company it SHALL show `이 회사의 구성원도 이 패스키로 로그인할 수 있어요`. The passkey SHALL be written into the chosen entry of the file as it stands at the write, and into a new one when that entry is there no more or became a key.

#### Scenario: The entry of the account

- **WHEN** the file holds an entry for the address of the page and `Alice@example.com`, one for the page and another user name, one for another address and `alice@example.com`, and a key with the address of the page and `alice@example.com` as its user name, and the person presses `금고에 보관`
- **THEN** the question stood at the first entry and offered `새 항목` beside it alone, and that entry holds the passkey, with its other fields but `updatedAt` as they were

#### Scenario: An entry of the person and one of a company

- **WHEN** an entry of the person and one of the company `플리앤드` fit, and the person chooses the second and presses `금고에 보관`
- **THEN** the question stood at the first, showed `플리앤드` and the sentence on the members once the second was chosen, and the second entry holds the passkey

#### Scenario: Entries of companies alone

- **WHEN** two entries of the company `플리앤드` fit, `나 메일` and `가 메일`, listed in this order in the file, and none of the person does
- **THEN** the question stands at `가 메일` and offers `나 메일` and `새 항목` after it

#### Scenario: A new entry

- **WHEN** no entry fits, and the person presses `금고에 보관`
- **THEN** the file holds one more entry, with the host of the page as its title, the origin of the page as its address, the user name of the call, an empty password and the passkey, and without a field `company`

#### Scenario: An entry with another passkey

- **WHEN** the entry for the page and the user name holds a passkey with another user handle
- **THEN** the question shows `새 항목` and no choice, and the entry keeps its passkey

#### Scenario: A file that changed while the question stood

- **WHEN** the question stands at an entry, `vault login add` adds another entry and changes the password of the chosen one, and the person presses `금고에 보관`, and in a second run `vault login remove` takes the chosen entry out before the press, and in a third `vault key add --vault` makes a key of it
- **THEN** the file holds the entry that was added, and the chosen one with the changed password and the passkey, and in the second and the third run the passkey in a new entry

### Requirement: A press on an account signs in with its passkey

On a press on the button of a passkey the extension SHALL answer the call with the assertion of that passkey, as the file holds it at the press, and close the question. When the file holds that passkey no more or its key cannot sign, the page SHALL get no answer, and the question SHALL stay with `이 패스키로 로그인하지 못했어요. 다른 방법으로 로그인해 주세요`.

#### Scenario: The second of two accounts

- **WHEN** the vault holds the passkeys of two accounts of the service, and the person presses the second
- **THEN** the service accepts the assertion for the second account, and the question is gone

#### Scenario: A passkey that is gone, and a key that cannot sign

- **WHEN** `vault login remove` takes the entry out while the question stands, and the person presses its button, and in a second run `privateKey` of the passkey holds 32 bytes that are no key
- **THEN** each time the question shows the sentence, and the page has no answer until the person presses another button

### Requirement: The copies of an entry keep its passkey

The vault program and the extension SHALL leave the field `passkey` of each entry as it was, a member that they do not know among them, when they write the file for another reason than a creation. A match, a backup and a restore SHALL carry it as each other field of the entry. `vault-key` and `vault-key-code` SHALL read a file with such an entry as they read one without.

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

- **WHEN** a file holds a key and a login with a passkey, `vault key run` names the key, and in a second run on a Mac that `vault-key-code enroll` enrolled with that file the keys are opened with `vault-key-code open` and a code
- **THEN** each time the command is served with the key

### Requirement: `vault key add --vault` makes no key of a login with a passkey

When `vault key add <name> --vault --scheme <scheme>` would make a key of a login that has the field `passkey`, it SHALL end with 1 and change nothing. It SHALL ask for no confirmation and for no value, and its message SHALL be `"<title>" 항목에는 패스키가 있어 키로 바꿀 수 없습니다. 키에는 다른 이름을 쓰세요.` with the title of the entry.

#### Scenario: A login with a passkey

- **WHEN** a person runs `vault key add records --vault --scheme bearer --url https://api.example.com/`, and once more with `--environment staging`, on a vault that holds a login `Records` with a passkey and no key of that name
- **THEN** each command ends with 1 with the message and `"Records"` in it, the terminal asked for the master password alone, and the vault file is as it was

#### Scenario: A login and a key of one name

- **WHEN** the vault holds that login and a key `records` of `staging`, and a person runs the command with `--environment staging`, confirms and types a value
- **THEN** the key has the new value, and the login holds its passkey as before

### Requirement: `vault login remove` says that the passkey goes too

At an entry with the field `passkey`, `vault login remove` SHALL ask `"<title>" 항목을 지우면 이 항목의 패스키도 함께 지워지고, 되돌릴 수 없습니다. 지울까요?`, and SHALL take the entry out only after the person confirmed. At an entry without the field it SHALL ask what it asked before.

#### Scenario: A login with a passkey

- **WHEN** a person runs `vault login remove` on a login `메일` with a passkey and does not confirm, and runs it again and confirms
- **THEN** each time the question was the sentence with `"메일"`, after the first the vault file is as it was, and after the second it holds the entry no more

#### Scenario: A login without a passkey

- **WHEN** a person runs `vault login remove` on a login `메일` without a passkey
- **THEN** the question is `"메일" 항목을 지울까요?`

### Requirement: `vault login list` says nothing of a passkey

`vault login list` SHALL print for a login with a passkey the line that it prints for one without.

#### Scenario: A list with a passkey

- **WHEN** `vault login list` is run on a file with a login, and after a passkey was kept in that login
- **THEN** the two outputs are the same
