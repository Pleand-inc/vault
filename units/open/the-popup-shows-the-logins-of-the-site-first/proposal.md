# Proposal

## Why

A person opens the popup at the sign-in page of a site to fill the form. In the list that opens, what they came for does not stand out.

- Two kinds of buttons are drawn as the main button at once: `+ 추가` in the line of the search, and `채우기` in each row of the site. `+ 추가` is the larger of the two.
- Every row is a box with a border, a row of the site and a row of another entry alike. A row of the site differs by the color of that border alone.
- `보내기`, `아이디 복사` of each row and the buttons of the head each have a border, so the list draws as many boxes as it has buttons.
- The head is a band in another color than the page.

## What Changes

- Of the buttons of the head, of the line of the search and of the rows, `채우기` is the one main button. `+ 추가` is drawn as an ordinary button, such as `취소` of the edit screen, whatever the list shows.
- What comes to the list from elsewhere keeps its buttons as they are: the bar of an update, a card of an approval, and the bar that sends chosen entries.
- A row of a login that the page can be filled with stands on a surface of its own. A row of another entry has no box, and shows a background while the pointer is over it.
- `아이디 복사`, `보내기` and the buttons of the head are drawn without a border. Each keeps its name and its place.
- The head has the color of the page.

Not built, and written down as findings:

- A sentence in the list for a site that has no login yet.
- The name of the site as the title of its group, in place of the line `현재 사이트` and the title `이 사이트`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `entries-in-the-popup`: which button of the list is the main one, how the other buttons and the head are drawn, and how a row of the site differs from the other rows.

## Impact

- `extension/popup/popup.css`, `extension/popup/popup.html`, and the browser test `extension/test/e2e/screens-in-sight.ts`, which CI runs.
- No permission, no format of the vault file, no request to a server and no message between programs changes.
