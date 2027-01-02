# Proposal

## Why

The extension draws three parts over the page of a site: the menu of the logins under a field, the box with an offer or a sentence, and the question that asks whether a typed login is kept. Each of them writes its colors as fixed values, which are those of the light look of the popup.

- On a device that asks for the dark look, the popup and the page of the settings are dark, and these three parts are white. A person who signs in at night opens a white menu over a dark page.
- The same color is written in three places beside `extension/src/ui.css`, so a change of a color of the popup leaves the parts in a page behind.
- In the menu, the row of the login that stands in the fields shows neither the pointer nor the focus of the keyboard: its own background stands in place of theirs, and the row has no ring.

## What Changes

- The menu, the box and the question take the colors of the popup in the look that the popup has: light, or dark while the device asks for the dark look, by the setting that the popup follows. A part that is open takes the other look when that setting changes.
- Neither the look of the page nor a value that the page gives to a variable of the popup changes them. A style by which a page changes how everything over it is drawn, such as a filter on the whole page, is not of this change.
- The row of the menu that holds the login that stands in the fields takes the second surface of the popup. In the light look this is `#f0f0f5` in place of `#f4f4f8`. Every other color of the light look, and the shadow of each part, stays as it is.
- Each row of the menu shows the pointer and the focus of the keyboard by the soft accent color, also the row of the login that stands in the fields, which keeps its mark `✓ 현재`.
- The parts read their colors from one place, and a browser test compares them with the colors of the popup in both looks.

Not changed:

- The icon in a field keeps its colors in both looks. It stands in a field of the page, whose color the device does not set.
- What a part says, where it stands, its size, and what a press does.

Not built, and written down as findings:

- The icon on a field that the page draws dark.
- What tells the icon of a locked vault from the icon of a login that is asked of another device.
- The parts in a tab that was open before the extension was updated.

## Capabilities

### New Capabilities

- `look-of-the-parts-in-a-page`: which colors the parts that the extension draws inside a page have.

### Modified Capabilities

None.

## Impact

- `extension/content/inline.ts`, `extension/src/question-in-a-page.ts`, a new module with the colors, and the browser tests of those parts.
- No permission, no format of the vault file, no request to a server and no message between programs changes.
