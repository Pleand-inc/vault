# Proposal

## Why

A person who comes to the sign-in page of a site with a locked vault presses the gray icon in the field, and the popup opens and asks for the master password. After the password the popup shows its list, and the page stays as it was: the fields are empty. The person then presses `채우기` in the popup, or closes the popup and presses the icon a second time. The press of the icon asked for a login in that field, and the unlock was a step on the way to it.

Two runs that used the built extension as its user met it, and it stands as the finding `An unlock that a press of the icon asked for goes on to what the press was for`. A vault is locked after each start of the browser and after the time of the automatic lock, so a person meets this at the first sign-in after each of them.

## What Changes

- When the master password opens the vault in the popup that a press of the icon opened, the page goes on as a press of that icon goes on with an open vault, and the popup closes without showing its list. The page fills as such a press fills: the form at a site with one login, and at a site with several the login that the page names. Where such a press opens the menu of the field, the menu opens: at a site with several logins of which the page names none, and at a field that is offered a new password, with `새 비밀번호 만들기`. The keyboard is then where a press leaves it, in the menu where one opened. The return key that sent the master password presses nothing in the page while it is held, and the next press of it presses what has the focus.
- A wrong master password changes nothing of this: the page goes on when the right one opens the vault in that popup.
- The same holds for the popup that the extension opens after a press on a computer with connected commands, where the asking of another device ended and the box says why, with each end that opens the popup. The box goes when the page went on.
- When the page went on, the icons of its fields have the title and the color of an open vault at once.
- Where the popup has a message to show above its list, which is a card of an approval, that the settings of the key check changed, or that an account does not open, the page goes on and the popup stays open with its list and that message.
- The page goes on while its tab is the active one of its window. A popup that opens after an asking ended while another tab is in front shows its list.
- Where such a press would neither fill nor open a menu, as at a site of which the vault holds no login, or where the page was loaded again or its field is gone, the popup stays open and shows its list, as today.
- The text of the extension for its user says what follows the master password.

Accepted:

- With one login of the site the form is filled without a further press after the master password, and the person does not see the list of the popup. A press of the icon with an open vault fills in the same way, also over a user name that the person typed.
- A vault that is opened in another way goes on to nothing: with the passkey, which is asked on the settings page in a tab of its own, with the recovery key, or in a popup that the person opened from the toolbar. A vault without a master password has nothing of this change. Back in the page the icon has its title of an open vault, and one press does what it does today.
- The popup that a press of the icon opened and the one from the toolbar look alike and do two things after the master password. The title of the icon stays `vault: 눌러서 잠금 해제`.
- A person who opened the popup by the icon for something else, such as another login of the vault, finds it closed after the master password where the site has a login, with the form filled, and opens it again from the toolbar.
- A message that comes to the popup after the page went on, such as an approval that the server tells a moment later, is not seen in a popup that closed. A waiting approval is told by the number on the icon of the toolbar, and the band of a new version stands over the field of the master password too.

Not changed:

- What a press of the icon does with an open vault, and when a press asks another device on a computer with connected commands.
- The popup that is opened from the toolbar, and what it shows after the master password.
- The words and the colors of the icon, of the menu, of the box and of the popup.
- No password is made and no form is sent without a press of the person.
- No sentence on a screen tells a person that the popup closes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `icon-in-a-field`: what follows the unlock that a press of the icon asked for.

## Impact

- `extension/content/inline.ts`, `extension/src/background.ts`, `extension/src/askings-of-the-tabs.ts`, `extension/popup/popup.ts`, the messages between them, `extension/README.md`, and the tests of the icon and of the popup.
- One value is kept in the session storage of the extension between the press and the popup that it opens: the tab whose icon asked. It holds no login and no address.
- No permission, no format of the vault file and no request to a server changes.
