# Decisions

The entries below are about the code of the Chrome extension in `extension/`, in the section [Further accounts](#further-accounts) also about the crates that read and write a further file, in the section [Types of keys](#types-of-keys) also about the crates that decide and show whether a key is asked for, in the section [Changes of keys](#changes-of-keys) also about the command that adds a key, in the section [Programs of the keys](#programs-of-the-keys) about the programs that do the work of `vault key` and of `vault otp`, in the section [Commands of a Mac](#commands-of-a-mac) also about the code that keeps the connections of the commands, the account that is asked, the ends of the open keys and the keys that a program adds, in the section [The app for iPhone](#the-app-for-iphone) about the app in `ios/`, and, in the section [Releases](#releases), about how the programs are released and updated. Paths in them are relative to `extension/`. Each section is one part, and each entry is headed by the file and the names it decides; find an entry by the file or by the name of the code.

Code of the extension, of the app and of the releases that has no entry here has no recorded reason beyond what its names, its tests and the specs in `specs/` say.

## Content scripts

### `content/protocol.d.ts`, `content/choose.ts` The content scripts share their types through a global declaration file, and their functions through modules that the build joins into each

The message types that the content scripts and `src/background.ts` both read are global declarations in `content/protocol.d.ts`, which emits nothing; `src/background.ts` uses the same names. A function that two content scripts need stands in a module of `src/`, as `src/presses-in-a-page.ts` does for `content/inline.ts` and `content/typed-login.ts`, and the build puts its code into each of the two files. `content/choose.ts` is older than that: it assigns `globalThis.vaultChooseCandidate`, declared as a `var` in `content/protocol.d.ts`, and `content/inline.ts` calls it by that name; the manifest loads `content/choose.js` before `content/inline.js` in the same isolated world.

- Reason: Chrome runs a content script as a classic script and not as a module, so the built file cannot import, and a name that it defines is a global of the isolated world. `content/choose.ts` assigns to `globalThis` instead of declaring a top-level function, because Oxlint reads a `.ts` file as a module and reported the top-level function as unused.

### `content/inline.ts` `makeIcon`, `openMenu` The icon and the list are drawn in a closed Shadow DOM

- Reason: a page script cannot read what is inside a closed Shadow DOM, such as the list of usernames. `test/e2e/run.ts` checks from the page that the `shadowRoot` of `vault-inline-icon` is `null`.

### `src/place-in-a-field.ts` `placeOfTheIconIn` The browser is asked what a pointer reaches at the end of a field

The icon stands at the right side of its field. Where `document.elementsFromPoint` names an element of the page there that does not hold the field and that begins right of its middle, the icon stands left of that element. `content/inline.ts` asks again at each look at the page and at the events of `eventsThatMoveAField`.

- Reason: pages show a password by a button of their own at that place, which is built from a `button`, a `div` or a picture and named in the language of the page. What a pointer reaches in place of the field is what the icon would take from the person. A page can show such a button by its style alone, for a field with a text or with the focus, and then no element changes that the observer of the page would report.
- Cost: a mark that lets the pointer through, a button that begins left of the middle, and a button that shows only under the pointer are covered as before.

### `src/background.ts` `handleInline` The site is judged by `sender.url` only, and the password never reaches the content script

The service worker reads the address of the calling frame from `sender.url`, which Chrome sets, and not from the message. It handles only the entries that fit that address (`entriesFor`), and for `inline-fill` it fills the frame itself with `chrome.scripting.executeScript`. The shapes of the messages are in `content/protocol.d.ts`.

- Reason: not recorded.

### `src/presses-in-a-page.ts` `trustworthyClick` A click on what the extension draws in a page is taken only when it passes a check against clickjacking

The click must be made by a person (`isTrusted`), the product of the opacity of the drawn element and of its ancestors must be at least 0.9 (`isOpaque`), and, unless the press came from the keyboard, the topmost element at the point of the click must be the drawn element. `content/inline.ts` asks it for the icon, the list and the box, and `src/question-in-a-page.ts` for the question about a typed login.

- Reason: against clickjacking.
- Cost: a cover that lets the click through (`pointer-events:none`) is not caught by this check. The filled value is still only an entry that fits the address of the site, and a typed login is kept for that address alone, so the attacker who can use it is limited to one who put a script into the same site (XSS and the like).

### `content/inline.ts` `removeLeftoversOfEarlierInstance`, `teardown` A new instance removes what an earlier one left, and a disconnected instance stops by itself

At start, the script removes the `vault-inline-icon` and `vault-inline-menu` elements that are in the page. When an instance sees that it is disconnected (`alive` is false), `teardown` stops observing the page and removes its own icons and list.

- Reason: when the extension is reloaded, this script runs again in a new isolated world, and the earlier instance, which lost its connection, leaves its icons and lists in the page.

### `content/inline.ts` `fill`, `forgetStatus` After a fill that did not succeed, the next press asks the status anew

- Reason: the vault may have been locked in between.

### `src/background.ts` `inline-unlock` Pressing the icon while the vault is locked opens the toolbar popup to unlock

On a Mac with connected commands the press asks another device for the login instead (`src/askings-of-the-tabs.ts`), and the popup opens only at an end after which the person has to unlock on that Mac.

- Reason: the master password is not taken through an input inside a web page.
- Reason for no popup after a refusal: it would ask for the same thing in another way.

### `src/askings-of-the-tabs.ts` `askForTheLoginOf` An asking belongs to its tab and its origin

A page of the origin that is loaded again, or another one with a sign-in form, goes on with the asking. It ends when the tab is closed, shows another origin, or has loaded a page without a sign-in form, and when the vault of the extension opens.

- Reason: a site often loads its sign-in page again by itself, and the person would approve for nothing. A card for a page that nobody looks at would keep the runs of the Mac waiting for up to 10 minutes.
- Reason for the vault that opens: the person has the login then, and an approval that comes later would write over what they filled.
- The origin is that of the address that Chrome gives of the sender, and what a message says of it is not read.
- Cost: a page that draws its sign-in form after it loaded counts as one without a form, and the person presses once more.

### `content/typed-login.ts`, `src/login-in-the-fields.ts` A typed login is taken at the press, and not from the request of the page

The script reads the fields of the form of the press at the moment of the press, and hands their values to the service worker. A press counts on a button that is no way out, on a link that leads nowhere, on Enter in a field, and when it submits the form.

- Reason: the values stand in the fields at that moment. `webRequest` would show the extension each request of each site.
- Reason for the form of the press alone: a page can hold a form to sign in, one to sign up and a search, and the fields of another form are not what the person sends.
- Cost: a page that empties its fields before the press reaches the document, one that keeps its password field in a shadow root, and one that signs in at a press on something that is none of these bring no question.

### `content/typed-login.ts` The question waits until no password field was in sight for one second

A field that is turned off counts as one in sight.

- Reason: a browser is not told whether a site took a login. That the form is gone is the sign that other password managers use as well. A page that signs in without a load often shows a sign of waiting in place of its form, and then the form again, and many forms turn their fields off while they wait.
- Cost: a page that leads to a second step, such as a code, gets the question before the sign-in is at its end, and a site that shows a refusal on a page without a password field gets the question for a wrong password.

### `src/typed-logins-of-the-tabs.ts` A typed login stands in the memory of the browser for at most five minutes, and stays with its tab and its site

It stands in `chrome.storage.session` under the number of the tab, and goes at the answer, at a lock, when the tab is closed or goes to another site, and five minutes after the press. An alarm of 30 seconds stands only while a login is held. The site is the name below the public suffix.

- Reason for the storage: the service worker ends after 30 seconds without an event, and the storage is closed to web pages and to content scripts.
- Reason for five minutes: a second step by mail or phone takes minutes.
- Reason for the site and not the origin: a sign-in at one host of a site often leads to another host of it.
- Reason for the alarm: a message of each page at its load would find the same, and would start the worker at every page that a person opens. `chrome.webNavigation` needs one more permission.

### `src/what-is-not-asked.ts` `닫기` holds until the browser is closed, and `이 사이트는 묻지 않기` until it is taken back

The site and the user name of a login that the person left stand in `chrome.storage.session`, without the password. The sites that are not asked about stand in `chrome.storage.local` of one browser, sealed under the key of the vault file.

- Reason for the memory: `닫기` leaves one login for now, and the next browser may ask again.
- Reason for the seal: the list tells at which sites the person has an account, and each program of the person can read the local storage of an extension. The vault is open whenever the list is read.
- Reason against an entry of the vault: it would go to each device, and an earlier version of the programs would show it as a login.
- Reason for the site and not the host: the question follows the tab through the pages of a site, and would come back at another host of it.
- The question whether to change a password still comes at such a site. It comes only for a login that the vault holds, which would otherwise keep an old password in silence.

### `src/typed-login.ts` `whatToAsk` The user name counts before the present password, and two logins with one user name bring no question

- Reason: a present password that the vault does not hold means that the one in the vault is old, and the user name still says which login it is. The present password finds the login only where the form names no user of the vault.
- Reason for two logins: the question would have to say which of the two it means, and a wrong press would take a password that is still needed.

### `src/question-in-a-page.ts` A press on the question counts after it stood for half a second at its place

- Reason: the page decides when its form goes, and with it when the question comes. It could let the question come under a press that is on its way, or move and scale it under one, and a press on `바꾸기` takes the place of a password that the vault holds.

### `src/made-logins.ts` `makeALogin` A made password is in the vault before it is in the page

- Reason: nobody has seen it. A page can go on in a way that brings no question about the login, and the password would then stand at the site alone.
- Cost: a person who leaves the sign-up has a login in the vault that no site knows.

### `src/made-logins.ts` The logins that were made stand in the memory of the browser by their identifiers, until it is closed

A site whose logins were all made since the browser was opened still gets the offer of a password, and a press or a sign-in finds by them which login it means.

- Reason: a site often refuses the first sign-up, and the person makes another password for the same login. A mark in the vault would have to be taken away by each program that changes a password.

### `src/made-logins-of-a-page.ts` `holdsMadeLoginsAlone` A login at another host of the site keeps the offer away

- Reason: a site often changes a password on another host than the one of its sign-in. A login that was made there would leave the old password with the login that the person uses.
- Cost: two services on hosts of one site count as one, and the person writes the password of the second there.

### `src/made-logins-of-a-page.ts` `MadeLoginsOfAPage` A press writes into a made login of the same user name, or into one without a name that was not sent

- Reason: a page can take a sign-up in a way that the extension does not see, so a login that was not sent can be one of an account that exists. The user name that is sent joins two logins, and the passwords of the one that goes stay for 30 days.
- Cost: a password made beside a wrong user name leaves a login of that name in the vault.

### `src/fields-for-a-new-password.ts` A lone password field without a mark gets no offer

- Reason: a sign-in looks the same. Two fields ask for a password twice, and of three the first asks for the present one.

### `content/inline.ts` `fillTheNewPassword`, `src/autofill.ts` `fillTheNewPassword` The service worker hands a made password to a function that the script of the icons left in its world

- Reason: that script knows the fields of the pressed icon, and a script that `chrome.scripting.executeScript` starts holds no import, so the rule for the fields would stand there a second time. The answer to the message of the press holds no password, and the page does not reach that world.

### `src/autofill.ts` `fillCredentials` The injected code compares the whole origin before it reads the page

- Reason: the tab may go to another page between the answer and the fill. With the name of the host alone, a page of another scheme or port would be filled.

## Popup

### `popup/popup.ts` `openEdit`, `concealSavedPassword` The saved password is in the DOM only while it is revealed

The saved password is not put into an input. The button `#btn-reveal` puts it into `#edit-saved-password`, and pressing it again or any change of screen (`show`, which calls `concealSavedPassword`) takes it out. A password input left empty keeps the existing value; the test '키를 편집해 저장해도 kind·scheme·주소·아이디는 그대로이고, 비워 둔 값은 바뀌지 않는다' of `test/entry-screens.test.ts` holds that.

- Reason: while the password is in the DOM, the developer tools can read it. `show` takes it out because saving, cancelling, deleting and locking all change the screen.

### `popup/popup.ts` `#form-unlock` The popup records `state.dek` before it calls `unlockSession`

- Reason: the listener given to `onLockStateChange` calls `init()` when the vault is unlocked and `state.dek` is empty; recording `state.dek` first keeps it from entering a second time.

### `popup/typed-password.ts` `TypedPassword` A new password is typed once, and a press shows it

The button beside the field turns its type between `password` and `text`. While it is `text`, `spellcheck="false"` and `autocomplete="off"` ask the browser to send none of it to a spell check and to keep none of it for later forms. The value of a key has no such button.

- Reason: a second field catches a mistake in a field that nobody sees. A person who can look sees the mistake, and a made or a pasted password has none.

### `popup/typed-password.ts` `TypedPassword` A typed or made password does not leave the form by the clipboard

The field refuses `copy`, `cut` and `dragstart`, and the form says that the password is filled after it was saved.

- Reason: a press on the page closes the popup, and what was not saved is gone with it. A made password that was copied to a sign-up form first would then stand at the site and in the clipboard alone, and a saved password has no way to the clipboard.

### `src/rules-of-a-made-password.ts` `rulesOfAMadePassword` A made password has 15 characters with the symbols `!@#$`

The popup and the icon at a field of a site make it by the same rules.

- Reason: sites cap the length and name the symbols that they take, and the popup does not know the rules of the site. Of the four Korean sites whose rules were looked up, the lowest cap is 15 characters, and each takes these four symbols or names none. 15 characters drawn from 66 are about 90 bits.

### `popup/popup.ts` `enter`, `src/background.ts` `entriesFor` A vault that the session key no longer opens is locked

`enter` locks and shows the locked screen with '금고가 바뀌었습니다. 다시 잠금 해제하세요.' when reading the entries fails, and `entriesFor` locks when `readEntries` throws `InvalidVaultError`.

- Reason: the vault was replaced elsewhere by another vault, so the session key no longer matches it.

### `popup/popup.ts` `enter`, `src/number-on-the-icon.ts` `forgetTheEntriesNotSeen` Opening the popup counts as having seen the received entries

`enter` sends `share-seen`, and `forgetTheEntriesNotSeen` clears the count of received entries on the toolbar icon. The list of devices comes from the service worker (`shareDevices`).

- Reason: not recorded.

## Keys and the vault

### `src/crypto.ts` The vault uses envelope encryption

A random 256-bit DEK seals the vault data with AES-256-GCM. The master password through PBKDF2-SHA256 gives KEK_pw (`deriveKeyFromPassword`), the random 160-bit recovery key through HKDF-SHA256 gives KEK_rk (`deriveKeyFromRecoveryKey`), and each KEK seals one copy of the DEK with AES-256-GCM. The same code runs in the extension and in Node 22.

- Reason: the recovery key has enough entropy to need no slow KDF, so only the password that a person chooses is stretched. PBKDF2 is used because WebCrypto has no Argon2.

### `src/crypto.ts` `PBKDF2_ITERATIONS` A new password slot uses 600000 iterations

- Reason: it is the recommendation of the OWASP Password Storage Cheat Sheet for PBKDF2-HMAC-SHA256.

### `src/vault.ts` `validateVault`, `src/crypto.ts` `MIN_PBKDF2_ITERATIONS` A vault from outside the program is validated, and one with fewer iterations than `MIN_PBKDF2_ITERATIONS` is not opened

`validateVault` is used on the values that come from outside the program: a file, a backup, an answer of the host.

- Reason: a defense against a tampered backup file. The test 'validateVault 는 엉뚱한 파일과 약화된 KDF 설정을 거부한다' of `test/vault.test.ts` holds the refusal.

### `src/crypto.ts` `CROCKFORD_BASE32`, `formatRecoveryKey`, `parseRecoveryKey` The recovery key is written in Crockford Base32, four letters a group in eight groups, and read leniently

`parseRecoveryKey` reads O as 0 and I or L as 1. Two tests of `test/vault.test.ts` hold the form and the lenient reading.

- Reason: Crockford Base32 has no letters that are confused (I, L, O, U).

### `src/vault.ts` The operations on a vault are pure functions that do not know where the vault is stored

- Reason: they are tested in Node as they are.

### `src/vault.ts` `Vault` The vault has the format of the program `vault`

The format is the one of `../crates/vault-file/src/form.rs`, and the tests `../crates/vault-file/tests/scenarios/both_languages.rs`, `both_languages_with_moves.rs` and `both_languages_with_passkeys.rs` check that each side opens the other's file. The type `Vault` is the exact shape that is stored on disk and in backup files.

- Reason: not recorded.

### `src/vault.ts` `writeEntries` The stored vault is all ciphertext

The titles and the URLs of the entries are sealed in one block with the rest of the data. The test '저장 형태(JSON)에 평문 항목이 없다' of `test/vault.test.ts` holds it.

- Reason: a locked vault does not show which sites it holds accounts for.

### `src/vault.ts` `aad` Each ciphertext is bound by its AAD to its vault and to its purpose

- Reason: a piece swapped in from elsewhere fails to decrypt. The test '다른 금고의 데이터 조각을 끼워 넣으면 열리지 않는다 (AAD 에 금고 ID 가 묶여 있다)' of `test/vault.test.ts` holds the part of the vault id.

### `src/vault.ts` `recoverWithRecoveryKey` Recovering with the recovery key also replaces the recovery key

- Reason: the recovery key that was typed is treated as exposed. The test '복구: 새 비밀번호가 적용되고, 쓴 복구 키는 폐기되며, 데이터는 그대로다' of `test/vault.test.ts` holds it.

## Storage and the host

### `src/store.ts` The DEK is kept in `chrome.storage.session` while the vault is unlocked, and `chrome.storage.local` holds no vault

The vault is a file that the vault app keeps through native messaging, the same file as the CLI's. `chrome.storage.local` holds the settings of the extension in clear, and what a device keeps beside the vault, such as its connection to an account, sealed with the DEK (`src/sealed-items.ts`). A vault that an older version kept in `chrome.storage.local` is read as legacy (`loadLegacyVault`) and moved.

- Reason: `chrome.storage.session` holds the DEK in memory only, and it is gone when the browser closes.

### `src/background.ts` `setAccessLevel` The service worker sets the access level of `chrome.storage.session` to `TRUSTED_CONTEXTS`

- Reason: only extension pages may read the unlocked key. This is the default, and the call states it explicitly.

### `src/store.ts` `DEFAULT_SETTINGS` The default auto-lock is 24 hours

- Reason: the master password is typed once a day.

### `src/host.ts` The vault app sees the vault file as ciphertext

The master password and the decryption are handled only inside the extension. The protocol is in `../crates/vault/src/host.rs` and `../crates/vault/src/host/`. The one login that the app carries in clear is one that a person approved on another device (`../crates/vault/src/host/login_of_another_device.rs`).

- Reason: not recorded.

### `../crates/vault/src/host/login_of_another_device.rs` A login that another device gave goes over the pipes alone

It goes from `vault part login ask` to the app and from the app to Chrome. No argument, file, event or line of the standard error holds it.

- Reason: a pipe is read by no other program, while other programs read the arguments of a process.
- Rejected: to seal the login for the extension. A key for it would have to come from the extension over the same pipes.

### `src/asking-of-a-login.ts` `askTheHostForALogin` Each asking has a native port and an app of its own

To disconnect the port withdraws the asking: the app ends, the standard input of the `vault part login ask` that it started ends with it, and that process withdraws the approval.

- Reason: a port tells the other side when nobody waits any more, also when Chrome or the extension ends, and a standard input ends after a SIGKILL of the app too. The port also keeps the service worker while the asking waits.
- Rejected: `sendNativeMessage`, as for the other requests. Nothing would say that the person gave up, and no event would come.
- Rejected: the port that receives from other devices. It is open while the vault is open, and this one is needed while it is locked.

### `../crates/vault/src/host.rs` The app answers its requests in their order, except an asking

- Reason: an asking may take more than 10 minutes, and the answers to the other requests would wait for it.

## The server of a company

### `account/`, `scripts/server-of-the-build.ts` One public program serves everyone, and a company is connected by a setting

A build holds no value of a company. A person who installed the program types the address of the server of their company on the page `회사 계정`, and the server gives the rest. The one value of a server that a build may take, `VAULT_SERVER_ADDRESS`, is for the connections of an earlier version only.

- Reason: one public program serves a person alone and a person of a company, and whoever installed it can connect it.
- Rejected: a build for each company, with its values in it. Each company has to build, sign and release a program of its own, two builds of one program have to be tried, and a reader of the public source cannot see what the other one holds.
- Cost: a person can type a wrong address, which a build with a fixed one did not allow.

### `src/connection.ts` `connection` The connection of a device holds its server, and nothing else names it

The connection holds the address, the name and the domain of the passkeys. A match, the page of the account and the options page take them from the open connection. The domain of the mail is not kept, because it is needed only until the mail address is typed.

- Reason: only the key of the file writes the connection. The address and the keys that sign for it cannot be parted there: another program can delete the connection or put an older one of the same vault back, and can make no new one.
- Rejected: the address in `chrome.storage.local` or in the settings, in clear. Each program of the user writes there.
- Rejected: the address in the file of the vault. The file is restored from a backup on other devices, and a connection belongs to one device.
- Cost: it does not protect a person who types or is told a wrong address, nor against a program that reads the key of the file from the memory of an open vault, an administrator who changes the files of the extension, a root certificate that was added to the computer, the return of an older connection of the same vault, or a connection that is deleted, after which the page asks for an address again.

### `src/step-of-the-server.ts`, `account/account.ts` The person types the address, and the page shows the name and the address of the server before a mail address leaves the device

The step after `서버 찾기` shows the server and asks for the mail on one screen. Every answer that is no answer of a server of a vault gets one sentence at the field, because a typing mistake and a server that is away look the same from the device.

- Reason: the name comes from the server and proves nothing. The address is what the person can compare with the one that the company gave them.
- Rejected: a screen of its own with a question about the server. It adds a press and shows nothing more, and nothing of the person leaves the device before `코드 받기` in either case.
- Cost: a stranger whose address a person typed can show the name of the company and pass each request on to the real server. With the ticket of the person, and with the proof that the device sends after the person typed the connection key, the stranger can add a device to the account. That device has no key and opens no ciphertext, and it can write and delete entries of the account.

### `src/server-settings.ts` `addressIn` The address of any page of the server is read as that of the server

The path, the query and the fragment of what was typed are left out and sent nowhere.

- Reason: the server and the web of the vault have one address, and a person takes it from the address bar, where it is that of a page.
- Reason for the refusal of an address with a user: `name@company.example` is a mail address that was typed into the wrong field, and `https://vault.company.example@other.example` shows another host than the one that is asked.
- Rejected: to look for a server at the addresses of the open tabs. The extension would send a request to sites that the person did not name.
- Cost: a path that a person typed by mistake is not told to them. The page shows the address that was asked before a mail address leaves the device.

### `src/server-settings.ts` `mailDomain`, `src/mail-addresses.ts` A server that takes any mail address leaves the domain of the mail out, and the page then checks the form of the address

- Reason: a value that is there is a domain, and `*`, `null` or an empty text is a mistake of the server. The server answers a request for a code in the same way for each address, so only the page can tell a person of a typing mistake.
- Rejected: `*` as the value. A page that shows the value would show `@* 메일로 코드를 보내요`.
- Rejected: the check of the browser for a field of the type `email`. It takes `name@localhost`, and its message is in the language of the browser.
- Cost: a vault up to the version 1.1.8 finds no server at such an address.

### `src/server.ts` `settingsAt`, `src/server-settings.ts` The settings of a server are taken as a whole or not at all, and name the address that was asked

- Reason: a server that did not know of the address at which it was reached would take the code and refuse the first signed request, which ends the connection right after it was made.
- Rejected: to ask that the domain of the passkeys and the host of the address lie within one another. A company may run its server at the address of a hosting service, and its passkeys must outlive that address.

### `src/connection.ts` A device keeps the address that its connection was made with, and a server may answer at several

At each address the server names that address in its settings and checks the signatures of that address.

- Reason: a company can give another address to the people who connect later, and no device loses its connection by it, because no device has to change its own.
- Rejected: one address for good. No server could ever move.
- Rejected: a server that tells its devices of a new address. A device would take an address from an answer, and not from its person.
- Cost: a server that leaves an address loses the devices that were connected there, so that it goes on answering at an address for as long as a device is connected there.

### `src/account.ts` A connection that waits or ended may go to another server, with the key of the account that the device kept

`서버 주소 바꾸기` is at the step of the mail. The words of the shops are removed before the other server is written.

- Reason: a person who gave the address of a wrong server for a connection of an earlier version ends that connection by the first refusal, and would have no way back to the right one without the connection key. The same press serves a company whose server moved.
- Rejected: to write the address only after the server took a signed request. A device that another device ended gets the same refusal at the right address, and would be told that the address is wrong.

### `src/way-to-the-account.ts` The options page hands the address on to the page of the account after `#` of its link

After it made a vault with a passkey, the options page puts the address into the link `회사 계정`, and the page puts it into the field. The person still presses `서버 찾기`.

- Reason: the person typed the address a moment ago. It is no secret, and the page shows it before a mail address leaves the device, so that a link that another program made does no more than a wrong address that a person is told.
- Rejected: a channel between the two pages. It needs both open in tabs of their own.
- Rejected: `chrome.storage.session`. An address there would outlive the two pages.
- Cost: the history of the browser holds the address.

### `src/connection-of-an-earlier-version.ts` One release carries the installed version `1.0.45` over by writing its server into the connection

`1.0.45` was built with the values of a server, and its connection names none. The release is a build of this source with `VAULT_SERVER_ADDRESS`, and with the releases of this repository as its source of updates, written where `1.0.45` looks for updates. While the vault is open, the background script asks the server at that address for its settings and writes them into a connection that has no server. It uses the address for nothing else.

- Reason: no person has to know an address to stay connected, and the public source names no company.
- Rejected: the address in the public source. It names a company to everyone, and every device would ask it.
- Rejected: to write the address at the update from the side of the administrator. That side has no key of the file.
- Rejected: to connect a device again when its connection holds no server. A person who kept no connection key could not come back.
- Cost: a device that skips that release, or whose vault was not opened before the next one, has to be given the address by its person once. Its connection, keys and entries stay.

## Further accounts

The first file is the file of the vault, and it holds the entries of the first account that a device was connected to. A further file holds those of one more account.

### `src/further-files.ts`, `../crates/vault/src/host/further_files.rs` Each account of a device has a file of its own

- Reason: a program of an earlier version, a second profile of the browser and a filter that is missed in new code each read the first file whole. With the accounts in two files none of them can send an entry of one account to the other, or take an entry of a company for one that was left.
- Rejected: one file with a mark on the entries of a further account. It keeps a move in one write and needs no request of the app. In a run, a match that did not know the mark made an entry of a company personal, and the next match of the member deleted it at the company for everybody.
- Cost: the list, the fill, the sign-in and the match read several files, and a move is two writes.

### `src/further-vault.ts` `openedFurtherVault` The key of the first file opens each further file

A further file holds its own key, encrypted under the key of the first file, and no master password, no recovery key and no passkey.

- Reason: the vault is opened once. The key of a file stays when its master password, its recovery key or its passkeys change, so that such a change touches no further file.
- Rejected: one key for both files. The file could not say by opening which vault it belongs to, and one key would open the entries of both accounts.
- Cost: a further file cannot be opened without the first. When the first is lost, the entries of a further account come back from its account, and those that were not sent yet do not.

### `src/further-vault.ts` `accountOfAFile` A further file names its account, encrypted

- Reason: a connection belongs to one profile of the browser and goes away when its person ends it, while the file stays. With the account in the file each profile shows the same accounts, and an account that is connected again finds its file.
- Rejected: the name from the connection alone. In a second profile the file would have no name, and connecting its account there would make a second file with the same entries.
- Rejected: the account in clear. The app does not need the address of a person.

### `../crates/vault/src/host/request.rs` The requests for the further files have names of their own

- Reason: an app of an earlier version ignores a field that it does not know. It would answer `read` with the first file whichever file a new field names, and `write` would put a further file in the place of the first.
- Rejected: a field on `read` and `write`, with a question for the version of the app before it.

### `account/account-of-the-page.ts` `keepAFileFor` A further file is made right before the connection of its account is kept

Until then its identifier and its key stand in the memory of the page. When the file is not written, no connection is kept.

- Reason: a person who goes back leaves nothing behind, and no connection names a file that is not there.
- Rejected: a file at the press of `다른 계정 연결하기`. It leaves an empty file for each try.

### `src/account.ts` The end of a further account leaves its file

- Reason: the entries belong to the person. An end that deleted them would take away the ones that were not sent.

### `account/account-of-the-page.ts` An address that the device has at the same server is refused before a code is asked for

- Reason: two files of one account would show each entry twice.
- Rejected: taking up the file of that account from the step of the address. The page would change the account that it is open for in the middle of its steps.

### `popup/files-in-the-popup.ts`, `src/background.ts` `namedWithItsFile` An entry is held together with its file

The icon in a form names an entry of a further file by the identifier of the file and that of the entry. The name is compared as a whole and not taken apart.

- Reason: one identifier can stand in two files, after an earlier extension in a second profile connected the first file to the account of a further one, or after a backup was restored.
- Rejected: the identifier of the entry alone. An edit, a deletion or a fill would take the first of the two that it finds.

### `popup/popup.ts` An entry that moves to another account is added there before it is deleted where it was

- Reason: a cut between the two writes leaves the entry twice and never not at all.
- Cost: the person deletes the one that was left, as the popup tells them.

### `src/passkey-calls.ts` `viewOfTheVault` A new passkey of a site goes into the first file

- Reason: the question stays as it is on a device with one account, and `보관할 곳` moves the entry with its passkey.
- Cost: the question does not see that a further file holds a passkey of the same account of the site.

### `popup/cards-of-an-account.ts` `look` The popup asks for the approvals of each account by itself

- Reason: a server that does not answer is waited for up to 10 seconds. One answer for all accounts would hold the cards of the others back for as long.
- A card that appears stands below those that are shown, whichever account it is of, so that no button moves under a press.

### `src/approvals-of-this-device.ts` `answerToAMessageOfTheApprovals` A further account is opened anew for each message about its approvals

A message names the account by the identifier of its further file, and by `null` for the first account, whose file may be one that is not read.

- Reason: a value that stays would hold the key of the further file after a lock. What outlasts a message is how many approvals wait.
- Cost: a further file is read twice for a message, once to open its key and once for its entries.

### `src/number-on-the-icon.ts` `showHowManyApprovalsWait` The number of the approvals is kept for each account

- Reason: the browser ends the background script between two questions. With the sum alone the next one could not tell what an account whose server is away had counted for.
- The number of a further account stands under the identifier of its file, because the file keeps the address of its person encrypted.
- A lock takes every number away. A number that came back after the next unlock would tell of approvals that ended meanwhile.

### `options/card-of-the-changed-settings.ts` The settings of a further account are confirmed by what opens the first file

- Reason: the vault has one way to open, and a further file has none of its own.

### `src/settings-for-the-mac.ts` `handTheSettingsOver` The settings of each account go to the connection that the commands of the Mac have for it

The copy is sealed with the key of the file of its account and kept beside the connection of that account.

- Reason: a key that a device gives follows the settings of its account by the answer of that device. The copy is for the keys that the Mac opens by itself.
- Cost: the Mac opens the first file alone, so that nothing opens the copy of a further account yet.

### `../test-vectors/further-file.json` The extension and the crates read one further file

- Reason: the form of the file stands in TypeScript and in Rust, and a test in one language does not see a change in the other.

## Passkeys of the vault

### `src/vault.ts` `rpIdOf`, `usablePasskeysOf` A passkey opens the vault with the domain of its slot

The domain of a file is the one of the passkey that was added last, and the passkeys with this domain are asked for together.

- Reason: a locked vault cannot read its connection, and one ask of the browser takes one domain. A file with a passkey always has one that opens it. The slot is in clear, but another domain that a program writes there opens nothing, because a passkey is bound to its domain.
- Rejected: a button for each domain. Two domains stand in one file only after a person changed the company.
- Rejected: to keep the domain of the connection in clear beside the vault. It says no more than the slot.
- Cost: a passkey with another domain than the last one is not usable until the later ones are taken out.

### `src/passkey-domain.ts`, `src/setup-with-a-passkey.ts` A new passkey takes its domain from the server that the person named

The person names the server by the connection of the device, or at `패스키로 금고 만들기`, where there is no vault and so no connection. That step shows the name and the address of the server and makes the passkey on a press of its own, `패스키 만들기`. A device without a connection adds no passkey.

- Reason: the domain of a passkey cannot be changed after it was made, and a domain is owned by someone. The company owns the one of its server, and `패스키로 연결` works on a further device only with a passkey of that domain. With a press of its own the person sees which server gives the domain, and the ask of the browser follows a press and not an answer of a server.
- Rejected: the domain of a passkey that is in the file already. It says nothing of the server that the person connects to, and there is none in a new vault.
- Rejected: a fixed domain of the public program. It could not be changed later, and whoever owned it would own the domain of the passkeys of every company.
- Rejected: the identifier of the extension as the domain. A passkey of it could connect no further device by the server, and whether each browser makes a passkey for an extension alone was not tried.
- Cost: a person without a server makes the vault with a master password. Whoever runs the server and its domain can ask for the passkeys on a page of that domain, and with the output open the key of the account.

### `src/passkeys-of-the-account.ts` A passkey stays in the file while a connected device does not know its server

- Reason: such a device cannot take the wrapping of the passkey away from the account. The passkey would be gone from the file and still connect a further device, and the person would think that it is gone.
- Rejected: to take it out and tell the server later. The device would have to keep what it still has to tell.

## Programs of the keys

The helper is the code that makes and uses the keys that no program can copy, and that has the system ask for the presence of a person. On macOS it is `../crates/vault/presence/main.swift`, and under WSL `../crates/vault/presence/main.ps1`.

### `../crates/vault/src/key/in_this_process.rs` `run` `vault key <act>` is done in the process of `vault`

What an act writes has no `vault: ` before it, and a misuse of an act ends with 2, while a misuse of the other commands of `vault` ends with 64.

- Reason: the code of the act and `vault` are always of one version. The parent of the process is the program that asked, which the record names, and the terminal, the streams and a signal need no code of their own. Scripts read the lines and the statuses of `vault key`.
- Rejected: `vault` starts its own file with a word for the act. It would stand between the caller and the act, and would have to hand on signals and be left out of the record.
- Rejected: 64 for a misuse of an act. It would be one status for all of `vault`, and it would change what a script gets.

### `../crates/vault-key/` The code of the keys is a library of its own

It holds `part lock` and `part hold` too, and knows nothing of the codes of an authenticator app. The module of the codes in `vault` starts the two as programs.

- Reason: it does not build on Windows, where `vault` is built without it.
- Reason for the two parts: they are of the keys, and are tested on Linux with the others.

### `../crates/vault/src/key/in_this_process.rs` `helper_of` On macOS the helper is a part of the file `vault`

`vault` starts its own file with `part presence` and the act, so that the window of macOS names `vault` as the program that asks.

- Reason: one file cannot be there without its helper or with a helper of another version. A release and `vault update` carry `vault`, so that each Mac that gets it has every act of `vault key`.
- The helper is a process of its own, because it ends with a status and writes one answer, which is all that its callers read.
- Rejected: the helper as a second file in the bundle and in the installer. An installed version refuses a bundle with a file that it does not know (`../crates/vault-update/src/bundle.rs`), so that two releases would be needed one after the other, and the two files could still be of two versions.
- Cost: a build of `vault` on a Mac, and so its tests, needs the Swift compiler.

### `../crates/vault/presence/main.swift` `partOfPresenceBeforeMain` No call passes between Rust and Swift

The loader of macOS runs this function before `main`. With `part presence` as the first two words it does the act and ends the process. At every other start it returns at once.

- Reason: a call from Rust into Swift needs unsafe code in Rust, and a name that Rust can call needs in Swift an attribute that the lint refuses. A pointer to a function in the section `__DATA,__mod_init_func` is what the loader itself reads, so that neither language needs a word for the other.
- Rejected: a foreign function with an exception in the lint of Rust. It would open the crate that reads every command to unsafe code for one call.
- Cost: the words `part presence` are read in Swift, and each other word in Rust.

### `../crates/vault/build.rs`, `../.cargo/config.toml` `cargo build` puts the helper into `vault`, for macOS 11 and later

A build for macOS fails when the Swift compiler is missing or refuses the code. The linker takes the compiled helper whole, because nothing in the Rust code names a part of it.

- Reason: a `vault` without its helper would look installed and fail at the first key.
- Reason for macOS 11: Rust asks for 11 on Apple silicon, and the Swift code compiles for 10.15 and later. One number holds for both processors, because the installer joins them in one file. It stands in `MACOSX_DEPLOYMENT_TARGET`, because the C code of a dependency reads the same variable.
- Rejected: `../scripts/install.sh` compiles the helper and joins it to `vault`. `cargo build` alone would give a `vault` without a helper, and each script that builds one would need the same lines.
- Cost: a `cargo` that is started outside the repository does not read `../.cargo/config.toml`, and its build fails when the variable is not set.

### `../crates/vault/Cargo.toml` `stand-ins` The tests put programs in the place of the helper and of `sudo`, `visudo` and `dscl` by a feature of the build

With the feature, `vault` on macOS asks the file `vault-key-presence` beside it, and `vault otp` and `vault part code` read variables whose names start with `VAULT_OTP_`. These name the programs in the place of the three of the system, and the folders, the users, the files and folders that are taken as those of another owner, the terminal, the clock and the secret of the test. No `vault` that is installed or released is built with the feature.

- Reason: a test needs a helper that answers without a person and that fails when the test wants it to, and it changes no account and no rule of `sudo` of the Mac that runs it. A `vault` that a person uses must start no file that another program could put beside it.
- Rejected: variables that each build reads. They would be in the program that people use, and any program of the user could set them.
- Rejected: an example of `vault` that puts another `sudo` in, for the acts of the codes too. A part starts the file of `vault` itself, so that the start of `open` and that of `part hold` after it need one program that knows the places of the test.
- Cost: what the real `sudo`, `visudo` and `dscl` do is shown by no test.

### `../crates/vault/src/vault_in_wsl.rs` On Windows the host starts the `vault` in WSL for a connection of the commands and for an asking of a login

`../scripts/install-in-wsl.sh` writes the whole start into `%LOCALAPPDATA%\vault\vault-in-wsl.json`: the path of `wsl.exe`, the distribution, the user and the path of `vault`. The host reads the file for each request and sets no time limit.

- Reason: the connection has to stand where the commands run, and one code holds it. A Linux that does not run takes its time to start.
- Reason for a login too: the extension offers a login of another device wherever the commands are connected.
- Rejected: to keep the connection on Windows and let the Linux read it. The code of the keys does not build on Windows.
- Rejected: to search for a `vault` in each distribution. The host would have to start each of them.
- Cost: one Linux for a user of Windows, the one that was installed last. A distribution that got another name is found again after the next install.

### `../crates/vault/src/key.rs` `is_installed` On Linux the helper is a file beside `vault`, and no act of `vault key` begins without it

`../scripts/install-in-wsl.sh` writes the file `vault-key-presence`, a script that starts the PowerShell of Windows. `add`, `list` and `remove` with `--vault` need no such file.

- Reason: the TPM is reached through Windows, so that `vault` has no code of the helper to hold. The script that installs the helper installs the commands of the keys, so that a Linux without the helper is one on which they were not installed.
- Rejected: the failure where the helper is first needed. An act would read a value or ask for a password, and then end.
- Cost: `list`, `remove`, `record`, `state` and `lock`, which start no helper, do not begin without it either.

### `../crates/vault/src/own_file.rs` `PART` The words by which `vault` starts itself begin with `part`

`part agent` is the process that holds the keys, `part asking-device` with `status`, `keys`, `connect`, `settings` or `forget` and `part login ask` do what the host asks, and `part presence` is the helper of macOS. `part lock` and `part hold` close and open the keys after a code of an authenticator app. `part code` does the acts of `vault otp` and `part install` the last step of an install, and macOS alone has these two. No help names them.

- Reason: `login` is a group of commands that a person types. One word is taken from the names that a command can have, and not one for each part.
- Rejected: a variable of the environment in the place of the word. The command of a run would inherit it.
- Cost: a person can type these words. They tell programs apart and keep nobody out.
- Cost: the tests of `part code` and `part install` run on macOS alone.

### `../crates/vault/src/own_file.rs` `as_the_part` A part is started from the file that stands at the path of `vault` at that moment

The path is read when `vault` starts, and its links are followed when a part is started.

- Reason: a process that goes on over an install, such as a standing address, starts the new program.

### `../crates/vault/src/otp/` `vault` checks a code itself, through a rule of `sudo` to an account that is not root

A rule lets the enrolled user start `vault part code open` with six digits as the hidden user `_vaultotp`, and nothing else without a password. That user owns the file of the enrollment, which holds the key of the vault and the secret of the codes.

- Reason: the file of the enrollment has to be closed to each process of the user. That needs another account, and not root. A rule that fixes the words and names an account that is not root does not let the user run all of `vault` as root.
- Rejected: a program of its own for the check, which a rule runs as root. A release and `vault update` would not carry it, so that a Mac has no codes or an old check beside a new `vault`.
- Rejected: a daemon of launchd. It takes its socket by `launch_activate_socket`, a call of C, and the lints of the repository forbid `unsafe`. With a socket of its own a process would run all the time.
- Rejected: a copy of `vault` with the set-user-ID bit. It is a second installed file, which an update does not reach.
- Cost: `vault` runs as root as a whole at the enrollment and at `vault otp forget`, as it does at the last step of an update.

### `../crates/vault/src/otp/` After a code the process of the user holds the keys, and the vault file is a word of the rule

`vault part code open` starts `vault part lock` and `vault part hold` with the path of the enrolled vault file as the enrolled user, through a second rule of `sudo`. It writes the key of the vault to the standard input of `part hold`.

- Reason: the runs, the presence and the address of a run are the same after a code as after a presence. A user that is not root passes no variable through `sudo` without the tag `SETENV`, which would let it pass others too. A word is fixed by the rule.
- Rejected: `open` gives the key of the vault to its caller, which starts `part hold`. The caller is any process of the user, and it would then hold the key of the whole vault.
- Rejected: `_vaultotp` holds the open keys. It would keep them out of the memory of every process of the user, and would change who asks for a presence, who reads the vault file and who serves the address of a run.
- Cost: whoever gets to run code as `_vaultotp` reads the enrollment, and can start these two commands as the enrolled user, no other one and nothing as root.

### `../crates/vault/src/otp/` `vault` enrolls and opens by a code only from a file that root alone can replace

It looks at the owner and the mode of the file of `vault`, of the code folder and of each folder above the two. `vault otp enroll` looks at its own file and the folders above it before `sudo` asks for a password, and the process that writes the rules looks again.

- Reason: the rules name a path. Who can put another file there runs it as the account that reads the enrollment.
- Reason for looking twice: the first look saves a password that would be typed for nothing, and the second one is made by the process that writes the rules.
- Rejected: a second `vault` in the code folder. The two copies would have to be kept equal.
- Rejected: a look at `vault otp forget`. A Mac whose folder a user took over must be able to end its enrollment.
- Cost: where the file of `vault`, its folder or the folder of `vault` above it belongs to a user, the enrollment ends with a line that says to install `vault` again. Where a folder further above belongs to a user, the person gives it to root by hand, because no install changes it.
- Cost: the folder that holds `vault` can be given to a user after the enrollment. The look at a code ends the `vault` of the install, and does not stop a file that was put in its place.

### `../scripts/install.sh` `vault` is signed with the hardened runtime, also for the files of a release

- Reason: the process that holds the keys runs from this file, and the hardened runtime keeps a program of the same user from attaching to it. `vault update` replaces the file, so that a release without the signature would take the hardened runtime away.

### `../scripts/install.sh`, `../scripts/macos/postinstall`, `../crates/vault-update/src/replacing.rs` On macOS `vault` lies in a folder of root, and `/usr/local/bin/vault` is a link to it

The file is `/Library/Application Support/vault/bin/vault`. No install changes the owner or the mode of a folder `/usr/local/bin` that is there. The registration of the host and the rules of `sudo` name the file and not the link.

- Reason: root owns each folder above the file on a Mac, so that a rule of `sudo` and an update can trust it. `/usr/local/bin` belongs to the user where Homebrew for Intel made it.
- Rejected: to give `/usr/local/bin` to root at each install. It takes the folder away from Homebrew.
- Rejected: to choose the place at each install by the owner of `/usr/local/bin`. A Mac could then hold `vault` in one of two places, and Homebrew can be installed later.
- Rejected: `/usr/local/libexec`, because `/usr/local` belongs to the user on some Macs too, and `/opt/vault`, which is one more folder for one program.
- Cost: where `/usr/local/bin` belongs to the user, a program of the user can replace the link, as it could replace the program there before. What `sudo` and an update start does not go through the link.

### `../crates/vault/src/otp/part_install.rs` A link that already names the installed `vault` is left as it is

- Reason: on macOS 26.7.3 a program that opens a link while another link is renamed into its place gets `Invalid argument` now and then, 542 times in 854,209 openings beside 1,280 replacements. It did not show where the link took the place of a file, nor on macOS 27.2. An install over an install would otherwise keep a `vault` that is started at that moment from starting.
- Rejected: to delete the link and to write it again. There would be a moment without a command.
- Cost: where the link leads to another file, one link still replaces another.

### `../crates/vault/src/otp/part_install.rs` The new `vault` finishes each install on macOS itself

`vault part install`, as root, writes the link, carries an enrollment over and deletes the programs of an earlier version. `../scripts/install.sh`, `../scripts/macos/postinstall` and an update start it.

- Reason: an update is applied by the version that is replaced. What is left to do after it is known by the new version alone, so that the old one starts a step whose words do not change, and whose work can.
- Reason for running it only from the installed place: it writes a link that names one fixed path, and rules that name its own file.
- Rejected: the same lines in the two scripts and in Rust. They would be three texts of one behavior, and an update would run the text of the old version.
- Rejected: `vault` does it at its next start by the person. It does not run as root then.
- Cost: `vault` runs as root once more at each install.
- Cost: the first update from a version that lay in `/usr/local/bin` puts the new one there too and starts no such step. The update after it, the installer or `../scripts/install.sh` does.

### `../crates/vault/src/otp/rule_of_the_update.rs` An administrator of a Mac updates by a rule of `sudo`, and no window asks

Each install writes one rule. It lets the users of the group `admin` start the installed `vault` with the words `part update` as root without a password.

- Reason: the window does not show whether an update is a good one. The signature does, and root proves it again. A window at each release takes a password for nothing new, and a Mac that is reached over a network could not be updated.
- Reason for the group: these users can run everything as root with their password already. The installer does not know for certain who the person is.
- Rejected: `vault` and the extension in a folder of the user, where an update needs no root. Each program of the user could exchange them, and the extension fills passwords.
- Rejected: a daemon of launchd that takes updates. Root would run all the time, and its socket needs `unsafe`.
- Rejected: a question before the rule is written. The installer for macOS has no place for one. The install says in a line that it wrote the rule, and where.
- Cost: a program of an administrator can start an update that the person did not ask for. It installs a version that the key of the releases signed and that is not older than the installed one.
- Cost: `sudo` starts all of `vault` as root by this rule, so that nothing of `vault` may act on the environment or on a file before it read the two words.
- Cost: a file that lets something run without a password stays when a person deletes `vault` by hand. The rule is not written, and an earlier one deleted, where a user can exchange the file that it names.

### `../crates/vault-update/src/handing_over.rs` Root gets the files of an update on its standard input, and no path

- Reason: a rule of `sudo` can fix its words only when none of them changes. Root then opens nothing that a user names, so that a link or an exchanged file leads it nowhere.
- Rejected: a pattern for the paths in the rule. A `*` among the words of a command matches spaces and `/` too.
- Cost: root reads what a program of the user sends. The count of the bytes of `latest.json` has at most five digits, the file is read after the signature held, and the reading ends one byte after the signed size.

### `../crates/vault-update/src/asking/of_macos.rs` The window comes where the side of the administrator did not say that it began

- Reason: `sudo` has many reasons not to start a program, and its status 1 is that of a failed update too. Before the line nothing was done, so that the window can follow safely.
- Rejected: `sudo -n -l` before the start. It names a command that would need a password as one that is allowed.
- Cost: where `sudo` does not answer, the window comes after 10 seconds, and in the host after 3.

### `../crates/vault-update/src/turn.rs`, `../crates/vault-update/src/installed.rs` One update at a time replaces files, and it looks at the installed version once more

- Reason: without a window a program of the user can start an update, hold it back while a newer version is installed, and then send a signed version in between, with a fault that the newest one mended. The program that waits knows its own version alone.
- Reason for taking the turn after the proof: a program that starts an update and sends nothing would keep each later one out.
- Rejected: to wait for the turn. A second update says that another one goes on, and the person starts it again.
- Cost: the installer and `../scripts/install.sh` take no turn. A person who runs one while an update goes on can end with files of both.

### `../scripts/macos/postinstall`, `../scripts/install.sh` `manifest.json` of the extension is written after each other file

- Reason: a loaded extension reloads itself when it reads another version from that file. It would load a folder that is written in part.

### `../scripts/macos/postinstall` The installer registers the host for each user of the Mac, in a folder of root

- Reason: a program of the user cannot make that registration name another program. The installer of Windows writes into `HKLM` for the same reason.
- Cost: Chrome looks at the registration of a user first, so that a Mac on which `../scripts/install.sh` or `vault chrome connect` ran uses that one.

### `../crates/vault/src/otp/part_install.rs`, `../scripts/install-in-wsl.sh` An install deletes the programs of an earlier version last, and ends no process

Both delete a file `vault-key`, and on macOS the files `vault-key-presence` and `vault-key-code` go too.

- Reason: a file `vault-key` that stays would answer with old code, and no installed `vault` on a Mac starts a file `vault-key-presence` or `vault-key-code`. They go last, so that an install that ends early leaves a computer whose old programs still find each other.
- A process of the earlier version that holds the keys goes on, because the new `vault` uses it with the same requests. To close the keys would ask the person for a presence, or for a new code, that nothing needs.
- An install that deleted the helper of that process says to run `vault key lock`, because the process gives the keys that are open and can ask for no presence any more.
- Rejected: a file `vault-key` that stays and says the new command. It would be one more program to build, to install and to ship.
- Cost: a script that starts `vault-key` gets the line of its shell, and not the name of the new command.

### `../crates/vault/src/otp/part_install.rs` An install carries an enrollment over to the new file of `vault`

Where there is an enrollment, `vault part install` starts `vault part code adopt`. Where the enrollment belongs to root, as `vault-key-code` wrote it, `adopt` makes `_vaultotp`, gives it the enrollment and writes the two rules. Where it belongs to `_vaultotp`, `adopt` writes the two rules again for its own file. Where `adopt` fails, and where there is no enrollment, `vault part install` deletes the file of the rules.

- Reason: the rules name the path of the file, which moved. The person scans no new QR code and types nothing.
- Reason for deleting the rules: a rule of an earlier version lets `sudo` start a program as root without a password, and the install deletes that program.
- Rejected: a new enrollment on each such Mac. It needs no act of its own, and asks the person once for the master password, a scan and a code.
- Cost: an enrollment that cannot be carried over ends, and the person enrolls once more.

### `../crates/vault/src/otp/part_code/program.rs` An enrollment of `_vaultotp` is carried over only when the rules already name its user and its vault file

`adopt` compares the file of the rules with the text that an enrollment writes for that user and that vault file, and for its own path or `/usr/local/bin/vault`.

- Reason: `_vaultotp` can write the file of the enrollment, and root alone the rules. Whoever runs code as that account could name another user in the file, and would act as that user through `sudo` after the next install.
- Rejected: to keep the user and the vault file in a second file of root. The rules hold both already.
- Rejected: to replace the path in the text of the rules. The comparison of a whole text needs no reading of the form of a rule.
- Cost: an enrollment whose rules were changed by hand ends at the next install.

## Commands of a Mac

### `src/server-of-asking-devices.ts` The commands of a Mac are an asking device, which is no device of the account

An asking device has an id and two key pairs. It gets the key of its own questions and no key of the account, and the server lists it apart from the devices.

- Reason: what an agent can start should hold as little as it needs. An asking device reads no entry, and ending it takes nothing else away. An extension of an earlier version reads the list of the devices and finds none there, so that it wraps no key of a company for one.
- Rejected: to give the commands a connection as a device has. It would hold the key of the account in a place where the commands of an agent run.

### `src/account-keys.ts` `sealsOfAskingDevices` The seal of an asking device has a key of its own

- Reason: with the key of the seals of devices, a server could show the seal of an asking device as that of a device, and the extension would trust an identity of commands with what a device gets.

### `src/wrapping-for-a-public-key.ts`, `src/asking-device-keys.ts` `questionKeyWrappedFor` The key of the questions is wrapped as a key of a company is, under a name of its own

The layout is that of `wrappedKey` in `../docs/requests-of-the-server.md`. The name `pleand-vault/approval/question-key/v1`, the person and the asking device are bound to it.

- Reason: one name for two uses lets a wrapping of one be taken for the other. The server never sees these bytes, so that only this repository needs the name.

### `src/asking-device-keys.ts` `keyOfTheQuestionsOf` The key of the questions is kept in no storage of the extension

- Reason: the extension makes it from the key of the account in one step. A copy would stay after the asking device ended, and the Mac holds it wrapped alone.

### `src/match-of-the-permissions.ts` `MatchOfThePermissions` A match seals a changed key again for the Macs that may use it

- Reason: the agreement of a match is the one place that says that the file and the account hold the same content at a version.
- Rejected: to seal at the moment of a change. The version of the account is not known there, and a change that came from another device would need a second way.
- A permission ends by the settings of the web, and a key is sealed only when the settings that the device follows allow it too. The server could otherwise loosen them.
- Cost: for a person whose devices all follow a stricter setting than that of the web, a changed key of that type stays at its old value on the Mac until the person confirms the setting.

### `src/keys-of-a-mac.ts`, `src/confirmation-of-a-person.ts` A person confirms that a key is allowed, and not that it ends

The page asks for a passkey or the master password after the press of `저장`, and only when a key is added.

- Reason: an allowed key is used without a person from then on. An open vault on an unattended computer would otherwise be enough to give a key away. An end gives nobody anything.
- Rejected: a question with two buttons. The one who stands at the open vault answers it.
- The page sends the difference between what the step showed and what the person chose. A whole choice would undo what another device changed meanwhile.
- A key is offered only when the settings of the web and those that the device follows both allow it, and when the file holds the content that the account holds. A permission names the version that was sealed.
- On the page of a further account the first vault file confirms. A further file holds neither a passkey nor a password.

### `src/seal-of-a-permission.ts` A seal of the account in the description says who allowed a key

- Reason: a device seals again without a person. If it took the list of the server for the word of the person, a server could name any key for any Mac of the person and get a copy that the commands of that Mac use without an approval.
- Rejected: to take a description that opens with the key of the questions as proof. The Mac holds that key too, so the server and a program on the Mac could make one together.
- Cost: a server can give back a permission that has ended, with its own seal, and a device then seals the key again for it.

### `src/match-of-the-offers.ts` `MatchOfTheOffers` An offered key becomes an entry with the identifier of its offer

- Reason: two devices that take one offer write one entry, and a device that finds the entry knows that the offer was taken, without a memory of its own.
- An offer changes no key, and waits while another key has its name and environment. Each program on a computer can offer. One that could replace a key would put a value of its own before every other computer, and a second key of a name ends each approval for it.
- The list of the entries is read again right before the write. An offer whose end was lost would otherwise bring back a key that a person deleted, and a name can be taken by a key that another device sent a moment ago.
- The key is allowed to the computer that offered it without a confirmation. That computer holds the value already, and a confirmation would stop the program that got the key.
- Cost: that computer gets each later value of the key too, until the person ends the permission or the connection.
- Cost: one request more for each connected device at each match.

### `../crates/vault/presence/main.swift` The two private keys of a Mac ask for no presence

They are made in the Secure Enclave with `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly` and the flag `privateKeyUsage` alone. What was tried of it is in [platform-facts.md](platform-facts.md).

- Reason: an agent asks while nobody sits at the Mac. The key of `vault key enroll` asks for a presence.
- Cost: a program of the same user that has the handle of a key can use it.

### `../crates/vault-key/src/asking_a_device.rs` `Asker` A Mac asks its devices while its screen is not locked

The Secure Enclave uses no key while the screen is locked, as [platform-facts.md](platform-facts.md) says. A run that needs a key of the connection then ends, and asks neither a device nor at the Mac.

- Reason: a key that is used while the screen is locked has to live outside the Secure Enclave. A program with the rights of the user that reads it there takes it to another computer, asks in the name of the Mac from there, and opens what a person approves. The keys of the Secure Enclave leave the Mac in no way.
- The run ends at once because nobody can answer the prompt of Touch ID at a locked screen, and an agent that gets the line at once can tell the person.
- Rejected: software keys in the file of the connection. A copy of the file is the Mac, until a person ends the connection.
- Rejected: software keys that are sealed for a key of the Secure Enclave, opened while the screen is not locked and held in the memory of a process. A program that reads that memory has the keys, and the Mac would use them in a state in which it refuses its own.
- Rejected: to wait until the screen is unlocked. The run cannot know that a person comes.
- Rejected: to read the lock of the screen from the session of the window server. A session over SSH has none, and the refusal of the Secure Enclave is what stops the run.
- Cost: a person who wants an agent to get approvals while they are away leaves the screen unlocked, and the Mac open to whoever sits down at it. An approval that a person gives after the screen locked is lost.

### `src/commands-of-the-mac.ts`, `../crates/vault/src/host/commands_of_the_mac.rs`, `../crates/vault/src/host/login_of_another_device.rs` The host starts the file of `vault` once more for each act on the connection and for each asking, and every value goes over the standard input and output

- Reason: the extension reaches the Mac only through the host. The end of the standard input of an asking withdraws it, also when the host is ended by a signal that it cannot hear, and the process that holds the keys has to outlive the host. Other programs read the arguments of a process, and a file on the way stays when a program is ended in between.
- Rejected: the acts inside the host. An asking waits up to 10 minutes, so that it would need a thread and a second way to withdraw it, and a host that is ended by SIGKILL would leave its approval waiting.

### `../crates/vault/src/host/commands_of_the_mac.rs` `status` Each Mac with `vault` can be connected

- Reason: `installed` says that what makes the keys of a connection is there. On macOS that is a part of `vault`. On Linux it is the file `vault-key-presence`, which can be missing.
- Rejected: a try of the Secure Enclave at each status. The page asks for the status whenever it is opened, and the press tells of a Mac that makes no key already.
- Cost: on a Mac without a Secure Enclave the page offers the connection, and the press ends with the sentence for a Mac that makes no keys.

### `../crates/vault-key/src/connection.rs` One connection for each account, in a file of its own that is replaced as a whole

The file of the first account stands beside `vault-key.json`. The handles of the keys that wait for a connection stand in another file, and the connection in use stays until the new one was opened once.

- Reason: a program that rewrote `vault-key.json` could lose what a person wrote there. A press that fails halfway leaves a Mac that worked as it was.

### `../crates/vault-key/src/places.rs` The connection of a further account stands in a folder that is named by its further file

The folder is `vault-key-accounts/<identifier in hexadecimal>/` beside `vault-key.json`, and its files have the names of those of the first account.

- Reason: the extension and the host call the account by that identifier already. The person and the server can change behind one file, and the connection is then replaced in its place.
- Rejected: one file with a list of connections. An earlier `vault` reads the one connection of that file, and a write for one account would touch the others.
- Rejected: the folder beside the further file. It can stand in a folder that another program copies elsewhere, such as one that syncs, and a connection is of one Mac.

### `../crates/vault/src/host/request.rs` The messages about the connection name a further account in a field

`furtherVault` is missing or null for the first account.

- Reason: the page of a further account opens only at a host that knows the further files, and each release that knows them knows this field.
- `vault` started once more by the host checks the identifier, so that one place decides what names a folder. It reads the standard input for each act, and an empty input is the first account: a host of an earlier version that still runs beside a replaced file goes on.

### `src/settings-for-the-mac.ts` `handTheSettingsOver` The extension hands its Mac the settings that it follows, and the commands read none from the server

- Reason: a looser setting has to be confirmed by a person on the device, and the extension asks for that already. Its confirmation counts for its Mac too.
- Rejected: commands that read `GET /api/key-confirmation` themselves and ask with a window of their own. One Mac would ask twice for one change, and a code cannot confirm, because it says nothing of what it is given for.
- No screen waits for the host or tells of its answer. The host of an earlier version refuses the request, and the person can do nothing about it there.
- Cost: a change on the web counts at a touch and at a code after the popup of that Mac was opened once.
- Cost: of two extensions on one Mac, the one that handed its settings over last counts.

### `src/settings-for-the-mac.ts` `whatACopyIsBoundTo` The copy of the settings is sealed with the key of the vault, and bound to the vault and the asking device

- Reason: a program of the user can write each file in the folder of the copy, and without the key of the vault it writes none that opens. The asking device keeps a copy of an earlier connection, perhaps of another person, from counting after a new one.
- Rejected: the settings in clear in `vault-key.json`. A program could write 10 years there.
- Cost: an earlier copy of the same connection that a program puts back counts. It holds only what the person confirmed there or what was the rule.

### `../crates/vault-key/src/opening.rs`, `../crates/vault-key/src/hold.rs` A connected Mac without a copy that opens follows the starting settings, and not `vault-key.json`

- Reason: a program that takes the copy away must not bring back a number that it can write itself.
- The commands say nothing of a copy that does not open. The line would come at each run, and the person could do nothing about it at the Mac.
- Cost: `keyMinutes` and `askedMinutes` change nothing at a touch and at a code on a connected Mac. An owner who has each use gets 15 minutes until the popup is opened once.
- Cost: a program that takes `vault-key-connection.json` away makes a Mac without a connection of it. There `vault-key.json` counts, with 24 hours for a usual key and 8 hours for a `중요한 키` at the most.

### `../crates/vault-key/src/opening.rs`, `../crates/vault-key/src/desk.rs` On a connected Mac each key has an end of its own

- Reason: the person and a company can have two periods, and a key with an automatic change has at most 7 days.
- Rejected: one end for all, the shortest of the owners. A company with one hour would close the keys of the person after an hour.
- The approval of a `중요한 키` ends at its own time and not with the usual keys, because its period can be the longer one on the web.
- A touch for a usual key that ended opens all usual keys anew. To open the one key alone would ask once for each owner.
- Cost: an open key keeps its end when a setting becomes stricter, until `vault key lock`.

### `../crates/vault-key/src/desk.rs`, `../crates/vault-key/src/hold.rs` Each use holds a key for the run that asked after a touch, and for 15 minutes after a code

- Reason: a code is typed before the run, and no run can ask for one. With no time at all a person who is away from the Mac could use no such key.
- Rejected: to refuse such keys to a code.

### `../crates/vault-key/src/connection.rs` The end of the connection takes the copy of the settings away and closes no open key

- Reason: an open key keeps its end at every other change of the settings too. A Mac that is out of the hands of its person learns of the end only when it reaches the server, so that closing the keys would guard little, and it would stop the commands of a person who connects the Mac anew.
- Cost: the keys stay open until their end, which can be years ahead, or `vault key lock`.

### `../crates/vault-key/src/state.rs` `vault key state` groups the keys by their ends

- Reason: a vault may hold many keys, and most people have one period, for which one line is enough.
- Rejected: a line for each key, as for the keys of a device.

### `../test-vectors/settings-on-a-mac.json` The extension and the commands open one copy of the settings

- Reason: the seal, the form and the length of a month and of a year stand in TypeScript and in Rust, and a test in one language does not see a change in the other.

### `../crates/vault-key/src/asking.rs` `AskerOfARun` A run asks the devices in the place of a presence, and asks at the Mac only when no approval of it is known

- Reason: two prompts for one run need one of them cancelled when the other is answered, which was not tried. A person who sits at the Mac answers in the extension there.
- A first request without an answer is sent once more, with a new question. The server may have added the approval and only its answer was lost. The second then gets the id of that approval, and the run withdraws it.
- After a 429 and after a 401 while it waits, the run ends and does not ask at the Mac: the person said no, or ended the connection, and a prompt would ask the same thing again.

### `../crates/vault-key/src/givers.rs` `givers_in_order`, `AskedInVain::next` A run asks one account after another, and the next one only for a key that the last one does not have

- Reason: a device answers for a key that its vault does not hold already, so that the server and the devices need nothing new, and a person sees a card of an account only when that account may hold the key.
- Rejected: asking every account at once. Each run would bring a card on the devices of an account that has nothing to do with it, and the devices of a company would be asked for the names of personal keys each time.
- Rejected: the names of the keys of each account handed to the commands. They would stand on the Mac in clear, also those that no command ever used.
- The account that gave a key the last time is asked first. The record of the runs says which one it was, because it holds the names of the keys and how each was opened already. A record that is old, cut or gone costs a press and changes no result.
- What an account did not have is asked for next. A run that cannot get all its keys starts nothing, and in this order it ends before a person approved keys that open and are not used.
- Cost: the first use of a key of a further account takes two presses.

### `../crates/vault-key/src/asking.rs` `AskerOfARun` A server that is not reached ends the asking, and a connection that ended does not

- Reason: that an account does not have a key is known only from its answer. A further account asked in the place of one that is away would show a card for a name that may be of the other. An account whose connection ended has no answer left to wait for, and the run goes on as on a Mac that never had it.
- Rejected: asking at the Mac when one of two connections ended. The Mac opens the first file alone, so that a key of a further account would end the run although a device can give it.
- Cost: while the server of the first account is away, a key of a further account that no run used before is not reached.

### `../crates/vault-key/src/givers.rs` `Giver::TheMac` A Mac whose first account is not connected asks the further accounts first and at the Mac last

- Reason: a presence needs a person in front of the Mac and ends the asking. A device can answer from elsewhere, and its answer that it has no such key lets the run go on.
- Rejected: asking at the Mac first. A presence for a key of a further account would open nothing, and the run would end without having asked for it.
- A run hears its signals once. A presence that may be followed by a further account goes on hearing them, and the run then ends as a withdrawn one. During the last presence a signal ends the program at once.

### `../crates/vault-key/src/asking_a_device.rs` `turn_to_ask` The runs and the askings for a login of a Mac ask one after another, by a lock that the system frees

- Reason: an agent starts commands side by side, and the server takes one waiting approval of a Mac. Runs of one key, and tabs of one site, then need one press. A run that is killed leaves no lock behind.
- Rejected: one question that gathers the keys of several runs. The first one is sealed and may be on a screen when the second run starts.
- The lock is one for all accounts, because the person sees one card of a Mac at a time. A run takes it anew for each question. An asking for a login keeps it through all its questions, because the person waits for it in front of the page.

### `../crates/vault-key/src/approvals.rs` `exchanged` The time of the server is taken as its difference to the clock of the Mac when the answer came

- Reason: a Mac that slept between the signature and the sending gets a 401 although its clock is right. A difference to the time of the signature would put a right clock off by the length of the sleep.

### `../crates/vault-key/src/asking.rs` `AskerOfARun` A run looks for allowed keys where it would ask a person, and once

- Reason: a run that needs nobody sends no request, and keeps starting without a network. Each run reads the permissions anew, so that the end of one counts from the next run on that reaches the server.
- Rejected: to look first. Each run would wait for the server, also during the minutes that a person already gave.
- Cost: a run that asks a person sends one more request for each account. Where a server takes requests and answers none, it asks at the Mac up to 10 seconds later for each account.
- Cost: an open key keeps the value that it was opened with for its minutes, also when the permission has a newer one.

### `../crates/vault-key/src/allowed_keys.rs` `the_one_permission_for`, `key_in_the_copy` A copy counts only when it is the key that its description names

The sealing of a copy holds the permission, the entry and its version. The description is sealed for the asking device with these three.

- Reason: a server could otherwise give the copy of one permission for another, and a command would send a value to the address of another key.
- Two permissions of one name give none, because the run cannot know which one the person means. A device that is asked names both.
- A copy that holds an asked key gives none. An asked key opens by a person.
- A copy of the scheme `variable` has an empty `url` and no user name, and a value that `vault key add` would take. An earlier `vault` reads `url` as a text and takes such a copy for no key, so that its run asks a person and does not end with a fault.
- Cost: a server that gives the permission, the description and the copy of an earlier version together is not found out. It can only give back what was allowed to this Mac.

### `../crates/vault-key/src/kept_copies.rs` A run keeps the copy of an allowed key for less than a day

- Reason: a command that works without a person would otherwise stop at each fault of the server or of the network, although nothing about its permission changed.
- The day counts from the last list of the server that names the permission in that version, whichever key the run asked for. A use without the server does not make it longer.
- Only no answer, 429, and 500 or above let the kept copy serve. Each other answer says something of the permission.
- The Mac keeps what a run took and nothing else. To fetch every allowed key would put keys on the Mac that no command uses.
- The file is sealed under the key of the questions, so that a changed file, or one of another Mac, counts as none. It holds nothing back from a program that runs as the user of the Mac.
- Cost: a permission that the person ended, or an earlier value, is used for up to a day on a Mac that does not reach the server. A key that has to stop at once is ended at its service.

### `../crates/vault-key/src/added_keys.rs` `Allowed` An allowed key travels as an added key does

- Reason: both are keys that a run brings along. A run of them alone serves itself, so that `vault key lock` and an update do not end a command that no person is there to start again.
- Rejected: to hand it to the process that holds the keys, as a key for each use of a device. The end of that process would end the run.

### `../crates/vault-key/src/offers.rs` A key that a program adds goes to the vault unless the program says otherwise

- Reason: the program that adds a key does not know which computers need it. A key that stays on one computer is added again on each other one, and a change of it in the vault does not reach it.
- A key with an end day and one of the scheme `variable` stay on the computer, because the extension has no place for either.
- The offer goes to the account that a run asks first. A command cannot ask the program which account it means, and the first account has no name that an option could take.
- Cost: a key that is meant for one computer and is added without `--only-here` gets into the vault of the person.

### `../crates/vault-key/src/offers.rs` `settle` The added key goes only for a copy of the vault that the computer opened

- Reason: an offer also ends without a permission, and a permission can have a copy that the computer cannot open. Taking the added key away then would stop the program.
- Rejected: to keep both and to prefer that of the vault. The value would stay on the computer after the person ended the permission.
- A key whose offer ended without a permission stays an added key and is not offered again. Cost: when the person made it a key that is asked each time, the computer that added it uses it without an approval until `vault key remove`.

### `../crates/vault-key/src/offers.rs` `due_at` The offers are repeated at the start of a run, at the most once in five minutes

- Reason: no program of the vault stands on the computer all the time. Five minutes is the time between two matches of the extension.
- The time is written under the lock of the file before the first request, so that one of two commands that start at one time sends them.
- Rejected: to offer after the command ended. A command that goes on for days would delay the offer, and its exit would wait.
- Cost: a run waits for these requests, and for a server that gives no answer until the time of one request is over.

### `../crates/vault-key/src/added_keys.rs` `offers_to_take_back` A replaced or removed key leaves the identifier of its offer in the file until the server took it back

- Reason: otherwise the vault takes the old value, and the offer of the new one waits for ever because its name is taken.
- The server answers in the same way whether the offer stood or a device had taken it. So the line of a removal says that a key that the vault took stays there.
- An earlier `vault` drops this list when it writes the file, and the vault then takes the key.

### `../crates/vault-key/src/listing.rs` The list names what a run takes without a person, and reads no copy for it

- Reason: a program asks the list whether a run has a key. After an added key went over to the vault, that question has to get the same answer.
- A line of an allowed key holds neither its scheme nor its host. Both stand in the copy alone, which holds the value too.
- An allowed key that an added one stands before is not named, because a run takes the added one.
- What kept the allowed keys from the list is said on the standard error, and the command ends with 0. The added keys are known in each case.
- Cost: the list asks each account for its permissions, and waits for a server that gives no answer until the time of that request is over.

### `../crates/vault-key/src/keys_of_a_device.rs` A key that a device gave is open for its own minutes, stands behind the key of the vault file, and does not make the keys open

- Reason: a question for each run would teach the person to press without reading. The minutes are those that the card showed: the ones of the answer, or those of the question for an answer without a time. They count on the clock of the day, so that a Mac that slept does not hold the key for longer.
- A key of the vault file that is open goes first, so that a program that hands the process a key of its own changes no run while the vault is open.
- A process that holds such keys alone still asks for a presence for another key. Otherwise one given key would have each other name refused without a question.
- Cost: whoever runs on that Mac as the user uses the key until its minutes end, as after a presence.

### `../crates/vault-key/src/asking_for_a_login.rs` `ask_for_the_login_of` An approval gives a locked extension one login, and the vault stays locked

- Reason: a press gives what the card names and nothing else.
- Rejected: an approval that opens the whole vault. It gives every entry for one press, and a copy of the key of the file would have to be left where the other devices can open it.
- The Mac checks the address of the login against the page by the rule that fills (`../crates/vault-key/src/address.rs`), because a device of an earlier or a changed version could send another one. One table of addresses, `../crates/vault-key/tests/fixtures/addresses-of-logins-and-pages.json`, is read by the tests of both languages.
- Only a Mac with connected commands asks. A locked extension holds nothing that signs, and a key that it could read while it is locked would be a key in a file.
- The accounts are asked in the order in which a run asks them. When none of them has the login and the first one is not connected, the popup opens to unlock (`src/askings-of-the-tabs.ts` `opensThePopup`): the locked vault of the Mac may have it, and no device was asked for that one.

### `../crates/vault-key/src/login_of_a_device.rs` `LoginsOfDevices` The process that holds the keys holds a login for its minutes

A held login is no open key. It ends with its minutes, at `vault key lock`, at a `vault part hold` that opens the keys, and with the connection through which it came.

- Reason: that process holds what an approval gave already, with a lock and a record. A storage of the extension would outlive the window that asked.
- The login is given only while the Mac holds the connection that asked for it. A Mac that another person connected would otherwise fill the login of the one before.
- The minutes are 15, and `loginMinutes` changes them. The password stands in a page after each fill, so that it takes the shorter of the two times of a Mac, and a person who raises the time of an asked key does not raise that of a password with it.
- Cost: a program with the rights of the user gets the login without a question during these minutes. The record has a line for each time.

### `../crates/vault-key/src/asking_for_a_login.rs` An asking for a login closes no key that somebody uses

A process of a version from before the logins cannot hold one. The asking waits up to 10 seconds for one without open keys to end, and ends with `older-process` when it holds one or serves a run.

- Reason: a press on a page would otherwise cut a run, and nothing would say so.
- Cost: after an update from such a version a person with open keys gets no login until the keys end or they run `vault key lock`.

### `src/connected-macs.ts` `macHoldsAnotherAccount` A Mac of another account is connected after a question

- Reason: the press takes the commands of the Mac away from the other account, whose person may be another one on the same Mac. After an end in the same account there is nothing to lose, and the page asks nothing.

### `src/connected-macs.ts` `macsWhenThePageIsOpened` The page ends what its device added and its Mac does not hold

- Reason: an answer that was lost, an end that the server did not take and a Mac that went to another account each leave an asking device that no Mac asks as, and that counts among the ten. Only the page of the device that added it knows both that device and what its Mac holds.
- It is not done when the host does not say what the Mac holds: a Mac whose `vault` is being installed again would lose its connection.
- Cost: when the storage of an extension is copied to a second Mac, the page on the second one ends the asking device of the first.

### `src/connected-macs.ts` `sentencesOfTheMacsOf` The question before the end of a device says that the Macs that it connected end too

- Reason: the server ends what the ended device had vouched for. A person who ends an old extension would otherwise learn from a failed command that its Mac went too. A list that could not be read leaves it open whether there is one, and the sentence says so.

### `src/approvals.ts` `ApprovalsOfADevice` The background script asks for the approvals and seals the answers, and the popup only tells it what to do

- Reason: the key that signs and the state of the connection are in one place, and a refusal of the server has to end the connection once.
- The opened questions are kept in no storage, because they name the Mac and the program with its keys or the site, and would stay in clear after a lock. The popup holds the cards that it shows, with the login that the person picked, and `src/number-on-the-icon.ts` keeps the number alone.

### `src/question-of-an-approval.ts` `question` A question of a login is told by its `kind`, and one of an unknown kind or with a further field is not confirmed

- Reason: a question of a later kind would otherwise be shown as one for keys, with `승인`, and the card would say nothing of a field that it does not know. A question of a run has no `kind`, as it had none before there was a second kind.
- `page` is taken only as a browser writes an origin. The asking side takes it from the browser, so that every other text comes from somewhere else, and a path or a user name in it could hide the host.

### `src/approvals.ts` `list`, `popup/approvals.ts` Asking for the approvals is no use of the vault, and a press on a card is one

- Reason: a Mac that asks again and again could otherwise keep the vault of an unattended device open.

### `src/contents-of-a-card.ts` `confirmedApproval` Whether a key on a card is a `중요한 키` comes from the vault of the device, and a question of a Mac that is not confirmed shows nothing

- Reason: the name of the Mac is sealed by a holder of the key of the account, and everything else in a question is what the asking Mac says of itself.

### `src/approvals.ts` `prepare` A press reads the vault anew and sends nothing when the card would show another thing

- Reason: a match can change the vault under a card, and a person the settings of the keys. The press would then give one of two keys of one name or a login that the card shows otherwise, open a key for another time, or send a reason that no longer holds. A value or a password that changed stops no press, because the card shows neither.
- One sentence serves a vault and settings that changed. The device compares what the card shows, and would have to keep what each part came from to tell the two apart.

### `src/logins-for-an-approval.ts` `loginsFittingIn` The logins of a card come from the vault of the approving device, by the rule that fills a form

- Reason: a page that imitates a site fits no login of the person, whatever the person noticed on the card. `entryFillability` of `src/site.ts` serves `채우기`, the icon in a field and the card, so that an approval gives no login that the device itself would not fill.
- A login without a password does not fit, although `채우기` fills its user name. An answer with an empty password signs nobody in, and the card would not say so.

### `src/logins-for-an-approval.ts` `answerAboutALogin` An approval gives one login, and not the vault

- Reason: a press gives what the card names and nothing else, so that a Mac that was taken over gets one login for its minutes.
- Rejected: an approval that opens the whole vault. It gives every entry for one press, and a copy of the key of the file would have to be left where the other devices of the person can open it.
- For a login whose change of the password was cut, the answer holds the present password, as `채우기` fills it. A row for each of the two would ask the person to choose between passwords that they cannot tell apart on the card.

### `popup/logins-of-a-card.ts` `LoginsOfACard` With more than one login the person picks, and nothing is picked for them

- Reason: a login that is picked beforehand is given by a press that was meant for another one.
- The rows are kept and the one with the focus is not moved when the card is drawn again, because an element that is put in anew loses the focus of the keyboard.
- The pick stands still from the press until the server answered, and once the server took an answer. An answer that may have arrived is sent again as it was, and beside `승인했어요` the picked login is read as the one that was given.

### `src/vault.ts` `SCHEME_OF_A_VALUE` A secret that goes into no request is a key with a scheme of its own

- Reason: its name, its environment, its type and its permissions are those of a key, and the commands have the scheme `variable` for an added value already.
- Rejected: a new kind of entry. Each place that tells a key from a login would need the third kind.
- An entry with this scheme and an address counts as a key that no command can use. The address would say that the value goes to that host alone, and nothing keeps it to that.
- Cost: an extension that does not know the scheme cannot read the entry, and takes no offer while one stands.

### `src/keys-for-an-approval.ts` `keysNamedIn` An approval gives no value

- Reason: a run that asks for an approval takes keys that go into a request. With a value in the answer it would refuse its command after the person had approved.
- Cost: the card and the command say that the vault has no such key, while the list of the popup shows the value.

### `src/keys-for-an-approval.ts` `answerAboutKeys`, `src/logins-for-an-approval.ts` `answerAboutALogin` A vault that cannot give what is asked for sends the reason, and not a refusal

- Reason: a refusal keeps that Mac from asking for 10 minutes, for its commands and its Chrome, and the Mac would not learn why.
- Rejected: to send the reason without a press. Another device of the person may hold the key or the login, when this one has not matched it yet, and the server takes one answer.

### `popup/card-of-an-approval.ts` `answerThatMayHaveArrived` A press without an answer of the server can only be sent again as it was

- Reason: the server may have taken an `승인` whose answer was lost. A `거절` after it would look as if the Mac had got nothing.
- `src/server.ts` `WayWithALimit` ends a request after 10 seconds, so that a card does not wait for longer, and tells an answer 503 from no answer.

### `popup/card-of-an-approval.ts` `takeNoPressForAMoment` The buttons of a card take no press in the first second, and no card takes the focus

- Reason: a card appears where an entry of the list stood a moment before, and a person who types in the search field presses Enter. The list may also come back after the edit screen with the pointer where a card now stands.
- The same holds after the logins of a card changed, because a login that a match brings can move another one under the pointer. When their count changed it holds for every card, because a card that grows or shrinks moves those below it.

### `../crates/vault-key/src/added_keys.rs` A key that a program adds is kept in a file beside the vault, sealed to a key of the Mac that asks no person

The file is `added-keys.json` in the folder of the settings file. Each value is sealed with a one-use P-256 key, HKDF-SHA256 and AES-256-GCM to an enclave key of the kind that the act `make-asking-keys` of the helper makes, and its act `open` opens it. The helper is the one of [Programs of the keys](#programs-of-the-keys).

- Reason: adding an entry to the vault needs the key that opens every entry, and using one needs the vault opened by a person. A program that works for a person has neither at hand.
- Rejected: wrapping the key of the vault for an enclave key that asks no person. Every entry, the logins and the keys of the level `asked` among them, would open for a program of the same user.
- Rejected: a public key in the file of the vault to which an addition is sealed and which the next opening takes in. The key would wait for a person before its first use.
- Rejected: a key in a file of the user. A backup or a copied disk would hold the key beside what it opens.
- Rejected: an item of the keychain that `vault` alone may read. The programs are not signed with a stable identity, so macOS would ask at each new build.
- Cost: a program of the same user can add a key, replace one and use one, and one that takes the handle of the enclave key from the file can ask the enclave to open a value. An added key is on one Mac.

### `../crates/vault-key/src/added_keys.rs` `Fields` The fields of a key are bound to its value

The name, the environment, the scheme, the address, the identifier of the access key and the day of the end are the associated data of the sealing.

- Reason: any program of the user can write the file. A changed address would send the requests of a run, with their bodies, to another host, and a changed end would keep a key alive.

### `../crates/vault-key/src/added_keys.rs` `AddedKeys` What an add does not read stays in the file

A key of the file that is not of the form is no added key, and an add and a removal write it back as it is. A file that as a whole is not of the form stops an add and a removal, with its path. The file is written beside itself and put in its place.

- Reason: nothing is dropped without a word, a file that a later `vault` wrote keeps what this one does not know, and an add that is cut off leaves each earlier key.

### `../crates/vault-key/src/added_keys.rs` `MOST_KEYS`, `Fields::has_ended_at` The file holds 256 keys, and a key may carry the day of its end

After that day in UTC no request is sent on with the key, also for a run that goes on and for a standing address. The key leaves the file 30 days later, at the next add or removal, without a line of the record.

- Reason: a key that was made for one task carries the day of its end, and the address of a database has none. The bound keeps a program that adds under new names from filling the file without anyone seeing it.
- Rejected: an end for every key, a year ahead at the most. The key of a service that nothing changes yet would stop the work of a day on a set day.

### `../crates/vault-key/src/adding.rs` `Adder` An add opens what it sealed before it writes, and leaves its line of the record before the file

- Reason: sealing needs the public half alone, so an add could write a key that this Mac never opens, with a file that came from another Mac or an enclave key that is gone. The program learns it at the add and not at a later run. The line comes first because the other order would let a key change without a line. It stays when the write of the file fails after it.
- Rejected: making a new enclave key when the old one does not open. A failure that passes would then take every added key of the file away.
- Cost: an add needs a screen that is not locked.

### `../crates/vault-key/src/adding.rs` `Adder::add_from` The value of an add comes from a standard input that is no terminal

- Reason: a value that a person typed at a prompt of the shell would be shown as it is typed. A person types a key into the vault with `vault key add --vault`.

### `../crates/vault-key/src/choosing.rs`, `../crates/vault-key/src/added_run.rs` `Runner` A run looks among the added keys first, and an added key asks no person, whatever its environment

- Reason: a program that added a key uses it by its name, whether the vault is open or not. An order that depended on the open vault would give one command two keys at two times of a day. The key takes the place of an item of the keychain, which a program reads with no person.
- Rejected: the key of the vault first while the vault is open.
- Rejected: refusing an add whose name the vault holds. The add would have to open the vault.
- Rejected: a level that asks a person for an added key of `production`. Nothing says who added the key, and the same program could keep the value in the keychain instead.
- Cost: an added key hides a key of the vault with the same name and environment from a run. `vault key list` names the added keys, and `vault key remove` takes one out.

### `../crates/vault-key/src/added_run.rs` `Runner` Added keys are judged before a person is asked

A run that will be refused for an added key, because it ended, does not open or was named in the wrong form, asks no presence and no device for its other keys.

- Reason: a person is not asked for a run that cannot start.

### `../crates/vault-key/src/added_run.rs` `Runner` A run keeps the added key that it started with

A run opens its added keys once, at its start. A run whose names are each an added key serves its requests in its own process, and a replacement, a removal, `vault key lock`, the end of the window of the vault and a lock of the screen do not reach it. A run that also names a key of the vault ends as that key has it.

- Reason: none of them reaches a command that read its value from the keychain.
- Rejected: a run that reads the file at each request. A removal would then stop a run, and so would a locked screen in the middle of a long command.

### `../crates/vault-key/src/added_run.rs` `Runner::run_of_a_value` The scheme `variable` gives the value to the command, in a form of its own

The run with one variable puts the value into that variable of its command and listens at no port. A run that names a key in the form of the other scheme ends with 2.

- Reason: the address of a database, a token of a tool and a value that is piped on are not carried by a request that `vault` could send. A command that expects an address would get a value in the other form, and one that expects a value would get an address of the Mac.
- Rejected: a proxy for each protocol.
- Rejected: writing the value to a file or to the standard input of the command. A variable is what the tools read, and a file would have to be removed again.
- Cost: the value is in the environment of that command and of what it starts. The record names such a run with `added-as-a-value`, or with `allowed-as-a-value` for an allowed key, because these alone give the value of a key to a command.

### `../crates/vault-key/src/added_run.rs` `value_of_an_allowed_key` A run with one variable takes an allowed key, and asks for no approval

When the name is no added key, the run looks once among the permissions of the accounts. It asks no device and no presence, and ends when no account gave the key.

- Reason: a person who allowed the key to this computer said that its commands may hold it. An approval gives a key for a time to the process that holds the keys, which hands out addresses and never a value.
- Reason for an end of its own when a server was away: the run does not go on to ask a person, and a message that the key is not allowed would send a person to the wrong place.
- Rejected: an approval of a value for one run. It would mean something else than each other approval does.
- Cost: a person cannot give such a key for one run alone.

## The app for iPhone

### `../ios/` The app is a device of the account, and the server is asked nothing new

- Reason: a phone has to open the question, find the key and seal the answer. That is what a device does, and each request for it exists. The list of the devices on a computer shows the phone, and ending it there shuts it out.
- Rejected: a phone that only says yes, with the key given by another computer. Nothing would answer while every computer is locked, which is the case that the app is for.

### `../ios/VaultCore/Sources/VaultCore/StepsOfAConnection.swift` The person types the key that the extension takes, and scans no code

- Reason: the extension shows a one-time key of 16 characters already. A QR code needs a change of the extension, a camera and a permission.
- Rejected: a passkey. It is tied to the domain of the server, which an app may use only after its identifier is registered at Apple.
- Cost: an account without a device is not begun on the phone. The extension has the screens on which the person keeps the connection key.

### `../ios/Vault/Phone/KeychainOfTheApp.swift`, `../ios/Vault/Phone/KeysOfTheEnclave.swift` The key of the account asks for the person, and the key for signatures does not

- Reason: a signature alone gives ciphertexts, and what opens them is the key of the account. A key for signatures with a presence would tie each request to the answer of a person, also those every 5 seconds.
- Rejected: `biometryCurrentSet`, which ends the item when a face is added. A person who is away from every computer would be shut out, and whoever knows the passcode can add a face in any case.
- The key for signatures works after the first unlock of the iPhone, so that a press can be finished after the person locked the phone.

### `../ios/Vault/Phone/QuestionOfThePhone.swift` The app asks for the person before it asks the keychain

- Reason: the simulator gives an item that asks for a presence without a question. The question of `evaluatePolicy` is shown there, and its answer goes to the keychain, which checks it again on an iPhone.

### `../ios/Vault/Screens/ScreenOfTheApp.swift` The person is asked once at an opening, and the app locks when it leaves the screen

- Reason: each `승인` follows an answer to the question in the same stay. A question at each card would be answered by habit.
- The app locks at `background` and not at `inactive`, because the question of the iPhone itself makes the scene `inactive`. A cover hides the screen while the scene is not `active`.
- It locks after 5 minutes without a touch too, for a phone whose screen never turns off.

### `../ios/VaultCore/Sources/VaultCore/Connection.swift`, `../ios/VaultCore/Sources/VaultCore/HeldEntries.swift` The app keeps its connection, and reads the entries at each opening

- Reason: an approval needs the server in any case, so that a copy of the entries on the phone would help nothing. What is not kept is not taken from a lost phone or from a backup.
- Cost: one request for each 40 entries at each opening.

### `../ios/VaultCore/Sources/VaultCore/VaultApp.swift` A connection that ended is forgotten whole, and so is a keychain without a connection

- Reason: a phone is ended from a computer because it was lost, and what it holds then belongs to whoever has it. The extension keeps the key of the account in that case.
- iOS leaves the items of the keychain when an app is deleted. Without the file of the connection such an item serves nobody.

### `../ios/VaultCore/Sources/VaultCore/Addition.swift` An answer whose reply was lost during the connection is not remembered

- Reason: the person would need a new code of the mail to go on in any case, and the app would hold a key of the account for a device that it does not know.
- Cost: an app that is closed in those seconds leaves a device in the list that nobody holds, which the person ends there.

### `../ios/VaultCore/Sources/VaultCore/PressUnderWay.swift` A press is finished after the app left the screen, for 10 seconds at most

- Reason: a person presses `승인` and puts the phone away. The press reads the entries before it sends the answer, so that an app that stops at the lock would send nothing.
- After 10 seconds it sends nothing more, because an answer could leave after the person had pressed `거절`.

### `../ios/VaultCore/Sources/VaultCore/WordsOfACard.swift` The card and its words are those of the extension

- Reason: one approval stands on several devices at once.
- What the app alone says stands at the lower edge of the screen, where it moves no card. A card that moves under a finger could take a press that was meant for another one.
- Cost: of a name that the person and a company both use, the app gives the key of the person, and the extension gives none. The app holds no key of a company and cannot learn of the second one.

### `../test-vectors/account.json` The extension and the app open one file of examples

- Reason: two implementations of one format agree until one of them changes, and a test that seals and opens with the same code passes with any format. The file holds an example of each form that the extension made and one that the app made.

### `../ios/VaultCore/` What needs no screen is a package of its own

- Reason: a Swift package runs its tests on a Mac without a simulator, in seconds.
- Both modules are isolated to the main actor, and each work starts in the modifier `task` of the screen that it ends with. No second place is left where a card can change.

### `../ios/Vault.xcodeproj` The app runs on the newest iOS alone

- Reason: not recorded.
- Cost: an iPhone with an earlier iOS cannot install the app before it is updated.

### `../ios/Vault.xcodeproj` `PRODUCT_BUNDLE_IDENTIFIER` The identifier of the app is a placeholder

- Reason: an identifier cannot be changed once an app is registered at Apple. It is decided with the registration.

## Changes of passwords

### `src/match.ts`, `src/words-of-the-shops.ts` The words of the shops come from the server after each match, and a change begins only with the list of the same run

A login or a recipe that holds one of the words is left out on the device. The device keeps the last list, sealed with the DEK, only to decide which edit screens show `비밀번호 자동 변경`. An empty list is an answer; a missing or unreadable one is none. The list goes with the connection, and when the connection gets another server.

- Reason: the words are names of customers, so that they stand in no public place, and the server that knows the company knows them. A match is the moment at which a connected device talks to the server anyway, and a change waits for one.
- Rejected: to begin a change with the kept list when the server does not answer the request for the words. The list may be from before a shop came to it.
- Rejected: to let the server decide for each login whether its password may be changed. The server would learn the names of the logins.
- Rejected: to change passwords without words on a device that never was connected. The program cannot tell a person without customers from one who did not connect yet.
- Cost: a device without a connection changes no password.

## Types of keys

### `src/asked-keys.ts` `isAskedKey`, `../crates/vault-file/src/asked_keys.rs` `UseOfAKey` The type and the choice of a key are two fields of their own, and the choice comes first, then the level, then the type

- Reason for the fields `type` and `confirmation`: each program that was released takes a key with a level that it does not know as no key, and leaves a field that it does not know as it is.
- Reason for the order: the choice is what a person said of this key with its type in sight, and a level was said of this key alone too. A type that is added later does not take the question away.
- Rejected: one field for both. A key can have a type and differ from it, and a person who goes back to `종류대로` keeps the type.
- Cost: a key of `production` that was added before it got a type is still asked for with a type that is not important, until a person chooses `종류대로`.

### `src/asked-keys.ts` `isOfAnEnvironmentThatCounts`, `../crates/vault-file/src/asked_keys.rs` `is_of_production_or_of_no_environment` A type counts for a key of `production` and for one without an environment

- Reason: a type is important when its keys change the servers and the rights that are in use, reach a customer, or open the data of customers. A key for a trial does none of that, and nothing says of a key without an environment that it is for a trial.

### `src/type-and-confirmation.ts` `withTypeAndConfirmation`, `../crates/vault/src/commands/adding_a_key.rs` `중요한 키` writes the level `asked` beside the choice

- Reason: a program from before the types reads the level alone, and then asks for the key as well.
- Rejected: to write the level for an important type too. It would stand before the type, and would hold the key when its type changes.

### `popup/type-of-a-key.ts` `TypeOnTheEditScreen` `종류대로` says what the type gives the key

- Reason: whether the type makes the key a `중요한 키` rests on its environment too, for which the edit screen has no control.

### `src/asked-keys.ts` `ImportanceOfTheTypes`, `../crates/vault-file/src/asked_keys.rs` `Importance` The importance of the types is made where the entries are read, and handed to the rule

- Reason: a setting of a person or of a company takes the place of the table without a change of the rule or of its callers. It is asked for with the entry, because the company of a key stands there. The commands of a computer that is not connected take the table.
- Rejected: a constant that the rule reads by itself.

### `src/request-for-the-settings-of-the-keys.ts` The settings are read for a card with keys, at `승인` and at an opening of the popup on a connected Mac, for 3 seconds at the most

- Reason: the card has to say what the press gives, and the settings change rarely, so that a reading at an alarm would mostly bring nothing. A person who uses touches and codes alone sees no card, and gets a change at the opening of the popup. The kept settings stand in for a server that does not answer, so that a card and a press need not wait the 10 seconds of the other requests.
- At an opening the settings are read before the approvals, so that the Mac gets its copy also when the approvals wait for a server that does not answer, and so that a clock that is off is corrected once for both. The list of the vault stands in the popup already.
- Rejected: an alarm in the background script. The vault is locked most of the time, and without its key nothing can be compared or sealed.
- Cost: while a card with keys stands in an open popup, one more request goes to the server every 5 seconds. A card can appear up to 3 seconds later at an opening on a connected Mac, also one for a login.

### `src/settings-of-the-keys.ts` `afterAReading`, `afterTheConfirmationOf` A stricter setting counts at once, and a looser one after the person confirmed it on the device

- Reason: a web session of somebody else, or a server that was taken over, cannot open keys for longer then. Nobody is harmed by being asked more often. The first reading is compared with the starting settings, because a device that was just connected has followed nothing else.
- The types are compared by themselves, whatever the two periods are. Neither period that the device follows is longer than one that the person confirmed there or the starting one.
- A company that an answer does not name gets the stricter of what the device followed and the starting settings. A server could otherwise loosen a company by leaving it out, and a company that is gone could hold a period of years.
- One fault in an answer leaves the settings of every owner as they are, because a part that is guessed could be looser than what the person set.

### `src/kept-settings-of-the-keys.ts` What a device follows is sealed under the key of the file, beside the connection

- Reason: a device that does not reach the server goes on with it, and a program without the key of the file cannot write it. The identifier of the device in the associated data keeps the settings of an earlier connection from counting after a new one.
- Rejected: the settings in the file of the vault. A confirmation on one device would count on all.
- Cost: a program that takes the copy away while the server does not answer brings back the starting settings, and one that puts an earlier copy back brings back what the person had confirmed on this device.

### `src/contents-of-a-card.ts` `keyOnACard` The card and the answer give one time, in the count and the unit of the setting

- Reason: a person finds on the card what they chose on the web, and gets what the card says. A question without `takesOpensFor` comes from a Mac that holds a key for its own minutes, so that its card and its answer give those.
- A key that the vault changes by itself opens for 7 days at the most, because the replaced key ends at its service seven days after the change.

### `options/card-of-the-changed-settings.ts` `CardOfTheChangedSettings` The options page confirms what it showed, for one owner at a press

- Reason: the popup closes when the window of a passkey takes its focus. A person who loosened the own keys can leave a company as it is, whose settings somebody else changed.
- What waits is compared with what the page showed at the press. A server could otherwise put 10 years in the place of the 30 days that the person read. A page that is drawn again keeps the lines of an owner until a press for the same reason.
- The master password takes the place of a passkey that was not given or opens nothing. The device cannot know whether a passkey of the file is on it, and the password opens the whole vault, so that it proves no less.

### `../test-vectors/asked-keys.json` The extension and the crates decide by one file of cases

- Reason: two pieces of code that say the same thing agree until one of them changes, and a test in one language does not see it.
- Rejected: code of both languages that is generated from one file. The rule is four lines, and each program would get a step of its build for it.

## Changes of keys

### `src/key-changes.ts` A device whose vault is open changes the keys, at an alarm of its own

- Reason: the server holds no key that opens an entry, and a change on the server would take that from the account. The device that writes a password today writes a key in the same way.
- Reason for the alarm: a change of a key needs no tab and no window and takes seconds, while a change of a password may take 15 minutes. On one alarm the keys would wait for the passwords.
- Rejected: a change by the process that holds the keys of the commands. It does not run on Windows, reads the file and never writes it.
- Cost: while no connected device has its vault open, no key is changed and no replaced key ended.

### `src/choice-of-a-key-change.ts` A key is changed only when the person chose a period for it

- Reason: the vault cannot see whether a program outside it holds a copy of the key. Such a program would be refused seven days after the change.
- Rejected: to change each key that an issuer serves. The person would learn from a service that stopped which key was also in use elsewhere.

### `src/keys-at-the-issuer.ts` The new key is made beside the old one, and the old one ends seven days later

- Reason: a process holds a value for 24 hours at most, but a device reads the new value only after a match, and a match needs an open vault.
- Rejected: 24 hours. It covers the process and not the device.
- Rejected: to end the old key at once. Each open key would be refused.
- Cost: a copied value works for up to seven days more.

### `src/change-of-a-key.ts` What is about to be done is in the account before the issuer is asked

The name of the new key is written and matched before the issuer is asked to make it, and its value before it is tried. The name is random and holds nothing of the entry, because everybody who sees the list of the issuer reads it.

- Reason: the issuer gives the value once. When the answer is lost, the key stays valid at the issuer and nobody holds it, and its name leads back to it.
- Rejected: to store the value only after the change ended. A cut change leaves a key at the issuer that nobody knows.
- Cost: when the browser ends between the making of a key and the write of its value, nobody holds the value until a device ends the key 15 minutes later or at the next opening.

### `src/keys-at-the-issuer.ts` `keysAtTheIssuer` One list holds the keys that the vault answers for, and a match joins the two lists

The present key is the item whose value is that of the entry. The list is in none of the three parts of an entry.

- Reason: a value that a person types makes the earlier item a replaced one by itself. A field with the identifier of the present key would then name a key that is no longer the present one.
- Reason for the joining: one device ends a replaced key while another one changes the value. With the list in the part of the password both would have changed that part, and the entry would stand twice.
- Rejected: `passwordKept`. A person can see the passwords in it, and they are forgotten after 30 days.

### `src/end-of-a-key.ts` An end counts when the issuer refuses the value

- Reason: the answer to an end says what the issuer means to do. A service may take some time for it, and an identifier of another account is answered as one that is not there.
- Cost: a key that was made by hand, whose identifier the issuer does not tell, cannot be ended by the vault. The list says so.

### `src/change-of-a-key.ts` A person has the last word on a running change

A change is called off when the person turned it off, gave the key another value or made it a key of a shop after the change began. It then ends the key that it made and counts no failure.

- Reason: a value that somebody just typed would otherwise be replaced within minutes and ended seven days later.

### `src/fields-of-a-key-change.ts` `withAFailureOfAKey` A failure is tried again each day and stops nothing

- Reason: three failures stop the change of a password so that a site does not lock the account. An issuer has nothing to lock, and an attempt that fails leaves the present key as it is.

### `src/vault.ts` `isMaker`, `../crates/vault/src/commands/adding_a_key.rs` The key that makes other keys is a key with the level `maker`

- Reason: each program that was released takes a key with a level that it does not know as no key and hands it out to nobody, and the extension hides its value. An entry with a new `kind` would be a login for an earlier extension, which would show and fill it.
- Reason for sending it to no paired device: an earlier version there leaves the level out and would make an open key of it.
- Rejected: a field in the entry of each key that names its maker. The vault finds the maker by the place, the host and the account.
- Cost: the vault does not change the maker. One that makes its own successor would be ended by an error in one step, and no key could be changed any more.

### `src/questions-to-an-issuer.ts` The issuer says which maker fits

- Reason: a person can hold makers for two accounts of one service. A key of the wrong account would replace one that works, and each request would reach other things.
- Cost: what the new key may do beside its account is not compared. The module of a real service says how it gives the new key the reach of the present one.

### `src/issuers.ts` An issuer is a module of the build

- Reason: services differ in code and not in data: in how a key is asked for, how its account is told, and how a list is gone through. No entry and no server can add an address to which a maker is sent.
- Rejected: a file of data for each service, as a recipe of a site is. The steps of a recipe are of a fixed set, and those of a service are not.

## Uses of keys

### `src/uses-of-a-key.ts` `uses`, `keysSeen` The record of the uses stands in the entry of the key

- Reason: the lines are encrypted with the entry and matched with the account, so each device shows the same record, the members of a company see that of a key of the company, and the server learns nothing of it and needs no change.
- Rejected: a store of its own on each device. A second computer would show another record.
- Rejected: a table of its own at the server. It would need a new kind of ciphertext and a migration for a few lines a day.
- Cost: a key that is used all day is written once an hour, and each write is a new version of the entry at the account. An extension of an earlier version counts the two fields to the other fields of the entry, so an entry whose note it changed while a newer device added to the record stays twice until each device has the new version.

### `src/uses-of-a-key.ts` `afterAReading` One line stands for the uses of one key from one address on one day

- Reason: a server that uses a key all day would fill the record with a line an hour, and what a person asks is on which days and from where.
- Rejected: a line for each reading.
- Rejected: a count of uses. The service tells the last use alone, so a count would be one of readings.
- A line leaves 90 days after its last use, and the oldest leave above 100, while the newest line of each key stays. 90 days hold the time in which a key before is watched twice over, and 100 lines keep an entry far below the greatest size of its ciphertext.

### `src/uses-each-hour.ts` `UsesEachHour` A device whose vault is open reads once an hour, and at an opening after that hour

- Reason: the service tells one use, so a shorter time between two readings loses fewer addresses and a longer one writes the entry less often. An hour tells the hour in which a key was used.
- Rejected: once a day. A second address on one day would be lost in most cases.
- A vault that is opened for some minutes a day would miss each hour, so a reading that fell into a time with a locked vault is made at the opening.
- The service worker begins no reading when it starts. Where an alarm is lost, at an update of the extension or a restart of the browser, the key of the file is gone too, and the opening that follows makes the alarm again.
- Cost: a use between two readings that was not the last one is not in the record, and neither is one while the vault of every device was closed, but for the last.

### `src/reading-of-uses.ts` `readTheUsesOn` The lists are read before the value is asked about

A list names a key by its number and never by its value. The entry learns its number by one question with the value, and the digest of the value says afterwards which key it is.

- Reason: the question is a use of the key. Asked first, it would hide the use before it, and a key that nobody used for a year would look used today.
- Rejected: to let a person choose the key by its name. A wrong choice would show the uses of another key.
- The digest and the time are written into the entry before the question is sent, so a question whose answer is lost, or that a lock cuts off, is still known as one of the vault and becomes no line.
- A value that no list holds is asked about once a day. Asked each hour, its last use would always be that of the vault.
- A connected device matches before it asks, so that a second device takes over what the first one learned and does not ask again.
- Cost: a use within ten minutes of the question is taken for the question, because the clock of the device and that of the service can differ.

### `src/requests-to-an-issuer.ts` `wayThatSendsWhile` A reading asks before each request whether the vault is still open

- Reason: a reading of many keys goes on while the vault can lock, and a request that comes after the lock would send a value from a locked vault.
- The reading takes the way from the module that asks an issuer and wraps none by itself, so the call of `fetch` to a service stands in one module, which `test/account-alone.test.ts` names.

### `src/services-of-uses.ts` `makersOfTheUsesOf` A maker reads the lists

- Reason: a key that is held to a project does not see its list, and a reading with the key itself would be its last use. A maker is given to no command and is sent to no paired device.
- Rejected: a third level of a key that reads alone. Neon has no such key, so the level would promise what the key does not keep.
- Cost: the maker is a personal key and reaches everything that its person can at the service, and whoever opens the vault has it. The uses of the maker itself are not shown, because the extension uses it each hour.

### `src/uses-at-neon.ts` The extension asks with `GET` alone and changes nothing at the service

- Reason: a key that the extension ended while a server still used it would stop that server. A person deletes a key at the service after the record showed it unused.
- What the service tells is shown as text, and an address is made of names of lowercase letters, digits and hyphens alone, so a name with markup and an organization that leads to another address reach nothing.

### `src/marks-of-uses.ts` `marksOfUses` Nobody is asked to delete a key without a reading that shows it unused

The 35 days are counted to the last reading that told a last use of that key, and not to the present time. A reading that is two days old asks for nothing any more.

- Reason: a vault that was closed for 35 days, a maker that was deleted and a service that is away all look like a key that nobody uses. A person who follows the sentence would stop a server.
- 35 days cover a job that runs once a month.
- The time of a reading is written once a day, so two days pass only when no reading of a day succeeded, and the key can be in use again since.

### `src/marks-of-uses.ts` `timeAReadingTells`, `popup/uses.ts` A record that stopped says from when its content is

- Reason: a maker that was ended at the service leaves a record that looks like a key that nobody uses.
- Rejected: a mark on the row and a number on the icon. A vault that was closed for a week would carry it at each opening, until the first reading.

### `src/marks-of-uses.ts` `timeTheKeyWasMade` A key of every service is marked 90 days after it was made

- Reason: one length for each service needs no setting, and Google asks for a change at least each 90 days for the keys of its service accounts. A key of Neon that is older than its entry is told by its true age, from the time at which the service made it.
- Rejected: a period that a person sets for each key. Nobody asked for one, and the mark can be left.

### `src/marks-seen.ts`, `src/number-on-the-icon.ts` `showHowManyKeysGotAMark` The icon counts the marks that came since the list was last shown

- Reason: a key that a person cannot change today would hold the number for good, and it would tell nothing any more. Received entries are counted in the same way. The marks stay on the rows.
- The number of the approvals stands before that of the received entries, and that before the one of the keys: an approval ends after minutes, and a mark waits for days.
- What was seen is kept as digests of the identifier of an entry and its mark, outside the file, because the number stays while the vault is locked.

### `popup/uses.ts` `UsesInThePopup` A key is named by its entry and by its name at the service, and no part of its value is shown

- Reason: the extension shows no value of a key anywhere, and a part of a value helps whoever sees the screen and not the person, who tells a key by its name.
- The entry keeps the digest of a value and not the value before. The values are random and long, so a digest does not lead back to one, and it stands in the same ciphertext as the value.

### `popup/popup.ts` `focusTheEditScreen`, `openTheRecordOf` The edit screen of a key with uses and the record open at their top

- Reason: the uses stand above the fields of the form. The field that takes the focus is below the height of the popup then, and the browser would scroll to it and hide what the person opened the screen for.

## Autofill

### `src/site.ts` `fillability` An entry is filled only when the address of the entry and the address of the page give `ok`

- Reason: a password is not filled into a phishing site. The test 'fillability: 비슷하게 생긴 피싱 도메인은 mismatch' of `test/site.test.ts` holds such cases.

### `src/site.ts` `pageSupport` An `http` page that is not on localhost is `insecure`, and nothing is filled into it

- Reason: the risk of sending in plaintext. The test 'pageSupport: localhost 가 아닌 http 페이지는 insecure' of `test/site.test.ts` holds the behavior.

## Devices and sharing

### `src/devices.ts` The list of paired devices and the identity key of this device are sealed with the DEK in `chrome.storage.local`

The AAD of the seal holds the vault id (`aad`).

- Reason: while the vault is locked, the identity key cannot be used, so no one can pretend to be this device without the master password; this is the same protection as the values of the vault. A process with the same user rights that changes storage to swap the public key of a paired device for its own breaks the seal, and the whole list is treated as absent, so the person connects again instead of sending to a wrong device. When the vault is replaced by another one, such as a restored backup, the record does not open and the list starts anew. Tests of `test/devices.test.ts` hold these: '봉인된 기록을 고치면(바꿔치기) 전체가 없는 것으로 취급된다', and the assertions '다른 DEK 로는 열리지 않는다' and '다른 금고의 것은 쓰지 않는다'.

### `src/devices.ts` The list of devices is kept outside the vault file

- Reason: the vault data is one array of entries and must stay compatible byte for byte with the program `vault`, so state that only the extension has, such as the list of devices, stays outside the file format. When the browser profile is deleted, the devices are connected again.

### `src/share.ts` The host carries the network, and `src/share.ts` does the handshake, the identity check and the encryption

The host does discovery, TCP and frames (`../crates/vault/src/host/sending.rs`, `../crates/vault/src/host/sending/`). The flow between devices, such as when to receive, whom to trust and where to store, is in `src/share-agent.ts`.

- Reason: only public keys, hashes, signatures and ciphertexts pass through the host and the network, so the host has no way to see plaintext.

### `src/share.ts` `initiate`, `respond` The handshake commits to the initiator's key before the responder sends its own

The initiator, which is the side that connects and sends, sends `commit = SHA-256(pubI)`; the responder sends `pubR`; the initiator sends `pubI`, which the responder compares with the commit. Both sides compute `K = ECDH(P-256)`, `transcript = SHA-256(commit ‖ pubR ‖ pubI)`, a six-digit `sas` from `HKDF(K, salt=transcript, …/sas)` and the AES-256-GCM key from `HKDF(K, salt=transcript, …/key)` (`derive`).

- Reason: a man in the middle holds a different K with each side, so the two codes differ, and the commit keeps him from choosing his key after he saw the other's to make the codes match (a chance of 10^-6). The test '중간자: 양쪽과 따로 핸드셰이크하면 두 코드가 다르고, 한쪽의 인사를 다른 세션으로 옮기면 서명이 맞지 않는다' of `test/share.test.ts` holds the different codes.

### `src/share.ts` `signHello`, `recvHello` Each side signs the transcript with its long-lived identity key, and paired devices need no code

Each device has a long-lived identity key (ECDSA P-256). In the hello, each side sends its public key and its name with a signature over the transcript, sealed with the session key. `recvHello` returns a `PeerHello` only after the signature is verified: the peer surely holds the private key of that public key, and whether to trust that public key is decided by the caller (`known` in `src/share-agent.ts`).

- Reason: the signature covers the transcript, so a hello cannot be moved into another session; a man in the middle who makes a separate handshake with each side gets a different transcript, and the signature does not match. Paired devices need no code because their identity keys were exchanged on the day the code was matched once. The test of the man in the middle in `test/share.test.ts`, named in the entry on the handshake, also holds that a hello moved into the receiver's session is refused.

### `src/share.ts` `fingerprint`, `Identity.id`, `src/devices.ts` `PairedDevice.id` A device is known by the fingerprint of its identity public key

`fingerprint` writes the first 10 bytes of the SHA-256 of the SPKI as 20 hex letters; the test '지문은 공개키 SHA-256 의 앞 10바이트를 16진수 20글자로 쓴 것이다' of `test/share.test.ts` holds the form. `Identity.id` is the name tag by which other devices recognize this device, and `PairedDevice.id` holds the fingerprint of the peer.

- Reason: no person compares a fingerprint; devices match it among themselves. `PairedDevice.id` keeps its name because the field is stored and cannot be renamed.

### `src/share.ts` `confirmPairing`, `awaitPairing` Pairing stores the identities only after the person on the initiator's side typed the code and the person on the responder's side allowed it

The person on the initiator's side types the `sas` shown on the responder's screen. Only when it is equal does the initiator send `pair(ok)`, and the responder answers `pair(ok)` when its person allows the request. Only then do both sides store each other's identity.

- Reason: not recorded.
- Cost: only the initiator enforces the comparison of the codes, so the person on the responder's side must allow only when the other side typed the right code. The options page says so: "그 사람이 위 코드를 맞게 넣었을 때만 허용하세요."

### `src/share.ts` `sendEntry`, `receiveNext`, `src/share-agent.ts` `receiveEntries` The receiver saves each entry into the vault at once

Each `entry` frame is answered with `ack` or `reject`, and `done` ends the sending.

- Reason: a paired device sent it.

### `src/share-agent.ts`, `src/share-client.ts` Sharing runs in the service worker, and the extension pages only send commands and draw the state

`src/share-agent.ts` runs in the service worker and carries a send to its end. It holds the state of pairing on the responding side (`RespondingPairing`: the code shown, the wait for the person to allow) and on the requesting side (`RequestingPairing`: the wait for the code to be typed), and publishes it as `share` in `chrome.storage.session`; the options page subscribes to it (`onShareState`) and draws it. `ShareState.lastReceived` holds the last entry received, for the guidance on a screen.

- Reason: not recorded.

### `src/background.ts`, `src/share-agent.ts` `ensureListening` The extension receives while the vault is unlocked, and an alarm of one minute starts receiving again

While the vault is unlocked, one host port stays open (`share-listen`) and the incoming connections are handled in turn. `ensureListening` is called each time the service worker starts, when the vault is unlocked, and on each `SHARE_ALARM` of one minute; it does nothing when receiving already goes on. When the vault is locked, receiving stops.

- Reason: the alarm keeps receiving from staying cut after the worker started again. Receiving stops at locking because while locked neither the identity key nor the vault can be used.

### `src/share-agent.ts` `ensureListening` Starting to receive is tried up to five times, 300 ms apart

- Reason: just after receiving stopped, such as after a change of the name or just after unlocking, the earlier host may still hold the discovery port.

### `src/share-agent.ts` `handleInbound`, `throwawayIdentity` A connection that arrives after the vault was locked gets the hello and the answer `busy`, and nothing else

`handleInbound` answers with a throwaway identity that is not stored.

- Reason: the vault was locked in between, and while it is locked the identity key cannot be used.

### `src/share-agent.ts` `listDevices`, `DeviceSummary` The list of devices for the screens leaves out the public keys

- Reason: the screens do not need them.

### `src/share-agent.ts` `restartListening` Changing the name of this PC restarts receiving

- Reason: the restart changes the name in the answers to discovery.

## Updates

### `src/update.ts` `checkForUpdate` The extension reloads itself when the installed version differs, and it compares only at moments of use

The loaded version comes from `chrome.runtime.getManifest()` and the installed version from reading `manifest.json` in the folder; when they differ, `checkForUpdate` calls `chrome.runtime.reload()`. It compares when the icon script of a page with a login field asks the status (`inline-status`, throttled to 10 seconds) and when the toolbar popup opens (`init` sends `update-check`, and the reload closes the popup too). Only an extension page may send `update-check` (`fromExtensionPage` in `src/background.ts`); the `sender.url` of a content script is the address of its page. When the app was installed while the browser was closed, the next start reads the new files as they are. The tests of `test/update.test.ts` hold the reload and the throttle, and `test/e2e/update.ts` waits `UPDATE_CHECK_INTERVAL_MS` before it opens a login page again.

- Reason: the extension does not keep checking on a timer. Opening a login page is also a moment of use, and the check is spaced 10 seconds apart so that not every page checks.
- It does not reload while a tab asks another device for a login, because the reload would end the asking.

### `src/background.ts` `injectIntoOpenTabs` Just after an install or a reload, the icon script is put into the tabs that are already open

- Reason: the tabs need not be reloaded.

### `src/app-update.ts` The host checks, downloads, verifies the signature of and installs the app

The app is the vault binary and this extension (`../crates/vault-update/`, `../crates/vault/src/host/update.rs`). The extension shows the status and, when a person presses the button, asks for the install. After the install, the extension sees the new version in the folder the next time it is used and reloads itself (`src/update.ts`).

- Reason: not recorded.

### `src/app-update.ts`, `src/background.ts` Requests for the app update go through the service worker

`fetchStatus`, `apply` and `handleAppUpdateMessage` run in the service worker and call the host; `requestStatus`, `requestApply` and `lastApply` run in the popup and the options page and call the service worker. The service worker carries an install to its end and leaves the result in `chrome.storage.session` (`APPLY_KEY`).

- Reason: pressing install brings the administrator's confirmation (the password window of macOS, UAC on Windows) to the front, and the popup closes. When the page that sent a request closes, Chrome ends the host that the page started. The host on Windows waits until the person answers UAC, so ending it would cancel the request for confirmation too. The service worker stays alive when the popup closes.

### `popup/popup.ts` `renderUpdateBar` The popup first shows the result of an install pressed just before

The result is shown when it is younger than `millisecondsAnApplyIsShown` (`appliedJustNow`).

- Reason: the administrator's window made the popup close, and the popup was opened again.

### `popup/popup.ts` `renderUpdateBar` The popup asks the status of the app update each time it opens, without making the drawing wait

- Reason: the host keeps the status in a cache of 6 hours, so the answer usually comes at once.

### `src/app-update.ts` `bannerText` The bar at the top of the popup shows only when a new version is there

When the status could not be checked, or the build is a development build, the popup shows nothing; the options page shows it. The test '팝업 띠: 서명된 새 버전이 있을 때만 보인다' of `test/app-update.test.ts` holds the behavior.

- Reason: such a status would clutter the popup.

## Releases

### `../.github/workflows/release.yml` The programs are released from the public repository, by hand and from `main`

The program that is built there reads its updates from the releases of the same repository, without a token. The release is a draft until its files were downloaded again and proven.

- Reason: the releases of a public repository are read without a token, so that no build holds one. The draft is there because an installed vault asks for the latest release at any moment.
- Rejected: a release of each push to `main`. Each installed vault offers each release to its person, with the question for an administrator.
- Cost: GitHub limits the requests without a token for one address of the internet, which the people of an office share. A check is kept for six hours, and over the limit it fails with the time at which the limit ends.

### `../.github/workflows/release.yml` `sign` The key that signs is in the environment `release`, and one step of one job reads it

The jobs that build run the code of the commit and its dependencies and hold no secret. The job that signs gets the finished files. The job that publishes may write releases and holds no key. The environment is limited to `main`, and each action of the workflow is one of GitHub itself, at one commit.

- Reason: everyone can propose a change to a public repository, and whoever holds the key makes updates that each installed vault takes. An action of somebody else, or a tag that moves, could bring other code into the job that signs.
- Rejected: a new key. `1.0.45` trusts the one of `../crates/vault-update/src/keys.rs` alone.

### `../crates/vault-update/src/reading.rs` A token of a folder is not sent to GitHub

A token of the form `<identifier>:<secret>` is one of a folder.

- Reason: a person who typed one for the folder of the updates keeps it in the configuration file when the source becomes a repository of GitHub. It would be sent there, and would be refused.

## Options page

### `options/options.ts` `commitSlots` Changing a key slot writes only that slot onto the latest vault

`commitSlots` writes the password slot or the recovery slot onto the vault that it reads again, and keeps the rest of it.

- Reason: entries added in the popup while the recovery key is shown are not lost. The DEK stays the same, so it keeps matching the other slot and the data.

### `options/options.ts` `saveRecoveryKeyToFolder` The recovery key file and a README.md are written into a folder that the person chooses

The README.md tells AI agents to stay out of the folder.

- Reason: the CLI writes them the same way.

### `options/options.ts` The options page reads the vault file again each time its tab gets focus

It does not while a recovery key waits to be confirmed (`pending`).

- Reason: the CLI can change the vault file too.

## Interface and scripts

### `src/ui.ts` `busy` A button disables itself and shows a working label while its task runs

- Reason: it prevents a second click on devices where PBKDF2 is slow.

### `scripts/make-icons.ts` The lock icons are drawn as PNG files without dependencies

The script uses `node:fs` and `node:zlib` only.

- Reason: not recorded.

## Tests

### `test/inline.test.ts` The test runs `content/choose.ts` as a global script in a vm context

It strips the types of the file without a build, runs it in a vm context and calls the global that it creates.

- Reason: that is the way Chrome runs a content script.

### `test/xlang.ts` The script takes secrets as arguments

- Reason: it is for tests only; a real tool does not take secrets as arguments.

### `test/e2e/installed-host.ts` The check of the installed host goes through the options page

When the options page opens, it asks the host to read the vault file and shows the result in `data-state` of `#status`: `disconnected` when the host could not be started, and `none` when it started and there is no vault.

- Reason: calling the chrome API by `evaluate` in the service worker gives 'chrome is not defined' in Chrome 156.

### `test/e2e/run.ts` The folder picker is replaced with a fake folder

Only `showDirectoryPicker` is replaced, and the script checks what was actually written into the fake folder.

- Reason: the folder picker of macOS cannot be operated in headless Chrome.

### `test/e2e/share.ts` The receiver B is unlocked first

The receiving host holds UDP 47133, so that port must be free.

- Reason: both Chrome go into the receiving state and one of them cannot take the port. B, unlocked first, holds it; A cannot receive but can still send.

### `test/e2e/share.ts` `fireTheAlarmOfListeningNow` The script fires a one-shot alarm of the name `share-listen` at once

It first checks that the periodic alarm of one minute is set, then fires the one-shot alarm, as `test/e2e/run.ts` does for auto-lock, to see that `onAlarm` and `ensureListening` start receiving again after the host died.

- Reason: in use, the periodic alarm restarts receiving after the host died, the same path as a service worker that stopped and started again.
