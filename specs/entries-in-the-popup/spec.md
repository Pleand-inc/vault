# entries-in-the-popup

## Purpose

States how a person writes an entry on the edit screen of the popup and what the rows of the list offer.

The edit screen is the one that `+ 추가` opens for a new entry and a press on a row for the entry of that row. A login is an entry that is no key of a service. In the scenarios the vault is open and holds the login L of `https://shop.example` with the user name `minji` and a password, and the key K.

## Requirements

### Requirement: A new entry starts at its first empty field

When the edit screen opens for a new entry, the focus SHALL be in the first of `이름` and `아이디` that is empty.

#### Scenario: On a site

- **WHEN** the person presses `+ 추가` on `https://shop.example/join`
- **THEN** `이름` holds `shop.example`, `사이트 주소` holds the address of the site, and the focus is in `아이디`

#### Scenario: On a page without a site

- **WHEN** the person presses `+ 추가` on the settings page of the browser
- **THEN** `이름` is empty and has the focus

### Requirement: The password of an entry is typed once

The edit screen SHALL have one field for a password that is typed. Its label SHALL be `비밀번호` for a new entry and `새 비밀번호` for one that is there, and an empty field of the latter SHALL leave the saved password as it is.

#### Scenario: A new login

- **WHEN** the person types a user name and, under `비밀번호`, a password once each and presses `저장`
- **THEN** the vault holds a login with that user name and that password

#### Scenario: An entry that is there

- **WHEN** the person opens L, and in another run K, changes its name and presses `저장`, and then opens it again, types a password under `새 비밀번호` and presses `저장`
- **THEN** the entry holds the password of before after the first press, and the typed one after the second

### Requirement: `보기` shows a typed password of a login

The field for the password of a login SHALL conceal what it holds until the person presses `보기` beside it, and SHALL conceal it again at a press on `숨기기` or `저장` and whenever the edit screen opens. A press on `보기` SHALL change nothing that the field holds, and SHALL not bring the saved password into it. While the field shows a password, it SHALL ask the browser to check no spelling in it and to keep nothing of it for later fields. The field for the value of a key SHALL have no such button.

#### Scenario: Shown and concealed

- **WHEN** the person types a password for a new login, and in another run under `새 비밀번호` of L, presses `보기` and then `숨기기`
- **THEN** the field shows the characters after the first press, conceals them after the second, and holds the same password throughout

#### Scenario: An empty field of a login that is there

- **WHEN** the person opens L and presses `보기` beside the empty field `새 비밀번호`
- **THEN** the field stays empty

#### Scenario: What the browser is asked while a password is shown

- **WHEN** the person types a password for a new login and presses `보기`, and in another run presses `만들기`
- **THEN** the field has `spellcheck` with `false` and `autocomplete` with `off`

#### Scenario: A press on `저장`

- **WHEN** the person shows the typed password of a new login and presses `저장` with a site address that cannot be read
- **THEN** the edit screen stays with its message, the field conceals the password and still holds it, and the button is called `보기`

#### Scenario: The next opening

- **WHEN** the person shows the typed password, presses `취소` and then `+ 추가`, and in another run opens L
- **THEN** the field is empty and conceals what is typed into it, and the button is called `보기`

#### Scenario: A key

- **WHEN** the person opens K
- **THEN** the edit screen shows no `보기` for the field, and the field conceals what is typed into it

### Requirement: A shown password does not leave the form by the clipboard

A press to copy, to cut or to drag what the field for the password holds SHALL take nothing out of it, and the form SHALL say `비밀번호는 복사할 수 없어요. 저장한 뒤 사이트에서 채우기를 눌러 주세요`.

#### Scenario: A made password that a person tries to take to a site

- **WHEN** the person presses `만들기` and then copies what the field shows, and in other runs cuts and drags it
- **THEN** the clipboard is as it was, the field holds the same password, and the form shows that sentence

### Requirement: `만들기` writes a made password into the form of a new login

`만들기` SHALL stand after `보기` beside the password of a new login. A press SHALL write a password into the field in place of what it held and show it. A made password SHALL have 15 characters, drawn from the lower-case and the upper-case letters `a` to `z`, the digits and `!@#$`, one of each of the four and the others from all 66 alike, and each draw SHALL come from the random source that the browser has for secrets. The press SHALL write nothing into the vault, and SHALL take away the message of the form, whatever it said. The edit screen of an entry that is there SHALL have no such button.

#### Scenario: The place of the button

- **WHEN** the person presses `+ 추가`
- **THEN** the field `비밀번호`, `보기` and `만들기` follow each other in this order

#### Scenario: A password that was typed before

- **WHEN** the person types a password for a new login and then presses `만들기`
- **THEN** the field holds a made password in place of the typed one

#### Scenario: A message that the form shows

- **WHEN** the person presses `저장` for a new login without a password, and in another run for one with a site address that cannot be read, and then `만들기`
- **THEN** the form shows the message of what is wrong after the first press and no message after the second

#### Scenario: The source of a made password

- **WHEN** two passwords are made while the random source of the browser for secrets gives the same bytes for both, and a third with other bytes
- **THEN** the first two are the same, the third differs, and the source was asked 15 times or more for each of them

#### Scenario: Two presses

- **WHEN** the person presses `만들기` twice for a new login
- **THEN** the field shows 15 characters of the four kinds after each press, the two passwords differ, and the vault is as it was

#### Scenario: A thousand made passwords

- **WHEN** the person presses `만들기` 1,000 times
- **THEN** no password comes twice, each holds the four kinds, each of the 66 characters occurs 100 times or more, no other character does, and each of the 15 places held a character of each of the four kinds

#### Scenario: A made password that is saved

- **WHEN** the person presses `만들기` and then `저장`
- **THEN** the vault holds a login with the password that the field showed

#### Scenario: An entry that is there

- **WHEN** the person opens L, and then K
- **THEN** neither edit screen shows `만들기`

### Requirement: The ends of the form stay in sight

`취소`, `저장` and the message of the form SHALL be inside the popup whatever part of the form it shows. No field and no button that the Tab key brings the focus to SHALL be covered by them, and neither SHALL the devices that a press on `다른 기기로 보내기` lists.

#### Scenario: A form that is longer than the popup

- **WHEN** the edit screen of a new entry, and in another run that of L, is opened in a popup that is lower than the form
- **THEN** `취소` and `저장` are inside the popup at the opening and after the form was moved to its end

#### Scenario: A message

- **WHEN** the person presses `저장` in such a popup for a new entry without a password, and in another run for L with a site address that cannot be read
- **THEN** the message is inside the popup, also after the form was moved to its start and to its end

#### Scenario: Going through the fields by the keyboard

- **WHEN** the person goes from the first field to the last one and back with the Tab key in such a popup, and in another run while a message stands
- **THEN** each field, and each button on the way, is whole between the head of the popup and what stands at its bottom while it has the focus

#### Scenario: The devices to send to

- **WHEN** the person moves the form of L to its end in such a popup and presses `다른 기기로 보내기`
- **THEN** what the press opens is whole between the head of the popup and what stands at its bottom

### Requirement: A row says what its button copies

The button of a row that copies the user name of the entry SHALL be called `아이디 복사`.

#### Scenario: A row with a user name

- **WHEN** the list shows L
- **THEN** its row has a button `아이디 복사`, and a press copies `minji`

### Requirement: `채우기` is the one main button of the list

Of `+ 추가`, `보내기`, the buttons of the head and the buttons of the rows, the list SHALL draw each `채우기` with the background of the accent color, and no other. `+ 추가` SHALL have the background and the border that `취소` of the edit screen has. `설치` in the bar of an update, which stands above the list, SHALL keep the background of the accent color.

#### Scenario: A page with two logins of its site

- **GIVEN** the vault also holds the login M of `https://shop.example`
- **WHEN** the popup opens on `https://shop.example/login`
- **THEN** `채우기` of the row of L and of the row of M have the background of the accent color
- **AND** `+ 추가`, `보내기`, `사용 기록`, `잠금`, `설정`, each `아이디 복사` and the button of each row that opens its entry do not

#### Scenario: A page without a login of its site

- **WHEN** the popup opens on `https://other.example/`
- **THEN** the list shows no `채우기`, and none of `+ 추가`, `보내기`, `사용 기록`, `잠금`, `설정`, each `아이디 복사` and the button of each row that opens its entry has the background of the accent color

#### Scenario: `+ 추가` beside an ordinary button

- **WHEN** the popup opens on `https://shop.example/login`, and the person then presses `+ 추가`
- **THEN** the background and the border that `+ 추가` had in the list are those of `취소` on the edit screen

#### Scenario: The bar of an update above the list

- **WHEN** the bar of an update shows while the popup is open on `https://shop.example/login`
- **THEN** `설치` and `채우기` of the row of L have the background of the accent color

### Requirement: The buttons beside `채우기` are drawn without a border

`아이디 복사` of a row, `보내기` and the buttons of the head SHALL have no border that is seen and no background of their own while neither the pointer is over them nor the focus of the keyboard is on them. Each SHALL have, while the pointer is over it, a background that is neither that of the page nor that of the row that it stands in. Each SHALL have, while the focus of the keyboard is on it, the border that `+ 추가` has with that focus, in the accent color. Each SHALL keep its place: `사용 기록`, `잠금` and `설정` in that order in the head, `보내기` between the search field and `+ 추가`, and `아이디 복사` after `채우기` in its row.

#### Scenario: The buttons as the list opens

- **WHEN** the popup opens on `https://shop.example/login` and the pointer is over no button
- **THEN** `아이디 복사` of the row of L, `보내기`, `사용 기록`, `잠금` and `설정` each have a border without a color and no background of their own
- **AND** from left to right the head shows `사용 기록`, `잠금` and `설정`, the line of the search shows the search field, `보내기` and `+ 추가`, and the row of L shows `채우기` and `아이디 복사`

#### Scenario: The pointer over such a button

- **WHEN** the pointer moves over `설정`, over `보내기` and over `아이디 복사` of the row of L, and then off them
- **THEN** each has, while the pointer is over it, a background that is neither that of the page nor that of the row of L, and `설정` has no background of its own after

#### Scenario: The focus of the keyboard on such a button

- **WHEN** the focus of the keyboard goes from the search field back to `설정`, and then forward over the search field to `보내기`, to `+ 추가` and on to `아이디 복사` of the row of L
- **THEN** `설정`, `보내기` and `아이디 복사` each have, while the focus is on them, a border of the color and the width of the one that `+ 추가` has with the focus, which is in the accent color, and `설정` has a border without a color after the focus left it

### Requirement: The head has the background of the page

The head of the popup SHALL have the background color of the page under it.

#### Scenario: The list and the edit screen

- **WHEN** the popup shows the list, and when it shows the edit screen of a new entry
- **THEN** each time the background color of the head is that of the page

### Requirement: A row of the site stands apart from the other rows

The row of a login that the page can be filled with SHALL have a background other than that of the list, also while entries are chosen for another device. The row of another entry SHALL have no border, the background of the list while the pointer is not over it, and under the pointer a background that is neither that of the list nor that of a row of a login that the page can be filled with.

#### Scenario: Both kinds of rows in one list

- **WHEN** the popup opens on `https://shop.example/login` and the pointer is over no row
- **THEN** the row of L has a background other than that of the list, and the row of K has the background of the list and no border

#### Scenario: The pointer over a row of another entry

- **WHEN** the popup is open on `https://shop.example/login` and the pointer moves over the row of K, and then off it
- **THEN** while the pointer is over it, the row of K has a background that is neither that of the list nor that of the row of L, and the background of the list after

#### Scenario: Entries are chosen for another device

- **WHEN** the popup is open on `https://shop.example/login` and the person presses `보내기`
- **THEN** the row of L shows no `채우기` and has a background other than that of the list
