# Proposal

## Why

A part that the extension draws over the page of a site goes away at a press, and what the person does next lands where they did not aim it. Three such things were met by a run that used the built extension as its user, and stand as findings.

- A double press on a row of the menu fills the form with the first press, which takes the menu away, and the second press lands on what the site has under that place. Where that is the button that sends the form, the person is signed in, or a form for a new login is sent, once with an empty password.
- The Tab key after the last row of the menu leaves the menu open over the form while the focus goes elsewhere, and the Escape key does not close it then. The Escape key in the menu closes it and leaves the focus nowhere, so what is typed next goes into no field.
- After the return key on `새 비밀번호 만들기`, the focus stands on `닫기` of the box that says that the password was made. For the four seconds of the box, letters go nowhere and the Tab key does not go on to the next field of the form.

## What Changes

- After a press of a pointer on a button of the menu, of the box or of the question about a typed login, the presses of the mouse that the browser counts into one multiple press with it, as the second of a double press is, do not reach the page: no button of the site is pressed, no form is sent, and the focus stays where it is. A part of the extension that stands under such a press does not take it either. The next press that the browser counts anew reaches the page as before.
- A key that is held on a button of a part, and the Escape key or the Tab key that is held when it closed the menu, is one press: its repeats do not reach the page until the key is let go. A key that is let go and pressed again reaches the page, so the return key on a row and the return key once more fills the form and sends it.
- The Tab key goes from row to row of the menu as before. On the last row, and with the Shift key on the first, it closes the menu and puts the focus in the field of the menu, where the next Tab key goes on as the page has it. While something else of the page has the focus, the Tab key closes the menu and goes on in the page.
- The Escape key closes the menu, also while something else of the page has the focus. Where a row had the focus, the focus goes to the field of the menu. The page does not hear that key.
- The box that says that a password was made and kept takes no focus. After `새 비밀번호 만들기`, with the keyboard as with a pointer, the focus is in the last field that got the password.

Accepted:

- A site that acts on a press before the browser has counted it, by an event of the pointer or of a touch, still acts on the second press. So does a button in a frame of another site that lies under the part, such as a button to sign in with another service: the extension hears no press in that frame.
- A listener that a page put on the window before the extension came hears the second press, the repeats of a key and the Escape key before the extension does.
- A person who presses a row and then, within the time of a double press and at the same place, presses the button of the site on purpose has that press kept, with no sign, and presses again.
- The release of a key reaches the page. A layer of a site that closes when the Escape key is let go closes with the menu.
- A key that is let go and pressed again at once presses what has the focus then: the return key twice on `닫기` of the question presses the button of the site that has the focus again, and twice on `새 비밀번호 만들기` it sends the form.
- With the focus in the last field that got the password, a letter that is typed next goes into that field, after the made password, as it does after a press of a pointer today. Where the password that is sent is then another than the made one, the page that follows asks whether to change it.
- The box of a made password is not reached with the keyboard in its four seconds. It goes by itself, and its sentence is told to a screen reader as before.

Not changed:

- What a press on a row does, the arrow keys of the menu, which row has the focus when the menu opens, and that a press outside the menu closes it.
- What the page hears of the first `keydown` of the return key or of the space key on a button of a part: a listener that the site put on its document hears it, as before. The space key presses a button when it is let go, so nothing of it follows the press.
- The menu stays open when a script of the page takes the focus from it, as a dialog does that keeps the focus inside, and while the window of the browser is not the one in front. A row is then pressed with a pointer.
- A second press on the icon in a field, which stays where it is.
- The box that says that a password was not made and the box that waits for another device, which take the focus where the press before them was made with the keyboard.
- How the menu is opened. It is opened by a press on the icon, and not from the keyboard in the field.
- Which keys the question about a typed login takes, and where its focus goes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `look-of-the-parts-in-a-page`: what the page gets of a multiple press and of a held key that went to a part, and what the Tab key and the Escape key do in the menu.
- `passwords-made-at-a-site`: where the focus is after a password was made.

## Impact

- `extension/content/inline.ts`, `extension/content/typed-login.ts`, `extension/src/presses-in-a-page.ts`, `extension/src/question-in-a-page.ts`, `extension/README.md`, and the browser tests of the menu, of a made password and of a typed login.
- No permission, no format of the vault file, no request to a server and no message between programs changes.
