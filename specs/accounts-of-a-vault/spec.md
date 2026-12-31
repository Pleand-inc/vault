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

### Requirement: The device asks for the approvals of each connected account

What the specs `approvals-in-the-extension` and `settings-of-the-keys` say of a connected device SHALL hold for each connected account of the device by itself, with the connection, the file and the settings of that account. The device SHALL do so for a further account also when the first one is not connected.

In the scenarios of this requirement and of those that follow it `one` is an asking device of the first account and `other` one of the further account, both files hold the key `first`, each with a value of its own, and both accounts follow the starting settings, where a scenario does not say otherwise.

#### Scenario: One key of one name in both accounts

- **WHEN** `one` and `other` each ask for `first`, the popup is opened, and the person presses `승인` at both cards
- **THEN** the answer for `one` holds the value of the first file, and that for `other` the value of the further file

#### Scenario: A key that the other file holds

- **WHEN** the first file alone holds `panel`, and `other` asks for it
- **THEN** its card shows `이 기기의 금고에 panel 키가 없어요` and `이유 보내기` in the place of `승인`

#### Scenario: A login of each account

- **WHEN** both files hold a login for `https://shop.example`, and `other` asks for a login for that page
- **THEN** its card lists the login of the further file alone, and `승인` gives that one

#### Scenario: The requests after an unlock

- **WHEN** the vault is unlocked with both accounts connected at two servers, and no page of the extension is open during the 65 seconds after it
- **THEN** each of the two servers got one `GET /api/approvals` within 5 seconds after the unlock, and two further ones, each 25 to 35 seconds after the one before

#### Scenario: A first account that is not connected

- **WHEN** the first account ended, `other` asks for `first`, the vault is unlocked, and the popup is opened 5 seconds after it
- **THEN** the icon showed 1 before the popup was opened, the popup shows the card, and `승인` gives the key of the further file

#### Scenario: Two further accounts

- **WHEN** the device has a second further account, whose file holds the key `third`, an asking device of that account asks for `third` and `other` for `first`, and the popup is opened
- **THEN** the popup shows both cards, and `승인` at each gives the key of the file of its account

#### Scenario: The settings of each account

- **WHEN** the person of the further account set 1 hour for the usual keys, `one` and `other` each ask for `first`, and the popup is opened
- **THEN** the card for `one` shows `8시간 동안 열려요` and that for `other` `1시간 동안 열려요`

#### Scenario: A Mac that is ended from its card

- **WHEN** the popup shows a card for `one` and one for `other`, and the person ends the connection of the commands from the card for `other`
- **THEN** the server ended `other` for the further account, and `one` is still connected with its card as it was

#### Scenario: A looser setting of a further account in the popup

- **WHEN** 30 days for the usual keys wait for the person of the further account alone, and the popup is opened
- **THEN** it shows `키 확인 설정이 바뀌었어요` with the button `바뀐 설정 보기`

### Requirement: The icon counts the approvals of all accounts

The number of the waiting approvals on the icon SHALL be the sum over the connected accounts. An account whose server does not answer SHALL count with the number that it had since the last unlock, and one whose connection ended SHALL count no more.

#### Scenario: An approval at each account

- **WHEN** an approval of `one` and two of `other` wait
- **THEN** the icon shows 3, and 2 after the one of `one` was answered on another device

#### Scenario: A server that is away

- **WHEN** the icon shows 3 for one approval at the first account and two at the further one, the browser ends the background script and starts it again, the server of the further account answers no more, and the approval of the first account is answered on another device
- **THEN** the icon shows 2

#### Scenario: The end of one account, and a lock

- **WHEN** the icon shows 3 for one approval at the first account and two at the further one, and a match learns that the further device was ended, and in another run the vault locks
- **THEN** the icon shows 1, and in the other run no number

#### Scenario: A server that is away since an unlock

- **WHEN** the icon shows 2 for two approvals at the further account, the vault locks, the server of that account answers no more, and the vault is unlocked
- **THEN** the icon shows no number

### Requirement: A server that does not answer holds back no card of another account

The popup SHALL show the cards of an account when the server of that account answered, and take a press on them, whether or not that of another account answered.

#### Scenario: One server without an answer

- **WHEN** the server of the first account gives no answer, `other` asks for `first`, the popup is opened, and the person presses `승인` 2 seconds after it, and in another run that of the further account gives none and `one` asks
- **THEN** each time the popup shows the card within 2 seconds, and `승인했어요` within 2 seconds after the press

### Requirement: A card that appears stands below the cards of every account

A card that appears while the popup is open SHALL stand below those that are shown, whichever account each is of.

#### Scenario: A first account whose server answers late

- **WHEN** the popup shows a card for `other`, and the server of the first account then answers for the first time, with an approval of `one`
- **THEN** the card for `one` stands below that for `other`

### Requirement: A card of a further account carries its name

A card of a further account SHALL show the name of the account above everything else on it, also when the asking device is not confirmed. A card of the first account SHALL show no name of an account.

#### Scenario: Two cards

- **WHEN** the popup shows a card for `one`, one for `other`, and one of the further account whose asking device is not confirmed
- **THEN** the first shows no name of an account, and the two others begin with `name@home.example`

### Requirement: A connection that ended takes away the cards of its account alone

When the connection of one account is marked as ended while the popup shows a card of it, the popup SHALL take away the cards of that account and leave those of each other one. In their place it SHALL show `이 기기의 연결이 끊겼어요` for the first account, and `이 기기의 연결이 끊겼어요 (<name of the account>)` for a further one. No button of a card that is left SHALL take a press during the first second after it.

#### Scenario: A press on a further account that was ended

- **WHEN** the popup shows a card for `other` above one for `one`, another device ends this one for the further account, and the person presses `승인` at the card for `other`
- **THEN** the popup shows `이 기기의 연결이 끊겼어요 (name@home.example)` in the place of that card and the card for `one` below it, a press of its `승인` less than 1 second after it sends nothing, and one 2 seconds after it is answered with `승인했어요`

#### Scenario: A first account that was ended

- **WHEN** the popup shows a card for each account, and the server recognizes the device of the first one no longer
- **THEN** the popup shows `이 기기의 연결이 끊겼어요` and the card for `other`

### Requirement: The options page names the owners of each account

The card of the options page for looser settings SHALL list each owner of each connected account with a waiting part, and none of an account whose connection ended. On a device with a further file that opens, it SHALL name the person of an account as `내 개인 키 (<name of the account>)`, a company of the first account by its name, and one of a further account as `<name of the company> (<name of the account>)`.

#### Scenario: The owners of two accounts

- **WHEN** 30 days for the usual keys wait for the person of each account and for `보기 회사` in each, and the options page is opened
- **THEN** it shows `내 개인 키 (name@company.example)`, `보기 회사`, `내 개인 키 (name@home.example)` and `보기 회사 (name@home.example)`, each with `보통 키: 8시간 → 30일` and a button of its own

#### Scenario: A further account that ended

- **WHEN** 30 days for the usual keys wait for the person of each account, the connection of the further account ended, and the options page is opened
- **THEN** it shows `내 개인 키 (name@company.example)` alone, and in another run, in which the connection of the first account ended, `내 개인 키 (name@home.example)` alone

### Requirement: A confirmation counts for one owner of one account

A press of `바뀐 설정 따르기` SHALL ask for a passkey or the master password of the first file, whichever account the owner is of, and SHALL change what the device follows for that owner in that account alone.

#### Scenario: One owner of four

- **WHEN** 30 days for the usual keys wait for the person of each account and for `보기 회사` in each, and the person confirms those of `내 개인 키 (name@home.example)` with the master password
- **THEN** the page shows `이제 바뀐 설정을 따라요` and still the other three, and the cards of approvals show `30일 동안 열려요` for the key `first` of the further account and `8시간 동안 열려요` for that of the first one

#### Scenario: One company of both accounts

- **WHEN** 30 days for the usual keys wait for `보기 회사` in each account, and the person confirms those of `보기 회사 (name@home.example)`
- **THEN** the page still shows `보기 회사`, and the device follows 30 days for the company in the further account and 8 hours in the first one

#### Scenario: A passkey for a further account

- **WHEN** the vault has a usable passkey, 30 days wait for the person of the further account alone, and the person presses the button and gives the passkey
- **THEN** the passkey was asked for once, the page shows `이제 바뀐 설정을 따라요`, and the next card of the further account shows `30일 동안 열려요` at `first`

### Requirement: The commands of the Mac get the settings of each account in its connection

What the spec `settings-on-a-mac` says of the moments at which the extension hands the settings over SHALL hold for each connected account of the device by itself, with the connection of the commands of that account. The copy of a further account SHALL be sealed with the key of its file and bound to the identifier of that file, and SHALL go to the host with that identifier as `furtherVault`.

#### Scenario: A looser setting of a further account

- **WHEN** the commands are connected to both accounts, and the person confirms 30 days for the usual keys of the further account on the options page
- **THEN** the host got one `asking-device-settings` after the confirmation, with the `furtherVault` and the asking device of the further account, and its copy opens with the key of the further file, the identifier of that file and that asking device, and holds 30 days as `usual`

#### Scenario: An opening of the popup

- **WHEN** the commands are connected to the further account alone, and the popup is opened with the open vault while no approval waits, and in another run they are connected to both accounts
- **THEN** in the first run the host got one `asking-device-settings`, for the further account, and in the other one for each account

#### Scenario: A setting that changed on the server of a further account

- **WHEN** the commands are connected to both accounts, the popup stands open with a card of the further account, the person sets 1 hour for the usual keys of that account elsewhere, and the popup asks for the approvals three times after it
- **THEN** the host got one `asking-device-settings` after the change, with the `furtherVault` of the further account, and its copy holds 1 hour as `usual`

#### Scenario: Commands that are connected from the page of a further account

- **WHEN** the person connects the commands on the page of the further account
- **THEN** the host got one `asking-device-settings` after `asking-device-connect`, for the further account and with the new asking device
