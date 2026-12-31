# passwords-made-at-a-site

## Purpose

Where the extension offers to make a password in a page, what a press on that does in the vault and in the page, and how the login gets the user name that the person signs up with.

In this spec:

- A password field, the fields of a press, the logins of a page and the user name beside a password are what `logins-typed-at-a-site` says.
- A made login is a login that a press on `새 비밀번호 만들기` wrote since the browser was opened. It is sent when a press that signs in handed its password over.

## ADDED Requirements

### Requirement: The fields for a new password are told by their marks and by their number

Of the password fields in sight of one form, and of those of the page that are in no form, the fields for a new password SHALL be these, where a field that is marked `current-password` is never one:

- where a field is marked `new-password`, the first such field and each one after it;
- where none is, and one is marked `current-password`, each other field;
- where no field has either mark, both of two, and the last two of three.

In every other case there SHALL be none.

#### Scenario: Forms and their fields

- **WHEN** the password fields of a form, and in other runs those of a page without a form, are, in their order, each row of the first column, where `n` stands for the mark `new-password`, `c` for `current-password` and `-` for none
- **THEN** the second column gives the places of the fields for a new password

| Fields | Places |
| --- | --- |
| `n` | 1 |
| `n`, `n` | 1, 2 |
| `n`, `-` | 1, 2 |
| `-`, `n`, `n` | 2, 3 |
| `c`, `n`, `n` | 2, 3 |
| `n`, `c` | 1 |
| `c`, `-` | 2 |
| `-`, `c` | 1 |
| `c`, `-`, `-` | 2, 3 |
| `-`, `-` | 1, 2 |
| `-`, `-`, `-` | 2, 3 |
| `-` | none |
| `c` | none |
| `-`, `-`, `-`, `-` | none |

#### Scenario: Two forms on one page

- **WHEN** a page holds a form with one unmarked password field and another one with two
- **THEN** the two fields of the second form are those for a new password, and the one of the first is not

#### Scenario: A field out of sight

- **WHEN** a form holds two unmarked password fields, of which one is not in sight
- **THEN** it has no field for a new password

### Requirement: The offer stands where the vault holds no login

With an open vault, a page that has no login, or made ones alone, SHALL show the icon in each field for a new password. A press on it SHALL show a list with the logins of the page and, after them, `새 비밀번호 만들기`. The list SHALL not hold that row where the page has another login, where a file of the vault cannot be read, where a field for a new password of the form takes fewer than 12 characters, in a private window, and where the page has a made login and the form asks for the present password too. It asks for that where it has a password field before the ones for a new password, or one that is marked `current-password`. Where the list would be empty the icon SHALL not stand there.

#### Scenario: Pages and the offer

- **WHEN** the person opens each page of the first column with an open vault
- **THEN** the second column says what the page offers

| Page | Offer |
| --- | --- |
| A sign-up with two password fields, and no login | The icon in both fields, and `새 비밀번호 만들기` after a press |
| A sign-in with one unmarked password field, and no login | No icon |
| The sign-up, and a login of the site from before | The icon as before, and no `새 비밀번호 만들기` |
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

### Requirement: The password has the rules of the popup and fits its fields

A press on `새 비밀번호 만들기` SHALL make a password as `만들기` in the popup does, of 15 characters, and of as many as the shortest of the fields for a new password takes where that is fewer.

#### Scenario: A field that takes fewer characters

- **WHEN** the two fields have no `maxlength`; in another run `maxlength="20"` and `maxlength="12"`
- **THEN** the made password has 15 characters, and in the other run 12, with a lower-case and an upper-case letter, a digit and one of `!@#$` in both runs

#### Scenario: The same maker

- **WHEN** the random source of the browser for secrets gives the same bytes at a press on `만들기` in the popup and at one on `새 비밀번호 만들기`
- **THEN** the two passwords are the same

### Requirement: The press keeps the password before it fills it

The press SHALL write a login into the first file of the device, at the place of the person alone, with the host of the page as its name, the origin of the page as its address, the user name beside the password and that password. Only then SHALL it fill the page. Where the page has by then a login that keeps the row away, the press SHALL write and fill nothing. The press SHALL put the lock off as a fill does.

#### Scenario: A made login

- **WHEN** on a device with the file of a further account the person types `kim` into the sign-up at `https://join.example.co.kr/start?from=home` and presses `새 비밀번호 만들기`
- **THEN** the first file holds one login more, with the name `join.example.co.kr`, the address `https://join.example.co.kr`, `kim`, a password of 15 characters and no company, the other file is as before, both fields hold that password, and the time of the lock starts anew

#### Scenario: A write that fails

- **WHEN** the host ends before the press
- **THEN** the fields are as they were, and the page says `비밀번호를 만들지 못했어요. 다시 눌러 주세요`

#### Scenario: A page that went on

- **WHEN** the page takes its form away between the press and the fill
- **THEN** the vault holds the login, and the page says `비밀번호를 만들지 못했어요. 다시 눌러 주세요`

#### Scenario: A login that came meanwhile

- **WHEN** the list is open, another device writes a login of the site into the file, and the person presses `새 비밀번호 만들기`
- **THEN** the file holds the login of the other device alone, the fields are as they were, the page says `비밀번호를 만들지 못했어요. 다시 눌러 주세요`, and the next press on the icon offers that login

### Requirement: Each field for the new password gets the made one

The fill SHALL write the password into each field for a new password of the form of the pressed icon, as typing does, and into no other field.

#### Scenario: What the page hears

- **WHEN** a page has two sign-ups with two password fields each, it counts the events `input` and `change` of its fields, and the person makes a password at the second
- **THEN** each of the two password fields of the second had one of each, and no other field had one

#### Scenario: Values that were there

- **WHEN** the person typed the present password into the first of three unmarked fields and makes a password; and in another run typed a password into the first of two and presses the icon of the second
- **THEN** in the first run the first field holds the typed password and the two others the made one, and in the other run both hold the made one

### Requirement: The page is told that the login is kept, and not the password

After the fill a box under the pressed field SHALL say `새 비밀번호를 만들어 금고에 저장했어요`, with `닫기`, and SHALL go after four seconds. No message of the background script to the script in the page SHALL hold the password.

#### Scenario: The box

- **WHEN** the person makes a password, and in another run presses `닫기` in the box
- **THEN** the box stands under the field with the sentence and `닫기`, and is gone four seconds later, and in the other run at the press

#### Scenario: The messages

- **WHEN** the person makes a password, and the page asks for its state again
- **THEN** no answer that the script in the page gets holds the password

### Requirement: The offer is pressed by a person

A press on `새 비밀번호 만들기` SHALL count only as a press on a login of the list does: the browser marks it as made by a person, the list is not made transparent, and no element above it at that point takes it.

#### Scenario: Presses that do not count

- **WHEN** a script of the page sends a made click to the element of the list, and in other runs the page sets the opacity of its document to 0.1, or lays an element over the list, and the person presses there
- **THEN** the vault and the fields are as before

### Requirement: A press after a refusal of the site takes the same login

Where the page has a made login that is not sent, or one that is sent and has the user name beside the password, the press SHALL write the new password into that login, keep the one before with the login for 30 days, and give it the user name beside the password where there is one. In every other case the press SHALL write a login of its own.

#### Scenario: Two presses

- **WHEN** the person presses `새 비밀번호 만들기` without a user name, types `kim`, and presses it again; signs up, is refused, and presses it a third time; and then types `lee` in place of `kim` and presses it
- **THEN** after the third press the site has one login, of `kim`, with the third password and the two before it kept until 30 days after their press, and after the last one a second login of `lee`

#### Scenario: A user name that is gone before it was sent

- **WHEN** the person makes a password with `kim`, empties the field for the user name and makes another one
- **THEN** the site has one login, of `kim`, with the second password

#### Scenario: A browser that was closed

- **WHEN** the person makes a password, closes the browser, opens it and the vault again, and comes back to the sign-up
- **THEN** the list does not hold `새 비밀번호 만들기`

### Requirement: The login takes the user name that is sent

When a press that signs in hands a login over and the page has a made login that holds the password, or one that is not sent and has no user name, that login SHALL take the typed user name where there is one, without a question. Where another made login of the page has that user name, that other one SHALL take the password instead, as at a press after a refusal, and the first SHALL go. What is then asked SHALL be what `logins-typed-at-a-site` says for the logins as they stand after that.

#### Scenario: A user name that was typed later

- **WHEN** the person makes a password with an empty field for the user name, types `kim` and signs up; and in another run makes it with `kin` in that field, writes `kim` and signs up
- **THEN** the vault holds one login of the site with `kim` and the made password, and the page that follows shows no question

#### Scenario: A refusal that empties the form

- **WHEN** the person makes a password with `kim` and signs up, the site shows the form again without a value, and the person makes another password, types `kim` and signs up
- **THEN** the vault holds one login of the site, of `kim`, with the second password and the first one kept, and no question is shown

#### Scenario: A sign-up without a user name

- **WHEN** the person makes a password with `kim`, and signs up on a next page that shows the password field alone
- **THEN** the login keeps `kim`, and no question is shown

#### Scenario: A password that the person wrote in its place

- **WHEN** the person makes a password with an empty field for the user name, writes another password into both fields, types `kim` and signs up
- **THEN** the page that follows asks whether to change the password of the login of `kim`

#### Scenario: A login that was there before

- **WHEN** the vault holds `kim` with `one` from before, and the person signs in as `lee` with `one`
- **THEN** the login of `kim` is as before, and the question is whether to keep the login of `lee`
