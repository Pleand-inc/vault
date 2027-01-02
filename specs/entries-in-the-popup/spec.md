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

### Requirement: The list says that the site of the page has no login

Where the page can be filled, the popup does not say that the entries of an account are missing, as the spec `accounts-of-a-vault` tells it, no login of the vault is of the host of the page or of a host above it, with whatever scheme and port, the search field is empty or holds spaces alone, and no entries are chosen for another device, the list SHALL show the title `이 사이트` and under it the sentence `이 사이트의 로그인이 아직 없어요`, and under those the other entries with the title `다른 항목`. A key of a service is no login, whatever address it has. That group SHALL hold no button. Where no entries of an account are missing, a vault without an entry SHALL show that title and that sentence on a page that can be filled, whatever the search field holds, and not `저장된 항목이 없어요`. In each other case the list SHALL not show that sentence, and where no row fills the page and the search field is empty, its rows SHALL stand under the title `전체`.

#### Scenario: A site without a login

- **WHEN** the popup opens on `https://other.example/login`; and in another run with a vault that also holds the key S of a service with the address `https://other.example`
- **THEN** the list shows, from the top, the title `이 사이트`, the sentence `이 사이트의 로그인이 아직 없어요`, the title `다른 항목`, and the rows of L and of K, and in the other run of S too, it shows no title `전체`, and no button stands between the two titles

#### Scenario: A login of a host beside the page or below it

- **GIVEN** the vault also holds the login P of `https://login.other.example`
- **WHEN** the popup opens on `https://mail.other.example/`; and in another run on `https://other.example/`
- **THEN** in both runs the list shows the sentence `이 사이트의 로그인이 아직 없어요` under the title `이 사이트`, and the row of P under the title `다른 항목`

#### Scenario: A vault without an entry

- **WHEN** the vault holds no entry, and the popup opens on `https://other.example/login`, and the person then types `min` into the search field; in another run the popup opens on the settings page of the browser; and in another one on `https://other.example/login` on a device with a further account whose file does not open
- **THEN** before and after the typing the list shows the title `이 사이트` and the sentence `이 사이트의 로그인이 아직 없어요`, neither `저장된 항목이 없어요` nor a title `다른 항목`, and no button under the title; and in the other two runs it shows `저장된 항목이 없어요` and not that sentence

#### Scenario: Where the sentence does not stand

- **WHEN** the popup opens on `https://shop.example/login`; in other runs on `http://plain.example/`, on the settings page of the browser, on `https://shop.example:8443/login`, a page of the host of L with another port, on `https://mail.shop.example:8443/`, a page of a host below that of L with another port, on `https://other.example/login` with a vault that also holds a login of `http://other.example`, and on `https://other.example/login` on a device with a further account whose file does not open, and on one whose file the host names in `unread`; and in two more runs on `https://other.example/login`, where the person types `min` into the search field, or presses `보내기`
- **THEN** in each run the list shows no sentence `이 사이트의 로그인이 아직 없어요`; and in each but the first and the one with `min`, its rows stand under the title `전체`, and it shows no title `이 사이트`

#### Scenario: The search field is emptied again

- **WHEN** the popup is open on `https://other.example/login`, and the person types `min` into the search field and then takes the text out; and in another run types two spaces into it
- **THEN** the list shows the sentence again; and in the other run it shows the sentence, and the title `다른 항목` over the rows of L and of K

#### Scenario: A login is added

- **WHEN** the popup is open on `https://other.example/login`, and the person presses `+ 추가`, writes a user name and a password, and presses `저장`
- **THEN** the list shows the new login under `이 사이트` with `채우기`, and not the sentence

### Requirement: The list says how a login of the site gets in

Under the sentence `이 사이트의 로그인이 아직 없어요`, and nowhere else, the list SHALL show `다음에 로그인할 때 저장할지 물어요. + 추가로 직접 넣을 수도 있어요`. Where the extension does not ask about a sign-in at the page because the person chose `이 사이트는 묻지 않기` for its site, as the spec `logins-typed-at-a-site` tells a site, the list SHALL show `이 사이트에서는 저장할지 묻지 않아요. 설정에서 바꿀 수 있어요` in its place, and nowhere else. In a private window, where the extension takes no typed login, the list SHALL show `시크릿 창에서는 저장할지 묻지 않아요. + 추가로 직접 넣을 수 있어요` in the place of both, whatever the person chose for the site, and nowhere else.

#### Scenario: A site that is asked about

- **WHEN** the popup opens on `https://other.example/login`; in another run with a vault that holds no entry; and in another one after the person chose `이 사이트는 묻지 않기` at `https://www.other.co.kr`
- **THEN** in each run the list shows `다음에 로그인할 때 저장할지 물어요. + 추가로 직접 넣을 수도 있어요` under `이 사이트의 로그인이 아직 없어요`

#### Scenario: A site that is not asked about

- **WHEN** the person chose `이 사이트는 묻지 않기` at `https://www.other.co.kr`, and the popup opens on `https://www.other.co.kr/login`; and in another run on `https://login.other.co.kr/`
- **THEN** in both runs the list shows `이 사이트에서는 저장할지 묻지 않아요. 설정에서 바꿀 수 있어요` under `이 사이트의 로그인이 아직 없어요`, not `다음에 로그인할 때 저장할지 물어요. + 추가로 직접 넣을 수도 있어요`, and no button under the title `이 사이트`

#### Scenario: A private window

- **WHEN** the popup opens on `https://other.example/login` in a private window; and in another run on `https://www.other.co.kr/login` in a private window, after the person chose `이 사이트는 묻지 않기` at `https://www.other.co.kr`
- **THEN** in both runs the list shows `시크릿 창에서는 저장할지 묻지 않아요. + 추가로 직접 넣을 수 있어요` under `이 사이트의 로그인이 아직 없어요`, and neither of the other two sentences

#### Scenario: Without the first sentence

- **WHEN** the person chose `이 사이트는 묻지 않기` at `https://shop.example`, and the popup opens on `https://shop.example/login`; in other runs, without that choice, on `https://shop.example/login`, on `https://shop.example:8443/login`, on the settings page of the browser with a vault without an entry, and on `https://other.example/login`, where the person types `min` into the search field, or presses `보내기`
- **THEN** in each run, and on `https://shop.example/login` in a private window, the list shows none of `다음에 로그인할 때 저장할지 물어요. + 추가로 직접 넣을 수도 있어요`, `이 사이트에서는 저장할지 묻지 않아요. 설정에서 바꿀 수 있어요` and `시크릿 창에서는 저장할지 묻지 않아요. + 추가로 직접 넣을 수 있어요`

### Requirement: Rows that a search left have a title that says so

While the search field holds a text, which spaces alone are not, and none of the rows that it left fills the page, those rows SHALL stand under the title `검색 결과`, on a page that cannot be filled and while entries are chosen for another device too. Where one of them fills the page, the titles SHALL be `이 사이트` and `다른 항목`, as without a text. Where the text left no row of a vault that holds an entry, the list SHALL show `검색 결과가 없어요` and no title.

#### Scenario: A search that leaves no row that fills the page

- **WHEN** the popup is open on `https://other.example/login`, and the person types `min` into the search field; in another run on the settings page of the browser; and in a third run on `https://other.example/login` after a press on `보내기`
- **THEN** in each run the row of L stands under the title `검색 결과`, and the list shows no title `전체` and no title `다른 항목`

#### Scenario: A search that leaves a row that fills the page

- **WHEN** the popup is open on `https://shop.example/login`, the name of K holds the letters `sh`, and the person types `sh` into the search field; and in another run the whole name of K
- **THEN** the row of L stands under the title `이 사이트` and the row of K under the title `다른 항목`; and in the other run the row of K stands under the title `검색 결과`

#### Scenario: A search that leaves no row

- **WHEN** the popup is open on `https://other.example/login`, and the person types a text that no entry holds
- **THEN** the list shows `검색 결과가 없어요`, and no title
