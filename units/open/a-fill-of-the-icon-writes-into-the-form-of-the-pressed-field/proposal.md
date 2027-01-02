# Proposal

## Why

A person makes a login at a site with `새 비밀번호 만들기`, signs up and signs out. The page of that site holds the form for a new account above the form that signs in. The person presses the icon in the form that signs in. The user name and the password go into the form for the new account, the form that signs in stays empty, and the site refuses the sign-in. No word says what happened. `채우기` in the popup does the same. It happens at each sign-in until the browser is started again.

On a page with two forms that sign in, a press of the icon in the second form fills the first.

Both come from one thing: a fill takes its fields by the page, whichever field asked for it. The look at the built extension after the unit `a-kept-login-stays-out-of-the-fields-for-a-new-password` met the first at each try, and the finding `A fill of the icon writes into the form of the pressed field` holds both.

## What Changes

A fill starts at a field, and no longer at the top of the page.

- A field asks for a fill where a press of its icon, a row of its menu, the going on after the unlock that such a press asked for, or a login that another device gave after such a press leads to it. Such a fill starts at that field and writes into the form of that field, and into no other form of the page. The form of a field is the form that it stands in, and, for a field that stands in no form, the fields of the page that stand in no form.
- `채우기` in the popup writes by the page, as today, and starts at the field of the page in which the cursor stands, where it stands in one. A login that another device gave after the page took the pressed field away is written in the same way.
- Where the fill starts decides which of several fields it takes. A field for the present password is a password field in sight that the extension does not read as a field for a new password, as today. Of the fields for the present password that the fill may write into, the password goes into the field at which the fill starts where that is one of them, else into the first of them after that field, and else into the first of them. The user name goes into the field for the user name before that password field, as today. So a press in the second of two pairs of fields that a page holds in no form fills the second pair.
- A made login, which is a login that `새 비밀번호 만들기` wrote since the browser was opened, is filled as a kept login where the fields that the fill may write into hold a field for the present password: into that field, by the icon and by `채우기`. Where each password field among them takes a new password, its password goes into each field for a new password of the form of the first of them, with its user name before it, so that the form for a new account that a site shows again is filled at a press in it, the field that repeats the password included. Today it goes into the first password field alone. Where they hold no password field, its user name is written, as the user name of a kept login is.
- Where the fields that the fill may write into hold no password field in sight, the fill writes the user name and nothing else: into the field at which it starts where that is a field for a user name, and else into the field for a user name that it takes today. So the form of a field that asked gets the user name in that field. Where each password field in sight of that form takes a new password, a kept login writes nothing there, also while another form of the page signs in. With an open vault such a form has no icon for a kept login, so that this is met after a login that another device gave, where the box says what it says today of a page with nothing to fill.
- A page whose password fields in sight each take a new password takes nothing of a kept login by any way, as today, also at a press in a form of it that asks for the user name alone.
- The press of an icon reads the typed user name and the empty fields in the fields that a fill from the pressed field writes into, and no longer by the page. With several logins of a site, a press whose fields hold no character fills the one login whose user name the page shows in its text, and opens the menu where the text shows the user name of none or of several, also where another form of the page holds a character or the user name of a login: a user name that stands in a field which the fill of the press does not write into chooses no login. The fields that the press reads are those that a fill of one of those logins writes into, so that at a form for a new account with made logins a character in either password field opens the menu. A press no longer opens the menu for the reason that a fill would write into another form: it does not write there.
- The text of the extension for its user says that a press of the icon fills the form of that field, and that `채우기` fills where the cursor stands or else the first form that signs in.

## Not changed

- Which fields have the icon, and which rows a list holds.
- Which fields are fields for a new password, and that a kept login is written into none of them.
- Where a fill of a kept login writes nothing, what the popup and the box of a login of another device say.
- With several logins of a site, a press in a form that holds a password opens the menu, so that a person who got another login than the one they wanted chooses again there.
- `새 비밀번호 만들기`: what it writes and into which fields, and which user name the made login gets.
- The question to keep a login, and the question to change one.

## Accepted

- A page that holds the field for the user name in one form and the field for the password in another, both in sight, gets one of the two at a press: the user name at a press in the first form, the password at a press in the second. Today each press writes the password alone.
- Two pairs of fields in no form are filled pair by pair where their password fields are marked `current-password`. Two password fields in no form that carry no mark are fields for a new password, as today, and take nothing of a kept login: such a page has no icon with an open vault, and `채우기` says `새 비밀번호를 받는 입력란이라 채우지 않았어요. 로그인 화면에서 다시 눌러 주세요` at a page that signs in. The finding `Two pairs of fields in no form without a mark are told from a form for a new account` holds it.
- A press in a form that asks for the user name alone, beside a form that signs in, writes the user name into the pressed form and nothing into the form that signs in. Today it fills the form that signs in.
- On a Mac with connected commands and a locked vault, a press in a form for a new account on a page that holds a form that signs in too brings no fill when the other device gives the login, and the box says `이 페이지에 채울 입력창이 없어요. 로그인 화면에서 다시 눌러 주세요`, while the form that signs in stands on the same page. Today the login goes into the form that signs in.
- `채우기` of a made login on a page that holds both forms writes into the form that signs in, also where the person came to fill the form for a new account again after the site refused it. The icon of that form fills it.
- `채우기` does not write into a form that asks for the user name alone while the page holds a field for the present password, also where the cursor stands in that form: it fills the form that signs in. The icon of the form that asks for the user name alone fills it.
- `채우기` writes into the first form that signs in where the cursor stands in no field of the page or after each of them, also where the person looked at another form.
- A page of two pairs of fields in no form of which one pair alone is marked fills the marked pair at a press in the other, because the password field without a mark is read as a field for a new password: the finding `Two pairs of fields in no form without a mark are told from a form for a new account`.
- With several logins and two forms that sign in, a press in the empty second form opens the menu also where the first form holds the user name of one login, as today. The person takes the row.
- In a form that changes a password, the fields for the new password keep the icon for a made login, as today: the finding `A form that changes a password offers to make the new one`.
- A tab that was open while the extension was updated, and a made login across an update, are not looked at: the findings `A tab that was open before an update draws the parts of the new version` and `A made login stays a made one across an update of the extension`.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `passwords-made-at-a-site`: at which field a fill starts, into which form it writes, and where a made login goes.
- `icon-in-a-field`: a press reads the typed user name and the empty fields in the fields that its fill writes into.

## Impact

- `extension/src/fields-of-a-fill.ts`, `extension/content/inline.ts`, `extension/src/autofill.ts`, `extension/src/background.ts`, `extension/README.md`, and the tests of the fill and of the press.
- What the page hands to a fill gets the field that asked for it. No permission, no format of the vault file and no request to a server changes.
