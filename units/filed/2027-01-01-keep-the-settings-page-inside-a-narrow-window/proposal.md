# Proposal

## Why

In a window 320 CSS pixels wide the settings page scrolls sideways by 12 pixels. The field of the file in the card `백업에서 복원` is 295 pixels wide there, and the card has room for 246. It shows without a vault, with a locked one and with an open one, which are the three states that show the card.

A window of 320 CSS pixels is also what a window 1280 pixels wide is at a zoom of 400 percent, so a person who reads the page that large moves it from side to side.

## What Changes

- The field of the file is as wide as its card, like the other fields of the page. How a name that is longer than the field is cut stays with the browser.

Not built:

- A row of the settings page whose name is long and has no space, such as that of a site or of a paired device. It is wider than a window of 320 pixels too, as it was before. It is written down as a finding.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `page-of-the-settings`: the width of the card `백업에서 복원` in a narrow window.

## Impact

- `extension/options/options.css`, and the browser test `extension/test/e2e/screens-in-sight.ts`, which CI runs.
- No permission, no format of the vault file, no request to a server and no message between programs changes.
