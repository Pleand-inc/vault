## ADDED Requirements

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
