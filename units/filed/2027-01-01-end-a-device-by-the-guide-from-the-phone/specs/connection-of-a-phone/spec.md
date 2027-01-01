## MODIFIED Requirements

### Requirement: An app whose key is gone asks to be connected again

When the app has the file of its connection and the keychain says that it holds no key of the account, the app SHALL send `POST /api/devices/<id>:end` for itself, without regard to the answer, remove the rest of the connection, and show the step of the server with `이 iPhone을 다시 연결해 주세요`. It SHALL keep the connection when the person cancelled the question, or when the keychain fails in another way.

#### Scenario: A key that is gone

- **WHEN** the item of the key of the account is removed from the keychain and the app is opened
- **THEN** it sends one `POST /api/devices/<id>:end` with its own identifier and no other request, it shows the step of the server with that sentence, its files and its keychain hold no part of the connection, and the list on D shows the iPhone no longer

#### Scenario: A server that is away

- **WHEN** the item is removed, and the server does not answer
- **THEN** the app sends that one request alone, and shows that same step within 10 seconds

#### Scenario: A keychain that fails

- **WHEN** the person cancels the question, and in a second run the keychain answers with another fault than that the item is not there
- **THEN** each time the app shows `열기`, and the next opening shows the approvals
