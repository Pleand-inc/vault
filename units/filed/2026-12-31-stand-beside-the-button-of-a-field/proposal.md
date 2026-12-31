# Proposal

## Why

The icon of the extension stands 8 pixels from the right side of a password field, whatever the page has there. Many pages have a button of their own at that place, most often the one that shows the password. The icon covers it, and a press on it reaches the icon.

On 2026-12-31 the password fields of fifteen public pages were read. On four of them the icon covers such a button: the sign-in pages of 11st, of Cafe24 and of LinkedIn, and the sign-up of LinkedIn. On the sign-in page of Naver Smart Store it covers the edge of a button that appears once a password is typed.

A person who made a password with the extension, or filled one, cannot look at it there.

## What Changes

- Where something of the page stands at the end of a field, the icon stands left of it.
- The icon moves when such a thing comes or goes while the page is open.

Not built:

- A setting for the place of the icon.
- A place outside of the field.
- Another place for the icon where the button of the page begins left of the middle of the field, or where a mark lets the pointer through to the field. The icon stands there as before.
- A look at a button that the page shows only while the pointer is over the field.

## Capabilities

### New Capabilities

- `icon-in-a-field`: where the icon stands in its field.

### Modified Capabilities

None.

## Impact

- `extension/content/inline.ts` and a new module of `extension/src/`, a browser test and its step in the workflow `ci.yml`.
- No permission, no format of the vault file, no request to a server and no message between programs changes.
