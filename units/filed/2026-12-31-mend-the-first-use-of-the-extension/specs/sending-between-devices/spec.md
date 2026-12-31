## ADDED Requirements

### Requirement: The settings page tells an open vault that does not receive yet from a locked one

The settings page SHALL show the card `다른 기기` with an open vault alone. The card SHALL say `항목을 받을 준비를 하고 있어요` while the extension does not receive and gave no reason for it. When it could not start to receive, the card SHALL say so with the reason, and while it receives, under which name the others see this device. A press on `연결 요청 받기` in the meantime SHALL wait for the start and then wait for a request, and SHALL not say that the vault is locked.

#### Scenario: Right after the vault was opened

- **WHEN** the settings page shows an open vault before the extension receives, and the extension then begins to
- **THEN** the card says `항목을 받을 준비를 하고 있어요`, and then the name under which the others see this device, and at no time that the vault is locked

#### Scenario: A start that failed

- **WHEN** the extension could not start to receive
- **THEN** the card says `받기를 시작하지 못했어요: ` with the reason

#### Scenario: A locked vault

- **WHEN** the settings page is opened with a locked vault
- **THEN** it shows no card `다른 기기`

#### Scenario: A press before the start

- **WHEN** the person presses `연결 요청 받기` with an open vault before the extension receives
- **THEN** the extension receives and waits for a request
