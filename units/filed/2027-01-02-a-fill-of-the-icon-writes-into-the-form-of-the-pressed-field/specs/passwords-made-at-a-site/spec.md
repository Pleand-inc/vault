## MODIFIED Requirements

### Requirement: A kept login is filled into a field for the present password alone

A field for a password in sight that is not a field for a new password is a field for the present password. A kept login is a login that a file of the vault holds and that is no made login of the page, so that a login that was made there before the browser was closed is a kept one.

A fill of a kept login SHALL write its password into a field for the present password in sight, and its user name into the field for the user name that stands before that field in its form. Where the page has several such fields, the requirement `A fill starts at the field that asked for it` says which of them the fill takes. It SHALL write into no field for a new password. This SHALL hold for each way of a fill: a press of the icon, a row of the menu of a field, `채우기` in the popup, and a login that another device gave.

Where the page has password fields in sight and each of them is a field for a new password, the fill SHALL write nothing, neither a password nor a user name. Where the page has no password field in sight, the fill SHALL write the user name into the field for a user name of the page, as it does for a page that asks for the user name alone.

The fill of a made login of the page SHALL write as the requirement `A made login is filled as a kept one where it can sign in` says.

In the scenarios no field of the page holds the focus of the keyboard when `채우기` is pressed.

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
- **WHEN** the person presses the icon on a page whose one form holds a field for a user name and two unmarked password fields, and in another run, on a page that holds that form and after it a form with a field for a user name and one password field, the icon of the password field of the second form, and the other device gives the login
- **THEN** in the first run no field holds a character, and in the other run the second form holds the user name and the password of that login and no field of the first form holds a character

#### Scenario: A field for the present password that is out of sight

- **GIVEN** the vault is open and holds the one login L of the site, and a page holds a form whose one password field is not in sight, and after it a form with a field for a user name and one password field in sight
- **WHEN** the person presses `채우기` of L in the popup
- **THEN** the second form holds the user name and the password of L, and the field that is not in sight is empty

#### Scenario: A page that asks for the user name alone

- **GIVEN** the vault is open and holds the one login L of the site, and a page holds one field that is marked `username` and no password field, and in another run that field and a password field that is not in sight
- **WHEN** the person presses `채우기` of L in the popup
- **THEN** each time the field that is marked `username` holds the user name of L, and the password field that is not in sight is empty

#### Scenario: A text field after the field for the password

- **GIVEN** the vault is open and holds the one login L of the site, and a page holds one form with a text field, a password field and a further text field, in that order
- **WHEN** the person presses `채우기` of L in the popup
- **THEN** the first text field holds the user name of L, the password field its password, and the text field after it is empty

#### Scenario: A field for the password in another form than the field for the user name

- **GIVEN** the vault is open and holds the one login L of the site, and a page holds a form with a field for a user name alone, and after it a form with one password field alone
- **WHEN** the person presses `채우기` of L in the popup
- **THEN** the password field holds the password of L, and the field for the user name is empty

#### Scenario: A login that was made before the browser was closed

- **GIVEN** the person made a login at a site of which the vault held no login, the browser was closed and opened again, and a page of the site holds one form with a field for a user name and two unmarked password fields
- **WHEN** the person presses `채우기` of that login in the popup of the open vault
- **THEN** no field of the form holds a character

#### Scenario: A login that was made on the page

- **GIVEN** the vault holds no login of the site, and the person made a password in a form with two unmarked password fields, signed up and was refused by the site, which shows the form again without a value
- **WHEN** the person presses the icon of the field for the user name of the form
- **THEN** each of the two password fields holds the password of the made login, and the field for the user name its user name

## ADDED Requirements

### Requirement: A fill starts at the field that asked for it

A field asks for a fill where a press of its icon, a row of its menu, the going on after the unlock that such a press asked for, or a login that another device gave after such a press leads to the fill, and the page still holds that field. Such a fill starts at that field and chooses among the fields of its form. The form of a field is the form that it stands in, and for a field that stands in no form the fields of the page that stand in no form. `채우기` in the popup, and a fill whose field the page holds no longer, chooses among the fields of the page, and starts at the field of the page, for a password or for a text, that holds the focus of the keyboard in that page. It starts at none where no such field holds it, also where a button or a link does.

Of the fields for the present password in sight that a fill chooses among, the fill SHALL write the password into the field that it starts at where that field is one of them, else into the first of them that stands after the field that it starts at, and into the first of them where none stands after it and where the fill starts at none. The user name goes into the field before that field in its form, as the requirement `A kept login is filled into a field for the present password alone` says, and into no field of another form.

A fill that a field asked for SHALL write into no field of another form of the page. Where the form of that field has password fields in sight and each of them is a field for a new password, a fill of a kept login SHALL write nothing, also where another form of the page has a field for the present password.

Where the fields that a fill chooses among hold no password field in sight, the fill SHALL write the user name into the field that it starts at where that is a field for a user name, and else into the field for a user name that the requirement `A kept login is filled into a field for the present password alone` gives, and nothing else. On a page whose password fields in sight each take a new password a fill of a kept login writes nothing, as that requirement says, also where the form of the field that asked has no password field.

In the scenarios no field of the page holds the focus of the keyboard when `채우기` is pressed, unless a scenario says otherwise.

#### Scenario: Two forms that sign in

- **GIVEN** the vault is open and holds the one login L of the site, and a page holds two forms, each with a field for a user name and one password field
- **WHEN** the person presses the icon of the password field of the second form; in another run the icon of the field for the user name of the second form; and in a third run `채우기` of L in the popup
- **THEN** in the first two runs the second form holds the user name and the password of L and no field of the first form holds a character, and in the third run the first form holds them and no field of the second form holds a character

#### Scenario: A row of the menu in the second of two forms

- **GIVEN** the vault is open and holds the two logins L and K of the site, the page shows the user name of neither, and it holds two forms, each with a field for a user name and one password field
- **WHEN** the person presses the icon of the password field of the second form and the row of K in the menu
- **THEN** the second form holds the user name and the password of K, and no field of the first form holds a character

#### Scenario: An unlock from the second of two forms

- **GIVEN** the vault is locked and holds the one login L of the site, and a page holds two forms, each with a field for a user name and one password field
- **WHEN** the person presses the icon of the password field of the second form and gives the master password in the popup
- **THEN** the second form holds the user name and the password of L, and no field of the first form holds a character

#### Scenario: A login that another device gave in the second of two forms

- **GIVEN** a Mac with connected commands and a locked vault, and a page that holds two forms, each with a field for a user name and one password field
- **WHEN** the person presses the icon of the password field of the second form, and the other device gives the login; in another run the page puts a new form alike in the place of the second form before the other device gives the login; and in a third run the page does so and the field for the user name of the new form holds the focus of the keyboard
- **THEN** in the first and in the third run the second form of the page holds the user name and the password of that login and no field of the first form holds a character, and in the second run the first form holds them and no field of the form that took the place of the second holds a character

#### Scenario: A login that another device gave after a press in a form that takes none

- **GIVEN** a Mac with connected commands and a locked vault
- **WHEN** the person presses the icon of a password field of the first form of a page that holds a form with a field for a user name and two unmarked password fields, and after it a form with a field for a user name and one password field; and in another run the icon of the field of the first form of a page that holds a form with a field for a user name alone, and after it a form with a field for a user name and two unmarked password fields; and the other device gives the login
- **THEN** each time no field of the page holds a character, and the box says `이 페이지에 채울 입력창이 없어요. 로그인 화면에서 다시 눌러 주세요`

#### Scenario: A form that asks for the user name alone beside a form that signs in

- **GIVEN** the vault is open and holds the one login L of the site, and a page holds a form with a field for a user name alone, and after it a form with a field for a user name and one password field
- **WHEN** the person presses the icon of the field of the first form, and in another run the icon of the password field of the second form
- **THEN** in the first run the field of the first form holds the user name of L and no field of the second form holds a character, and in the other run the second form holds the user name and the password of L and the field of the first form holds no character

#### Scenario: Fields in no form beside a form

- **GIVEN** the vault is open and holds the one login L of the site, and a page holds a field for a user name and a password field that stand in no form, and after them a form with a field for a user name and one password field
- **WHEN** the person presses the icon of the password field that stands in no form, and in another run the icon of the password field of the form
- **THEN** in the first run the two fields in no form hold the user name and the password of L and no field of the form holds a character, and in the other run the form holds them and the two fields in no form hold no character

#### Scenario: Two pairs of fields in no form

- **GIVEN** the vault is open and holds the one login L of the site, and a page holds, in no form and in this order, a field for a user name, a password field, a second field for a user name and a second password field, each password field marked `current-password`
- **WHEN** the person presses the icon of the second password field; in another run the icon of the second field for a user name; and in a third run the icon of the first field for a user name
- **THEN** in the first two runs the second pair holds the user name and the password of L and the first pair holds no character, and in the third run the first pair holds them and the second pair holds no character

#### Scenario: `채우기` starts at the field that holds the focus

- **GIVEN** the vault is open and holds the one login L of the site, and a page holds two forms, each with a field for a user name and one password field, a button between them, and after them a text field in no form
- **WHEN** the field for the user name of the second form holds the focus of the keyboard, and the person presses `채우기` of L in the popup; in another run the password field of the second form holds it; in a third run the text field after both forms holds it; and in a fourth run the button between the forms holds it
- **THEN** in the first two runs the second form holds the user name and the password of L and no field of the first form holds a character, and in the other two the first form holds them and no other field of the page holds a character

#### Scenario: A press where the user name and the password stand in two forms

- **GIVEN** the vault is open and holds the one login L of the site, and a page holds a form with a field for a user name alone, and after it a form with one password field alone
- **WHEN** the person presses the icon of the password field, and in another run the icon of the field for the user name
- **THEN** in the first run the password field holds the password of L and the field for the user name is empty, and in the other run the field for the user name holds the user name of L and the password field is empty

#### Scenario: Two fields that ask for the user name alone

- **GIVEN** the vault is open and holds the one login L of the site, and a page holds no password field and two forms, each with one field that is marked `username`
- **WHEN** the person presses the icon of the field of the second form; in another run the field of the second form holds the focus of the keyboard, and the person presses `채우기` of L in the popup; in a third run no field holds the focus, and the person presses `채우기` of L; and in a fourth run both fields stand in one form, and the person presses the icon of the second
- **THEN** in the third run the first field holds the user name of L and the second is empty, and in each other run the second field holds it and the first is empty

### Requirement: A made login is filled as a kept one where it can sign in

A fill of a made login of the page starts and chooses among fields as the requirement `A fill starts at the field that asked for it` says. Where those fields hold a field for the present password in sight, the fill SHALL write as a fill of a kept login writes, and into no field for a new password. Where they hold password fields in sight and each of them is a field for a new password, the fill SHALL write its password into each field for a new password in sight of the form of the first of them, as `새 비밀번호 만들기` wrote it there, and into no other field for a password, and its user name into the field for the user name that stands before the first of them in its form. Where they hold no password field in sight, the fill SHALL write the user name as that requirement says of such fields, also on a page whose password fields in sight each take a new password.

In the scenarios the person made the login M at a site of which the vault held no login, the browser was not closed since, and no field of the page holds the focus of the keyboard when `채우기` is pressed, unless a scenario says otherwise.

#### Scenario: A made login and the form that signs in

- **GIVEN** a page of the site holds a form with a field for a user name and two unmarked password fields, and after it a form with a field for a user name and one password field
- **WHEN** the person presses the icon of the password field of the second form; in another run the icon of the field for the user name of the first form; and in a third run the icon of the second password field of the first form and the row of M in its list
- **THEN** in the first run the second form holds the user name and the password of M and no field of the first form holds a character; and in the two others the first form holds the user name of M and each of its two password fields the password of M, and no field of the second form holds a character

#### Scenario: `채우기` of a made login on a page with both forms

- **GIVEN** a page of the site holds a form with a field for a user name and two unmarked password fields, and after it a form with a field for a user name and one password field
- **WHEN** the person presses `채우기` of M in the popup; in another run the field for the user name of the first form holds the focus of the keyboard; and in a third run the page holds before both a further form whose one password field is not in sight
- **THEN** each time the form with one password field in sight holds the user name and the password of M, and no other field of the page holds a character

#### Scenario: `채우기` of a made login on a page with the form for a new account alone

- **GIVEN** the site refused the sign-up and shows the form with a field for a user name and two unmarked password fields again without a value; in another run that form holds before the two a further password field that is not in sight; in a third run the field for the user name stands in a form of its own before the form of the two password fields; and in a fourth run the page holds after that form a second form with a field for a user name and two unmarked password fields
- **WHEN** the person presses `채우기` of M in the popup
- **THEN** each time each of the two password fields in sight of the first such form holds the password of M, each other password field is empty, and the popup does not say `새 비밀번호를 받는 입력란이라 채우지 않았어요. 로그인 화면에서 다시 눌러 주세요`; in the first, the second and the fourth run the field for the user name of that form holds the user name of M, in the third it is empty, and in the fourth no field of the second form holds a character

#### Scenario: A made login in a form that changes a password

- **GIVEN** a page of the site holds one form whose password fields are marked `current-password`, `new-password` and `new-password`
- **WHEN** the person presses the icon of the first password field, and in another run `채우기` of M in the popup
- **THEN** each time the first password field holds the password of M, and the two others are empty

#### Scenario: A made login on a page that asks for the user name alone

- **GIVEN** a page of the site holds one field that is marked `username` and no password field
- **WHEN** the person presses the icon of that field, and in another run `채우기` of M in the popup
- **THEN** each time the field holds the user name of M

#### Scenario: A made login at a form that asks for the user name alone beside a form that signs in

- **GIVEN** a page of the site holds a form with a field for a user name alone, and after it a form with a field for a user name and one password field
- **WHEN** the person presses the icon of the field of the first form
- **THEN** the field of the first form holds the user name of M, and no field of the second form holds a character

#### Scenario: A made login at a form that asks for the user name alone beside a form for a new account

- **GIVEN** a page of the site holds a form with a field for a user name alone, and after it a form with two unmarked password fields and no other field
- **WHEN** the person presses the icon of the field of the first form
- **THEN** the field of the first form holds the user name of M, and no password field holds a character

#### Scenario: A made login on a page with two forms that sign in

- **GIVEN** a page of the site holds two forms, each with a field for a user name and one password field
- **WHEN** the person presses the icon of the password field of the second form; and in another run the field for the user name of the second form holds the focus of the keyboard, and the person presses `채우기` of M in the popup
- **THEN** each time the second form holds the user name and the password of M, and no field of the first form holds a character
