# icon-in-a-field

## Purpose

Where the icon stands that the extension puts into a field of a page.

In this spec:

- The icon is a square of 20 CSS pixels. In which fields it stands and what a press on it does is what `logins-that-ask-another-device`, `logins-typed-at-a-site` and `passwords-made-at-a-site` say.
- An element stands in a field when it is an element of the page that a pointer at half the height of the field reaches in place of the field, when it does not hold the field, and when it begins right of the middle of the field.

## Requirements

### Requirement: The icon stands at the end of its field and covers nothing that stands there

An end is the right side of a field, or the left side of an element that stands in it. An end is free when no element stands in the field in the 28 pixels before it, which are the icon and a space of 8 pixels.

The icon SHALL stand at half the height of its field, with 8 pixels between its right side and the rightmost free end.

#### Scenario: What a field holds at its end

- **WHEN** an open vault holds a login of the page, and a password field 300 pixels wide has each row of the first column, in a run of its own
- **THEN** the middle of the icon is at half the height of the field, and the second column gives the pixels between the right side of the icon and the right side of the field

| In the field | Pixels |
| --- | --- |
| Nothing | 8 |
| A button from 38 to 8 pixels before the right side | 46 |
| A button from 54 pixels before the right side to that side | 62 |
| A button from 17 pixels before the right side to 41 pixels after it | 25 |
| A button from 6 pixels before the right side to that side | 14 |
| A button from 50 to 24 pixels before the right side | 58 |
| A picture from 24 to 4 pixels before the right side | 32 |
| Two buttons, from 30 to 6 and from 60 to 36 pixels before the right side | 68 |
| Two buttons, from 30 to 6 and from 110 to 80 pixels before the right side | 38 |
| A button from 90 to 60 pixels before the right side | 8 |
| A button from 160 to 8 pixels before the right side | 8 |
| A picture from 24 to 4 pixels before the right side that lets a pointer through | 8 |
| A link that covers the whole field | 8 |
| A label that holds the field | 8 |

#### Scenario: The field for the user name, and a locked vault

- **WHEN** the vault is locked, and both the field for the user name and the one for the password have a button from 38 to 8 pixels before their right side
- **THEN** 46 pixels are between the right side of each icon and that of its field

#### Scenario: The presses

- **WHEN** a password field has a button from 38 to 8 pixels before its right side, and the person presses the middle of the button, and then the middle of the icon
- **THEN** the page hears the press on its button, and the icon does what it does in a field without a button

### Requirement: The icon follows what comes and goes in its field

The icon SHALL stand as the requirement above says also after the page changed, after the person typed into a field, moved the focus into one or out of it or moved the page, and after the window got another size.

#### Scenario: Before, during and after

- **WHEN** the icon stands in a field with nothing at its end, and then each row of the first column happens, in a run of its own
- **THEN** the middle of the icon is at half the height of the field, and the second column gives the pixels between the right side of the icon and that of the field after it

| What happens | Pixels |
| --- | --- |
| The page adds a button from 38 to 8 pixels before the right side | 46 |
| The page adds that button and takes it out again | 8 |
| The page shows that button, which it held hidden | 46 |
| The page makes the field 100 pixels narrower | 8 |
| The person types, and the style of the page shows that button in a field with a text | 46 |
| The person types and takes the text out again | 8 |
| The person moves the focus into the field, and the style of the page shows that button in a field with the focus | 46 |
| The person moves the focus into that field and out of it | 8 |
| The field with that button was below the end of the window, and the person moves the page to it | 46 |
| The window gets narrower, and the style of the page shows that button in a narrow window | 46 |

### Requirement: An unlock that a press of the icon asked for goes on to what the press was for

When a press of the icon of a field opens the popup of a locked vault, at once or after an asking of another device that ended as the spec `logins-that-ask-another-device` says, and the master password then opens the vault in that popup while the tab of that page is the active one of its window, the page SHALL go on as a press of that icon goes on with an open vault: it SHALL fill the form where such a press fills it, and open the menu of that field where such a press opens it. Going on SHALL make no password and send no form. The box in which the asking said why it ended SHALL go when the page went on, whichever end opened the popup, and the icons of the fields SHALL then have the title and the color of an open vault, without a further act of the person.

After the page went on, the popup SHALL close without having shown its list, and the keyboard SHALL then be where such a press leaves it. While the return key that sent the master password is still held, its repeats SHALL press nothing in the page, and a press of the return key after that key was let go SHALL press what has the focus, also where the key was let go before the page went on. Where the popup has a message to show above its list, which is a card of an approval, that the settings of the key check changed, or that an account does not open, it SHALL stay open and show its list with that message in place of closing.

Where such a press neither fills nor opens a menu, and where the page of the tab was loaded again or holds that field no longer, the popup SHALL stay open and show its list, and the page SHALL fill nothing and open no menu. A box that the page showed SHALL stay where the press neither fills nor opens a menu.

A vault that is opened anywhere else than in that popup SHALL have no page go on, such as in a popup that the person opens from the toolbar after that one was closed, and on the settings page. Back in the page, the icon SHALL then have the title of an open vault, and a press of it SHALL do what it does with an open vault.

What the extension keeps between the press and the popup that it opens SHALL be the tab of the press alone, and no address and no login.

In the scenarios the vault is locked, no commands are connected, a tab shows the sign-in form of a site with a field for the user name and one for the password, both empty, and the person presses the icon of the field for the user name, types the master password into the popup and presses the return key, unless a scenario says otherwise.

#### Scenario: One login of the site

- **WHEN** the vault holds one login of the site, and in another run the person types a wrong master password first and then the right one
- **THEN** each time the popup is closed and showed no list, both fields hold that login, the icons of both fields have the title `vault: 눌러서 채우기` and the color of an open vault while the page was neither left nor pressed, the focus of the keyboard is where a press of that icon with an open vault leaves it, and the form was not sent, also after three repeats of the return key that sent the master password

#### Scenario: Several logins of which the page names one

- **WHEN** the vault holds two logins of the site, and the page shows the user name of the second
- **THEN** the popup is closed, both fields hold the second login, and the page has no menu

#### Scenario: Several logins of the site

- **WHEN** the vault holds two logins of the site, the page shows the user name of neither, the return key that sent the master password repeats three times, and the person then lets it go and presses the return key once more
- **THEN** after the master password and after the repeats the popup is closed, the menu of the field for the user name is open with a row for each login, and both fields are empty; and after the second press of the return key both fields hold the login of the first row

#### Scenario: A return key that was let go in the popup

- **WHEN** the vault holds two logins of the site, the page shows the user name of neither, the person lets the return key go before the popup closes, and then presses the return key once in the page
- **THEN** both fields hold the login of the first row

#### Scenario: A field for a new password

- **WHEN** the tab shows a form for a new login, the vault holds no login of the site, the person presses the icon of the field for the new password, and the return key that sent the master password repeats three times
- **THEN** the popup is closed, the menu of that field is open with `새 비밀번호 만들기`, the focus of the keyboard is where a press of that icon with an open vault leaves it, the field is empty, and the vault holds no login of the site

#### Scenario: An asking of another device that ended

- **WHEN** the commands of the computer are connected, the asking that the press starts ends with `server-not-reached`, so that the popup opens and the box says `승인을 청할 서버에 연결하지 못했어요. 금고를 잠금 해제해 채워 주세요`, and the vault holds one login of the site; in another run it holds two, and the page shows the user name of neither; in a third it holds one, and another tab is in front when the asking ends; and in a fourth it holds one, the commands are connected to a further account alone, and the asking ends with `device-cannot-give`, so that the popup opens and the box says `답한 기기의 금고에 이 사이트의 계정이 없어요`
- **THEN** after the master password, in the first run and in the fourth the popup is closed, both fields hold that login, and the box is gone; in the second the popup is closed, the menu is open with a row for each login, and the box is gone; and in the third the popup is open and shows its list, and the fields of the page of the asking are empty

#### Scenario: A popup with a message

- **WHEN** the vault holds one login of the site, and a further account of the vault does not open; and in two other runs the page went on, and an approval waits in the one and the settings of the key check changed in the other
- **THEN** in the first run both fields hold that login, and each time the popup is open and shows its list with that message

#### Scenario: Nothing to go on to

- **WHEN** the vault holds no login of the site; in another run it holds one, and the page is loaded again while the popup is open; in a third it holds one, and the page takes its form away while the popup is open; and in a fourth it holds none, the commands of the computer are connected, and the asking that the press starts ends with `server-not-reached`
- **THEN** each time the popup is open and shows its list, and the page has no menu and no field that was filled, and in the fourth run the box still says its sentence

#### Scenario: A vault that is opened elsewhere

- **WHEN** the vault holds one login of the site, and the person presses the icon, closes the popup, opens the popup from the toolbar and opens the vault there; and in another run closes the popup, and opens the vault with the master password on the settings page and comes back to the tab
- **THEN** each time both fields are empty and the page has no menu, in the first run the popup is open and shows its list, and once the person is back in the page the icon has the title `vault: 눌러서 채우기` and a press of it fills both fields

#### Scenario: What is kept for the popup

- **WHEN** the person presses the icon at the page `https://shop.example.com/login`, and the popup has not opened yet
- **THEN** what the extension keeps for the popup in its session storage is the number of that tab, and it holds neither the address of the page nor a login

### Requirement: A press of the icon follows the user name that is typed in the form

With an open vault that holds several logins of the site of a page, a press of the icon of a field of a sign-in form SHALL fill one login into the fields of the press and open no menu, where the field for the user name of the press holds the user name of exactly one of those logins and no field for a password of the press holds a character. The fields of the press are the field for the user name and each field for a password that a fill of one of those logins which starts at the pressed field writes into, as the requirements `A fill starts at the field that asked for it` and `A made login is filled as a kept one where it can sign in` of the spec `passwords-made-at-a-site` give them. A typed name and the user name of a login are the same where they differ by capital letters and by spaces around either of them alone. The login SHALL be the one of the typed name also where the page shows the user name of another login in its text. The fill SHALL send no form, and SHALL leave the focus of the keyboard in a field of the press.

With several logins of the site, while a field of the press holds a character, each other press SHALL fill nothing and open the menu of the field: where a field for a password of the press holds a character, where the typed name is the user name of no login of the site or of more than one, and where the press has no field for a password. The typed name SHALL be the one that stands in the field for the user name of the press. A character in another field of the page SHALL open no menu by itself.

A field for the user name that is empty or holds spaces alone holds no typed name, and a login without a user name SHALL be the login of no typed name. While no field of the press holds a character, the press SHALL fill the one login whose user name the page shows in its text, and open the menu where its text shows the user name of no login or of several. A user name that stands in a field which is no field of the press SHALL choose no login.

A menu that opens SHALL have the focus of the keyboard on the first row of a login of the typed name, so that the return key takes a login that the fields name, and on its first row where the typed name is that of no login. A row SHALL have the mark `✓ 현재` where it is the one row of the menu of a login of the typed name, and no other row SHALL have the mark: the two rows of a login whose password is unsure have none, and neither have the rows of several logins of one user name.

At a site of which the vault holds one login, a press SHALL fill that login, also where the field for the user name holds another name.

A login whose password is unsure SHALL be filled by no press before the person chose one of its two rows, as the requirement `The icon in a sign-in field offers both passwords of an unsure login` of the spec `passwords-that-the-vault-changes` says: where the typed name is that of such a login, also where it is the one login of the site, the press SHALL open the menu.

After the unlock that a press of the icon asked for, the page SHALL go on to what this requirement says of a press with an open vault.

In the scenarios the vault is open and holds two logins of the site, `kim` and `lee` in that order, no commands are connected, and a tab shows the sign-in form of the site with a field for the user name and one for the password, both empty, unless a scenario says otherwise.

#### Scenario: A typed user name and an empty field for the password

- **WHEN** the person types `lee` into the field for the user name and presses the icon of that field; in another run presses the icon of the field for the password; in a third types ` LEE ` with a space before and after it; and in a fourth the vault keeps the user name of the second login as `Lee ` with a space after it, and the person types `lee`
- **THEN** each time the field for the user name holds the user name as the vault keeps it, the field for the password holds the password of that login, the page has no menu, the focus of the keyboard is in a field of the form, and the form was not sent

#### Scenario: A page that shows the user name of another login

- **WHEN** the page shows `kim` in its text, and the person types `lee` into the field for the user name and presses the icon
- **THEN** both fields hold the login `lee`, and the page has no menu

#### Scenario: A form that holds a password

- **WHEN** the extension filled the login `lee` into the form, and the person presses the icon; in another run the person typed `lee` into the field for the user name and `x` into the field for the password; in a third `le` and `x`; and in a fourth `x` into the field for the password alone
- **THEN** each time the menu is open with a row for each login, and the fields hold what they held before the press; in the first two runs the row of `lee` has the mark `✓ 현재` and the focus of the keyboard, and a press of the return key fills the login `lee`; and in the other two no row has the mark, and the row of `kim` has the focus

#### Scenario: A typed name that no fill follows

- **WHEN** the person types `le` into the field for the user name and presses the icon; in another run the vault holds a third login of the site whose user name is `lee` too, and the person types `lee`; and in a third the form has a field for the user name and none for a password, and the person types `lee` into it
- **THEN** each time the menu is open with a row for each login of the site, and the fields hold what they held before the press; in the first run no row has the mark `✓ 현재` and the row of `kim` has the focus; in the second the first of the two rows of `lee` has the focus, and no row has the mark; and in the third the row of `lee` has both

#### Scenario: A form without a typed name

- **WHEN** no field of the form holds a character, the page shows `kim` in its text, and the person presses the icon; in another run the page shows the user name of neither login; in a third it shows `kim` and `lee`; in a fourth it shows `kim`, and the person types a space into the field for the user name; in a fifth the vault holds `kim` and a login of the site without a user name, the page shows the user name of neither, and the person types a space into the field for the user name; and in a sixth, with those two logins, the person types `x` into the field for the password alone
- **THEN** in the first run both fields hold the login `kim` and the page has no menu; and in each other run the menu is open with a row for each login, no row has the mark `✓ 현재`, the first row has the focus of the keyboard, and the fields hold what they held before the press

#### Scenario: A form that a fill does not reach

- **WHEN** the page shows a second sign-in form after the first, the field for the user name of the first holds `kim`, and the person types `lee` into the field for the user name of the second and presses the icon of that field; in another run the field for the user name of the first holds `lee`, the fields of the second are empty, the page shows `kim` in its text, and the person presses the icon of the field for the user name of the second; and in a third run the field for the user name of the first holds `lee`, the fields of the second are empty, the page shows the user name of neither login in its text, and the person presses the icon of the field for the password of the second; and in a fourth run the field for the password of the first holds `x`, a text field in no form holds `y`, and the person types `lee` into the field for the user name of the second and presses the icon of that field; and in a fifth run the page holds, in the place of the two forms, a form with a field for a user name alone, which holds `lee`, and after it a form with a field for a password alone, the page shows the user name of neither login in its text, and the person presses the icon of the field for the password
- **THEN** in the first run the second form holds the login `lee`, the first holds `kim` and no password, and the page has no menu; in the second run the second form holds the login `kim`, the first holds `lee` and no password, and the page has no menu; in the third run the menu is open with a row for each login, no row has the mark `✓ 현재`, and the fields of both forms hold what they held before the press; in the fourth run the second form holds the login `lee`, the field for the password of the first holds `x`, the text field holds `y`, and the page has no menu; and in the fifth run the menu is open with a row for each login, and the two fields hold what they held before the press

#### Scenario: A form for a new account that holds a password

- **GIVEN** the vault held no login of the site, and the person made the logins `kim` and `lee` at a page of the site, which shows its form for a new account again, with a field for a user name and two unmarked password fields, without a value
- **WHEN** the person types `lee` into the field for the user name and `x` into both password fields, and presses the icon of the field for the user name; and in another run types `x` into the second password field alone
- **THEN** each time the menu is open with a row for each of the two logins, and each field holds what it held before the press

#### Scenario: Two pairs of fields in no form

- **WHEN** the page holds, in no form and in this order, a field for a user name, a field for a password, a second field for a user name and a second field for a password, each field for a password is marked `current-password`, the first field for a user name holds `kim`, and the person types `lee` into the second field for a user name and presses the icon of the second field for a password
- **THEN** the second pair holds the login `lee`, the first pair holds `kim` and no password, and the page has no menu

#### Scenario: A typed name of a login whose password is unsure

- **WHEN** the password of the login `lee` is unsure, and the person types `lee` into the field for the user name and presses the icon; in another run `lee` is unsure and the one login of the site; in a third `lee` is unsure and the one login of the site, and the person types nothing; and in a fourth `lee` is unsure, the page shows `lee` in its text, and the person types nothing
- **THEN** each time the field for the password is empty, the menu is open with a row for each other login of the site and the two rows of `lee`, the second with ` (새 비밀번호)` after its title, and no row has the mark `✓ 현재`; in the first three runs the first of the two rows of `lee` has the focus of the keyboard, and in the fourth the row of `kim` has it

#### Scenario: One login of the site and another typed name

- **WHEN** the vault holds the login `kim` of the site alone, and the person types `lee` into the field for the user name and presses the icon
- **THEN** both fields hold the login `kim`, and the page has no menu

#### Scenario: The unlock goes on to what a press does with the typed name

- **WHEN** the vault is locked, and the person types `lee` into the field for the user name, presses the icon, types the master password into the popup and presses the return key; in another run the person typed `x` into the field for the password too; in a third the person typed nothing and the page shows `kim` in its text; in a fourth the vault holds the login `kim` alone and the person typed `lee`; and in a fifth the password of `lee` is unsure and the person typed `lee`
- **THEN** in the first run the popup is closed, both fields hold the login `lee`, the page has no menu, and the form was not sent; in the second the popup is closed, the menu is open with the mark and the focus on the row of `lee`, and the fields hold what they held; in the third and in the fourth the popup is closed, both fields hold the login `kim`, and the page has no menu; and in the fifth the popup is closed, the field for the password is empty, and the menu is open with the two rows of `lee`
