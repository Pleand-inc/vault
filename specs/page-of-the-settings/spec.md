# page-of-the-settings

## Purpose

States in which order the settings page of the extension shows its parts.

## Requirements

### Requirement: The settings of each day stand before what is done in trouble

With an open vault the page SHALL show its cards in this order: `패스키`, `자동 잠금`, `다른 기기`, `묻지 않는 사이트`, `마스터 비밀번호 변경`, `복구 키 재발급`, the card for a new master password by the recovery key, `백업 내보내기`, `백업에서 복원`, `앱 업데이트`. It SHALL leave out a card that does not apply. A card that asks for an answer, such as the one for the settings that changed, SHALL stand before them. With a locked vault `잠금 해제` SHALL stand before each of them.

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

#### Scenario: A site that is not asked about

- **WHEN** the page is opened with an open vault that has a master password, and `이 사이트는 묻지 않기` was pressed at a site; and then the vault locks while the page stands open
- **THEN** the card `묻지 않는 사이트` stands between `다른 기기` and `마스터 비밀번호 변경`; and the page has it no longer after the lock

### Requirement: The way to the account stands at the top

The link `회사 계정` SHALL stand in the head of the page beside the state of the vault, whatever that state is.

#### Scenario: The top of the page

- **WHEN** the page is opened without a host, without a vault, with a locked one and with an open one, in a window 390 pixels wide and in one 1100 pixels wide
- **THEN** each time the link is in the head of the page, inside the window without a move of the page, and leads to the page of the account

### Requirement: The page lists the sites that are not asked about

The card `묻지 않는 사이트` SHALL list each site at which `이 사이트는 묻지 않기` was pressed in this browser, in the order of their names, each with a button `다시 묻기` whose name for a screen reader holds the site.

#### Scenario: Three presses

- **WHEN** the person pressed `이 사이트는 묻지 않기` at `login.shop.co.kr` and then at `www.example.co.kr`, opens the page, presses it at `other.co.kr` in another tab, and comes back to the page
- **THEN** the card lists `example.co.kr` and `shop.co.kr` at first, and `example.co.kr`, `other.co.kr` and `shop.co.kr` after that, and their buttons have the names `example.co.kr 다시 묻기`, `other.co.kr 다시 묻기` and `shop.co.kr 다시 묻기`

### Requirement: `다시 묻기` brings the questions of a site back

A press on `다시 묻기` SHALL take that site alone out of the list, and the page SHALL say `이제 <site>에서 다시 물어요`. The extension SHALL then ask again whether to keep a login of that site, also for a user name for which `닫기` was pressed before.

#### Scenario: One of two sites

- **WHEN** the person pressed `닫기` for `kim` and then `이 사이트는 묻지 않기` for `lee` at `example.co.kr`, and `이 사이트는 묻지 않기` at `other.co.kr`, presses `다시 묻기` beside `example.co.kr`, and signs in as `kim` at each of the two
- **THEN** the page says `이제 example.co.kr에서 다시 물어요` and lists `other.co.kr` alone, and the question is shown at `example.co.kr` and not at `other.co.kr`

#### Scenario: The only site

- **WHEN** the list holds `example.co.kr` alone, and the person presses `다시 묻기` beside it
- **THEN** the card is gone, and the page says `이제 example.co.kr에서 다시 물어요`

### Requirement: The focus goes on after `다시 묻기`

After a press on `다시 묻기` the focus SHALL go to the button of the site that follows in the list, to that of the last one where none follows, and to `지금 잠그기` where the list is empty.

#### Scenario: Four sites

- **WHEN** the list holds `example.co.kr`, `other.co.kr`, `shop.co.kr` and `travel.co.kr`, and the person presses `다시 묻기` beside `other.co.kr`, then beside `travel.co.kr`, then beside `shop.co.kr` and then beside `example.co.kr`
- **THEN** the focus is on the button of `shop.co.kr` after the first press and after the second one, on that of `example.co.kr` after the third one, and on `지금 잠그기` after the fourth one

### Requirement: The card that restores a backup stands inside a narrow window

In a window 320 CSS pixels wide the field of the file in the card `백업에서 복원` SHALL stand inside the card, and the page SHALL not scroll sideways for that card, before a file is chosen and after one is, whatever the length of its name.

#### Scenario: The states that show the card

- **WHEN** the page is opened without a vault, with a locked one and with an open one that has no site and no paired device to list, in a window 320 CSS pixels wide
- **THEN** each time the page shows the card, the field of the file begins and ends between the two sides of the card, and the page does not scroll sideways

#### Scenario: A file with a long name

- **WHEN** a file whose name has 107 characters without a space is chosen in that card, in such a window and in each of those states
- **THEN** the field begins and ends between the two sides of the card, and the page does not scroll sideways
