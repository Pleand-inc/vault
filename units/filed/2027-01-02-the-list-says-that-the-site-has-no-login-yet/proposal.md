# Proposal

## Why

A person opens the popup at the sign-in page of a site for which the vault holds no login. The list shows the line `현재 사이트` with the host, the title `전체`, and every entry of the vault, none with `채우기`. Nothing says that this site has no login, and nothing says how one gets in: that the extension asks after a sign-in, or that `+ 추가` above the list writes one for this site. A person who has just made a vault reads `저장된 항목이 없어요` there, and nothing of the site.

A search that leaves rows of other sites shows them under the same title `전체`, though they are not all the entries.

## What Changes

- On a page that can be filled, while the vault holds no login of the host of the page or of a host above it, the list has the group `이 사이트` with the sentence `이 사이트의 로그인이 아직 없어요`. The other entries stand under `다른 항목`. A vault without an entry shows the group too, in place of `저장된 항목이 없어요`.
- Under the sentence stands `다음에 로그인할 때 저장할지 물어요. + 추가로 직접 넣을 수도 있어요`. Where the extension does not ask at the page because the person chose `이 사이트는 묻지 않기`, which holds for each host under the same name, `이 사이트에서는 저장할지 묻지 않아요. 설정에서 바꿀 수 있어요` stands in its place. In a private window, where the extension takes no typed login, `시크릿 창에서는 저장할지 묻지 않아요. + 추가로 직접 넣을 수 있어요` stands in the place of both.
- While the popup says that the entries of an account are missing, the list says nothing of the site and stays as it is today: that account may hold a login of it.
- The group has no button. `+ 추가` above the list opens the form with the name and the address of the site, as before, and `채우기` stays the one main button of the list.
- While the search field holds a text, which spaces alone are not, neither sentence stands, and rows of which none fills the page have the title `검색 결과`, on every page and while entries are chosen for another device. A vault without an entry shows what it shows with an empty search field.

Accepted:

- The second sentence says `물어요` also where the extension does not ask: on a page whose form the extension does not take as a sign-in, after a sign-up, and for a login whose question the person closed with `닫기`, until the browser is closed.
- For the first sentence a site is a host. At `mail.shop.example` the list says that the site has no login while a login of `login.shop.example` stands among the other entries.
- Where the vault holds a login of the host with another scheme or port, the list says nothing of the site and stays as it is today, with the title `전체` and no `채우기`.
- The sentence stands each time the popup opens at such a site, also where the person does not want to keep a login of it.
- The new sentences say `로그인`, as the question about a typed login does, while other texts of the popup and of the settings page say `계정`. The finding `The screens of the extension call a login by one word` keeps that.

Not changed:

- The line `현재 사이트`, and the title `이 사이트` over logins that fill the page.
- While the search field is empty: the list on a page that cannot be filled and the list while entries are chosen for another device, where the title stays `전체`, and the text `저장된 항목이 없어요` of a vault without an entry on a page that cannot be filled.
- `검색 결과가 없어요`.
- Which entries fill a page.
- The form that `+ 추가` opens.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `entries-in-the-popup`: what the list says at a site without a login, and the title over what a search left.

## Impact

- `extension/popup/popup.ts`, `extension/popup/popup.css`, `extension/src/site.ts`, and the tests of the popup, among them a browser test that CI runs.
- `extension/README.md`, where it tells a user of the list.
- No permission, no format of the vault file, no request to a server and no message between programs changes. The popup reads the sites that are not asked about, which the settings page reads too.
