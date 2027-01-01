# Design

## Context

The sentence of a vault that was made is the text `theVaultIsMade` of `extension/src/passkey-words.ts`, read on 2027-01-02. `extension/options/options.ts` shows it in the message of the page after `완료`, once for a vault with a master password and once for a vault with a passkey.

The extension takes a login in three ways: the form that `+ 추가` of the popup opens, the question about a typed login that comes after a sign-in at a site, and `새 비밀번호 만들기` at a form for a new login. The sentence names the first alone. No text of the options page or of the popup names the question before it comes, but for the card `묻지 않는 사이트` of the options page, which is shown once a site is in it.

The options page and the popup call a login `계정`, and the question about a typed login calls it `로그인`.

## Goals / Non-Goals

- A person who has just made a vault reads that a sign-in at a site is asked about, and goes on to sign in as always.
- Not a goal: a first-use guide, a second screen or a link.
- Not a goal: one word for a login on every screen, and the name of the product.

## Design levels

- Screen. The sentence stands where the person looks after `완료`, and names the act that needs the least of them first.
- Content. The sentence says what was done in the word of the act, then what the product does next, then the other way. It ends in 해요체 and uses the words that the page uses.
- Layout, Web, Code, Architecture and API. Nothing changes.

## Decisions

### The sign-in at a site comes before the popup

The sentence names the question about a typed login first, and the popup as the other way.

- Reason: the person has the logins in their head or in another place, and a sign-in asks for nothing more than what they do anyway. The sentence of before sent them to type each login into a form.
- Dropped: the popup alone, as before.
- Dropped: the question alone. A login of a site that the person does not visit soon, and a key of a service, get in by the popup.

### The sentence names no word for a login

It says `사이트에 로그인하면 저장할지 물어요`, without `계정` and without `로그인` as a noun.

- Reason: the options page and the popup say `계정`, and the question that the sentence announces says `이 로그인을 금고에 저장할까요?`. A sentence with `계정` promises a question in another word than the one that comes. The card `묻지 않는 사이트` of the same page says `로그인해도 금고에 저장할지 묻지 않아요` in the same form.
- Dropped: `그 계정을 저장할지 물어요`, the first wording, which a look before the build read as two words for one thing.
- The two words on the other screens are the finding `The screens of the extension call a login by one word`.

### The sentence says `금고를 연 채`

- Reason: the question comes while the vault is open, and a sign-in while it is locked passes without a question and without a sign. A look at the built extension met that on the next start of the browser, with the sentence of the first build, which promised the question at each sign-in. The text of the extension for its user says `금고를 연 채` of the same act.
- The sign-in while the vault is locked stays as it is, and is the finding `A sign-in while the vault is locked says that nothing was kept`.

### The sentence says `그 사이트에서` of the popup

- Reason: the form that `+ 추가` opens holds the name and the address of the site of the tab. A look at the built extension pressed the icon on the options page, as the sentence of the first build led it, got an empty form there, and kept a login without an address, which fills nowhere.
- That login is the finding `A login that is kept without the address of a site says that it fills nowhere`.

### The sentence does not name `새 비밀번호 만들기`

- Reason: it is met at a form for a new login, in the menu of the icon, and a third clause makes the sentence a list.

### The sentence is not shown where no vault was made

Where another program makes a file while the recovery key of a vault with a master password is shown, `완료` writes nothing, and the page says that a file was made meanwhile, as the code of before does.

- Reason: the sentence starts with `금고를 만들었어요`. The requirement of a vault with a passkey says the same of its case.
- Nothing written spoke of it for a vault with a master password. It was settled without a question to a person.

## Risks / Trade-offs

- A person whose sites are in `묻지 않는 사이트`, who is signed in at a site already, or who signs in at a page that the extension does not read, is not asked. The sentence says `물어요` without those cases.
- The sentence stands until the page shows another message, and no other place of the page holds it. A person who does not read it then has no text on the options page or in the popup that names the question before it comes. The text of the extension for its user names it.
- The workflow of the repository runs neither `test:passkey` nor `test:without-a-server`, which read the sentence.

## Scenario review

The requirement "A vault that was made says how a login gets into it" was searched, with 1 scenario, and of the requirement "The options page makes a vault with a passkey and no master password" the clause of the sentence after `완료`, with 6 scenarios. The run returned 3 clauses, 1 clause that no scenario of its requirement showed, and 2 behaviors, of which it returned one for both requirements.

A second run searched the same requirement and the same clause after the look at the built extension changed the sentence, with 2 and 6 scenarios. It returned 4 clauses, 2 clauses that the scenarios showed in part, and 3 behaviors.

Ended: 2027-01-01T18:26:30Z

Ended: 2027-01-01T18:40:06Z

Cut:

- Nothing was cut.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| The page shows the sentence though `완료` made no vault with a master password, as another program made a file meanwhile. Nothing written spoke of it. Settled without a question to a person: the sentence is not shown | | "Where `완료` made no vault, it SHALL not show that sentence", and the scenario "A file that was made while the recovery key was shown" |
| The page shows the sentence at another place, and takes it away after a second | The proposal: "Where the sentence stands, how long it stands, and what the page shows beside it" under Not changed | "in the message at its top, and SHALL leave it there until the page shows another message", the THEN of "A vault with a master password", and "the message at the top of the page" in "A vault by a passkey alone" |
| "Where `완료` made no vault, it SHALL not show that sentence" was shown for a file of another program alone | | The clause names that case alone now: "Where another program made a file of a vault while the recovery key was shown" |
| Where another program made a file, the page keeps it and says nothing | The proposal: "What the page says where `완료` made no vault" under Not changed | "say `그 사이 다른 곳에서 금고 파일을 만들었어요. 화면을 새로고침해 주세요` in the card of the recovery key", and the THEN of "A file that was made while the recovery key was shown" |
| The page shows the sentence and goes on showing the recovery key | The proposal: "what the page shows beside it" under Not changed | "SHALL show the recovery key no more", and the THEN of "A vault with a master password" |
| After a vault was made with a passkey, the page takes the sentence away after a second | The proposal: "how long it stands, which is until the page shows another message" under Not changed | "and leave it there until the page shows another message" in the requirement of the vault with a passkey, and "shows it two seconds later" in "A vault by a passkey alone" |

Asked:

- none

Dropped:

- The clause "the sentence that it shows for a vault that was made with a passkey" was taken out of the requirement: the scenario "A vault by a passkey alone" of the other requirement shows the sentence of that vault.
- The clause "SHALL leave it there until the page shows another message", which the second run returned as shown in part: the scenarios "A vault with a master password" and "A vault by a passkey alone" name the two seconds that they look at, and no scenario shows a longer time.

Not searched: the sentences and the scenarios that the rows of Added name.

## Use as the user

### Before the build

The run was handed the user as the README gives it, a person who keeps passwords in the vault and fills sign-in forms with the extension, the way from the popup without a vault to `완료`, the three ways in which the extension takes a login, and the text of What Changes as it stood then, with `그 계정을 저장할지 물어요`. Who the person is, how often they sign in and what they use today is not recorded, and the brief said so. Nothing was seen: each thing is a reading of that text.

| What the run returned | What was done |
| --- | --- |
| The sentence says `계정` and the question that it announces says `로그인` | The sentence names no word for a login now. The decision "The sentence names no word for a login" |
| How long the sentence stands and where it is read again was unsaid, and it holds both next steps | The proposal says that it stands until the page shows another message. That no other place holds it is left, and the Risks name it |
| A site at which the person is signed in already gives no question | Left. The sentence says `로그인하면`, and the Risks name the case |
| The sentence promises the question without a condition, and a site of `묻지 않는 사이트` or a login that the vault holds gives none | Left. The Risks name the cases |
| The sentence does not say where the question comes | Left: the question comes over the page with the line `vault` at its top |
| The sentence names two ways, and `새 비밀번호 만들기` is a third | Left. The decision "The sentence does not name `새 비밀번호 만들기`" |
| The sentence speaks of keeping a login, and not of filling one | Left. The icon in a field is met at the form of a site |
| Chrome may offer to keep the password at the same place | Not of what this unit changes. The finding `The question is told from the offer of Chrome to keep a password`, which was not checked |
| A tab that was open before the install | Not of what this unit changes. The finding `A tab that was open before the extension was put into Chrome asks about a sign-in`, which was not checked |
| The icon may not be in the toolbar | Not of what this unit changes: the sentence of before named it in the same words. The finding `The sentence of a made vault names the icon where the person finds it`, which was not checked |
| The popup says that a master password has to be made, and the page offers a passkey as well | Not of what this unit changes. The finding `The popup without a vault names each way to make one` |
| Each way takes one login, and a way for the logins that the person keeps elsewhere was unsaid | Not of what this unit changes. The finding `The logins that a person keeps elsewhere come into the vault at once` |
| What `계정` means in the popup | Not of what this unit changes. The finding `The screens of the extension call a login by one word` |
| What shows that a login was kept, whether the question returns after `닫기`, how `이 사이트는 묻지 않기` is undone, and a changed password | `logins-typed-at-a-site` holds each: the sentence after `저장`, the question until the browser is closed, `다시 묻기` of the options page, and the question that changes a password |
| A sign-in while the vault is locked | Not of what this unit changes. The finding `A sign-in while the vault is locked says that nothing was kept` stands |
| Where to keep the recovery key and what it is for | The brief did not hold the sentence of the page on it, which `passkey-of-a-vault` gives |

What the run could not try: every act, as there is no product before the build; a comparison with the tools of today, which are not recorded. The brief held no text of the approach and of the install beyond the way to `완료`.

### After the build

The run used a copy of the built extension in a folder of its own, in a headless Chrome for Testing that was joined to a copy of the program of the vault, on pages of its own on `localhost`, with the text of the extension for its user. The copy held the sentence of the first build: `금고를 만들었어요. 사이트에 로그인하면 금고에 저장할지 물어요. 도구 모음의 Chrome Vault 아이콘을 눌러 직접 추가할 수도 있어요`. What the person uses for the same today is not recorded, and the brief said so. It made a vault with a master password from the popup without a vault, and did next what the page told it after `완료`.

It saw the whole sentence at the top of the page, in a window 1280 points wide and in one 390 points wide, without a scroll. Following its first clause, it signed in at a page, was asked, pressed `저장`, and had five later sign-ins filled by a press of the icon in the field.

| What the run returned | What was done |
| --- | --- |
| With the vault locked, after the browser was started again, a sign-in at a new site passed without a question and without a sign, where the sentence had promised one | The sentence says `금고를 연 채` now. The decision "The sentence says `금고를 연 채`". A sighting was added to the finding `A sign-in while the vault is locked says that nothing was kept` |
| Following the second clause at once, it pressed the icon on the options page: the popup said `이 페이지에서는 자동 채우기를 쓸 수 없어요`, and the form of `+ 추가` was empty, where on the page of a site it holds the name and the address | The sentence says `그 사이트에서` now. The decision "The sentence says `그 사이트에서` of the popup" |
| A login that was kept from that empty form without an address was answered with `저장했어요`, and fills nowhere | Not of what this unit changes. The finding `A login that is kept without the address of a site says that it fills nowhere` |
| A login that was added from the popup while the page of its site was open had no icon in the fields until the page was loaded again | Not of what this unit changes. The finding `A login that is added while the page of its site is open gets its icon there` |
| After an unlock that a press of the gray icon asked for, the fields stayed empty, and a second press filled them | Not of what this unit changes. A sighting was added to the finding `An unlock that a press of the icon asked for goes on to what the press was for` |
| It found no way to bring in the logins that it has already, on the options page, in the text for a user or in the help of the command | Not of what this unit changes. A sighting was added to the finding `The logins that a person keeps elsewhere come into the vault at once` |
| The sentence does not say what to do at a site at which the person is signed in already | Left. The Risks name the case |
| On a second visit of the options page the sentence is gone, and nothing on the first screen says it | Left. The Risks name it |
| After the start of the browser the vault was locked, while the card `자동 잠금` showed `24시간` and named the lock of the screen as the one other cause | Not of what this unit changes. The finding `The card of the automatic lock names each thing that locks the vault` |
| The text of the extension for its user sends the reader to another file for the install, which the copy did not hold | The copy of the look held the text of the extension alone, and the repository holds the other file |

A mend of what a user meets that no run looked at: the sentence as it is worded now, with `금고를 연 채` and `그 사이트에서`. The browser tests read it on the page.

Parts of what the unit changes that got no look after the build:

- The sentence after a vault was made with a passkey: it needs a server of a company. `test:passkey` reads it.
- Chrome on Windows.

What the run could not try: the recovery key written into a folder or copied, a real site over https, and an update from the version before.

Ended: 2027-01-01T18:40:06Z
