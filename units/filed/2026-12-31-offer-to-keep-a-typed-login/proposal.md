# Proposal

## Why

A person who signs up or signs in at a site with a password that the vault does not hold gets no word from the extension. To keep that login, the person opens the popup, presses `+ 추가`, and types the user name and the password a second time. In a trial of the extension this was the step at which a login was most easily left out of the vault, and a password that was changed at a site stayed the old one in the vault.

The password managers whose source was read (that of Chromium, Bitwarden, Proton Pass, KeePassXC-Browser) all ask after such a sign-in.

## What Changes

- After a person typed a login at a site and the page went on from its form, the page shows a question of the vault at its top right: `이 로그인을 금고에 저장할까요?`, with the user name, where the page tells one, and the site. `저장` keeps it. `닫기` leaves it, until the browser is closed.
- When the vault holds the same user name of that site with another password, the question is whether to put the new one in its place.
- A login that the vault holds already is not asked about.
- The question comes only after the page no longer asks for a password, so a sign-in that has to be typed again brings none.
- With a locked vault nothing is kept of what a person types, and nothing is asked.

Not built:

- A press that ends the questions for one site for good, and a list of such sites in the settings.
- A made password at a field of a site, and an icon at a site without an entry.
- A choice of the company or of the account at the question. A new login goes to where the form for a new entry starts, and the person moves it in the popup.
- A login that is typed in a frame, one after which the tab goes to a page of another site, and one whose window closes itself.
- A user name that a site asks for on a page before the one with the password, where that page does not name it.

## Capabilities

### New Capabilities

- `logins-typed-at-a-site`: what the extension takes from a sign-in that a person types, when it asks to keep it, and what a press does.

### Modified Capabilities

- `checks-of-the-extension`: the check of the built content scripts names one more of them.

## Impact

- `extension/content/` with a new script beside `inline.ts`, `extension/src/` with the modules that hold and judge a typed login, `extension/src/background.ts`, `extension/manifest.json` (one more file in the list of the script; no further permission).
- A password that a person typed goes from the page to the background script. A saved password still never goes to the script in the page.
- One more script in a browser runs in the checks of a pull request.
- No format of a file and no message between programs changes.
