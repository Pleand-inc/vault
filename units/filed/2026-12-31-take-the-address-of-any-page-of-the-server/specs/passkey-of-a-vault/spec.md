## MODIFIED Requirements

### Requirement: `패스키로 금고 만들기` asks for the server of the company before the passkey

On `패스키로 금고 만들기` the options page SHALL show, in the place of that button, the sentence `회사 서버 주소를 먼저 넣어 주세요. 회사 서버가 없으면 위에서 마스터 비밀번호로 금고를 만들어 주세요` and the step of the server. The field with its description and its hints, `서버 찾기`, what a send asks, which settings are taken, that the name is shown as text, what is shown for another text or answer, and what `서버 주소 바꾸기` does are those that the spec `account-of-a-device` gives for the page of the account. After settings that fit, the page SHALL show the name of the server and below it its address as the page asked it, and the buttons `패스키 만들기` and `서버 주소 바꾸기`. It SHALL ask for no passkey before `패스키 만들기`.

#### Scenario: The press

- **WHEN** the person presses `패스키로 금고 만들기` while there is no file
- **THEN** the page shows below the form of `새 금고 만들기` the sentence, the field `회사 서버 주소` with the description `회사 금고 사이트의 주소를 넣어 주세요`, the type `url` and no autocomplete, no correction and no capitalization, and `서버 찾기`, and no `패스키로 금고 만들기`, no request is sent, and no passkey is asked

#### Scenario: A server that was found

- **WHEN** the person then sends `vault.company.example`
- **THEN** one `GET /api/settings` went to `https://vault.company.example`, the page shows `보기 회사`, below it `https://vault.company.example`, `패스키 만들기` and `서버 주소 바꾸기`, and no passkey is asked

#### Scenario: The address of a page of the server

- **WHEN** the person sends `https://vault.company.example/install?settings=account` and presses `패스키 만들기`
- **THEN** one `GET /api/settings` went to `https://vault.company.example`, the page showed `https://vault.company.example`, and the vault is made for the server at `https://vault.company.example`, which is what the link `회사 계정` then holds

#### Scenario: No server at the address

- **WHEN** the person sends `http://vault.company.example`, and then an address whose `GET /api/settings` is answered 404, and one whose settings name another address
- **THEN** the field shows `주소를 확인해 주세요. 예: vault.example.com` and then twice `이 주소에서 회사 서버를 찾지 못했어요. 주소를 확인하거나 잠시 뒤에 다시 시도해 주세요`, and each time it keeps what was typed and the page shows no `패스키 만들기`

#### Scenario: A name that holds markup

- **WHEN** the name of the server that was found is `<b>보기</b>`
- **THEN** the options page shows these characters as they are, and no element of the page came from them

#### Scenario: `서버 주소 바꾸기`

- **WHEN** the person presses `서버 주소 바꾸기`, sends the address of a second server whose domain of the passkeys is `passkeys.other.example`, and presses `패스키 만들기`
- **THEN** the page showed an empty field after the first press and sent nothing at it, and the creation has the RP ID `passkeys.other.example`

