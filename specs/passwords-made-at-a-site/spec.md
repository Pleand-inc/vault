# passwords-made-at-a-site

## Purpose

Where the extension offers to make a password in a page, what a press on that does in the vault and in the page, and how the login gets the user name that the person signs up with.

In this spec:

- A password field, the fields of a press, the logins of a page and the user name beside a password are what `logins-typed-at-a-site` says.
- A made login is a login that a press on `새 비밀번호 만들기` wrote since the browser was opened. It is sent once a press that signs in handed over its password or its user name, and stays so when a later press gives it another password.

## Requirements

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

### Requirement: The password has the rules of the popup and fits its fields

A press on `새 비밀번호 만들기` SHALL make a password as `만들기` in the popup does, of 15 characters, and of as many as the shortest of the fields for a new password takes where that is fewer.

#### Scenario: A field that takes fewer characters

- **WHEN** the two fields have no `maxlength`; in another run `maxlength="20"` and `maxlength="12"`
- **THEN** the made password has 15 characters, and in the other run 12, with a lower-case and an upper-case letter, a digit and one of `!@#$` in both runs

#### Scenario: The same maker

- **WHEN** the random source of the browser for secrets gives the same bytes at a press on `만들기` in the popup and at one on `새 비밀번호 만들기`
- **THEN** the two passwords are the same

### Requirement: The press keeps the password before it fills it

The press SHALL write a login into the first file of the device, at the place of the person alone, with the host of the page as its name, the origin of the page as its address, the user name beside the password and that password. Only then SHALL it fill the page. Where the vault has by then a login that keeps the row away, the press SHALL write and fill nothing. The press SHALL put the lock off as a fill does.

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
- **THEN** the file holds the login of the other device alone, the fields are as they were, and the page says `비밀번호를 만들지 못했어요. 다시 눌러 주세요`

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

### Requirement: Each field for the new password gets the made one

The fill SHALL write the password into each field for a new password of the form of the pressed icon, as typing does, and into no other field.

#### Scenario: What the page hears

- **WHEN** a page has two sign-ups with two password fields each, it counts the events `input` and `change` of its fields, and the person makes a password at the second
- **THEN** each of the two password fields of the second had one of each, and no other field had one

#### Scenario: Values that were there

- **WHEN** the person typed the present password into the first of three unmarked fields and makes a password; and in another run typed a password into the first of two and presses the icon of the second
- **THEN** in the first run the first field holds the typed password and the two others the made one, and in the other run both hold the made one

### Requirement: The page is told that the login is kept, and not the password

After the fill a box SHALL say `새 비밀번호를 만들어 금고에 저장했어요`, with `닫기`, and SHALL go after four seconds. No message of the background script to the script in the page SHALL hold the password.

#### Scenario: The box

- **WHEN** the person makes a password, and in another run presses `닫기` in the box
- **THEN** the box stands with the sentence and `닫기`, and is gone four seconds later, and in the other run at the press
- **AND** the password fields hold the made password at the moment at which the box comes

#### Scenario: The messages

- **WHEN** the person makes a password, and the page asks for its state again
- **THEN** no answer that the script in the page gets holds the password, and neither does a message that the background script sends to it unasked

### Requirement: The offer is pressed by a person

A press on `새 비밀번호 만들기` SHALL count only as a press on a login of the list does: the browser marks it as made by a person, the list is not made transparent, and no element above it at that point takes it.

#### Scenario: Presses that do not count

- **WHEN** a script of the page sends a made click to the element of the list, and in other runs the page sets the opacity of its document to 0.1, or lays an element over the list, and the person presses there
- **THEN** the vault and the fields are as before

### Requirement: A press after a refusal of the site takes the same login

Where the page has a made login with the user name beside the password, whatever the case of its letters, or else one that is not sent and has no user name, the press SHALL write the new password into that login, keep the one before with the login for 30 days, and give it the user name beside the password where it has none. In every other case the press SHALL write a login of its own, and leave each made login with another user name as it is. Where the press took the login with the user name, a made login of the page that is not sent and has no user name SHALL go, and its password SHALL stay with the other login for 30 days.

#### Scenario: Two presses

- **WHEN** the person presses `새 비밀번호 만들기` without a user name, types `kim`, and presses it again; and then signs up, is refused, writes `KIM` and presses it a third time
- **THEN** after the second press the site has one login, of `kim`, with the second password and the first one kept, and after the third one the same login, of `kim`, with the third password and the two before it kept until 30 days after their press

#### Scenario: Two user names

- **WHEN** the person makes a password with `kim`, nothing of it is sent, and the person writes `lee` in place of `kim` and makes another one; and in another run empties the field in place of writing `lee`
- **THEN** the login of `kim` is as before, and the second password stands in a login of its own, of `lee`, and in the other run without a user name

#### Scenario: Two presses after a refusal that empties the form

- **WHEN** the person makes a password with `kim` and signs up, the site shows the form again without a value, and the person makes another password, types `kim` and makes a third one
- **THEN** the site has one login, of `kim`, with the third password and the two before it kept until 30 days after the third press

#### Scenario: A browser that was closed

- **WHEN** the person makes a password, closes the browser, opens it and the vault again, and comes back to the sign-up
- **THEN** the list does not hold `새 비밀번호 만들기`

### Requirement: The login takes the user name that is sent

When, with an open vault, a press that signs in hands over a login with a user name, the first of these that the page has SHALL have that user name after it, without a question: the made login that has it already, whatever the case of its letters; the one that holds the password; one that is not sent and has no user name. A login that is handed over without a user name SHALL change no made login. Where a made login had the user name already, each made login that has none and that holds the password or is not sent SHALL go. The login with the user name SHALL then take the password of the gone one where that is the one that was sent, and SHALL keep for 30 days each other password that it had or that a gone one held. Every other made login with a user name SHALL stay as it is. What is then asked SHALL be what `logins-typed-at-a-site` says for the logins as they stand after that.

#### Scenario: A user name that was typed later

- **WHEN** the person makes a password with an empty field for the user name, types `kim` and signs up; and in another run makes it with `kin` in that field, writes `kim` and signs up
- **THEN** the vault holds one login of the site with `kim` and the made password, and the page that follows shows no question

#### Scenario: A refusal that empties the form

- **WHEN** the person makes a password with `kim` and signs up, the site shows the form again without a value, and the person makes another password, types `kim` and signs up
- **THEN** the vault holds one login of the site, of `kim`, with the second password and the first one kept until 30 days after the second sign-up, and no question is shown

#### Scenario: Another password after a refusal that empties the form

- **WHEN** the person makes a password with `kim` and signs up, the site shows the form again without a value, and the person makes another password, writes one of their own into both fields, types `kim` and signs up
- **THEN** the vault holds one login of the site, of `kim`, with the first made password and the second one kept, and the page that follows asks whether to change it

#### Scenario: The first password after a second one was made

- **WHEN** the person makes a password with `kim` and signs up, the site shows the form again without a value, and the person makes another password, fills the login of `kim` from the list and signs up
- **THEN** the vault holds one login of the site, of `kim`, with the first password and the second one kept, and no question is shown

#### Scenario: Two made logins

- **WHEN** the person made a login of `kim` and one of `lee` on the page, and signs in as `lee` with the password of `kim`
- **THEN** both logins are as before, and the page that follows asks whether to change the password of `lee`

#### Scenario: A vault that was locked meanwhile

- **WHEN** the person makes a password with an empty field for the user name, the vault locks, and the person types `kim` and signs up; and later signs in as `kim` with that password with an open vault
- **THEN** after the first the login is without a user name and no question is shown, and after the second it has `kim` and no question is shown

#### Scenario: A sign-up without a user name

- **WHEN** the person makes a password with `kim`, and signs up on a next page that shows the password field alone
- **THEN** the login keeps `kim`, and no question is shown

#### Scenario: A password that the person wrote in its place

- **WHEN** the person makes a password with an empty field for the user name, writes another password into both fields, types `kim` and signs up
- **THEN** the page that follows asks whether to change the password of the login of `kim`

#### Scenario: A login that was there before

- **WHEN** the vault holds `kim` with `one` from before, and the person signs in as `lee` with `one`
- **THEN** the login of `kim` is as before, and the question is whether to keep the login of `lee`

### Requirement: The box of a made password stands at the upper right of the window

The box that says `새 비밀번호를 만들어 금고에 저장했어요` SHALL stand at the upper right of the window, 8 points from its upper and from its right edge, also while the page is scrolled and while the window changes its size, and not under the pressed field. It SHALL go when the question about a typed login comes.

#### Scenario: The button under the pressed field

- **WHEN** the person makes a password in a form with one password field that stands away from the upper right of the window, whose button that sends it stands directly under that field, and presses that button while the box stands
- **THEN** the form is sent

#### Scenario: A page that is scrolled

- **WHEN** the person makes a password in a field that stands below the first screen of a long page, with the page scrolled to it, and scrolls the page and changes the size of the window while the box stands
- **THEN** the box stands 8 points from the upper and from the right edge of the window each time

#### Scenario: The question comes while the box stands

- **WHEN** the person makes a password, and within four seconds signs in with a login that the vault does not hold at a page that does not leave, so that the question about a typed login comes
- **THEN** the box is gone when the question stands

### Requirement: The box of a made password leaves the keyboard in the form

The box that says that a password was made and kept SHALL take no focus, whether `새 비밀번호 만들기` was pressed with the keyboard or with a pointer, and its sentence SHALL stand in an element of the role `status`. After the fill the focus SHALL be in the last of the fields that got the password. The box that says that a password was not made SHALL have the focus on `닫기` where `새 비밀번호 만들기` was pressed with the keyboard.

#### Scenario: The return key on `새 비밀번호 만들기`

- **WHEN** a form has a field for a new password and a field that repeats it, and the person presses the return key on `새 비밀번호 만들기`, and then the Tab key; and in another run presses `새 비밀번호 만들기` with a pointer
- **THEN** in both runs the focus is in the field that repeats the password while the box stands, and the sentence of the box stands in an element of the role `status`; and in the first run the focus is after the Tab key on what follows that field in the form, while the box still stands

#### Scenario: A password that was not made

- **WHEN** the host of the extension is away, and the person presses the return key on `새 비밀번호 만들기`
- **THEN** the focus is on `닫기` of the box that says that the password was not made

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
