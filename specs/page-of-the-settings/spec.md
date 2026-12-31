# page-of-the-settings

## Purpose

States in which order the settings page of the extension shows its parts.

## Requirements

### Requirement: The settings of each day stand before what is done in trouble

With an open vault the page SHALL show its cards in this order: `패스키`, `자동 잠금`, `다른 기기`, `마스터 비밀번호 변경`, `복구 키 재발급`, the card for a new master password by the recovery key, `백업 내보내기`, `백업에서 복원`, `앱 업데이트`. It SHALL leave out a card that does not apply. A card that asks for an answer, such as the one for the settings that changed, SHALL stand before them. With a locked vault `잠금 해제` SHALL stand before each of them.

#### Scenario: With a master password

- **WHEN** the page is opened with an open vault that has a master password and no passkey, on a device that can hold one
- **THEN** its cards are `패스키`, `자동 잠금`, `다른 기기`, `마스터 비밀번호 변경`, `복구 키 재발급`, `백업 내보내기`, `백업에서 복원` and `앱 업데이트`, in this order

#### Scenario: Without a master password

- **WHEN** the page is opened with an open vault that has a passkey and no master password
- **THEN** its cards are `패스키`, `자동 잠금`, `다른 기기`, `복구 키 재발급`, the card for a new master password by the recovery key, `백업 내보내기`, `백업에서 복원` and `앱 업데이트`, in this order

#### Scenario: Settings that changed

- **WHEN** the page is opened with an open vault, and settings of its keys changed that wait for an answer
- **THEN** the card with the button `바뀐 설정 따르기` is the first

#### Scenario: A locked vault

- **WHEN** the page is opened with a locked vault that has a master password
- **THEN** its cards are `잠금 해제`, `자동 잠금`, the card for a new master password by the recovery key, `백업 내보내기`, `백업에서 복원` and `앱 업데이트`, in this order

### Requirement: The way to the account stands at the top

The link `회사 계정` SHALL stand in the head of the page beside the state of the vault, whatever that state is.

#### Scenario: The top of the page

- **WHEN** the page is opened without a host, without a vault, with a locked one and with an open one, in a window 390 pixels wide and in one 1100 pixels wide
- **THEN** each time the link is in the head of the page, inside the window without a move of the page, and leads to the page of the account
