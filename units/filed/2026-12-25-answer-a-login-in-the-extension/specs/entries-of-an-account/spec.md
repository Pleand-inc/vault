## MODIFIED Requirements

### Requirement: Nothing of an entry is kept or sent in clear

The device SHALL send of an entry only its identifier, its version, its mark of deletion and its ciphertext, and of an entry of a company also what the spec `entries-of-a-company` names. For an approval, as the spec `approvals-in-the-extension` gives the sealed answers, it SHALL send of a key or a login that its person approved the fields that the answer of `승인` holds, of a key that it does not give its name, its environment and the reason in the answer of `이유 보내기`, and nothing of a login that it does not give. The device SHALL keep in the storages of the extension no field of an entry.

#### Scenario: The requests and the storages after a match

- **WHEN** D1 matched entries whose title, address, user name, password, note, times and a field that the extension does not know hold known texts, and each request of the match and each storage of the extension is read
- **THEN** none holds one of those texts, in clear, in base64 or in base64url

#### Scenario: The answer to an approval of a key

- **WHEN** the person of D1 approves a key whose name, address, user name, password and note hold known texts, and each request and each storage of the extension is read after it
- **THEN** none holds one of those texts, in clear, in base64 or in base64url

#### Scenario: A key that nobody approved

- **WHEN** an approval of a key that the vault of D1 holds waits for 2 minutes while the popup of D1 is open, and the person presses nothing
- **THEN** D1 sent no `PUT /api/approvals/<id>`

#### Scenario: Keys that are not given

- **WHEN** the vault of D1 holds two keys of one name whose addresses, user names, passwords and notes hold known texts, the person presses `이유 보내기` at an approval of that name, and the answer is opened
- **THEN** it holds the name, the environment and the reason of the key and none of those texts, and no request and no storage of the extension holds one of them or the name, in clear, in base64 or in base64url

#### Scenario: The answer to an approval of a login

- **WHEN** the card on D1 lists two logins whose titles, addresses, user names, passwords and notes hold known texts, the person picks one, waits for 2 minutes and presses `승인`, and each request and each storage of the extension is read after it
- **THEN** D1 sent no `PUT /api/approvals/<id>` before the press, and no request and no storage holds one of those texts, in clear, in base64 or in base64url

#### Scenario: A login at a refusal

- **WHEN** the card on D1 lists a login whose title, address, user name, password and note hold known texts, the person presses `거절`, and each request and each storage of the extension is read after it
- **THEN** D1 sent one `PUT /api/approvals/<id>` with `answer` null, and no request and no storage holds one of those texts, in clear, in base64 or in base64url

#### Scenario: The requests for an entry of a company

- **WHEN** D1 shares the entries of a company, and sends an entry of the company whose fields hold known texts
- **THEN** the path of the `PUT` holds the identifiers of the company and of the entry, its body the version, the mark of deletion, the generation and the ciphertext alone, and no request and no storage of the extension holds one of those texts, in clear, in base64 or in base64url
