# Design

## Context

The list of the popup was read on 2027-01-02 in `extension/popup/popup.ts` at the commit `60454cc`.

| What the list does | Where |
| --- | --- |
| The rows that fill the page stand under `이 사이트`, and the others under `다른 항목`, or under `전체` where no row fills the page | `renderList` |
| A vault without an entry shows `저장된 항목이 없어요` and `+ 추가를 눌러 첫 계정을 저장해 주세요`, and a search without a row `검색 결과가 없어요` | `renderList` |
| The search looks in the name, the user name, the site and the notes of an entry | `renderList` |
| `+ 추가` opens the edit screen with the host as the name and with the address of the site, on a page with a site | `openEdit`, and the requirement `A new entry starts at its first empty field` |
| A page fills with a login of its scheme, its port and its host or a host above it. A page over `http` that is not of this computer is not filled | `extension/src/site.ts` |
| The sites that the person chose not to be asked about are read for the settings page | `extension/src/what-is-not-asked.ts`, `sitesNotAsked` |
| After `이 사이트는 묻지 않기` the question in a page says `이제 이 사이트에서는 묻지 않아요. 설정에서 바꿀 수 있어요` | `extension/content/typed-login.ts` |

The unit `the-popup-shows-the-logins-of-the-site-first` made `채우기` the one main button of the list, and left a page without a login of its site with no main button. Its finding `The list says that the site of the page has no login yet` held two sightings of what this unit builds, and the unit takes it out.

Who the person is and how often they open the popup is not recorded in the documents of the repository.

## Goals / Non-Goals

- A person who opens the popup at a site without a login reads that the site has none, and how one gets in.
- Not a goal: another name for the group of the site, or the line `현재 사이트`.
- Not a goal: one word for a login on every screen.
- Not a goal: which logins fill a page, and what the form of a new entry holds.

## Design levels

- Screen. The person came to fill and cannot. The list says so at the place where the logins of the site stand on another page, and names the two ways on: to sign in, or to add the login with `+ 추가`.
- Layout. The two sentences are one block of the group `이 사이트`, the first in the color of the text and the second under it in the color `--muted`. The block has no button and no box.
- Content. `이 사이트의 로그인이 아직 없어요` says what is. `다음에 로그인할 때 저장할지 물어요. + 추가로 직접 넣을 수도 있어요` says what the extension does next and names the button by its text. `이 사이트에서는 저장할지 묻지 않아요. 설정에서 바꿀 수 있어요` uses the words of the answer in the page. The title `검색 결과` is the word of `검색 결과가 없어요`.
- Web. The sentences are text, and the order in which the keyboard reaches the parts does not change.
- Code. `renderList` decides the group and the titles. Whether a login is of the host of the page is asked of `extension/src/site.ts`, and the sites that are not asked about are read when the popup opens.
- Architecture and API. No message, no stored value and no request changes.

## Decisions

### The sentence stands in the group of the site, and the other entries keep a title of their own

- Reason: the place where a login of the site would stand is where a person looks for it. The title `전체` over every entry says nothing of the site.
- Dropped: the sentence in the line `현재 사이트` above the search field. That line already holds the host and the reason why a page is not filled, and is one line high.
- Dropped: the sentence in place of the whole list. The other entries are still what a person copies a user name from.

### A vault without an entry says the same at a site

- Reason: the person who has just made a vault and opens the popup at the first site is the one who needs the two ways most. `저장된 항목이 없어요` says nothing of the site, and its second line names `+ 추가` alone.
- On a page that cannot be filled the vault without an entry keeps its text.
- A text in the search field changes nothing of what a vault without an entry shows, as it does today: there is nothing to search.

### The group has no button, and its sentence names `+ 추가`

- Reason: a button `로그인 추가` in the group did what `+ 추가` does one line above it. The look before the build returned that two names read as two acts, and that the button would be gone at the second login of a site, where the act then had the other name alone.
- The unit before this one made `채우기` the one button with the accent color, and a button in the group would have been a second ordinary one beside `+ 추가`.
- Cost: the act is not at the place of the sentence. The sentence gives the text of the button, which stands above the list on every page.

### The second sentence names the next sign-in, and says so where the site is not asked about

- Reason: a person who has just made a vault is told on the settings page that a sign-in is asked about. At the site, the popup says it again where it is needed, and to sign in is what the person came to do.
- `다음에 로그인할 때` holds for a person who is signed in already.
- At a site that the person chose not to be asked about the sentence would be false. There the list says that the site is not asked about and where that is changed, so that a person who forgot the choice reads why no question comes.
- Whether a page is of such a site is asked as the question in a page asks it, by the name of the host below its public suffix, so that the list promises no question that does not come.
- Cost: the sentence says `물어요` also where the extension does not ask, on a form that it does not take as a sign-in, after a sign-up, and for a login whose question was closed with `닫기`. The sentence of the settings page has the same limit.

### A login of the host with another scheme or port leaves the list as it is

Where the vault holds a login of the host of the page, or of a host above it, that does not fill the page because its scheme or its port is another, the list shows no group of the site and keeps the title `전체`.

- Reason: `이 사이트의 로그인이 아직 없어요` would stand above a row of that host. The look before the build returned that a person then keeps the login a second time.
- Cost: on such a page nothing says why no row has `채우기`. The finding `A row of the host that does not fill the page says why` keeps that sighting.
- A login of another host under the same domain, such as `login.shop.example` at `mail.shop.example`, does not count: the line `현재 사이트` names the host, and the extension fills by the host.

### The list does not say so while a further account does not open

Where the file of a further account of the device did not open, the list shows no group of the site and keeps the title `전체`.

- Reason: that account may hold a login of the site, so the sentence could be false. The popup already says that an account does not open, and the question in a page asks nothing then (`comparedWithTheVault` of `extension/src/typed-logins-of-the-tabs.ts`).
- Settled without a question to a person: nothing written spoke of it, and the run that built the unit returned it.
- Where the files that opened hold no entry, the list shows `저장된 항목이 없어요`, as before this unit.

### A private window has a second sentence of its own

In a private window the second sentence is `시크릿 창에서는 저장할지 묻지 않아요. + 추가로 직접 넣을 수 있어요`, whatever the person chose for the site.

- Reason: the extension takes no typed login there (the spec `logins-typed-at-a-site`: "In a private window nothing SHALL be taken"), so `물어요` would be false, and the popup can tell a private window, which it cannot tell of a form that is not taken as a sign-in. The setting of the site changes nothing there, so the sentence names `+ 추가`. `extension/README.md` calls the window `시크릿 창`.
- Settled without a question to a person: nothing written spoke of it, and the third search returned it.

### Spaces alone are no text of the search

- Reason: the search of the popup trims its text today, so a field with spaces alone leaves every entry. The sentences and the titles follow what the search does.

### Neither sentence stands while a search holds a text

- Reason: the rows that a search left do not say whether the site has a login, and the person is looking for something by its name.
- The title over such rows is `검색 결과` where none fills the page, on every page and while entries are chosen for another device, so that `전체` is said only of every entry.

### The new texts say `로그인`

- Reason: the spec calls the thing a login, the question in a page says `이 로그인을 금고에 저장할까요?`, and the sentence names the act of signing in with the same word.
- Cost: the text of a vault without an entry on a page that cannot be filled, and the settings page, say `계정`. The finding `The screens of the extension call a login by one word` keeps it.

## Risks / Trade-offs

- Chrome on Windows was not looked at.

## Scenario review

5 requirements with 9 scenarios were searched. The run returned 9 clauses, 1 clause that the scenarios showed in part, and 5 behaviors.

A second run searched the requirements that the look before the build changed: "The list says that the site of the page has no login", "The list says how a login of the site gets in" and "Rows that a search left have a title that says so", 3 requirements with 11 scenarios. It returned 15 clauses, 4 clauses that the scenarios showed in part, and 2 behaviors.

A third run searched the requirements that changed after the build: "The list says that the site of the page has no login" and "The list says how a login of the site gets in", 2 requirements with 9 scenarios. It returned 13 clauses, 4 clauses that the scenarios showed in part, and 3 behaviors.

Ended: 2027-01-01T21:53:27Z

Ended: 2027-01-01T23:00:35Z

Cut:

- Requirement "`로그인 추가` opens the edit screen for a login of the site" was split: the sentence on the background and the border of the button, with the scenario "The button beside `+ 추가`", stood under the new requirement "`로그인 추가` is drawn as `+ 추가` is". Reason: it stated two behaviors, what the button does and how it is drawn.
- After the look before the build, before the second search: requirements "`로그인 추가` opens the edit screen for a login of the site" and "`로그인 추가` is drawn as `+ 추가` is" were taken out with their scenarios. Reason: the look returned that two names for one act read as two acts, and the group has no button now.
- Then too: requirement "The list says that the site of the page has no login" was written again: a vault without an entry shows the group too, a login of the host with another scheme or port takes the sentence away, and the rows keep the title `전체` where the sentence does not stand. The scenarios "A vault without an entry" and "A login is added" were written. Reason: the look returned the person who has just made a vault, and a login of the host with another port under a sentence that says that the site has none.
- Then too: requirement "The list says that a sign-in at the site is asked about" was written again as "The list says how a login of the site gets in", with another second sentence, a sentence for a site that is not asked about, and the scenario "Without the first sentence". Reason: the second sentence names `+ 추가` in place of the button, and the look returned a person who forgot that a site is not asked about.
- Then too: requirement "Rows that a search left have a title that says so" got the sentence on a search that left no row and the scenarios "A search that leaves a row that fills the page" and "A search that leaves no row", and holds on every page. Reason: the first search returned those as not shown.
- After the build, before the third search: requirement "The list says that the site of the page has no login" got the condition "the file of each account of the device opened", and its scenario "Where the sentence does not stand" got the run on a device with a further account whose file does not open. Reason: the run that built the unit returned that the list says that the site has no login while a further account, which may hold one, does not open, and the question in a page stays silent then.
- Then too: the scenario "A site that is not asked about" of the requirement "The list says how a login of the site gets in" names the hosts `www.other.co.kr` and `login.other.co.kr` in place of `www.other.example` and `login.other.example`. Reason: the run that built the unit returned that the list of public suffixes of the extension holds no `example`, so the two hosts of the scenario were two sites and its second run was false as written.
- Nothing else was cut.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| On a page that cannot be filled the entries stand under `다른 항목`, or under an empty `이 사이트` | The proposal, as it stood: "the list on a page that cannot be filled, where the title stays `전체`" | "where no row fills the page and the search field is empty, its rows SHALL stand under the title `전체`", and the THEN of "Where the sentence does not stand" |
| After `보내기` the entries stand under `다른 항목` | The proposal, as it stood: "The list while entries are chosen for another device" under Not changed | The same sentence, and the run with `보내기` of that scenario |
| `로그인 추가` has the text of another color | | The button was taken out |
| The second sentence stands during a search, or at a site with a login | The proposal: "While the search field holds a text, neither sentence … stands" | "and nowhere else", and the scenario "Without the first sentence" |
| A search that leaves a row that fills the page and another row: the title `다른 항목` | | The scenario "A search that leaves a row that fills the page" |
| A text that no entry holds shows the title `검색 결과` over nothing | The proposal: "`검색 결과가 없어요`" under Not changed | "Where the text left no row of a vault that holds an entry, the list SHALL show `검색 결과가 없어요` and no title", and the scenario "A search that leaves no row" |
| The title `검색 결과` on a page that cannot be filled and while entries are chosen. Nothing written spoke of it. Settled without a question to a person: it stands there too, as `전체` over what a search left is the fault that the unit mends | | "on a page that cannot be filled and while entries are chosen for another device too", the scenario "A search that leaves no row that fills the page", and the proposal |
| A login of a host above the page with another port, and of another scheme | | The runs on `https://mail.shop.example:8443/` and with a login of `http://other.example` of "Where the sentence does not stand" |
| A login of a host beside the page or below it takes the sentence away | The proposal: "At `mail.shop.example` the list says that the site has no login while a login of `login.shop.example` stands among the other entries" | The scenario "A login of a host beside the page or below it" |
| The group holds a button such as `로그인 추가` | The proposal: "The group has no button" | "That group SHALL hold no button", and the THEN of "A site without a login" |
| One of the second sentences stands on a page that cannot be filled, at a host with a login of another port, after `보내기`, or at a site that is not asked about and has a login | | "and nowhere else" for each of the two sentences, and the runs of "Without the first sentence" |
| At `login.other.example` the list promises a question after the person chose not to be asked at `www.other.example` | The proposal: "stands in its place", and the spec `logins-typed-at-a-site`: "A site is the name of a host below its public suffix" | "Where the extension does not ask about a sign-in at the page because the person chose `이 사이트는 묻지 않기` for its site, as the spec `logins-typed-at-a-site` tells a site", and the second run of "A site that is not asked about" |
| A vault without an entry and a text in the search field. Nothing written spoke of it. Settled without a question to a person: the vault shows what it shows with an empty field, as it does today | | "whatever the search field holds", the typing in "A vault without an entry", and "of a vault that holds an entry" in the requirement on a search |
| A key of a service with the address of the host counts as a login of the site | The main spec: "A login is an entry that is no key of a service" | "A key of a service is no login, whatever address it has", and the other run of "A site without a login" |
| The group holds a button in a vault without an entry, or at a site that is not asked about | The proposal: "The group has no button" | The THEN of "A vault without an entry" and of "A site that is not asked about" |
| A further file that the host names in `unread` | The spec `accounts-of-a-vault`: "When a further file does not open, or the host names it in `unread`" | "the popup does not say that the entries of an account are missing", and the run with such a file of "Where the sentence does not stand" |
| A further file does not open and the files that opened hold no entry: the list says that the site has no login. Nothing written spoke of it. Settled without a question to a person: the list shows `저장된 항목이 없어요`, as before this unit | | "Where no entries of an account are missing, a vault without an entry", and the third run of "A vault without an entry" |
| Spaces alone in the search field take the sentence away. Nothing written spoke of it. Settled without a question to a person: spaces alone are no text, as the search trims them today | | "is empty or holds spaces alone", "which spaces alone are not", and the other run of "The search field is emptied again" |
| After one choice of `이 사이트는 묻지 않기` the list says at each site that it is not asked about | The proposal: "because the person chose `이 사이트는 묻지 않기`, which holds for each host under the same name" | The third run of "A site that is asked about" |
| In a private window the list promises a question that the extension never asks. Nothing written spoke of it. Settled without a question to a person: a sentence of its own, by the decision "A private window has a second sentence of its own" | | The sentence on a private window of the requirement, the scenario "A private window", and the run in a private window of "Without the first sentence" |

Asked:

- none

Dropped:

- none

Not searched: the sentences and the scenarios that the rows of Added name.

## Use as the user

### Before the build

The run was handed the user as the text of the extension gives it, a person who keeps passwords in a vault on their own computer and fills sign-in forms with the extension, what the popup shows today at a site with and without a login, what `+ 추가` and the question about a typed login do, and the text of What Changes, of Accepted and of Not changed as it stood then, with a button `로그인 추가` in the group, the second sentence `사이트에 로그인하면 저장할지 물어요`, and no group for a vault without an entry. Who the person is, what they use today and what they came for is not recorded, and the brief said so. Nothing was seen: each thing is a reading of that text.

| What the run returned | What was done |
| --- | --- |
| Where a newcomer reads what the product is before getting it, and how the vault is made | Not of what this unit changes. The brief did not hold the text of the extension for its user |
| A person who has just made a vault opens the popup at the first site and gets none of the help, as the group stood only while the vault held an entry | Built: a vault without an entry shows the group at a site. The decision "A vault without an entry says the same at a site" |
| An update gives no word on why the title `전체` became two titles | Left, and settled without a question to a person: the titles say what stands under them, and the extension has no place that tells a change of an update |
| `로그인 추가` and `+ 추가` are two names for one act, and the person stops to choose | Built: the group has no button, and its sentence names `+ 추가` |
| At a site where the person is signed in already, they wait for a question that does not come | The sentence says `다음에 로그인할 때` |
| On a form that the extension does not take as a sign-in, nothing happens after a sign-in | Left. The proposal names it as accepted, and the decision on the second sentence as a cost, which the sentence of the settings page has too |
| A sign-up: the sentence names a sign-in alone | Left for the sentence, which the proposal names as accepted. The finding `The list of the popup says what a sign-up does for the question` |
| At a host whose login is kept with another port, the sentence says that the site has no login above that login | Built: a login of the host with another scheme or port leaves the list as it is. The finding `A row of the host that does not fill the page says why` keeps that nothing says why |
| Which addresses count as this site, such as a sign-in page on another host of the service | Left, and settled without a question to a person: a site is the host that the line `현재 사이트` names. The proposal names it as accepted, and the decision on a login of the host says why |
| Whether the form takes a user name and a password that stand in the page | Not of what this unit changes. The finding `The form of a new entry holds what the person typed in the page` |
| Whether a form that is left in the middle keeps what was typed | Not of what this unit changes. The finding `A form that the person leaves keeps what was typed` |
| What the popup shows after the save | The scenario "A login is added" |
| `로그인` beside `계정` | Left. A sighting was added to the finding `The screens of the extension call a login by one word` |
| The button is gone at the second login of a site | The button was taken out. `+ 추가` stands above the list on every page |
| At a site that is not asked about a line is missing, with no word on why and no way back | Built: the list says `이 사이트에서는 저장할지 묻지 않아요. 설정에서 바꿀 수 있어요` there |
| The sentence stands each time at a site whose login the person does not want to keep | Left, and settled without a question to a person: it is two lines of text without a button, and the proposal names it as accepted |
| A search for the login of the site leaves nothing to add it from | Left: `+ 추가` stands above the list during a search |
| On a page that cannot be filled, the title `전체` gives no reason | Not of what this unit changes. The line above the search field says `이 페이지에서는 자동 채우기를 쓸 수 없어요` or that a page over HTTP is not filled, which the brief did not hold |

What the run could not try: every act, as there is no product before the build; a comparison with the tools of today, which are not recorded; the question about a typed login while the vault is closed; how the group looks.

### After the build

The run used two copies of the built extension in folders of its own, one with a vault that held nothing and one with a vault with six logins of other sites, in a headless Chrome for Testing, with pages that it wrote on `localhost` and `127.0.0.1`, and the text of the extension for its user. It opened the real popup of the toolbar icon over the active tab, and in a private window it opened it with `chrome.action.openPopup`, after it had allowed the extension there in its own profile.

| What the run returned | What was done |
| --- | --- |
| After `닫기` at the question for a login, the popup says `다음에 로그인할 때 저장할지 물어요`, and a second sign-in with the same user name brings no question | Left, and settled without a question to a person: the popup does not know with which user name the person signs in next, and another user name at the site is asked about. The proposal names it as accepted now. The finding `The list of the popup says that a login whose question was closed is not asked about again` |
| A search in a vault that holds nothing still shows the sentence, and no sign of the search | Left: the decision "A vault without an entry says the same at a site" |
| While the question stands on the page, the popup speaks of the next sign-in and has no word on the question that waits | Left. The sentence is not false there. The finding `The list of the popup says that the page asks about the login that was just typed` |
| The sentence of a site that is not asked about names `설정` and not the card `묻지 않는 사이트`, which begins below the edge of the window, and it does not name `+ 추가` | Left: the question says the settings in the same words after that choice, and the two sentences are to change together. The finding `The sentence on a site that is not asked about names the card of the settings` |
| On the settings page, `+ 추가` keeps a login without an address and says nothing of it | Not of what this unit changes. A sighting was added to the finding `A login that is kept without the address of a site says that it fills nowhere` |
| After `취소` in the form, letters that are typed go nowhere | Not of what this unit changes. The finding `The search field has the focus after the form of an entry is left` |
| The login that the question keeps is named by its address, and the one that `+ 추가` adds by its host | Not of what this unit changes. The finding `A login that the question keeps has the name that a login added by hand gets` |
| The text of the search stays after a save and hides the other logins | Not of what this unit changes. The finding `The list shows every entry after an entry is kept` |
| The text for a user says that the entries are in the file of the vault on this computer, and the description of the extension that they are kept in this browser | Not of what this unit changes. The finding `The texts of the extension say in one way where the entries are kept` |
| The steps of the install are not in the copy | The copy held the text of the extension alone, which points to the text of the repository for the install. Nothing of the product |

The run went through without a place: `+ 추가` with the name and the address of the site filled in; keeping a login by the question; `채우기`; a search that leaves rows, one that leaves none in a vault with logins, and spaces alone; the popup on the settings page and on the page of extensions of Chrome; the popup in a private window, which said `시크릿 창에서는 저장할지 묻지 않아요. + 추가로 직접 넣을 수 있어요`, and no question came after a sign-in there; several logins added in a row; `다시 묻기` on the settings page, after which the question came again.

What the run could not try: another host of the same site after `이 사이트는 묻지 않기`, as its browser reaches `localhost` and `127.0.0.1` alone; an update from a version before; what a person loses when the popup closes over a form that is half filled; a sign-in with a locked vault; a further account whose file does not open.

Ended: 2027-01-01T23:42:20Z
