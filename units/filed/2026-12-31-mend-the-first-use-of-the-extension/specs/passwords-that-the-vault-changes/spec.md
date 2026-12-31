## MODIFIED Requirements

### Requirement: The edit screen offers the change for a login that a recipe serves

The screen that edits a login SHALL show, below the field for a new password, the choice `비밀번호 자동 변경` with `안 함`, `30일마다` and `90일마다` and the description `금고가 열려 있을 때 사이트에서 새 비밀번호로 바꿔요`, when the file holds the login with a password and a recipe serves it. What the person types into the open screen SHALL not change whether the choice is shown. The choice SHALL stand at the period of `change` when the recipe that `change` names serves the login, and at `안 함` otherwise. On the screen of a new entry and of every other entry the popup SHALL show no such choice.

#### Scenario: Logins with and without a recipe

- **WHEN** the edit screen is opened for a login with the address `http://localhost:47318` and a user name and without `change`, for X, and for one with 90 days
- **THEN** each shows the choice below `새 비밀번호` with its description, at `안 함`, at `30일마다` and at `90일마다`

#### Scenario: Entries that no recipe serves

- **WHEN** the edit screen is opened for a login with the address `http://localhost:47319`, for one with `http://127.0.0.1:47318`, for one with `https://www.example.com` while a recipe names `example.com`, for X without a user name, for X with an empty password, for a key with the address `https://localhost:47318/`, and for a new entry
- **THEN** none shows the choice

#### Scenario: Another address that is typed

- **WHEN** the person types `https://www.example.com`, which no recipe serves, into the open screen of X, and types `http://localhost:47318` into that of a login for `https://www.example.com`
- **THEN** the first shows the choice, and the second does not

#### Scenario: A `change` with the recipe of another site

- **WHEN** a login that `test-site` serves holds `change` with a recipe that serves another site and 30 days, and its edit screen is opened
- **THEN** the choice stands at `안 함`
