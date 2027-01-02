## ADDED Requirements

### Requirement: An unlock that a press of the icon asked for goes on to what the press was for

When a press of the icon of a field opens the popup of a locked vault, at once or after an asking of another device that ended as the spec `logins-that-ask-another-device` says, and the master password then opens the vault in that popup, the page SHALL go on as a press of that icon goes on with an open vault: it SHALL fill the form where such a press fills it, and open the menu of that field where such a press opens it. Going on SHALL make no password and send no form. A box that said to open the vault SHALL go when the page went on.

After the page went on, the popup SHALL close without having shown its list, and the keyboard SHALL then be where such a press leaves it. Where the popup has a message to show above its list, such as that an account does not open, it SHALL stay open and show its list with that message in place of closing.

Where such a press neither fills nor opens a menu, and where the page of the tab was loaded again or holds that field no longer, the popup SHALL stay open and show its list, and the page SHALL stay as it is.

A vault that is opened anywhere else than in that popup SHALL have no page go on, such as in a popup that the person opens from the toolbar after that one was closed, and on the settings page. Back in the page, the icon SHALL then have the title of an open vault, and a press of it SHALL do what it does with an open vault.

In the scenarios the vault is locked, no commands are connected, a tab shows the sign-in form of a site with a field for the user name and one for the password, both empty, and the person presses the icon of the field for the user name, types the master password into the popup and presses the return key, unless a scenario says otherwise.

#### Scenario: One login of the site

- **WHEN** the vault holds one login of the site, and in another run the person types a wrong master password first and then the right one
- **THEN** each time the popup is closed and showed no list, both fields hold that login, the form was not sent, and the focus of the keyboard is where a press of that icon with an open vault leaves it

#### Scenario: Several logins of the site

- **WHEN** the vault holds two logins of the site, the page shows the user name of neither, and the person then presses the return key once more
- **THEN** after the master password the popup is closed, the menu of the field for the user name is open with a row for each login, and both fields are empty; and after the second return key both fields hold the login of the first row

#### Scenario: A field for a new password

- **WHEN** the tab shows a form for a new login, the vault holds no login of the site, and the person presses the icon of the field for the new password
- **THEN** the popup is closed, the menu of that field is open with `새 비밀번호 만들기`, the focus of the keyboard is where a press of that icon with an open vault leaves it, the field is empty, and the vault holds no login of the site

#### Scenario: An asking of another device that ended

- **WHEN** the commands of the computer are connected, the vault holds one login of the site, and the asking that the press starts ends with `server-not-reached`, so that the popup opens and the box says `승인을 청할 서버에 연결하지 못했어요. 금고를 잠금 해제해 채워 주세요`
- **THEN** after the master password the popup is closed, both fields hold that login, and the box is gone

#### Scenario: A popup with a message

- **WHEN** the vault holds one login of the site, and a further account of the vault does not open
- **THEN** both fields hold that login, and the popup is open and shows its list with the sentence that an account does not open

#### Scenario: Nothing to go on to

- **WHEN** the vault holds no login of the site; in another run it holds one, and the page is loaded again while the popup is open; and in a third it holds one, and the page takes its form away while the popup is open
- **THEN** each time the popup is open and shows its list, and the page has no menu and no field that was filled

#### Scenario: A vault that is opened elsewhere

- **WHEN** the vault holds one login of the site, and the person presses the icon, closes the popup with the Escape key, opens the popup from the toolbar and opens the vault there; and in another run closes the popup, and opens the vault with the master password on the settings page and comes back to the tab
- **THEN** each time both fields are empty and the page has no menu, in the first run the popup is open and shows its list, and once the person is back in the page the icon has the title `vault: 눌러서 채우기` and a press of it fills both fields
