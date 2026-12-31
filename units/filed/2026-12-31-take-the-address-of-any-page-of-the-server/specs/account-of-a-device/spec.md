## MODIFIED Requirements

### Requirement: The page asks for the address of the server of the company

On a device that holds no connection, with the vault unlocked, the page SHALL show the step of the server: the heading `회사 계정에 연결`, one field with the label `회사 서버 주소` and the description `회사 금고 사이트의 주소를 넣어 주세요`, and the button `서버 찾기`. The step SHALL have the same field with the same description on a device whose connection holds no server.

#### Scenario: The step of the server

- **WHEN** the page is opened on a device that holds no connection
- **THEN** it shows the heading `회사 계정에 연결`, the field `회사 서버 주소`, empty and with the description `회사 금고 사이트의 주소를 넣어 주세요`, and the button `서버 찾기`, and no other field, such as one for a mail address

#### Scenario: The step on a device whose connection holds no server

- **WHEN** the page is opened on a device whose connection holds no server
- **THEN** it shows the field `회사 서버 주소`, empty and with the description `회사 금고 사이트의 주소를 넣어 주세요`

### Requirement: The page asks for the settings of the server at the address that the person sent

A send at the step of the server SHALL read the typed text without the spaces around it, and with `https://` before it when it names no scheme. When the text is then an `https` address, or an `http` address of `127.0.0.1`, that names no user, the page SHALL send `GET /api/settings` to the origin of that address, whatever path, query and fragment the text holds, and SHALL send none of the three. For another text it SHALL send nothing and show `주소를 확인해 주세요. 예: vault.example.com` at the field.

#### Scenario: Forms of one address

- **WHEN** a person sends `https://vault.company.example`, ` Vault.Company.example/ ` and `vault.company.example`, and then `http://127.0.0.1:4010` and `vault.company.example:8443`
- **THEN** each of the first three sends one `GET /api/settings` to `https://vault.company.example`, the fourth one to `http://127.0.0.1:4010`, and the fifth one to `https://vault.company.example:8443`

#### Scenario: The address of a page of the server

- **WHEN** a person sends `https://vault.company.example/install`, `vault.company.example/devices?settings=account` and `https://vault.company.example/#how-to-begin`, and then `http://127.0.0.1:4010/install`
- **THEN** each of the first three sends one `GET /api/settings` to `https://vault.company.example` and the page shows `https://vault.company.example` as the address of the server, the fourth one sends it to `http://127.0.0.1:4010`, and no request holds `install`, `devices`, `account` or `how-to-begin`

#### Scenario: Texts that are no address of a server

- **WHEN** a person sends nothing, `http://vault.company.example`, `http://vault.company.example/install`, `https://name@vault.company.example`, `name@company.example`, `https://name@vault.company.example/install` and `ftp://vault.company.example`
- **THEN** no request is sent, and each time the field keeps what was typed and shows `주소를 확인해 주세요. 예: vault.example.com`
