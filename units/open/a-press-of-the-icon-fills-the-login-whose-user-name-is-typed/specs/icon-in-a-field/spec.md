## ADDED Requirements

### Requirement: A press of the icon follows the user name that is typed in the form

With an open vault that holds several logins of the site of a page, a press of the icon of a field of a sign-in form SHALL fill one login into that form and open no menu, where the field for the user name holds the user name of exactly one of those logins and the field for the password holds no character. A typed name and the user name of a login are the same where they differ by capital letters and by spaces around either of them alone. The login SHALL be the one of the typed name also where the page shows the user name of another login in its text. The fill SHALL send no form, and SHALL leave the focus of the keyboard in a field of the form.

With several logins of the site, while a field for a user name or for a password of the page holds a character, each other press SHALL fill nothing and open the menu of the field: where the field for the password holds a character, where the typed name is the user name of no login of the site or of more than one, where the form has no field for a password, where a fill would write into another form of the page than the one of the pressed field, and where the form of the pressed field holds no character while another form of the page holds one. The typed name SHALL be the one that stands in the form of the pressed field.

A field for the user name that is empty or holds spaces alone holds no typed name, and a login without a user name SHALL be the login of no typed name. While no field for a user name or for a password of the page holds a character, the press SHALL fill the one login whose user name the page shows in its text, and open the menu where the page shows the user name of no login or of several.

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

- **WHEN** the page shows a second sign-in form after the first, the field for the user name of the first holds `kim`, and the person types `lee` into the field for the user name of the second and presses the icon of that field; and in another run the field for the user name of the first holds `lee`, the fields of the second are empty, the page shows `kim` in its text, and the person presses the icon of the field for the user name of the second
- **THEN** each time the menu is open with a row for each login, and the fields of both forms hold what they held before the press; in the first run the row of `lee` has the mark `✓ 현재` and the row of `kim` has none; and in the other no row has the mark

#### Scenario: A typed name of a login whose password is unsure

- **WHEN** the password of the login `lee` is unsure, and the person types `lee` into the field for the user name and presses the icon; and in another run `lee` is unsure and the one login of the site
- **THEN** each time the field for the password is empty, the menu is open with a row for each other login of the site and the two rows of `lee`, the second with ` (새 비밀번호)` after its title, the first of the two has the focus of the keyboard, and no row has the mark `✓ 현재`

#### Scenario: One login of the site and another typed name

- **WHEN** the vault holds the login `kim` of the site alone, and the person types `lee` into the field for the user name and presses the icon
- **THEN** both fields hold the login `kim`, and the page has no menu

#### Scenario: The unlock goes on to what a press does with the typed name

- **WHEN** the vault is locked, and the person types `lee` into the field for the user name, presses the icon, types the master password into the popup and presses the return key; and in another run the person typed `x` into the field for the password too
- **THEN** in the first run the popup is closed, both fields hold the login `lee`, the page has no menu, and the form was not sent; and in the other the popup is closed, the menu is open with the mark and the focus on the row of `lee`, and the fields hold what they held
