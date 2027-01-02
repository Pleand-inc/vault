## MODIFIED Requirements

### Requirement: The extension asks the server from the page of the account, from the options page for a passkey, and for a match of the entries and the approvals alone

The extension SHALL send a request to the server from the page of the account, from the options page for the settings of the server that a person names at `패스키로 금고 만들기` and for a passkey that a connected device adds, opens the vault with or takes out, as the spec `passkey-of-a-vault` gives the two, and from its background script for a match of the entries as the spec `entries-of-an-account` gives it, for the company matches that follow it as the spec `entries-of-a-company` gives them, for the words of the shops as the spec `passwords-that-the-vault-changes` gives them, for the approvals and the asking devices as the spec `approvals-in-the-extension` gives them, for the settings of the keys as the spec `settings-of-the-keys` gives them, for the keys that are allowed to a Mac as the spec `permissions-of-the-extension` gives them, for the keys that a computer offers as the spec `keys-offered-by-a-computer` gives them, for the uses at the computers as the spec `uses-of-keys` gives them, and for the server of a connection without one, and from no other part of it. On a device that is not connected, no part but the page of the account SHALL send one, except the request for the settings at `패스키로 금고 만들기` and the one for the server of a connection without one.

#### Scenario: A vault that a passkey makes

- **WHEN** a person makes a vault with `패스키로 금고 만들기`, locks it and opens it with the passkey
- **THEN** one request went to the address of the server, the `GET /api/settings` of the options page after `서버 찾기`

#### Scenario: A vault that is not connected

- **WHEN** a vault is made with a master password, unlocked, filled into a form, changed, shared with a paired device and locked, and the options page, the popup and the record of the uses of a key that the vault holds are opened, on a device that holds no connection, and a passkey is added, opens the vault and is taken out on one whose connection waits
- **THEN** no request went to the address of the server

#### Scenario: A connected device away from the page

- **WHEN** a vault is unlocked with the master password, filled into a form, changed, shared with a paired device and locked, and the options page and the popup are opened, on a connected device whose page of the account is closed and whose person is in no company
- **THEN** each request that went to the address of the server came from the background script, to `/api/entries`, to a path below it, to `/api/companies`, to `/api/words-of-the-shops`, to `/api/offered-keys` or to `/api/approvals`, and none came from the popup, from the options page or from a script of a web page

#### Scenario: An approval that is answered in the popup

- **WHEN** two approvals wait, and the person opens the popup, presses `승인` at the one and ends the connection of the Mac at the other, on a connected device whose page of the account is closed
- **THEN** the requests to `/api/approvals`, to `/api/asking-devices`, to a path below one of the two and to `/api/key-confirmation` came from the background script, and none came from the popup

#### Scenario: A setting of the keys that is confirmed

- **WHEN** a looser setting of the keys waits on a connected device whose page of the account is closed, and the person confirms it on the options page
- **THEN** the options page sent no request to the server

#### Scenario: Connections without a server

- **WHEN** in a build with the address of a server the vault is opened on a connected device whose connection holds no server, and on one whose connection without a server waits, each with its page of the account closed
- **THEN** the first request of each is a `GET /api/settings` of the background script, and the second device sends no other

#### Scenario: A member of a company away from the page

- **WHEN** an entry of a company is added in the popup and matched, on a connected device that shares the entries of that company and whose page of the account is closed
- **THEN** each request that went to the address of the server came from the background script, to `/api/entries`, to `/api/companies`, to a path below one of the two, to `/api/devices`, to `/api/words-of-the-shops`, to `/api/offered-keys` or to `/api/approvals`

#### Scenario: A passkey on a connected device away from the page

- **WHEN** a passkey is added, opens the vault and is taken out on a connected device whose page of the account is closed and whose person is in no company
- **THEN** each request that went to the address of the server came from the options page, to `/api/keys` or to a path below it, or from the background script, to `/api/entries`, to a path below it, to `/api/companies`, to `/api/words-of-the-shops`, to `/api/offered-keys` or to `/api/approvals`

#### Scenario: A vault that holds a key, away from the page

- **WHEN** a key of the person is changed and matched, on a connected device whose page of the account is closed and whose person is in no company, and the key is allowed to a Mac
- **THEN** the requests to `/api/allowed-keys`, to a path below it, to `/api/key-confirmation` and to `/api/asking-devices` came from the background script, and none came from the popup or from the options page

#### Scenario: The uses of the keys, away from the page

- **WHEN** a person opens the popup and presses `사용 기록`, on a connected device whose page of the account is closed and whose vault holds a key that a computer used
- **THEN** the requests to `/api/allowed-key-uses` and to `/api/asking-devices` came from the background script, and none came from the popup

#### Scenario: An offered key, away from the page

- **WHEN** a Mac offered a key, and a connected device whose page of the account is closed and whose person is in no company takes it into the vault and allows it to that Mac
- **THEN** the requests to `/api/offered-keys`, to a path below it, to `/api/asking-devices`, to `/api/key-confirmation`, to `/api/allowed-keys/<id>` and to `/api/entries` came from the background script, and none came from the popup or from the options page
