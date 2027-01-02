# Proposal

## Why

A person who keeps several logins of one site in the vault comes to its sign-in page, types the user name of one of them and presses the icon in the field to have its password. The menu opens with the mark `✓ 현재` on the row of the typed name and with the focus of the keyboard on the first other row. A press of the return key then puts that other login into the form, over the name that the person typed.

The text of the extension for its user says that such a press fills at once: where the vault holds several logins of the site, the one whose user name equals what stands in the field for the user name is filled. The extension does so only while every field is empty and the page shows that name in its text. As soon as a field holds a character it opens the menu.

Three looks at the built extension met it, and it stands as the finding `A press of the icon follows the user name that is typed in the form`. The last of them met it right after the unlock that a press of the icon asked for, where the person has just pressed the return key in the popup.

## What Changes

- With an open vault that holds several logins of the site, a press of the icon in a sign-in form fills the login whose user name stands in the field for the user name, where that is the user name of one of those logins and the field for the password is empty. No menu opens. The names are compared without regard to capital letters and to spaces around either of them.
- The typed user name goes before a user name that the page shows in its text.
- Where the field for the password holds a character, where the typed name is the user name of no login of the site or of more than one, and where the form has no field for a password, the press opens the menu, as today.
- The menu of a field opens with the focus of the keyboard on the row with the mark `✓ 현재`, the row of the login that the fields name, so that the return key takes that login. Today the focus is on the first row without the mark. Where no row has the mark, the focus is on the first row, as today.
- On a page with more than one sign-in form, a fill writes into the first of them, as today. A press in another form, whose typed name the fill would carry into the first, opens the menu.
- After the fill the focus of the keyboard is in a field of the form, as after each fill.
- A login whose password is unsure is filled by no press, as today: where the typed name is that of such a login, the menu opens with its two rows, with the focus on the first of them.
- After the unlock that a press of the icon asked for, the page goes on to the same: the fill of the typed name, or the menu with its focus on the row of that name.
- The text of the extension for its user says that a typed user name chooses the login, and when the menu opens in place of the fill.

Accepted:

- A person who presses the icon in a form that holds a whole login, to take another one, finds the focus on the login that is there already. The return key fills that one again, and an arrow key or the pointer takes another. Today the return key takes the first other login.
- A person who wants another login than the one whose name stands in the field, in a form with an empty field for the password, as where a site keeps the last name, has the named login filled first, and presses the icon once more for the menu. A return key right after the first press goes to the form, where today it took the first other login from the menu.
- Where the typed name is the user name of no login, the menu says nothing of that, and its focus is on the first row, so the return key takes that login over the typed name. This stands as a finding.
- Where two logins have the typed name, the mark is on one of their rows, and the rows are told apart by their names alone.
- A page that asks for the user name alone, without a field for a password, opens the menu where its field holds the name of a login, and the return key there fills the name that already stands.
- A typed name that differs from the user name of a login by more than capital letters and spaces around it, such as a name without its domain, is the name of no login, and the menu opens.
- After the fill the field for the user name holds the name as the vault keeps it, and nothing else names the login that went in.
- The menu of a field that is offered a new password takes its focus by the same rule. It differs from today only where the page has several made logins and the field names one of them.

Not changed:

- A press at a site with one login, which fills that login, also over a typed user name.
- A press while every field is empty.
- A press in a field that is offered a new password, which opens the menu with `새 비밀번호 만들기`.
- A press with a locked vault, and a press that asks another device on a computer with connected commands.
- The words, the colors and the rows of the menu.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `icon-in-a-field`: which login a press of the icon fills in a form that holds a typed user name, and which row of the menu has the focus when it opens.

## Impact

- `extension/content/inline.ts`, `extension/README.md`, and the tests of the icon and of the menu.
- No message between the scripts, no permission, no format of the vault file and no request to a server changes.
