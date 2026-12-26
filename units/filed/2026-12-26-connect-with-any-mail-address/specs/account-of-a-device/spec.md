## MODIFIED Requirements

### Requirement: The page asks the server for a code for an address of the company

At the step of the address of a device that holds no connection, when the settings of the server hold `mailDomain`, the page SHALL show one field with the label `회사 메일` and the description `@<domain> 메일로 코드를 보내요`, with that domain, and the button `코드 받기`. A send with an address of that domain, without regard to case and to spaces around it, SHALL send `POST /api/codes` with that address, and on the answer 202 SHALL show the step of the code. An address of another domain, or none, SHALL send nothing and show `@<domain> 메일을 입력해 주세요` at the field.

#### Scenario: The step of the address

- **WHEN** the person sent the address of the server on a device that holds no connection
- **THEN** the page shows the heading `회사 계정에 연결`, the field with the label `회사 메일` and the description `@company.example 메일로 코드를 보내요`, and the button `코드 받기`

#### Scenario: An address of the company

- **WHEN** a person types ` Name@Company.example ` and presses `코드 받기`
- **THEN** one `POST /api/codes` holds `name@company.example`, and the page shows `name@company.example로 코드를 보냈어요`, the field `메일로 온 코드`, and the buttons `연결`, `코드 다시 받기` and `메일 주소 바꾸기`

#### Scenario: Another address

- **WHEN** a person sends `name@example.com`, and then nothing
- **THEN** no request went to the server, and the field keeps what was typed and shows the message `@company.example 메일을 입력해 주세요`

### Requirement: The page takes the settings of a server as a whole or not at all

The page SHALL go on from the step of the server only with an answer 200 that holds `address`, equal to the origin that was asked, `name`, a text of 1 to 64 characters without a space at its ends and without a control character, a format character or a separator of lines or paragraphs of Unicode, and `passkeyDomain`, a domain name in lower case and no IP address, and that either holds a `mailDomain` which is such a domain name too, or holds none. Neither domain has to belong to the host of the address. For each other answer, a redirect, which it SHALL not follow, and none among them, it SHALL keep the step and what was typed, and show `이 주소에서 회사 서버를 찾지 못했어요. 주소를 확인하거나 잠시 뒤에 다시 시도해 주세요` at the field.

#### Scenario: An address without a server of a vault

- **WHEN** `GET /api/settings` is answered with 404, with 429, with 503, with 200 and the HTML of another site, with 302 to a server that answers it, and gets no answer
- **THEN** each time the step stays with the typed text and that message, and the address of the redirect got no request

#### Scenario: Settings that fit

- **WHEN** the answer holds a name of one character, one of 64, and the domains `mail.example` and `passkeys.other.example`, which are not those of the address
- **THEN** each time the page shows the name with the address that was asked

#### Scenario: Settings without a domain of the mail

- **WHEN** the answer holds `address`, `name` and `passkeyDomain` that fit, and no `mailDomain`
- **THEN** the page shows the name with the address that was asked

#### Scenario: Settings that do not fit

- **WHEN** the answer 200 lacks `address`, `name` or `passkeyDomain`, names another address than the one that was asked, holds an empty name, one of spaces, one with a space at one end, one of 65 characters, one with a line feed, one with U+202E, one with U+2028, one with U+2029 or a number as the name, holds `Company.example`, `https://company.example` or `127.0.0.1` as one of the two domains, or holds `null`, an empty text or `*` as `mailDomain`
- **THEN** each time the step stays with the typed text and that message, and nothing of the answer is shown or kept

## ADDED Requirements

### Requirement: The page asks a server that names no domain of the mail for a code for any mail address

At the step of the address of a device that holds no connection, when the settings of the server hold no `mailDomain`, the page SHALL show one field with the label `메일 주소` and the description `이 주소로 코드를 보내요`, and the button `코드 받기`. A send with a mail address of 254 characters or fewer, whatever its domain is, SHALL send `POST /api/codes` with that address in lower case and without the spaces around it, and on the answer 202 SHALL show the step of the code. A mail address is a name, one `@` and a domain that holds a dot, in characters of ASCII and without a space, and its name holds no two dots in a row. A send with another text or with nothing SHALL send nothing, keep what was typed and show `메일 주소를 확인해 주세요` at the field.

#### Scenario: The step of the address at an open server

- **WHEN** a person sends the address of a server whose settings hold no `mailDomain`, on a device that holds no connection
- **THEN** the page shows the field with the label `메일 주소` and the description `이 주소로 코드를 보내요`, and the button `코드 받기`, and `회사 메일` stands nowhere on it

#### Scenario: Addresses of two domains at an open server

- **WHEN** a person of an open server types ` Lee@Other.example ` and presses `코드 받기`, and another one types an address of `company.example` of 254 characters and presses it
- **THEN** one `POST /api/codes` holds `lee@other.example` and one the second address, and each page shows the step of the code for the address that was sent

#### Scenario: A text that is no address at an open server

- **WHEN** a person of an open server sends `other.example`, `lee other@other.example`, `lee@`, `@other.example`, `lee@@other.example`, `lee..kim@other.example`, `lee@other`, `이영희@other.example`, nothing, and an address of `other.example` of 255 characters
- **THEN** no request went to the server, and each time the field keeps what was typed and shows the message `메일 주소를 확인해 주세요`
