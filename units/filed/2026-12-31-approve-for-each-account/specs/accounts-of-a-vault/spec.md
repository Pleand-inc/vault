## ADDED Requirements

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

### Requirement: The commands of the Mac get no settings of a further account

The extension SHALL send its host no `asking-device-settings` for a further account.

#### Scenario: A looser setting of a further account

- **WHEN** the host answers `asking-device-status` with the server and the person of the further account, the popup is opened while `other` asks for `first` and the settings of that account changed, and the person confirms a looser setting of the further account on the options page
- **THEN** the host got no `asking-device-settings`
