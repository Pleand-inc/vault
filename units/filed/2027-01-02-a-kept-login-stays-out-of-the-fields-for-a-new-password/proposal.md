# Proposal

## Why

A person who keeps a login of a site in the vault comes to the page of that site where a second account is made, types another user name and presses the icon in the field for the new password. The user name that they typed is replaced by the one of the vault, the password of the first account goes into the field for the new password, the field that repeats the password stays empty, and no word says what happened. A person who does not see it makes the second account with the password of the first.

The same happens after the unlock that a press of the icon asked for, and with `채우기` in the popup. On a page that holds a form for a new account before the form that signs in, a fill writes into the form for the new account, because it takes the first field for a password of the page.

Four looks at the built extension met it, in five sightings of the findings `A form for a new login has its icons at a site of which the vault holds logins` and `A press of the icon at a form for a new login leaves a typed user name as it is`.

## What Changes

The spec `passwords-made-at-a-site` tells the fields for a new password of a form by their marks and by their number: without a mark, both of two password fields and the last two of three. A field for a password that is none of them is a field for the present password. A kept login is a login of the vault that is no made login of the page, as that spec tells a made login: one that `새 비밀번호 만들기` wrote since the browser was opened.

- A kept login is filled into a field for the present password alone: a fill takes the first such field in sight of the page, and the field for the user name before it in its form. This holds for each way in which a kept login is filled: a press of the icon, a row of the menu of a field, `채우기` in the popup, and a login that another device gave.
- On a page whose password fields in sight are all fields for a new password, a fill of a kept login writes nothing, also no user name. `채우기` in the popup then says `새 비밀번호를 받는 입력란이라 채우지 않았어요. 로그인 화면에서 다시 눌러 주세요`, and shows that sentence for 5 seconds, where its other messages show for 1.6. The box of a login that another device gave says what it says today of a page with nothing to fill, which sends the person to the page that signs in too.
- A field for a new password has the icon only where its list would hold a row: a login that was made on the page, or `새 비밀번호 만들기`. A kept login is no row of that list. Today such a field has the icon at a site with a kept login, and a press fills that login or opens a menu of the kept logins. This holds in a form that asks for the present password too: there the field for the present password and the field for the user name keep their icons, and the fields for the new password lose theirs.
- In a form whose password fields all take a new password, the field for the user name has the icon only where the page has a made login. On a page where a fill of a kept login would write nothing, no field has the icon for a kept login, also not a field for a user name that stands in a form of its own.
- A form that the extension reads as asking for the present password and for a new one, by a mark `current-password` or by three password fields, is filled as today: the kept password goes into the field for the present password.
- A locked vault shows its grey icons in those fields as today, whenever it is locked, because the page is not told what the vault holds; they go when the vault is opened, by whatever way. After the unlock that a press of such an icon asked for in a form whose password fields all take a new password, or in a field for a user name on a page into which a fill of a kept login would write nothing, where the open vault has nothing for that field, the popup stays open with its list, as it does today where nothing follows, and says the sentence above where the vault holds a login that fits the page and the pressed field still stands. After the unlock that a press in a field for a new password asked for in a form that has a field for the present password too, the page goes on as a press in that field for the present password does: it fills the kept login there, or opens its menu where the site has several. Where the pressed field offers `새 비밀번호 만들기`, its list opens as today.
- A box that says `비밀번호를 만들지 못했어요. 다시 눌러 주세요` goes, with its icon, at a press of that icon that finds the vault open and nothing for the field. Today such a press fills a login that another device wrote in the meantime.
- The text of the extension for its user says, in its rows on the fill and on a new account and among its limits: that a kept login is not filled into a form that takes a new password and that such a form has no icon at a site with a kept login; what a person does there, which is to type the password and to press `저장` at the question on the next page; and which forms the extension reads as taking a new password.

Not changed:

- Where `새 비밀번호 만들기` is offered. At a site of which the vault holds a login it is not, as the requirement `The offer stands where the vault holds no login` says, and a person who makes a second account there types the password and is asked on the next page whether to keep the login, which is then kept beside the first. The wish for the offer there is written as the finding `A form for a second account offers to make its password`.
- How the fields for a new password are told.
- What is filled into a page without a field for a password: the user name, as today.
- The fill of a login that was made on the page: into the first password field of the page, as today.
- Which form of a page with two forms that sign in a fill writes into: the finding `A fill of the icon writes into the form of the pressed field` holds it.
- The question to keep a login that was typed, with an open vault and with a locked one, and the question `바꾸기` after a changed password.
- How a new version of the extension comes.

## Accepted

- A form that signs in with two unmarked fields of the type of a password, such as a password and a second secret, is read as a form for a new password, and a kept login is no longer filled into it. Today the password goes into its first field. Where a page marks the first as `current-password`, it is filled.
- A form that changes a password with two unmarked fields, the present password and the new one once, is read in the same way, and is no longer filled. Today the kept password goes into its first field.
- A form that sets a new password after a link in a mail is not filled either, and has no icon. Today the old password goes into its first field.
- A form for a new account with one unmarked password field is read as a form that signs in, and a kept login is filled into it as today.
- On a page whose first form is such a form for a new account and whose second signs in, a fill writes into the first, also at a press of the icon of the second.
- A page of a new account that asks for the user name alone gets the kept user name at a fill, as today.
- In a form for a new account the person gets no icon and no word at the page of why. The popup says it at `채우기` and after an unlock that such a form asked for, and the text for the user says it.
- A person who has the extension finds no icon in such a form after the update, where one stood before, without a word at the page.
- A locked vault still shows a grey icon in such a form, and the press that unlocks it ends at the list of the popup with the sentence, without a fill.
- A login that was made on the page and is filled again goes into the first password field alone, as today, so the field that repeats the password stays empty.
- A login that was made on the page is still filled into the first password field of the page, until the browser is closed. On a page whose form for a new account stands before the form that signs in, it goes into the form for the new account, also at a press of the icon of the form that signs in and at `채우기`. In a form that changes a password, the fields for the new password keep the icon for it, and a press there fills the field for the present password.
- While the popup shows the sentence, it covers a part of the first row of the list, as each message of the popup does, and for 5 seconds.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `passwords-made-at-a-site`: which fields a kept login is filled into, where a field for a new password and the field for a user name beside it have the icon, and what the popup says where a fill wrote nothing.

## Impact

- `extension/src/autofill.ts`, `extension/content/inline.ts`, `extension/popup/popup.ts`, `extension/src/background.ts`, `extension/README.md`, and the tests of the fill, of the icon and of the popup.
- What the page answers to the popup after an unlock, and what the page is told of a login of its list, may get a further value. No permission, no format of the vault file and no request to a server changes.
