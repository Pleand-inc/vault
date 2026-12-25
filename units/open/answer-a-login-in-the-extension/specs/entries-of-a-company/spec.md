## MODIFIED Requirements

### Requirement: The server gets nothing of an entry of a company in clear

The device SHALL send of an entry of a company only its company, its identifier, its version, its generation, its mark of deletion and its ciphertext, and of a key or a login of a company also what the spec `entries-of-an-account` lets it send of one for an approval.

#### Scenario: The requests of a company

- **WHEN** D1 sent a login and a key of A in which each field but `id` and `company` holds a known value, the times, the environment, the level and `passwordToChangeSince` among them, the key turned, and D1 wrote them again
- **THEN** no request of D1 holds one of those values, in clear, in base64 or in base64url, and the body of each `PUT` has the fields `version`, `deleted`, `generation` and `ciphertext` alone

#### Scenario: A key of a company that is given for an approval

- **WHEN** E1 holds a key of A whose fields hold known values, Q presses `승인` at an approval of that key, and the request is read and its answer opened
- **THEN** the body of the `PUT /api/approvals/<id>` has the field `answer` alone, the request holds none of those values and not the identifier of A, in clear, in base64 or in base64url, and the answer holds the key without its company

#### Scenario: Keys of a company that are not given for an approval

- **WHEN** E1 holds two keys of A of one name and one environment whose fields hold known values, Q presses `이유 보내기` at an approval of that name and environment, and the request is read and its answer opened
- **THEN** the body of the `PUT /api/approvals/<id>` has the field `answer` alone, the request holds none of those values and not the identifier of A, in clear, in base64 or in base64url, and the answer holds the name, the environment and the reason `two-keys` and no other of those values

#### Scenario: A login of a company that is given for an approval

- **WHEN** E1 holds a login of A whose fields hold known values, Q presses `승인` at an approval of a login for its site, and the request is read and its answer opened
- **THEN** the body of the `PUT /api/approvals/<id>` has the field `answer` alone, the request holds none of those values and not the identifier of A, in clear, in base64 or in base64url, and the answer holds the login without its company
