## MODIFIED Requirements

### Requirement: The app shows the server before it asks for the mail

Without a connection the app SHALL show the step of the server and then the step of the address as the page of the account does by these requirements of the spec `account-of-a-device`: "The page asks for the address of the server of the company", "The page asks for the settings of the server at the address that the person sent", "The request for the settings of a server names nobody", "The page takes the settings of a server as a whole or not at all", "The page shows what the person is about to connect to before it asks for the mail" and "`서버 주소 바꾸기` goes back to the step of the server".

#### Scenario: A server of the vault

- **WHEN** the person types `vault.company.example` and presses `서버 찾기`
- **THEN** the app showed the heading `회사 계정에 연결` and the field `회사 서버 주소` with the description `회사 금고 사이트의 주소를 넣어 주세요`, one `GET /api/settings` was sent to `https://vault.company.example`, and the app shows `보기 회사`, `https://vault.company.example`, the field `회사 메일`, `코드 받기` and `서버 주소 바꾸기`

#### Scenario: An address without a server of the vault

- **WHEN** the address answers with a page, in a second run with a redirect, in a third with settings without `name`, and in a fourth not at all
- **THEN** each time the app shows `이 주소에서 회사 서버를 찾지 못했어요. 주소를 확인하거나 잠시 뒤에 다시 시도해 주세요` at the field, which holds what was typed, and the address of the redirect got no request

#### Scenario: An address without encryption

- **WHEN** the person types `http://vault.company.example`, and in a second run nothing, and presses `서버 찾기`
- **THEN** no request was sent, and the app shows `주소를 확인해 주세요. 예: vault.example.com` at the field

#### Scenario: The scenarios of the extension

- **WHEN** the scenarios of those six requirements are run with the app
- **THEN** each holds

