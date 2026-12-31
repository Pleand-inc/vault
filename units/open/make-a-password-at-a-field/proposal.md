# Proposal

## Why

A person who signs up at a site invents a password there and types it twice. The extension helps with neither: a site for which the vault holds no login shows no icon in its fields, and the button that makes a password stands in the popup alone, in a form that the person fills by hand. In a trial of the extension a sign-up took a way over the popup, or ended with a password that the person used elsewhere as well.

A made password that is only filled in is lost when the site goes on in a way that brings no question, and nobody has seen it. Chromium, whose source was read, writes a made password into its store at the moment at which it makes it, for that reason.

## What Changes

- At a site for which the vault holds no login, the icon stands in each field for a new password. A press on it shows `새 비밀번호 만들기`.
- A press on that makes a password, writes it into the vault as a login of that site with the user name that the form holds, fills it into each field for the new password, and says `새 비밀번호를 만들어 금고에 저장했어요`.
- When the person then signs up, the login takes the user name that was sent, without a question.
- A second press with the same user name, as after a refusal of the site, makes another password for the same login. The one before stays with the login for 30 days. Where the site emptied the form, the user name that is sent joins the two. A login of another user name is never changed.

Not built:

- A made password at a site for which the vault holds a login, as in a form that changes a password. The login there would have to hold two passwords until the site took the new one. It is the next unit.
- A field that carries no mark and stands alone, because a sign-in looks the same.
- The rules that a site sets for its passwords, other than the greatest length of a field.
- A look at the made password in the page. The popup shows it.

## Capabilities

### New Capabilities

- `passwords-made-at-a-site`: where the extension offers to make a password in a page, what the press does, and how the login gets its user name.

### Modified Capabilities

- `checks-of-the-extension`: the script of the icons gives its page one more name, and holds the code of the kinds of numbers.

## Impact

- `extension/content/inline.ts` with one more row in its list, `extension/src/` with the rule for the fields and the module that makes the login, `extension/src/background.ts` with one more message, `extension/src/typed-logins-of-the-tabs.ts` with the user name of a made login.
- The rules of a made password move from the popup into `extension/src/rules-of-a-made-password.ts`, which both use.
- A made password goes from the background script to the page in the way of a fill. The answer to the script in the page does not hold it.
- No permission, no format of a file and no message between programs changes.
