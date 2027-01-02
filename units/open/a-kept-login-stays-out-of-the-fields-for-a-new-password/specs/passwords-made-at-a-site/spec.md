## ADDED Requirements

### Requirement: A kept login is filled into a field for the present password alone

A field for a password in sight that is not a field for a new password is a field for the present password. A kept login is a login that a file of the vault holds and that is no made login of the page, so that a login that was made there before the browser was closed is a kept one.

A fill of a kept login SHALL write its password into the first field for the present password in sight of the page, and its user name into the field for the user name that stands before that field in its form. It SHALL write into no field for a new password. This SHALL hold for each way of a fill: a press of the icon, a row of the menu of a field, `채우기` in the popup, and a login that another device gave.

Where the page has password fields in sight and each of them is a field for a new password, the fill SHALL write nothing, neither a password nor a user name. Where the page has no password field in sight, the fill SHALL write the user name into the field for a user name of the page, as it does for a page that asks for the user name alone.

The fill of a made login of the page SHALL write its password into the first password field in sight of the page, whatever that field takes.

#### Scenario: Forms and the field that takes the kept password

- **GIVEN** the vault is open and holds the one login L of the site
- **WHEN** the password fields of the one form of a page are, in their order, each row of the first column, where `n` stands for the mark `new-password`, `c` for `current-password` and `-` for none, and the person presses `채우기` of L in the popup
- **THEN** the second column gives the place of the one field that holds the password of L, and each other password field is empty

| Fields | Place |
| --- | --- |
| `-` | 1 |
| `c` | 1 |
| `c`, `n`, `n` | 1 |
| `-`, `-`, `-` | 1 |
| `n`, `c` | 2 |
| `-`, `c` | 2 |
| `-`, `-`, `-`, `-` | 1 |
| `n` | none |
| `n`, `n` | none |
| `-`, `-` | none |

#### Scenario: A form for a second account

- **GIVEN** the vault is open and holds the one login L of the site, and a page of the site holds one form with a field for a user name and two unmarked password fields
- **WHEN** the person types another user name than the one of L into the form and presses `채우기` of L in the popup
- **THEN** the field for the user name holds what the person typed, and both password fields are empty

#### Scenario: A form for a new account before the form that signs in

- **GIVEN** the vault is open and holds the one login L of the site, and a page holds a form with a field for a user name and two unmarked password fields, and after it a form with a field for a user name and one password field
- **WHEN** the person presses `채우기` of L in the popup, and in another run the icon of the password field of the second form
- **THEN** the second form holds the user name and the password of L, and no field of the first form holds a character

#### Scenario: A row of the menu of a field

- **GIVEN** the vault is open and holds the two logins L and K of the site, and a page holds a form with a field for a user name and two unmarked password fields, and after it a form with a field for a user name and one password field
- **WHEN** the person presses the icon of the password field of the second form and the row of K in the menu
- **THEN** the second form holds the user name and the password of K, and no field of the first form holds a character

#### Scenario: A login that another device gave

- **GIVEN** a Mac with connected commands and a locked vault
- **WHEN** the person presses the icon on a page whose one form holds a field for a user name and two unmarked password fields, and in another run on a page that holds that form and after it a form with a field for a user name and one password field, and the other device gives the login
- **THEN** in the first run no field holds a character, and in the other run the second form holds the user name and the password of that login and no field of the first form holds a character

#### Scenario: A field for the present password that is out of sight

- **GIVEN** the vault is open and holds the one login L of the site, and a page holds a form whose one password field is not in sight, and after it a form with a field for a user name and one password field in sight
- **WHEN** the person presses `채우기` of L in the popup
- **THEN** the second form holds the user name and the password of L, and the field that is not in sight is empty

#### Scenario: A page that asks for the user name alone

- **GIVEN** the vault is open and holds the one login L of the site, and a page holds one field that is marked `username` and no password field
- **WHEN** the person presses `채우기` of L in the popup
- **THEN** the field holds the user name of L

#### Scenario: A login that was made on the page

- **GIVEN** the vault holds no login of the site, and the person made a password in a form with two unmarked password fields, signed up and was refused by the site, which shows the form again without a value
- **WHEN** the person presses the icon of the field for the user name of the form
- **THEN** the first password field holds the password of the made login

### Requirement: A fill that writes nothing for want of a field for the present password says so

Where `채우기` in the popup wrote nothing because each password field in sight of the page is a field for a new password, the popup SHALL say `새 비밀번호를 받는 입력란이라 채우지 않았어요. 로그인 화면에서 다시 눌러 주세요`. It SHALL say that sentence for that reason alone: a fill that wrote nothing for want of any field keeps the sentence that it has. The popup SHALL show that sentence for 5 seconds, also where it says it after an unlock, as the requirement `An unlock from a field that takes no kept login says so in the popup` has it. Each other sentence that the popup says after `채우기` SHALL show for less than 3 seconds. Where a login that another device gave wrote nothing for that reason, the box SHALL show `이 페이지에 채울 입력창이 없어요. 로그인 화면에서 다시 눌러 주세요` and `닫기`, as the requirement `The box says when the page has nothing to fill` of the spec `logins-that-ask-another-device` says of a page without a field.

#### Scenario: `채우기` at a form for a second account

- **GIVEN** the vault is open and holds the one login L of the site, and a page holds one form with a field for a user name and two unmarked password fields
- **WHEN** the person presses `채우기` of L in the popup
- **THEN** the popup says `새 비밀번호를 받는 입력란이라 채우지 않았어요. 로그인 화면에서 다시 눌러 주세요`

#### Scenario: The sentence stands long enough to be read

- **GIVEN** the vault holds the one login L of the site, and a page holds one form with a field for a user name and two unmarked password fields
- **WHEN** in one run the person presses `채우기` of L in the popup of an open vault, and in a second presses the grey icon of the field for the user name and gives the master password in the popup
- **THEN** in each run the popup shows `새 비밀번호를 받는 입력란이라 채우지 않았어요. 로그인 화면에서 다시 눌러 주세요` for at least 4 and at most 7 seconds

#### Scenario: `채우기` at a page without a field

- **GIVEN** the vault is open and holds the one login L of the site, and a page of the site shows a text and no field
- **WHEN** the person presses `채우기` of L in the popup
- **THEN** the popup says `이 페이지에서 아이디와 비밀번호 입력란을 찾지 못했어요`, and shows it for less than 3 seconds

#### Scenario: `채우기` at a form that signs in

- **GIVEN** the vault is open and holds the one login L of the site, and a page holds one form with a field for a user name and one password field
- **WHEN** the person presses `채우기` of L in the popup
- **THEN** the form holds the user name and the password of L, and the popup did not say `새 비밀번호를 받는 입력란이라 채우지 않았어요. 로그인 화면에서 다시 눌러 주세요`

#### Scenario: The box after a login of another device

- **GIVEN** a Mac with connected commands and a locked vault, and a page whose one form holds a field for a user name and two unmarked password fields
- **WHEN** the person presses the icon, and the other device gives the login
- **THEN** the box shows `이 페이지에 채울 입력창이 없어요. 로그인 화면에서 다시 눌러 주세요` and `닫기`

### Requirement: The field for a user name of a form that takes a new password alone has the icon for a made login alone

A form takes a new password alone where it has password fields in sight and each of them is a field for a new password. The fields of a page that are in no form are read as one form.

With an open vault, the field for a user name of such a form SHALL have the icon only where the page has a made login. A press of that icon SHALL do what it does where the logins of the page are the made ones alone, and SHALL fill no kept login and show no row of one.

The fields for a user name and for the present password of a form that has a field for the present password in sight SHALL have the icon where the vault holds a login that fits the page, as the fields of a form that signs in have it.

Where a fill of a kept login would write nothing into the page, because each password field in sight of the page is a field for a new password, no field of the page SHALL have the icon for a kept login, also not a field for a user name of a form without a password field.

#### Scenario: A form for a second account at a site with a kept login

- **GIVEN** the vault is open and holds the one login L of the site
- **WHEN** a page of the site shows one form with a field for a user name and two unmarked password fields; in another run the same three fields in no form; and in another run that form with a further password field before the two, which is marked `current-password` and is not in sight
- **THEN** no field of the page has the icon

#### Scenario: A field for a user name beside a form for a new account

- **GIVEN** the vault is open and holds the one login L of the site
- **WHEN** a page shows a form with one field that is marked `username` and no password field, and a form with a field for a user name and two unmarked password fields
- **THEN** no field of the page has the icon

#### Scenario: A form that signs in beside a form for a new account

- **GIVEN** the vault is open and holds the one login L of the site
- **WHEN** a page shows a form with a field for a user name and two unmarked password fields, and a form with a field for a user name and one password field
- **THEN** each field of the second form has the icon, and no field of the first has it

#### Scenario: A form that changes a password

- **GIVEN** the vault is open and holds the one login L of the site
- **WHEN** a page shows one form with a field for a user name and password fields that are marked `current-password`, `new-password` and `new-password`
- **THEN** the field for the user name and the first password field have the icon, and the two other password fields have none

#### Scenario: A made login beside a kept one

- **GIVEN** the vault is open, the person made the login M in a form with a field for a user name and two unmarked password fields, which the site refused, and the login L of the site was then written into the file of the vault
- **WHEN** the person presses the icon of the field for the user name of the form
- **THEN** each field of the form had the icon, the first password field holds the password of M, and no row of L was shown

#### Scenario: Two made logins beside a kept one

- **GIVEN** the vault is open, the person made the logins M and N with two user names in a form with a field for a user name and two unmarked password fields, neither of which was sent, and the login L of the site was then written into the file of the vault
- **WHEN** the person empties the form and presses the icon of the field for the user name
- **THEN** the menu holds a row of M and a row of N and none of L

### Requirement: An unlock from a field that takes no kept login says so in the popup

With a locked vault, the fields of a form that takes a new password alone, the one for a user name included, and each field for a new password of another form SHALL have the icon as the fields of a form that signs in have it.

After an unlock that a press of the icon of a field for a new password asked for, where the form of that field has a field for the present password in sight and the pressed field would not offer `새 비밀번호 만들기` with an open vault, the page SHALL go on as a press of the icon of the field for the present password goes on with an open vault: it SHALL fill where that press fills, and open the menu of that field where that press opens it. Where the pressed field offers `새 비밀번호 만들기` with an open vault, the page SHALL go on as a press of the pressed field does.

After an unlock that a press of the icon of a field asked for which has no icon for a kept login with an open vault, in a form that takes a new password alone or on a page into which a fill of a kept login would write nothing, and where a press of that icon with an open vault would neither fill nor show a list, the page SHALL fill nothing and open no menu, the popup SHALL stay open and show its list, as the requirement `An unlock that a press of the icon asked for goes on to what the press was for` of the spec `icon-in-a-field` says, and the field SHALL have no icon, other than beside a box that asks for another press, which stays with its icon as that requirement says of a box. Where the vault holds a kept login that fits the page, the popup SHALL then say `새 비밀번호를 받는 입력란이라 채우지 않았어요. 로그인 화면에서 다시 눌러 주세요`. It SHALL say no such sentence where the vault holds no login that fits the page, and where the page was loaded again or holds the pressed field no longer.

#### Scenario: An unlock from a form for a second account

- **GIVEN** the vault is locked and holds the one login L of the site, and a page shows one form with a field for a user name and two unmarked password fields
- **WHEN** the person types another user name, presses the icon of a password field, and in another run the icon of the field for the user name, and gives the master password in the popup
- **THEN** each of the three fields had the icon before the press, and after the unlock the form holds what the person typed and no more, no menu is open in the page, the popup shows its list and says `새 비밀번호를 받는 입력란이라 채우지 않았어요. 로그인 화면에서 다시 눌러 주세요`, and no field of the form has the icon

#### Scenario: An unlock at a site whose login does not fit the page

- **GIVEN** the vault is locked and holds a login for `https://login.example.co.kr` and none that fits the page, and the page `https://join.example.co.kr` shows one form with a field for a user name and two unmarked password fields
- **WHEN** the person presses the icon of a password field, and in another run the icon of the field for the user name, and gives the master password in the popup
- **THEN** the popup shows its list and does not say `새 비밀번호를 받는 입력란이라 채우지 않았어요. 로그인 화면에서 다시 눌러 주세요`, and no field of the form has the icon

#### Scenario: An unlock from a field for a new password of a form that changes a password

- **GIVEN** the vault is locked and holds the one login L of the site, and a page shows one form whose password fields are marked `current-password`, `new-password` and `new-password`
- **WHEN** the person presses the icon of the second password field and gives the master password in the popup
- **THEN** each password field had the icon before the press, and after the unlock the first password field holds the password of L, the two others are empty and have no icon, and the popup closed without having shown its list

#### Scenario: An unlock from a form that changes a password at a site with two logins

- **GIVEN** the vault is locked and holds two logins of the site, and a page shows one form whose password fields are marked `current-password`, `new-password` and `new-password`
- **WHEN** the person presses the icon of the second password field and gives the master password in the popup
- **THEN** the menu of the first password field is open with a row for each of the two logins, no field is filled, and the popup closed without having shown its list

#### Scenario: An unlock from a field that offers a new password

- **GIVEN** the vault is locked and holds no login of the site, and a page shows one form with three unmarked password fields
- **WHEN** the person presses the icon of the second password field and gives the master password in the popup
- **THEN** the list of that field is open with `새 비밀번호 만들기`, no field is filled, and the popup closed without having shown its list

#### Scenario: An unlock from a field for a user name beside a form for a new account

- **GIVEN** the vault is locked and holds the one login L of the site, and a page shows a form with a field for a user name alone and a form with two unmarked password fields
- **WHEN** the person presses the icon of the field for the user name of the first form and gives the master password in the popup
- **THEN** no field is filled, no menu is open in the page, the popup shows its list and says `새 비밀번호를 받는 입력란이라 채우지 않았어요. 로그인 화면에서 다시 눌러 주세요`, and no field of the page has the icon

#### Scenario: An unlock after the form for a second account went

- **GIVEN** the vault is locked and holds the one login L of the site, and a page shows one form with a field for a user name and two unmarked password fields
- **WHEN** the person presses the icon of a password field, the page takes the form away, and in another run the page is loaded again, and the person gives the master password in the popup
- **THEN** in each run the popup shows its list and does not say `새 비밀번호를 받는 입력란이라 채우지 않았어요. 로그인 화면에서 다시 눌러 주세요`

#### Scenario: An unlock beside a box that asks for another press

- **GIVEN** a form for a new account under whose field the box `비밀번호를 만들지 못했어요. 다시 눌러 주세요` stands, a login of the site that another device wrote since, and a vault that was locked after that
- **WHEN** the person presses the icon beside the box, gives the master password in the popup, and then presses that icon again
- **THEN** after the unlock the box and its icon stand and the popup shows its list, and after the further press the box and the icon are gone

## MODIFIED Requirements

### Requirement: The offer stands where the vault holds no login

With an open vault, a page SHALL show the icon in each field for a new password where no file of the vault holds a login of its site other than the made ones of the page. A press on it SHALL show a list with the logins that were made on the page and, after them, `새 비밀번호 만들기`. A kept login SHALL be no row of that list, and a press of the icon of a field for a new password SHALL fill no kept login. The list SHALL not hold the row `새 비밀번호 만들기` where the site has another login, where a file of the vault cannot be read, where a field for a new password of the form takes fewer than 12 characters, in a private window, and where the page has a made login and the form asks for the present password too. It asks for that where it has a password field before the ones for a new password, or one that is marked `current-password`. Where the list would be empty the icon SHALL not stand there, other than beside a box that asks for another press, and where it would hold that row alone the icon SHALL be named `vault: 눌러서 새 비밀번호 만들기`.

#### Scenario: Pages and the offer

- **WHEN** the person opens each page of the first column with an open vault
- **THEN** the second column says what the page offers

| Page | Offer |
| --- | --- |
| A sign-up with two password fields, and no login | The icon in both fields under the name `vault: 눌러서 새 비밀번호 만들기`, and `새 비밀번호 만들기` after a press |
| A sign-in with one unmarked password field, and no login | No icon |
| The sign-up, and a login of the page from before | No icon |
| The sign-up at `https://join.example.co.kr`, and a login for `https://login.example.co.kr`, in the first file and in another run in that of a further account | No icon |
| The sign-up at `https://join.example.co.kr`, and a login that was made at `https://www.example.co.kr` | No icon |
| The sign-up, and a key of the site | The icon in both fields, and `새 비밀번호 만들기` |
| The sign-up, and a login of another site | The icon in both fields, and `새 비밀번호 만들기` |
| The sign-up with `maxlength="11"` at the second field, and no login | No icon |
| The sign-up, no login, and a file of a further account that cannot be read | No icon |
| The sign-up in a private window, and no login | No icon |
| A form with three unmarked password fields, and no login | The icon in the last two fields, and `새 비밀번호 만들기` |

#### Scenario: A locked vault

- **WHEN** the vault is locked and the person presses the icon in a field for a new password
- **THEN** the popup opens to unlock the vault, as at every other field for a login, and nothing is made

#### Scenario: A login that was made here

- **WHEN** the vault holds the login that was made on the page, and the person presses the icon in a field for a new password, and in another run the one in the field for the user name
- **THEN** the list holds that login and after it `새 비밀번호 만들기`, and in the other run the login is filled without a list

#### Scenario: A made login and a form without the offer

- **WHEN** the page has a made login, and the person presses the icon at the sign-up with `maxlength="11"`; at the sign-up with a file of a further account that cannot be read; at a form with three unmarked password fields; and at one with a field that is marked `current-password` and one that is not
- **THEN** no list holds `새 비밀번호 만들기`

#### Scenario: A made login and a login that was kept after it

- **GIVEN** the person made the login M in a form with two unmarked password fields, which the site refused, and the login L of the site was then written into the file of the vault
- **WHEN** the person presses the icon of a password field of the form
- **THEN** no list holds a row of L or `새 비밀번호 만들기`, and no field holds the password of L

### Requirement: A press that filled nothing can be made again

Where a press on `새 비밀번호 만들기` did not fill the page, a box under the pressed field SHALL say `비밀번호를 만들지 못했어요. 다시 눌러 주세요`, with `닫기`. It SHALL stand until a press on `닫기`, or until a press on an icon shows a list or fills a login, or finds the vault open and neither a row for its list nor a login to fill, and the icon SHALL stay in the pressed field as long as the box stands.

#### Scenario: A host that runs again

- **WHEN** the host ends before the press on `새 비밀번호 만들기`, and runs again before the person presses the icon of that field again
- **THEN** the box and the icon stand until then, and the press shows the list with `새 비밀번호 만들기` and takes the box away

#### Scenario: A box that is closed

- **WHEN** the host ends before the press on `새 비밀번호 만들기` and stays away, and the person presses the icon of that field, and then `닫기`
- **THEN** after the press on the icon the box stands under the field with `비밀번호를 만들지 못했어요. 다시 눌러 주세요`, and after the one on `닫기` the box and the icon are gone

#### Scenario: A login that another device wrote

- **WHEN** another device writes a login of the site while the list is open, and the person presses `새 비밀번호 만들기` and then the icon of that field
- **THEN** after the first press the box stands and the other password field has no icon, and after the second the box and the icon are gone and no field holds the password of that login
