# Proposal

## Why

Two parts that the extension draws over the page of a site take a press that the person aimed elsewhere. Both were met by a run that used the built extension as its user, and stand as findings.

- In the menu of the logins of a field, a row under the pointer and the row with the focus of the keyboard have the same background. With the pointer over the third row, the first row, which got the focus when the menu opened, is lit as well, and the return key fills the first.
- After `새 비밀번호 만들기`, the box that says that the password was made and kept stands under the pressed field for four seconds. On a form for a new login that is where the button that sends the form stands. A press where the button is lands on the box, and the form is not sent.

## What Changes

- The menu lights one row: the row with the focus of the keyboard, which is the row that the return key takes. A pointer that moves over a row brings the focus to that row, and a pointer that moves off the menu leaves it there. A row under a pointer that rests has no background of its own, as in a menu of the computer after an arrow key.
- The box that says that a password was made and kept stands at the upper right of the window, also while the page is scrolled, where the question about a typed login stands, and no longer under the pressed field. It says the same, has the same button and goes after the same four seconds, or sooner when the question about a typed login comes to that place.

Accepted:

- A form that stands at the upper right of the window has the box over it for those four seconds.
- The sentence that the question about a typed login shows after its answer, such as `저장했어요`, stands in the same corner for four seconds. A password that is made within them has its box over that sentence.

Not changed:

- What a press on a row of the menu does, also on a row that is not lit, the keys of the menu, and which row has the focus when the menu opens.
- The box that says that a password was not made, and the box that waits for another device, which stand under the pressed field: each asks for an act at that field.
- Where the focus of the keyboard goes when a box comes and when it goes.
- The colors of each part.
- No sentence tells a person that the box moved.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `look-of-the-parts-in-a-page`: which row of the menu is lit.
- `passwords-made-at-a-site`: where the box stands after a password was made.

## Impact

- `extension/content/inline.ts` and the browser tests of the menu and of a made password.
- No permission, no format of the vault file, no request to a server and no message between programs changes.
