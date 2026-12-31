# Proposal

## Why

After a sign-in with a login that the vault does not hold, the page asks whether to keep it. `닫기` holds for one user name until the browser is closed. At a site whose logins a person never wants in the vault, such as one with a test account for each day, the question comes back with each user name and after each start of the browser, and nothing ends it.

## What Changes

- The question to keep a login has a third button, `이 사이트는 묻지 않기`. After a press the extension asks no more whether to keep a login of that site, in this browser.
- The settings page lists these sites in a card `묻지 않는 사이트`, each with the button `다시 묻기`.
- The question whether to change the password of a login that the vault holds comes at these sites too, and has no such button. The person put that login into the vault, and an old password in it is of no use.

Not built:

- The list on the other devices of the person. It stands in the browser in which the button was pressed.
- A site that the person writes into the list by hand.
- A place to turn the question off for all sites.

## Capabilities

### Modified Capabilities

- `logins-typed-at-a-site`: the question to keep a login has one button more, and a site can be left out of it.
- `page-of-the-settings`: the page has one card more while a site is left out.

## Impact

- `extension/src/question-in-a-page.ts` with the button, `extension/content/typed-login.ts` and `extension/src/typed-logins-of-the-tabs.ts` with a third answer, a new module of `extension/src/` with the list, `extension/options/` with the card.
- The list stands in the local storage of the extension, sealed under the key of the vault.
- No permission, no format of the vault file, no request to a server and no message between programs changes.
