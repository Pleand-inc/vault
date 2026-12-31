# accounts-of-a-vault

## Purpose

States how one vault of a computer holds more than one account: what the file of a further account holds and what opens it, how a person connects and leaves a further account, which entries go to which account, and what a person sees of the accounts.

The first file is the file of the vault that the spec `file-of-the-vault` gives. A further file is the file of one further account. It stands in the folder `<name of the first file>.further` beside the first file, under the name `<its identifier in lower-case hexadecimal>.json`. It is a JSON object with the fields `format`, `version`, `id`, `createdAt`, `updatedAt`, `connectedAt` and `data` as the first file has them, and with two fields in place of `password`, `recovery` and `passkeys`:

- `openedBy` holds `vault`, the identifier of the first file, and `wrapped`, the key of the further file, encrypted with the purpose `dek/vault` under the key of the first file.
- `account` holds the address of the server and the address of the person, encrypted with the purpose `account` under the key of the further file.

The first account is the one that the extension connects for the first file, and a further account the one that a further file names. A connection of either is kept by each profile of the browser for itself, while the files are the same for each profile. The connection, the page of the account and the server are those of the spec `account-of-a-device`, and what that spec, `entries-of-an-account` and `entries-of-a-company` say of the file of the vault holds for each account with its own file.

The name of an account is the address of the person: that of the connection for the first account, and that of the file for a further one. Where two accounts of the device have one address, the address of the server follows in brackets, without `https://`. A first account without a connection is called `연결하지 않은 계정`.

In the scenarios the first account is `name@company.example`, the further one `name@home.example`, and both are at one server that names no domain of the mail, where a scenario does not say otherwise.

## Requirements

### Requirement: The key of the first file opens each further file

The extension SHALL open a further file with the key of the first file alone, and SHALL ask for no secret for it. A change of the master password, of the recovery key and of the passkeys of the first file SHALL leave each further file as it is and open.

#### Scenario: One opening for both

- **WHEN** the vault of a device with a further account is opened with the master password, the master password and the recovery key are changed and a passkey is added, and the vault is locked and opened with the new password, with the new recovery key and with the passkey
- **THEN** the entries of both files are there after each opening, and the further file has the bytes that it had

#### Scenario: A further file of another place

- **WHEN** `openedBy.wrapped` of one further file is put into another one that the same vault opens
- **THEN** that file does not open, and the entries of the first file and of the other further file are shown

### Requirement: The popup says that the entries of an account are missing

When a further file does not open, or the host names it in `unread`, the popup SHALL show above the list `열지 못한 계정이 있어서 그 계정의 항목은 보이지 않아요`.

#### Scenario: A file that does not open and one that is not read

- **WHEN** the popup is opened with a further file that another key wrapped, with one that the host names in `unread`, and with further files that open
- **THEN** the first two show the sentence and the entries of the other files, and the third no such sentence

### Requirement: A further account gets its file right before its connection is first kept

Right before the extension keeps the connection of a further account that has no further file, it SHALL make the file, without an entry and with the account that it is for. When the host does not write the file, it SHALL keep no connection and add no device. A connection that is kept later for an account that has a file SHALL use that file.

#### Scenario: A person who goes back

- **WHEN** a person presses `다른 계정 연결하기` for an account that asks for a connection key, gives the right code, and closes the page at the step of the connection key
- **THEN** the host got no `further-write`, and the storages of the extension hold what they held

#### Scenario: A further account that is connected

- **WHEN** a person gives the right code for `name@home.example` as a further account
- **THEN** there is one further file with no entry, the connection of the first account is as it was, and the page lists the devices of `name@home.example`

#### Scenario: A file that is not written

- **WHEN** the host refuses `further-write` at the right code of a further account
- **THEN** the storages of the extension hold what they held, the server got no `POST /api/devices`, and the page shows its sentence for a fault

#### Scenario: An account that is connected again

- **WHEN** this device was ended for a further account with an entry, and the person opens that account from the list and connects it again
- **THEN** there is one further file, and it still holds the entry

#### Scenario: Another profile of the browser

- **WHEN** a further account was connected in one profile of the browser, and a person opens the page in another profile, where the first account alone is connected, and connects the further account from the list
- **THEN** the page asks for no address for it, and there is still one further file

#### Scenario: A further file that is gone

- **WHEN** the further file of a connected account with an entry is taken away, and the person connects that account again with `다른 계정 연결하기` and matches it
- **THEN** a new further file holds the entry

### Requirement: A further account is offered once the first one is connected

The page of the account SHALL show the button `다른 계정 연결하기` in the list of the devices of an account when the first account is connected and the host knows the requests for the further files, and not otherwise.

#### Scenario: When the button is there

- **WHEN** the page is opened for the first account without a connection, with one that waits and with one that ended, for a connected one whose host answers `unknown-type` to `further-list`, for a connected one, and for a connected further account beside it and beside a first one that ended
- **THEN** the fifth and the sixth alone show `다른 계정 연결하기`

### Requirement: An account stands once on a device

At the step of the address, an address that another account of the device has at the same server, without regard to case and to spaces around it, SHALL send nothing and show `이미 있는 계정이에요. 아래 목록에서 골라 주세요` at the field.

#### Scenario: The address of an account that is there

- **WHEN** a person sends ` Name@Company.example ` for a new account, the address of a further account for a new one, and that of a further account that ended for the first one after the first lost its connection
- **THEN** each sends no request to the server and shows the message at the field

#### Scenario: The same address at another server

- **WHEN** a person sends `name@company.example` for a new account at another server than that of the first account
- **THEN** the extension sends `POST /api/codes` to that server

### Requirement: The page names its account and leads to the others

On a device with a further file the page SHALL show the name of the account that it is open for, and a list with the heading `이 금고의 다른 계정` of the other accounts, each as a link of its name to its page. The link `회사 계정` of the options page SHALL open the page for the first account. On a device without a further file the page SHALL show neither, but for the page of a new account, which SHALL show the list.

#### Scenario: From one account to the other

- **WHEN** the page is opened from the options page on a device with a further account at another server, and the link in its list is pressed
- **THEN** it shows `name@company.example` with a link `name@home.example` and lists the devices of the first account at its server, and after the press `name@home.example` with a link `name@company.example` and lists the devices of the further one at the other server

#### Scenario: Two further accounts, one of which has the address of the first

- **WHEN** the first account is at `one.example`, a further one with the same address at `two.example`, and a second further one has another address, and the page is opened for the first
- **THEN** it shows `name@company.example (one.example)` and the links `name@company.example (two.example)` and `name@home.example`

#### Scenario: One account

- **WHEN** the page is opened on a connected device without a further file
- **THEN** it shows no name of its account above the list of the devices, and no list of accounts

### Requirement: A page for a further file asks for the account that the file names

At the steps of the connection for an account that has a further file, the page SHALL start with the address of the server that the file names in the field of the server, and SHALL ask for a code for the address that the file names without a field for it.

#### Scenario: A further account without a connection

- **WHEN** the page is opened for a further file whose account has no connection in this profile of the browser, and the person finds the server
- **THEN** the field of the server held the address of the file, and the step of the address names `name@home.example` and has no field

### Requirement: The step of the server for a new account starts with the server of the first one

For a new account the field `회사 서버 주소` SHALL hold the address of the server of the first account, and SHALL take another one.

#### Scenario: The server of the first account

- **WHEN** a person presses `다른 계정 연결하기`
- **THEN** the field holds the address of the server of the first account, and no request was sent

### Requirement: An act on the page is of the account that the page is open for

What a person does on the page SHALL change the connection, the storages of the extension and the file of the account that the page is open for alone.

#### Scenario: The end of a further account and of the first one

- **WHEN** both accounts were matched, and a person ends this device on the page of the further account, and in another run on that of the first one
- **THEN** in each run the storages of the extension under the identifier of the other account and its file are as they were, the server still knows the other device, and the file of the ended account stays with its entries

### Requirement: An entry goes to the account of its file alone

A match of an account SHALL read and write the entries of the file of that account alone.

#### Scenario: Two accounts with an entry each

- **WHEN** the first file holds the entry `Work` and the further file the entry `Home`, and a match is started
- **THEN** the account `name@company.example` holds `Work` alone, and `name@home.example` holds `Home` alone

#### Scenario: A company of one account

- **WHEN** the person of the first account shares an entry with a company, the further account is in no company, and each account is matched twice
- **THEN** the company still holds the entry, and so does the first file

### Requirement: The background script matches each connected account

Each cause that starts a match SHALL run the match of each connected account, one after another, the first account first. A match that stops SHALL not keep that of another account from running, and what a match reached SHALL be shown on the page of its account alone.

#### Scenario: The order

- **WHEN** a match is started with both accounts connected
- **THEN** each request for the first account comes before each one for the further account

#### Scenario: A server that is away, and a first account that is not connected

- **WHEN** a match is started while the server of the first account answers with 503, and in another run after the first account ended
- **THEN** in both runs the entry `Home` is at its account, and in the first the page of the first account says that the entries were not matched and that of the further one that one entry is kept

### Requirement: The popup, the fill and the sign-in use the entries of every file

The popup, the icon in a form and the question of a sign-in with a passkey SHALL offer the entries of the first file and of each further file that opens, whether or not its account is connected. An edit and a deletion SHALL change the file of the entry.

#### Scenario: One list

- **WHEN** both files hold an entry with a passkey for the page that is open, the further account ended, and the person opens the popup, presses the icon in the form, and the page asks for a sign-in
- **THEN** each of the three offers the two entries, and each choice of `Home` uses the entry of the further file

#### Scenario: An edit and a deletion

- **WHEN** a person changes the password of `Home` in the popup, and in another run deletes it
- **THEN** the further file holds the change, and in the other run not the entry, and the first file has the bytes that it had

### Requirement: A row of a further account carries its name

The row of an entry of a further file that names no company SHALL show the name of its account, and the row of an entry of a company the name of the company alone. A row of the first file SHALL show no name of an account.

#### Scenario: Three rows

- **WHEN** the first file holds `Work`, and the further file `Home` and an entry of `보기 회사`
- **THEN** the row of `Work` shows neither, that of `Home` shows `name@home.example`, and the last `보기 회사`

### Requirement: `보관할 곳` names the accounts

On a device with a further file that opens, the screen of an entry SHALL offer under `보관할 곳` the place of the person in each account as `개인 (<name of the account>)`, each company of the first account that shares its entries by its name, and each such company of a further account as `<name of the company> (<name of the account>)`. A new entry SHALL start at the person of the first account, and an entry that is there at the place that it has.

#### Scenario: The places

- **WHEN** both accounts share the entries of `보기 회사`, and a person opens a new entry, and then `Home`
- **THEN** the places are `개인 (name@company.example)`, `보기 회사`, `개인 (name@home.example)` and `보기 회사 (name@home.example)` for both, with the first chosen for the new entry and the third for `Home`

#### Scenario: An account that ended

- **WHEN** a person opens an entry of a further file whose account ended
- **THEN** the places are `개인 (name@company.example)` and `개인 (name@home.example)`, and the second is chosen

### Requirement: An entry that moves to another account is added there before it is taken out

When a person saves an entry of one file with a place in another, the extension SHALL add it to the file of that place, with the changes that the person made, under a new identifier and with the company of that place or without one. After that write succeeded it SHALL delete the entry from the file where it was, and with it each entry there that leads to it with `movedTo`.

#### Scenario: A personal entry that stood in the account of the company

- **WHEN** a person opens `Home` in the first file, changes its name, chooses `개인 (name@home.example)`, saves, and both accounts are matched
- **THEN** the further account holds it under another identifier with the new name and each other field that it had, and the first account holds it as deleted

#### Scenario: From a company, after an earlier move

- **WHEN** an entry of the company of the first account was moved to `개인 (name@company.example)` and, before a match, is moved on to `개인 (name@home.example)`
- **THEN** the further file holds it without a company, and the first file holds neither it nor the one before it

#### Scenario: To a company of a further account

- **WHEN** a person moves an entry from the first file to `보기 회사 (name@home.example)`
- **THEN** the further file holds it with that company

### Requirement: A move that is cut leaves the entry in both accounts

When the write into the file of the place fails, the entry SHALL stay where it was. When the write that deletes it fails, it SHALL stay in both files, and the popup SHALL show `옮긴 항목이 전 계정에도 남아 있어요. 전 계정의 항목을 삭제해 주세요`.

#### Scenario: Each write that fails

- **WHEN** the host refuses the write into the further file, and in another run the one that deletes from the first
- **THEN** in the first run the entry stands in the first file alone and the popup does not say that it was saved, and in the second it stands in both and the popup shows the sentence

### Requirement: The first file holds nothing of a further account

The extension SHALL write no field of the first file for a further account.

#### Scenario: What an earlier program finds

- **WHEN** a further account is connected and an entry is saved in it
- **THEN** the first file has the bytes that it had before
