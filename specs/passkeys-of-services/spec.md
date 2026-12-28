# passkeys-of-services

## Purpose

States how the vault keeps the passkeys with which a person signs in at services: which calls of a page the extension answers, what it asks the person, what it writes into an entry, which bytes it gives to the page, what a page can and cannot do to it, and how the popup, the programs and the copies of an entry treat an entry with a passkey.

A service is a website at which a person signs in. A passkey in this spec is one of a service, which an entry of the file holds in its field `passkey`. The passkey that opens the vault itself is that of the spec `passkey-of-a-vault`, and a passkey in the slots of the file is never one of this spec. The page of the account, the storages of the extension and a match are those of the specs `account-of-a-device` and `entries-of-an-account`, and a company, its members and the entries of a company those of the spec `entries-of-a-company`.

A page is a document that Chrome loads from an address of `https` or of `http://localhost`, and its host is the host of that address without the port. A call is a call of `navigator.credentials.create`, a creation, or of `navigator.credentials.get`, a sign-in, by a script of a page. The RP ID of a call is `publicKey.rp.id` of a creation and `publicKey.rpId` of a sign-in, or the host of the page where that member is absent. A call goes to the browser when the function that the page had before the extension is called with the arguments of the page, and the page gets what that function gives.

A public suffix is a domain under which owners who have nothing to do with each other hold names of their own, such as `co.kr` and `github.io`, as the Public Suffix List says it. The list is the file of `https://publicsuffix.org/list/`, with both of its parts, that of ICANN and that of private owners.

The question is the frame of the extension that stands over the page while the extension waits for the person. A press is a press on a button of the question, with the pointer or a key. An entry holds a passkey for an RP ID when it is no key and its field `passkey` has the form that this spec gives and that RP ID.

The sections that this spec names are those of Web Authentication Level 3, the W3C Recommendation of 25 August 2026. A service accepts a registration or an assertion when it went through the steps of section 7.1 or 7.2 with user verification as required. In the scenarios the page is a page at `http://localhost`, the RP ID is `localhost`, the vault is open and holds no passkey, and the user name of the account is `alice@example.com`, unless a scenario says otherwise.

## Requirements

### Requirement: The extension can answer a call for a public key credential of a page and of a frame of its origin

The extension SHALL put its script into the world of each page at its start, before a script of the page runs. It can answer a call that has `publicKey` and asks for no other kind of credential, whose `mediation` is absent, `optional` or `required`, whose `uiMode` is not `immediate`, and whose document is the top document of its tab or has the origin of each document above it. Each other call SHALL go to the browser, and no question SHALL be shown for it.

#### Scenario: The top document and a frame of its origin

- **WHEN** the first script of a page, and the first script of a frame of the same origin in it, each make a creation
- **THEN** each time the question is shown

#### Scenario: The values of `mediation` that the extension answers

- **WHEN** the vault holds a passkey for the RP ID, and a page makes a creation and a sign-in without `mediation`, with `optional` and with `required`
- **THEN** each of the six times the question is shown

#### Scenario: Calls that the extension leaves

- **WHEN** the vault holds a passkey for the RP ID, and a page makes a sign-in with `mediation` `conditional`, one with `silent`, one with `uiMode` `immediate`, one with `password` beside `publicKey`, one with `password` alone, and a creation with `mediation` `conditional`
- **THEN** each time no question is shown, and the function that the page had before got the arguments of the call

#### Scenario: Frames of another origin

- **WHEN** a frame of another origin whose `allow` names `publickey-credentials-get` and `publickey-credentials-create` makes a creation and a sign-in, and a frame of the origin of the top document inside a frame of another origin does so
- **THEN** each time no question is shown, and the call goes to the browser

#### Scenario: An address that the extension does not read

- **WHEN** a page at `http://127.0.0.1` makes a creation
- **THEN** no question is shown, and the page gets the `SecurityError` of the browser

### Requirement: A call that goes to the browser is as if the extension were not there

The page SHALL get the value or the error of the browser for a call that goes to the browser, and no other. The extension SHALL change no other member of `navigator.credentials` than `create` and `get`.

#### Scenario: A value and an error of the browser

- **WHEN** the vault holds no passkey for the RP ID, a page makes a sign-in in a browser whose authenticator holds a credential for it, and a second one in a browser whose authenticator refuses the person
- **THEN** the page gets the object that the browser made for the first, and the error object of the browser for the second

#### Scenario: The other members

- **WHEN** a page reads the functions of `navigator.credentials` but `create` and `get`
- **THEN** each is the function of the browser

### Requirement: A page learns that this computer can keep a passkey

In a document whose calls without an RP ID the extension can answer, `PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()` SHALL give `true`, whether the vault is open, locked or not made yet. Where the browser has `PublicKeyCredential.getClientCapabilities()`, it SHALL give there what the browser gives, with `userVerifyingPlatformAuthenticator` and `passkeyPlatformAuthenticator` as `true`. Each other static member of `PublicKeyCredential`, `isConditionalMediationAvailable()` among them, SHALL be that of the browser. In every other document, and when the script in the page finds no background script of the extension, each of them SHALL give what the browser gives.

#### Scenario: A computer without an authenticator

- **WHEN** a page asks `isUserVerifyingPlatformAuthenticatorAvailable()` in a browser without an authenticator while the vault is open, while it is locked and before one was made
- **THEN** each time it gets `true`

#### Scenario: The capabilities

- **WHEN** a page asks `getClientCapabilities()` in a browser without an authenticator, with and without the extension
- **THEN** with the extension `userVerifyingPlatformAuthenticator` and `passkeyPlatformAuthenticator` are `true`, each other key has the value that it has without the extension, and the keys are in ascending order

#### Scenario: The list in a field of a form

- **WHEN** a page asks `isConditionalMediationAvailable()` with and without the extension
- **THEN** the two answers are the same, and with the extension each static function of `PublicKeyCredential` but the two of this requirement is the function of the browser

#### Scenario: Documents that the extension does not answer

- **WHEN** in a browser without an authenticator a frame of another origin asks the two functions, the pages at `https://10.0.0.1`, `https://intranet` and `https://github.io` do so, and a page does so after the extension was turned off
- **THEN** each time they give what the browser gives

### Requirement: The RP ID of an answered call is the host of the page or a suffix of it

The extension SHALL answer a call only when its RP ID is the host of the page or a suffix of it that a dot precedes, and holds a dot unless it is `localhost`. The host SHALL be no IP address. A call with another RP ID SHALL go to the browser.

#### Scenario: RP IDs that fit

- **WHEN** a page at `https://login.example.com:8443` makes a call without an RP ID, one with `login.example.com` and one with `example.com`, and a page at `http://localhost:3000` one with `localhost`
- **THEN** the extension can answer each, the first with the RP ID `login.example.com`

#### Scenario: RP IDs that do not fit

- **WHEN** a page at `https://login.example.com` makes a call with each of `com`, `ample.com`, `other.com`, `www.login.example.com`, `Example.com`, `.example.com`, `example.com.` and an empty text, a page at `https://10.0.0.1` one with `10.0.0.1` and one with `0.0.1`, and a page at `https://intranet` one without an RP ID
- **THEN** each goes to the browser, and no question is shown

#### Scenario: The error of the browser

- **WHEN** a page at `http://localhost` makes a creation and a sign-in with the RP ID `example.com`
- **THEN** each time the page gets the `SecurityError` of the browser

### Requirement: The RP ID of an answered call is no public suffix

The extension SHALL answer a creation and a sign-in only when the RP ID is `localhost` or is no public suffix by the list of its build. A rule `*.<domain>` SHALL make that domain and each name directly below it a public suffix, whether or not the list holds a rule for the domain itself, a rule `!<name>` SHALL take that name out again, and a rule in letters beyond ASCII SHALL hold for the name in the form `xn--`. A call whose RP ID is a public suffix SHALL go to the browser, also when it is the host of the page.

#### Scenario: Suffixes of one label and of two

- **WHEN** a page at `https://shop.example.com` makes a call with `com` and with `example.com`, one at `https://shop.example.co.kr` with `co.kr` and with `example.co.kr`, and one at `https://shop.github.io` with `github.io` and with `shop.github.io`
- **THEN** the first call of each goes to the browser without a question, and the extension can answer the second

#### Scenario: A rule with a wildcard

- **WHEN** the list holds `*.ck`, and a page at `https://shop.example.ck` makes a call with `example.ck` and one with `shop.example.ck`
- **THEN** the first goes to the browser without a question, and the extension can answer the second

#### Scenario: The domain of a wildcard

- **WHEN** the list holds `*.kawasaki.jp` and `!city.kawasaki.jp` and no rule `kawasaki.jp`, and a page at `https://city.kawasaki.jp` makes a call with `kawasaki.jp` and one without an RP ID, and one at `https://shop.example.kawasaki.jp` a call with `kawasaki.jp`
- **THEN** both calls with `kawasaki.jp` go to the browser without a question, and the extension can answer the one without an RP ID

#### Scenario: A rule that is an exception

- **WHEN** the list holds `*.ck` and `!www.ck`, and a page at `https://www.ck` and one at `https://login.www.ck` each make a call with `www.ck`
- **THEN** the extension can answer both

#### Scenario: A rule in other letters

- **WHEN** the list holds `公司.cn`, and a page at `https://shop.xn--55qx5d.cn` makes a call with `xn--55qx5d.cn` and one without an RP ID
- **THEN** the first goes to the browser without a question, and the extension can answer the second

#### Scenario: A page whose host is a public suffix

- **WHEN** a page at `https://github.io` makes a creation and a sign-in without an RP ID
- **THEN** each goes to the browser without a question

### Requirement: A passkey whose service became a public suffix stays and is not used

When the list of a later build makes the RP ID of a passkey of the vault a public suffix, the entry SHALL keep the passkey, and a sign-in for that RP ID SHALL go to the browser.

#### Scenario: A list that grew

- **WHEN** the vault keeps a passkey for `example.com`, the extension is built again with a list that names `example.com`, and a page at `https://login.example.com` makes a sign-in with `example.com`
- **THEN** no question is shown and the call goes to the browser, the entry holds the passkey as before, and the popup shows it at the entry

### Requirement: The build takes the public suffixes from a file of the repository

The repository SHALL hold the Public Suffix List as `extension/public_suffix_list.dat`, which begins with the notice of its licence. The build SHALL read it and copy it into `dist`, and SHALL ask no server for it. The build SHALL fail and name the file when it is missing, when it does not begin with that notice, and when one of its two parts holds no rule. The extension SHALL take its rules from the file of its build alone.

#### Scenario: A build with the list

- **WHEN** the extension is built without a network
- **THEN** the build ends with 0, and `dist/public_suffix_list.dat` has the bytes of the file of the repository and begins with the notice of the Mozilla Public License 2.0

#### Scenario: A list that is no list

- **WHEN** the extension is built without the file, with an empty one, with one without the notice, with one whose part of ICANN holds no rule, and with one whose part of private owners holds none
- **THEN** each build fails and names `public_suffix_list.dat`

#### Scenario: The rules of a build

- **WHEN** the extension is built with a list that holds `example.com` too, is loaded, a page at `https://login.example.com` makes a creation with `example.com`, and each request of the extension is recorded
- **THEN** the call goes to the browser without a question, and the extension asked no server for a list

### Requirement: A script of the repository brings the list up to date

`npm run public-suffixes`, run in `extension/`, SHALL ask `https://publicsuffix.org/list/public_suffix_list.dat`, or the address that it is given, once, and write the bytes of the answer, unchanged, as the file of the repository. When the answer has another status than 200 or is one with which the build would fail, and when none comes, it SHALL leave the file as it is and end with another status than 0.

#### Scenario: A newer list

- **WHEN** the script is run with the address of a server of the test that gives a list with one more rule
- **THEN** it ends with 0, sent one request, and the file has the bytes of the answer

#### Scenario: The address of the maker

- **WHEN** the script is run without an address, and a stand-in for the network answers it with a list
- **THEN** it sent one request, to `https://publicsuffix.org/list/public_suffix_list.dat`, and the file has the bytes of that answer

#### Scenario: An answer that is no list

- **WHEN** the server gives the status 503, a page of HTML with the status 200, and no answer
- **THEN** each time the script ends with another status than 0, and the file has the bytes that it had before

### Requirement: The extension judges a call by what Chrome says of its sender

The background script SHALL take the origin and the host of a call from the sender that Chrome names for the message, and SHALL write that origin into the client data. It SHALL take none of them from the message. It SHALL take a press only from a document of the extension that shows the question of that call.

#### Scenario: A message that names another page

- **WHEN** a page at `http://localhost` sends to the script of the extension each message that the scripts of the extension exchange in the page, with `https://example.com` as the origin and `example.com` as the RP ID
- **THEN** nothing is signed, no file is written, and no question for `example.com` is shown

#### Scenario: A message that names another origin beside a fitting RP ID

- **WHEN** a page at `http://localhost` sends to the script of the extension the message of a creation with `https://example.com` as the origin and `localhost` as the RP ID, and the person presses `금고에 보관`
- **THEN** the client data of the answer hold `http://localhost` as the origin

#### Scenario: A press from the question of another call

- **WHEN** the questions of two sign-ins stand in two tabs, and the document of the question in the second sends the message of a press for the call of the first
- **THEN** the first call goes on waiting, and nothing is signed for it

#### Scenario: A message that says that the person pressed

- **WHEN** the vault holds a passkey for the RP ID, a page makes a sign-in, and while the question stands the page sends to the script of the extension each message that the scripts exchange, with the identifiers that it saw in them, and the messages that the question sends
- **THEN** the sign-in goes on waiting, the page gets no signature, and the question stands

#### Scenario: A page that shows the document of the question itself

- **WHEN** a page puts a frame with the address of the document of the question into itself, once while no question stands and once while one stands
- **THEN** that frame shows no service, no account and no button

### Requirement: A signature needs an open vault and a press

The extension SHALL make a key for a creation and a signature for a sign-in only while the vault is open and after a press for that call. On this ground, that the person opened the vault and pressed, it SHALL set the flags of the presence and of the verification of the user in each answer.

#### Scenario: Before the press

- **WHEN** the vault holds a passkey for the RP ID, a page makes a sign-in with `userVerification` `discouraged`, and nobody presses for 10 seconds
- **THEN** the page has no answer and the extension made no signature

#### Scenario: A lock between the question and the press

- **WHEN** the question of a sign-in lists an account, the key of the file leaves the session, and the message of a press arrives at the background script
- **THEN** no signature is made

#### Scenario: A creation without a press, and one after a lock

- **WHEN** a page makes a creation and nobody presses for 10 seconds, and in a second run the key of the file leaves the session while the question stands and the message of a press on `금고에 보관` arrives at the background script
- **THEN** each time no key pair was made, the page has no answer, and the file has the bytes that it had before

#### Scenario: Each user verification that a page can ask for

- **WHEN** a page makes a creation and a sign-in with `userVerification` as `required`, `preferred` and `discouraged` and without it, and the person presses
- **THEN** each answer has the two flags

### Requirement: A creation that the vault can keep shows the question

For a creation that the extension can answer it SHALL show the question when a vault is made, `pubKeyCredParams` is empty or names `public-key` with the algorithm -7, `user.id` has 1 to 64 bytes, and the page asks for no security key and no phone. A page asks for one when the first of its `hints` is `security-key` or `hybrid`, and, without `hints`, when `authenticatorAttachment` is `cross-platform`. Every other creation SHALL go to the browser without a question.

#### Scenario: Creations that show the question

- **WHEN** a page makes a creation whose `pubKeyCredParams` are empty, one that names -257 and then -7, one with `authenticatorAttachment` `platform`, one with the hint `client-device`, one with that hint and `cross-platform`, one with the hints `client-device`, `security-key` and `hybrid` in this order, one with a `user.id` of 1 byte and one of 64, and one for each value of `attestation` and of `residentKey`
- **THEN** each time the question is shown

#### Scenario: Creations that go to the browser

- **WHEN** while the vault is open, and again while it is locked, a page makes a creation that names -257 alone, one with the first hint `security-key`, one with the first hint `hybrid`, one with `cross-platform` and no hint, one with an empty `user.id`, and one whose `user.id` has 65 bytes
- **THEN** each time no question is shown, the call goes to the browser, and the file has the bytes that it had before

#### Scenario: No vault and a file that cannot be read

- **WHEN** a page makes a creation before a vault was made, and while the vault program does not answer
- **THEN** each time no question is shown, and the call goes to the browser

### Requirement: The question of a creation names the service, the account and the place

While the vault is open, the question of a creation SHALL show the heading `패스키를 금고에 보관할까요?`, the RP ID after `서비스`, the user name of the call after `계정`, where the passkey is kept after `보관할 항목`, and the buttons `금고에 보관`, `기기에 저장` and `닫기`. It SHALL show no other text that the page gave, and SHALL show each text of the page as text. For an empty user name it SHALL show `이름 없는 계정`.

#### Scenario: The question of a new account

- **WHEN** a page makes a creation with `rp.name` `우리 은행` for `alice@example.com` with `user.displayName` `김앨리스`, and no entry fits
- **THEN** the question shows the heading, `localhost` after `서비스`, `alice@example.com` after `계정`, `새 항목` after `보관할 항목` and the three buttons, and neither `우리 은행` nor `김앨리스`

#### Scenario: Names that are no plain names

- **WHEN** a page makes a creation with the user name `<b>alice</b>`, one with an empty one, and one with a name of 5,000 characters
- **THEN** the question shows `<b>alice</b>` as these letters, `이름 없는 계정`, and the start of the long name in its own line with the three buttons in view

### Requirement: A passkey goes into the entry of its account

An entry fits a creation when it is no key, its address fits the page as at a fill, its user name is that of the call without regard to case, and it has no field `passkey`. `보관할 항목` SHALL be a choice of each entry that fits, by its name and the name of its company and in the order of the names of the entries, and of `새 항목`. It SHALL stand at the first entry of the person that fits, or at the first of a company when none of the person does. Without an entry that fits, the question SHALL show `새 항목` and no choice. For an entry of a company it SHALL show `이 회사의 구성원도 이 패스키로 로그인할 수 있어요`. The passkey SHALL be written into the chosen entry of the file as it stands at the write, and into a new one when that entry is there no more or became a key.

#### Scenario: The entry of the account

- **WHEN** the file holds an entry for the address of the page and `Alice@example.com`, one for the page and another user name, one for another address and `alice@example.com`, and a key with the address of the page and `alice@example.com` as its user name, and the person presses `금고에 보관`
- **THEN** the question stood at the first entry and offered `새 항목` beside it alone, and that entry holds the passkey, with its other fields but `updatedAt` as they were

#### Scenario: An entry of the person and one of a company

- **WHEN** an entry of the person and one of the company `플리앤드` fit, and the person chooses the second and presses `금고에 보관`
- **THEN** the question stood at the first, showed `플리앤드` and the sentence on the members once the second was chosen, and the second entry holds the passkey

#### Scenario: Entries of companies alone

- **WHEN** two entries of the company `플리앤드` fit, `나 메일` and `가 메일`, listed in this order in the file, and none of the person does
- **THEN** the question stands at `가 메일` and offers `나 메일` and `새 항목` after it

#### Scenario: A new entry

- **WHEN** no entry fits, and the person presses `금고에 보관`
- **THEN** the file holds one more entry, with the host of the page as its title, the origin of the page as its address, the user name of the call, an empty password and the passkey, and without a field `company`

#### Scenario: An entry with another passkey

- **WHEN** the entry for the page and the user name holds a passkey with another user handle
- **THEN** the question shows `새 항목` and no choice, and the entry keeps its passkey

#### Scenario: A file that changed while the question stood

- **WHEN** the question stands at an entry, `vault login add` adds another entry and changes the password of the chosen one, and the person presses `금고에 보관`, and in a second run `vault login remove` takes the chosen entry out before the press, and in a third `vault key add --vault` makes a key of it
- **THEN** the file holds the entry that was added, and the chosen one with the changed password and the passkey, and in the second and the third run the passkey in a new entry

### Requirement: A passkey that came into the chosen entry meanwhile is replaced only after a further press

At the press that keeps a passkey the extension SHALL read the file again. When the chosen entry holds a passkey there that it did not hold when the question was shown, the extension SHALL write nothing and give no answer. The question SHALL stay, with the choice as it was, and SHALL show while that entry is chosen `그사이 이 항목에 다른 패스키가 보관됐어요. 바꾸면 그 패스키로 로그인할 수 없고, 되돌릴 수 없어요` and the button `패스키 바꾸기` in place of `금고에 보관`. Only a press on `패스키 바꾸기` after that SHALL replace the passkey.

#### Scenario: A passkey from another tab

- **WHEN** the question stands at an entry without a passkey, a creation for another user handle in another tab keeps one in that entry, and the person presses `금고에 보관` and then `패스키 바꾸기`
- **THEN** after the first press the page has no answer, the entry holds the passkey of the other tab, and the question shows the sentence and no `금고에 보관`, and after the second the entry holds the new passkey and the service accepts the registration

#### Scenario: Another place after the sentence

- **WHEN** the question shows that sentence, and the person chooses `새 항목`
- **THEN** the question shows `금고에 보관` and not the sentence, and a press on it keeps the passkey in a new entry and leaves the chosen one before as it was

#### Scenario: A replacement whose passkey changed again

- **WHEN** the question says that the passkey of the account is replaced, a match brings another passkey into that entry, and the person presses `패스키 바꾸기` once
- **THEN** the entry holds the passkey that the match brought, the page has no answer, and the question shows the sentence of this requirement

### Requirement: A further creation for an account replaces its passkey after the question said so

When an entry holds a passkey with the RP ID and the user handle of a creation, `보관할 항목` SHALL offer such entries alone, and the question SHALL show `금고에 있는 이 계정의 패스키를 새 패스키로 바꿔요. 바꾸면 되돌릴 수 없어요` and the button `패스키 바꾸기` in place of `금고에 보관`. On that button the extension SHALL write the new passkey in the place of the one that the chosen entry held.

#### Scenario: The same account again

- **WHEN** the vault keeps a passkey of an account, and the page makes a further creation for the same user handle without an excluded credential, and the person presses `패스키 바꾸기`
- **THEN** the question showed the sentence and no `금고에 보관`, the entry holds the new credential identifier, the number of entries is what it was, and the service accepts a sign-in with the new passkey

#### Scenario: Two entries with a passkey of the account

- **WHEN** an entry of the person and one of the company `플리앤드` each hold a passkey with the RP ID and the user handle of the creation, a third entry fits and holds none, and the person chooses the second and presses `패스키 바꾸기`
- **THEN** `보관할 항목` offered the first two and neither the third nor `새 항목`, stood at the first, and the second alone holds the new passkey

#### Scenario: Another way at the replacement

- **WHEN** the person presses `기기에 저장` at that question
- **THEN** the entry holds the passkey that it held

### Requirement: The field `passkey` holds what a sign-in needs

The extension SHALL make for a creation a key pair of P-256 and a credential identifier of 32 random bytes, and SHALL write into the field `passkey` of the entry `credential` with that identifier, `privateKey` with the private key in the form PKCS #8, `rpId` with the RP ID, `userHandle` with the bytes of `user.id`, `userName` with `user.name`, and `addedAt` with the time, in the form of `createdAt` of the file. Bytes SHALL be in base64 with padding. A `user.name` of more than 256 bytes in UTF-8 SHALL be cut to the characters that fit into them.

#### Scenario: The written field

- **WHEN** a page makes a creation with a user identifier of 64 bytes `ff`, and the person presses `금고에 보관`
- **THEN** the entry has a field `passkey` with the six members and no other: `credential` is the base64 of 32 bytes, with one `=` at its end, and they are the `rawId` that the page got, another implementation reads `privateKey` as the base64 of a P-256 key whose public key is the one that the page got, `rpId` is `localhost`, `userHandle` is 84 times `/` and then `/w==`, `userName` is `alice@example.com`, and `addedAt` is the time of the press in the form of `createdAt`

#### Scenario: Two creations

- **WHEN** a person keeps the passkeys of two accounts of one service
- **THEN** the two credential identifiers differ, and so do the two private keys

#### Scenario: A long user name

- **WHEN** the user name of a creation is 100 times `가`
- **THEN** `userName` and the user name of the new entry are 85 times `가`

### Requirement: The page gets a new passkey only after it is in the file

The extension SHALL give the answer of a creation after the file was written with the passkey. When the file cannot be written, it SHALL give no answer, and the question SHALL stay with `패스키를 보관하지 못했어요. 잠시 뒤에 다시 시도해 주세요`.

#### Scenario: The order

- **WHEN** the person presses `금고에 보관`, and the write of the file is held back
- **THEN** the page has no answer before the write ended

#### Scenario: A write that fails

- **WHEN** the vault program gives the file and does not take the write, and the person presses `금고에 보관`, and after the program takes a write again presses it once more
- **THEN** after the first press the question shows the sentence and the page has no answer, and after the second the file holds one passkey and the service accepts the registration

### Requirement: A creation that excludes a passkey of the vault makes none there

When `excludeCredentials` names a passkey that the vault holds for the RP ID, the question SHALL show the heading `이 계정의 패스키가 이미 금고에 있어요`, the RP ID, the user name of that passkey, and the buttons `기기에 저장` and `닫기`, and no button that keeps one. On `닫기` and on Escape the page SHALL get an `InvalidStateError`. Before a press the page SHALL get nothing.

#### Scenario: An excluded passkey

- **WHEN** the vault holds a passkey for `alice@example.com`, a page makes a creation for `alice.new@example.com` that excludes it, and the person presses `닫기`, and in a second run Escape
- **THEN** each time the question showed the heading, `localhost`, `alice@example.com` and the two buttons and not `alice.new@example.com`, the page got an `InvalidStateError` after the press and nothing before, and the file has the bytes that it had before

#### Scenario: Excluded credentials that the vault does not hold

- **WHEN** a creation excludes an identifier that no entry holds, and one that an entry holds for another RP ID
- **THEN** the question of a creation is shown

#### Scenario: Another way for an excluded passkey

- **WHEN** the person presses `기기에 저장` at the question of an excluded passkey
- **THEN** the call goes to the browser

### Requirement: The client data has the serialization of the specification

`response.clientDataJSON` of each answer SHALL be the bytes of `{"type":<type>,"challenge":<challenge>,"origin":<origin>,"crossOrigin":false}` in this order and without a space, as section 5.8.1.1 serializes them, with `webauthn.create` or `webauthn.get` as the type, the challenge of the call in base64url without padding, and the origin of the page. The challenge SHALL be the bytes that the call held when it was made.

#### Scenario: The bytes of the two kinds

- **WHEN** a page at `https://login.example.com:8443` makes a creation and a sign-in with the challenge of the bytes `fb ff 00`
- **THEN** the client data are `{"type":"webauthn.create","challenge":"-_8A","origin":"https://login.example.com:8443","crossOrigin":false}` and the same with `webauthn.get`

#### Scenario: A challenge that the page changes afterwards

- **WHEN** a page overwrites the buffer of the challenge while the question stands, and the person presses
- **THEN** the client data hold the challenge of the call

### Requirement: The attestation object of a creation holds the new public key and no attestation

`response.attestationObject` SHALL be the CBOR map of `fmt` with `none`, `attStmt` with an empty map and `authData` with the authenticator data, in this order and in the canonical form of CTAP2, for each value of `attestation`. The authenticator data SHALL be the SHA-256 of the RP ID, the flags `5d`, four bytes `00` as the signature counter, 16 bytes `00` as the AAGUID, `00 20`, the credential identifier, and the public key as the COSE key `{1: 2, 3: -7, -1: 1, -2: x, -3: y}` in the canonical form. The flags `5d` are the presence and the verification of the user, a credential that may be backed up and is, and the attested credential data.

#### Scenario: A registration at the service

- **WHEN** a page makes a creation, and the person presses `금고에 보관`
- **THEN** a verifier that shares no code with the extension reads an attestation object that begins with the bytes `a3 63 66 6d 74 64 6e 6f 6e 65 67 61 74 74 53 74 6d 74 a0 68 61 75 74 68 44 61 74 61 58 a4` and goes on with 164 bytes, finds each value of the requirement in them, and the service accepts the registration

#### Scenario: Each value of `attestation`

- **WHEN** a page makes a creation with `attestation` as `none`, `indirect`, `direct` and `enterprise`
- **THEN** each answer has `none` as `fmt` and 16 bytes `00` as the AAGUID

### Requirement: The assertion of a sign-in is signed with the key of the chosen passkey

For a sign-in `response.authenticatorData` SHALL be 37 bytes: the SHA-256 of the RP ID, the flags `1d`, which are the presence and the verification of the user and a credential that may be backed up and is, and four bytes `00` as the signature counter. `response.signature` SHALL be the ECDSA signature with SHA-256 over the authenticator data and the SHA-256 of the client data, as an ASN.1 DER `Ecdsa-Sig-Value`. `response.userHandle` SHALL hold the bytes of `userHandle`, also when the call names the credential.

#### Scenario: An assertion at the service

- **WHEN** the vault keeps the passkey of a creation, the page makes a sign-in without `allowCredentials` and one that names the passkey, and the person presses the account each time
- **THEN** each authenticator data have the 37 bytes of the requirement, the service accepts each assertion with the public key of the creation, and each `userHandle` is the user identifier of the creation

#### Scenario: The counter of several sign-ins

- **WHEN** the person signs in three times
- **THEN** the signature counter of each answer is 0, and the service accepts each

#### Scenario: Signatures whose numbers have other lengths

- **WHEN** signatures are turned into the DER form whose number `r` or `s` begins with a bit 1, with one byte `00` and with two bytes `00`
- **THEN** a DER reader that shares no code with the extension reads the same two numbers from each, and refuses none for a byte too many

### Requirement: The answer is a `PublicKeyCredential` as a page reads one

The answer SHALL be an instance of `PublicKeyCredential`, with `type` `public-key`, `rawId` with the credential identifier, `id` with it in base64url without padding, `authenticatorAttachment` `platform`, and `response` as an instance of `AuthenticatorAttestationResponse` or `AuthenticatorAssertionResponse`. The response of a creation SHALL answer `getTransports()` with `["internal"]`, `getAuthenticatorData()` with the authenticator data, `getPublicKey()` with the public key as a DER `SubjectPublicKeyInfo`, and `getPublicKeyAlgorithm()` with -7. `toJSON()` SHALL give the members that section 5.1 names for a registration and for an assertion, with bytes in base64url without padding. Each member that holds bytes SHALL be an `ArrayBuffer` of the page.

#### Scenario: What a page reads of a creation

- **WHEN** a page reads each member that the requirement names of the answer of a creation
- **THEN** each has its value, the public key of `getPublicKey()` is that of the attestation object, and `JSON.stringify` of the answer holds `id`, `rawId`, `type`, `authenticatorAttachment`, `clientExtensionResults` and `response` with `clientDataJSON`, `authenticatorData`, `transports`, `publicKey`, `publicKeyAlgorithm` and `attestationObject`

#### Scenario: The kinds of the answer and of its bytes

- **WHEN** a page asks of the answer of a creation and of a sign-in of which kind it is, its `response` and each of its members and results that hold bytes
- **THEN** each answer is an instance of the `PublicKeyCredential` of the page, `response` one of its `AuthenticatorAttestationResponse` or `AuthenticatorAssertionResponse`, and each of the bytes an instance of its `ArrayBuffer`

#### Scenario: The bytes in the JSON

- **WHEN** a page takes `toJSON()` of the answer of a creation and of a sign-in for a user identifier of the bytes `fb ff`
- **THEN** `userHandle` is `-_8`, and each other member that holds bytes is the base64url of the bytes that the page reads from the answer, without `+`, `/` and `=`

#### Scenario: What a page reads of a sign-in

- **WHEN** a page reads each member that the requirement names of the answer of a sign-in
- **THEN** each has its value, and `JSON.stringify` of the answer holds `id`, `rawId`, `type`, `authenticatorAttachment`, `clientExtensionResults` and `response` with `clientDataJSON`, `authenticatorData`, `signature` and `userHandle`

### Requirement: A page learns that a passkey of the vault gives no output of an extension of WebAuthn

`getClientExtensionResults()` SHALL hold for the `extensions` of the call what this table gives, and nothing for another one.

| In `extensions` of the call | In the result |
| --- | --- |
| `credProps: true`, at a creation | `credProps: { rk: true }` |
| `prf`, at a creation | `prf: { enabled: false }` |
| `largeBlob`, at a creation | `largeBlob: { supported: false }` |
| `prf`, at a sign-in | `prf: {}` |
| `largeBlob` with `read`, at a sign-in | `largeBlob: {}` |
| `largeBlob` with `write`, at a sign-in | `largeBlob: { written: false }` |
| `appid`, at a sign-in | `appid: false` |

#### Scenario: Each row

- **WHEN** a page makes a creation and a sign-in with each `extensions` of the table, one without `extensions`, and one with `minPinLength: true`
- **THEN** the results are those of the table, and an empty object for the last two

### Requirement: A call that needs another authenticator goes to the browser

A creation whose `largeBlob.support` is `required`, and a call with the extension `payment`, SHALL go to the browser without a question.

#### Scenario: A blob that is required, and a payment

- **WHEN** a page makes a creation with `largeBlob: { support: "required" }`, and a creation and a sign-in with `payment`, and the vault holds a passkey for the RP ID
- **THEN** each time no question is shown, and the call goes to the browser

### Requirement: A sign-in shows the question when the vault holds a passkey for it

For a sign-in that the extension can answer while the vault is open, it SHALL read the file and show the question when an entry holds a passkey for the RP ID that `allowCredentials` names, or any for the RP ID when `allowCredentials` is absent or empty. Otherwise, and when the file cannot be read, the call SHALL go to the browser without a question.

#### Scenario: A passkey for the RP ID

- **WHEN** the vault holds a passkey for the RP ID, and a page makes a sign-in without `allowCredentials`, with an empty list, and with a list that names an unknown credential and that passkey
- **THEN** each time the question is shown

#### Scenario: No passkey for the call

- **WHEN** a page makes a sign-in while the vault holds no passkey, while it holds one for `example.com` alone, while it holds one for the RP ID that the list of the call does not name, while the entry with that passkey is a key, and while the vault program does not answer
- **THEN** each time no question is shown, and the call goes to the browser

#### Scenario: A passkey that came by another way

- **WHEN** a match takes an entry with a passkey for the RP ID into the file, and an open page then makes a sign-in
- **THEN** the question is shown

### Requirement: The question of a sign-in lists the accounts

The question of a sign-in SHALL show the heading `패스키로 로그인`, the RP ID after `서비스`, one button for each passkey that the call can use, and the buttons `다른 방법 사용` and `닫기`. The button of a passkey SHALL show its user name, or `이름 없는 계정` for an empty one, the name of its entry, and for an entry of a company the name of the company. The buttons SHALL stand in the order of the names of the entries.

#### Scenario: Two accounts and one of a company

- **WHEN** the vault holds for the RP ID the passkeys of the entries `나 메일` and `가 메일` of the person and `다 메일` of the company `플리앤드`, and one for `example.com`, and a page makes a sign-in
- **THEN** the question shows the heading, `localhost` after `서비스`, three buttons in the order `가 메일`, `나 메일`, `다 메일`, each with its user name, the last with `플리앤드`, and the two other buttons

#### Scenario: A passkey without a user name

- **WHEN** the `userName` of the one passkey for the RP ID is empty, and a page makes a sign-in
- **THEN** its button shows `이름 없는 계정` and the name of its entry

#### Scenario: A list in the call

- **WHEN** the vault holds two passkeys for the RP ID, and the call names one
- **THEN** the question shows the button of that one alone

### Requirement: Accounts that read alike show the day on which their passkey was kept

When two buttons of the question of a sign-in would show the same user name, the same name of an entry and the same company or none, each of them SHALL show the day of `addedAt` of its passkey too, as `12월 3일에 보관`, with the year before it when that is not this year. Those of them whose days are equal too SHALL show the time after the day, as `12월 3일 오후 3시 20분에 보관`. A button that reads apart from each other one SHALL show neither.

#### Scenario: Two accounts of one name

- **WHEN** the vault holds for the RP ID two passkeys of `alice@example.com` in two entries `localhost`, kept on 3 December 2026 and on 20 November 2025, and one of `bob@example.com`, and a page makes a sign-in on 22 December 2026
- **THEN** the first two buttons show `12월 3일에 보관` and `2025년 11월 20일에 보관`, and the third shows no day

#### Scenario: Two accounts of one name and one day

- **WHEN** the vault holds for the RP ID three passkeys of `alice@example.com` in three entries `localhost`, kept on 3 December 2026 at 09:05 and at 15:20 and on 4 December 2026, and a page makes a sign-in on 22 December 2026
- **THEN** the buttons show `12월 3일 오전 9시 5분에 보관`, `12월 3일 오후 3시 20분에 보관` and `12월 4일에 보관`

#### Scenario: Accounts that a company or a name of an entry tells apart

- **WHEN** the vault holds for the RP ID two passkeys of `alice@example.com` in an entry `메일` of the person and one `메일` of the company `플리앤드`, and one of the same user name in an entry `은행`
- **THEN** no button shows a day

### Requirement: A press on an account signs in with its passkey

On a press on the button of a passkey the extension SHALL answer the call with the assertion of that passkey, as the file holds it at the press, and close the question. When the file holds that passkey no more or its key cannot sign, the page SHALL get no answer, and the question SHALL stay with `이 패스키로 로그인하지 못했어요. 다른 방법으로 로그인해 주세요`.

#### Scenario: The second of two accounts

- **WHEN** the vault holds the passkeys of two accounts of the service, and the person presses the second
- **THEN** the service accepts the assertion for the second account, and the question is gone

#### Scenario: A passkey that is gone, and a key that cannot sign

- **WHEN** `vault login remove` takes the entry out while the question stands, and the person presses its button, and in a second run `privateKey` of the passkey holds 32 bytes that are no key
- **THEN** each time the question shows the sentence, and the page has no answer until the person presses another button

### Requirement: A press while the file cannot be read says so and can be made again

When the file cannot be read at a press that keeps a passkey, replaces one or signs in, the page SHALL get no answer, and the question SHALL stay with `금고를 읽지 못했어요. 잠시 뒤에 다시 시도해 주세요` until the person presses again, hands the call to the browser or closes the question.

#### Scenario: A vault program that does not answer at the press

- **WHEN** the question of a creation stands and the vault program does not answer, the person presses `금고에 보관`, and presses it again after the program answers, and a second run does so at a sign-in with the button of the account
- **THEN** each time the question shows the sentence and the page has no answer after the first press, and after the second the service accepts the registration or the assertion

#### Scenario: Another way after the sentence

- **WHEN** the question shows that sentence, and the person presses `다른 방법 사용` at a sign-in, and in a second run `닫기`
- **THEN** the call goes to the browser, and in the second run the page gets a `NotAllowedError`

### Requirement: A use of a passkey puts the lock off as a fill does

A press that keeps a passkey or signs in with one SHALL start the time after which the vault locks by itself again. A call of a page SHALL not start it before such a press, also when the extension reads the file for it.

#### Scenario: A sign-in before the lock

- **WHEN** the vault locks by itself after 10 minutes, and the person signs in with a passkey 9 minutes after it was opened, and in a second run keeps a passkey then
- **THEN** each time the vault is open 10 minutes after it was opened, and locks 10 minutes after the press

#### Scenario: A page that calls again and again

- **WHEN** the vault locks by itself after 10 minutes and holds a passkey for the RP ID, and from its opening on a page makes a sign-in each minute, takes it back with its signal, and nobody presses
- **THEN** the vault locks 10 minutes after it was opened

### Requirement: A locked vault asks to be opened, whatever it holds

While the vault is locked, the extension SHALL show the question for each sign-in that it can answer, and for each creation for which it would show the question on an open vault. The question SHALL have the heading `금고가 잠겨 있어요`, the RP ID after `서비스`, the button `금고 열기`, and `닫기`. For a sign-in it SHALL show `금고를 열면 이 서비스의 패스키가 있는지 볼 수 있어요` and the button `다른 방법 사용`, and for a creation `금고를 열면 패스키를 금고에 보관할 수 있어요` and the button `기기에 저장`. It SHALL be the same whether or not the vault holds a passkey for the call.

#### Scenario: A sign-in on two locked vaults

- **WHEN** a page makes a sign-in while a vault that holds a passkey for the RP ID is locked, and while one that holds none is
- **THEN** each time the question shows the heading, `localhost` after `서비스`, the sentence of a sign-in, `금고 열기`, `다른 방법 사용` and `닫기`, and no account

#### Scenario: A creation on a locked vault

- **WHEN** a page makes a creation for `alice@example.com` while the vault is locked, and one that excludes a passkey of the vault
- **THEN** each time the question shows the heading, `localhost` after `서비스`, the sentence of a creation, `금고 열기`, `기기에 저장` and `닫기`, and not `alice@example.com`

#### Scenario: No vault and a file that cannot be read

- **WHEN** a page makes a sign-in before a vault was made, and while the vault is locked and the vault program does not answer
- **THEN** each time no question is shown, and the call goes to the browser

### Requirement: A call goes on when the vault is opened from its question

`금고 열기` SHALL open the popup, which asks for what opens the vault, and leave the question. When the vault is opened, by whichever way, the call SHALL go on as one on an open vault: the question SHALL become that of the creation or the list of the accounts, and a sign-in for which the vault holds no passkey SHALL go to the browser with no further question. The call SHALL go on only while its page is shown. When the vault is opened while the tab of the page is not in front, the question SHALL stay as it is until the tab is shown again, and the call SHALL go on then.

#### Scenario: The way from the locked vault to the service

- **WHEN** the vault holds a passkey for the RP ID and is locked, a page makes a sign-in, the person presses `금고 열기`, types the master password in the popup and presses the account in the question
- **THEN** the question listed the account after the vault was open and not before, and the service accepts the assertion

#### Scenario: A creation after the vault was opened

- **WHEN** a page makes a creation while the vault is locked, the person opens the vault from the question and presses `금고에 보관`
- **THEN** the question showed `alice@example.com` after the vault was open, the file holds the passkey, and the service accepts the registration

#### Scenario: A vault that is opened on the options page

- **WHEN** the question of a locked vault stands, and the person opens the vault with a passkey on the options page in another tab and comes back
- **THEN** the question lists the account

#### Scenario: A page in the background while the vault is opened

- **WHEN** the question of a sign-in stands on a locked vault that holds no passkey for the call, the person opens the vault on the options page in another tab, stays there for 10 seconds and comes back
- **THEN** the function of the browser got no call before the person was back, and gets it then

#### Scenario: A sign-in that no passkey of the open vault fits

- **WHEN** a page makes a sign-in on a locked vault that holds a passkey for `example.com` alone, and one that names another credential than the one that the vault holds for the RP ID, and each time the vault is opened from the question
- **THEN** each time the question is gone without a further one, and the call goes to the browser

### Requirement: The storages of the extension say nothing of the passkeys

A passkey that is kept, used or deleted SHALL leave in the storages of the extension no other item, and in an item no other member, than an entry without one that is saved, filled or deleted. No storage SHALL hold a member of a passkey, in clear or as its SHA-256, while the vault is open and while it is locked.

#### Scenario: The storages with and without a passkey

- **WHEN** on one device passkeys for two services are kept in new entries, used and one of them deleted, on a second one two entries without a passkey are saved, filled and one of them deleted, and each storage of both is read after each step, while the vault is open and after it was locked
- **THEN** after each step the two devices have the same items with the same members, but for the identifiers of the entries, and no storage holds an RP ID, a user name, a user handle, a credential identifier, a private key or the `addedAt` of one of them, in clear, in base64, in base64url or as its SHA-256

### Requirement: A vault that locks under a question asks to be opened

When the vault locks while a question stands, the question SHALL become that of a locked vault, with no account and no user name. When the vault is opened, the call SHALL go on as one that was made on a locked vault.

#### Scenario: A lock at a creation

- **WHEN** the question of a creation stands, the vault is locked and then opened, and the person presses `금고에 보관`
- **THEN** the question was that of a creation on a locked vault while the vault was locked, and the file holds the passkey after the press

#### Scenario: A lock at a sign-in

- **WHEN** the question of a sign-in lists an account, the vault is locked and then opened, and the person presses the account
- **THEN** the question was that of a sign-in on a locked vault and showed no account while the vault was locked, and the service accepts the assertion

### Requirement: The page can neither read the question nor press in it

The question SHALL be a document of the extension in a frame of the top document of the tab, inside a closed shadow root and above each element that the page shows when the question is drawn. No script of the page SHALL reach its document, its texts or its buttons.

#### Scenario: What a page sees

- **WHEN** a question with an account stands, and a script of the page reads its own document, `window.length`, each frame that `window` and `document` give it, the shadow root of each element, its performance entries and the messages that arrive at its window
- **THEN** it finds one element of the extension, and no window or document of the question, no user name and no name of an entry

#### Scenario: Presses and keys that a script makes

- **WHEN** a script of the page dispatches presses and the keys Enter, Space and Escape at the element of the extension, at the point of the button of an account and at the document
- **THEN** the question stands, and the page has no answer

#### Scenario: A page with a strict policy

- **WHEN** a page whose `content-security-policy` is `default-src 'none'` makes a creation
- **THEN** the question is shown, and `금고에 보관` keeps the passkey

#### Scenario: A call of a small frame

- **WHEN** a frame of 100 by 50 CSS pixels of the origin of the page makes a creation
- **THEN** the element of the extension is in the top document and not in that of the frame, and the whole question is seen

#### Scenario: A page with a dialog of its own

- **WHEN** a page shows a modal dialog, and an element with the `z-index` 2147483647 over the whole window, and then makes a sign-in for which the vault holds a passkey, and the person presses the account a second later
- **THEN** the question is drawn over both, and the service accepts the assertion

### Requirement: The box of the question tells the page nothing

The element of the extension in the page SHALL have a size and a place that follow from the size of the window alone, whatever the question holds and whatever it becomes. What does not fit SHALL scroll inside it.

#### Scenario: Questions of each kind

- **WHEN** in a window of one size a script of the page reads the box of the element at a sign-in with 1 account and with 12, at a creation with and without a choice, at an excluded passkey and at a locked vault, and again after the question got a further sentence and after it became the list of the accounts
- **THEN** the place, the width and the height are the same each time, and at the 12 accounts each of them can be scrolled into view and pressed

### Requirement: A press counts only on a question that the person could see

A press on a button that keeps a passkey, replaces one or signs in SHALL count only when Chrome reported the whole question as visible, with nothing of the page over it, for the 500 milliseconds before the press, and when the question was drawn no smaller than in a page without styles. For a press that does not count the question SHALL show `질문이 다 보일 때만 누를 수 있어요. 잠시 뒤에 다시 눌러 주세요`, and nothing else SHALL happen. A press on `다른 방법 사용`, `기기에 저장`, `금고 열기` or `닫기` SHALL count as it comes: it writes and signs nothing, and `금고 열기` opens the popup alone, in which the person still gives what opens the vault.

#### Scenario: A page that covers the question

- **WHEN** the page puts an element that lets presses through over the button of an account, in the top layer, and in a second run over the RP ID of the question alone, and the person presses the button, and presses it again a second after the element was taken away
- **THEN** each time after the first press the page has no answer and the question holds the sentence, and after the second the service accepts the assertion

#### Scenario: A cover at a creation and at a replacement

- **WHEN** the page puts such an element over the question of a creation, and the person presses `금고에 보관`, and in a second run over the question of a further creation for an account, and the person presses `패스키 바꾸기`
- **THEN** each time the page has no answer, the question holds the sentence, and the file has the bytes that it had before

#### Scenario: The other buttons under a cover

- **WHEN** the page covers the question, and the person presses `다른 방법 사용` at a sign-in, `기기에 저장` at a creation, `닫기` at each of the two and `금고 열기` at a locked vault, one in each run
- **THEN** the call goes to the browser in the first two, the page gets a `NotAllowedError` in the next two, and in the last the popup asks for the master password and the vault is locked, and each time the file has the bytes that it had before and nothing is signed

#### Scenario: A page that shrinks the question

- **WHEN** the page sets `zoom: 0.05` on its root element, and the person presses at the point of the button of an account
- **THEN** the page has no answer

#### Scenario: A page that hides the question

- **WHEN** the page sets an opacity of 0.01, a filter and a clip on its root element and on the element of the extension, and the person presses the button of an account
- **THEN** the question is drawn on the screen as before, or the press does not count

#### Scenario: A press that was meant for the page

- **WHEN** the person presses at one point of the page again and again, and the button of an account comes to stand under it
- **THEN** a press within 500 milliseconds after the question was drawn does not count

### Requirement: `닫기` gives the page the error of a cancelled call

On `닫기` and on Escape the question SHALL close, and the page SHALL get a `NotAllowedError`, but at the question of an excluded passkey. The page SHALL get the same error with the same message when the time of the call ends and when the page takes the question away. The file SHALL stay as it is.

#### Scenario: The ways of a question that ends

- **WHEN** at a creation and at a sign-in, on an open vault and on a locked one, the person presses `닫기`, presses Escape, lets the time end, and the page removes the element of the extension
- **THEN** each time the question is gone, the page gets a `NotAllowedError` with one and the same message, and the file has the bytes that it had before

### Requirement: The question stands for the time of the call, within 5 and 10 minutes

The question SHALL stand for `timeout` of the call, and for no less than 5 and no more than 10 minutes. Without `timeout` it SHALL stand for 5 minutes. A question SHALL work until then also when Chrome stops the background script meanwhile.

#### Scenario: The times

- **WHEN** a page makes a call with the `timeout` 1000, one with 420000, one with 3600000 and one without
- **THEN** the questions end after 5, 7, 10 and 5 minutes

#### Scenario: A background script that was stopped

- **WHEN** the question of a creation stands, Chrome stops the background script, and the person presses `금고에 보관`
- **THEN** the file holds the passkey, and the service accepts the registration

### Requirement: `기기에 저장` and `다른 방법 사용` hand the call to the browser

On `기기에 저장` and `다른 방법 사용` the question SHALL close, the page SHALL have the focus again, and the call SHALL go to the browser. The vault SHALL keep nothing of it.

#### Scenario: Another way at each question

- **WHEN** a field of the page has the focus, and the person presses the button at the question of a creation, of a sign-in and of a locked vault, in a browser with an authenticator of its own
- **THEN** each time the element of the extension is gone and the field has the focus before the function of the browser gets the call, the page gets the answer of that authenticator, and the file has the bytes that it had before

### Requirement: A page takes a call back with its `AbortSignal`

When the `signal` of a call is aborted while the question stands, the question SHALL close, the page SHALL get the reason of the signal, and nothing SHALL be written or signed. A call whose `signal` is aborted already SHALL go to the browser. A signal that is aborted after a press that counts SHALL change nothing.

#### Scenario: A signal while the question stands

- **WHEN** a page aborts the signal of a creation and of a sign-in with a reason of its own, and with none, while the question stands
- **THEN** each time the question is gone, the page gets that reason or an `AbortError`, the extension made no key pair and no signature, and the file has the bytes that it had before

#### Scenario: A signal that was aborted before

- **WHEN** a page makes a creation with a signal that is aborted already
- **THEN** no question is shown, and the page gets the reason of the signal

#### Scenario: A signal after the press

- **WHEN** the person presses `금고에 보관`, and the page aborts the signal before the file is written
- **THEN** the file holds the passkey, and the page gets the answer of the creation

### Requirement: One question stands in a tab

While a question stands in a tab, a further call of a document of that tab that the extension can answer SHALL get an `OperationError`, and the question SHALL go on as it was. Each other call SHALL go to the browser. A question in another tab SHALL be one of its own.

#### Scenario: A second call

- **WHEN** the question of a creation stands, and the page makes a sign-in and a further creation, and a frame of its origin does so
- **THEN** each of the four gets an `OperationError`, the question shows what it showed, and `금고에 보관` answers the first call

#### Scenario: A list in a field while a question stands

- **WHEN** a page has a sign-in with `mediation` `conditional` waiting, and makes a creation
- **THEN** the question is shown, and the waiting call is not ended by the extension

#### Scenario: Calls that the extension leaves while a question stands

- **WHEN** the question of a creation stands, and the page makes a sign-in with `mediation` `conditional` and one with `password` alone, and a frame of another origin makes a sign-in
- **THEN** each of the three goes to the browser, none gets the `OperationError` of the extension, and the question shows what it showed

#### Scenario: Two tabs

- **WHEN** questions of two services stand in two tabs, and the person presses the account in the second and then in the first
- **THEN** each page gets the assertion for its own challenge

#### Scenario: A call after the question

- **WHEN** a question was closed, and the page makes a further call
- **THEN** a question is shown

### Requirement: The question goes with the document that called

When the document that made the call goes away, the question SHALL close, and nothing SHALL be written or signed for the call.

#### Scenario: A page that is left, and a frame that is removed

- **WHEN** the person loads another page in the tab while the question of a creation and of a sign-in stands, and in a second run the page removes the frame that made the call
- **THEN** each time the question is gone, the extension made no key pair and no signature, and the file has the bytes that it had before

### Requirement: A question that cannot be shown leaves the call to the browser

When the question is not drawn within 2 seconds after the call, and when the script in the page finds no background script of the extension, the call SHALL go to the browser.

#### Scenario: A page that lets no frame in

- **WHEN** a page with the headers `cross-origin-embedder-policy: require-corp` and `cross-origin-opener-policy: same-origin` makes a creation, and the question is not drawn in it
- **THEN** the call goes to the browser within 3 seconds, and no element of the extension is left in the page

#### Scenario: An extension that was taken away

- **WHEN** the extension is turned off while a page is open, and the page makes a creation
- **THEN** the call goes to the browser

### Requirement: The extension does not reload itself while a question stands

While a question stands in a tab, the extension SHALL not reload itself for an installed update, and SHALL do so at the first check after no question stands.

#### Scenario: An update that was installed

- **WHEN** the installed manifest has another version than the loaded one, a question stands, and the page of another tab asks for the state of the icon in its field, once while the question stands and once after it was closed
- **THEN** the extension is not reloaded at the first, the person could press in the question until it was closed, and the extension is reloaded at the second

### Requirement: A call whose extension went away goes to the browser

When the extension is reloaded, updated, turned off or removed while a call waits for its question, the element of the extension SHALL go out of the page, and the call SHALL go to the browser.

#### Scenario: The ways in which an extension goes

- **WHEN** the question of a creation and of a sign-in stands, and the extension is loaded again on the page of the extensions, in a second run turned off, and in a third removed
- **THEN** each time the function of the browser gets the arguments of the call, the page gets its answer, and no element of the extension is left in the page

### Requirement: The question is worked with the keyboard and holds the focus

When the question is shown the focus SHALL be on its first button: the first account of a sign-in, `금고에 보관` or `패스키 바꾸기` of a creation, and `금고 열기` of a locked vault. For an excluded passkey it SHALL be on `닫기`. Tab SHALL reach each control of the question and none of the page. When the question closes, the element of the page that had the focus SHALL have it again. The question SHALL be a dialog that is named by its heading, and a sentence that it adds SHALL be read out by a screen reader.

#### Scenario: A sign-in without a pointer

- **WHEN** a field of the page has the focus, the page makes a sign-in for which the vault holds two passkeys, and the person presses Tab and Enter a second after the question was drawn
- **THEN** the service accepts the assertion of the second account, and the field has the focus

#### Scenario: The first focus of each question

- **WHEN** the question of a creation, of a further creation for an account, of a sign-in, of an excluded passkey, of a sign-in on a locked vault and of a creation on one are shown
- **THEN** the focus is on `금고에 보관`, `패스키 바꾸기`, the first account, `닫기`, `금고 열기` and `금고 열기`

#### Scenario: Tab through the question

- **WHEN** the question of a creation with a choice stands, and the person presses Tab ten times
- **THEN** the choice and each of the three buttons had the focus, and no element of the page had it

#### Scenario: The names of the question

- **WHEN** the accessibility tree of the question is read, before and after a press that does not count
- **THEN** it holds a dialog with the heading as its name, and after the press an alert with the sentence

### Requirement: The question fits a narrow window

The element of the extension in the page SHALL be no wider and no higher than the window, and the question in it SHALL not scroll sideways at a width of 320 CSS pixels. When what the question holds is higher than the element, it SHALL scroll in it, and each button SHALL be reached.

#### Scenario: A small window with many accounts

- **WHEN** the question of a sign-in with 12 accounts, one with a user name of 200 characters without a space, stands in a window of 320 by 400 CSS pixels
- **THEN** the question does not scroll sideways, each account, `다른 방법 사용` and `닫기` can be scrolled into view and pressed, and each button is 24 CSS pixels high or more

#### Scenario: The other questions in a small window

- **WHEN** the question of a creation with a choice of an entry of a company with a name of 200 characters, of a further creation for an account, of an excluded passkey and of a locked vault each stands in that window, with the longest sentence that it can add
- **THEN** none scrolls sideways, and each button of each can be scrolled into view and pressed

### Requirement: An update brings the passkeys without a step of the person

The manifest SHALL gain no permission and no host. Its scripts for the calls SHALL run at the addresses that its host permissions name already, and the document of the question SHALL be the one file that a page may load, at an address that changes with each session where Chrome gives one. After an install and an update the extension SHALL put its scripts into the pages that are open.

#### Scenario: The permissions of the two manifests

- **WHEN** the manifest from before this spec and the new one are read, and Chrome is asked for the permission warnings of both
- **THEN** `permissions` and `host_permissions` hold the same in both, neither has an optional permission, and the two lists of warnings are the same

#### Scenario: What the scripts and a page may reach

- **WHEN** the manifest is read
- **THEN** each address in `matches` of the scripts for the calls is one of `host_permissions`, and its `web_accessible_resources` name the document of the question alone, with `use_dynamic_url`

#### Scenario: A page that was open at the update

- **WHEN** the extension is loaded again while a page is open that it had put its script into, and the page makes a creation
- **THEN** one question is shown, and the service accepts the registration

#### Scenario: A page that was open at the install

- **WHEN** a page is open in a browser without the extension, the extension is installed, a vault is made, and the page makes a creation
- **THEN** one question is shown, and the service accepts the registration

### Requirement: A private key of a passkey stays with the file and the background script

The background script alone SHALL make a private key of a passkey and sign with one. No message between the parts of the extension, and none to the page, SHALL hold one, and no document of the extension SHALL show one. The popup, which reads the file to show the entries, SHALL do nothing with a private key but write it back as it was.

#### Scenario: The messages of a creation and of a sign-in

- **WHEN** each message to and from the scripts in the page and the question is recorded while a passkey is made and used
- **THEN** none holds the private key, in base64, in base64url or as numbers

#### Scenario: The messages and the screens of the other parts

- **WHEN** each message between the popup, the options page, the page of the account and the background script is recorded, and each of their documents read, while the entry of a passkey is opened, changed and sent to a paired device, and a backup is saved and restored
- **THEN** none holds the private key, in base64, in base64url or as numbers

#### Scenario: Who signs

- **WHEN** the uses of the functions of the browser that make a key pair and sign are recorded in each part of the extension while a passkey is made and used and its entry is opened and changed in the popup
- **THEN** a key pair of P-256 is made and a signature is given in the background script alone

### Requirement: A field `passkey` of another form is kept and not used

The extension SHALL use a field `passkey` only when it has the six members as texts, `credential` and `privateKey` in base64 and not empty, `userHandle` in base64 with 1 to 64 bytes, and an `rpId` that is not empty, and SHALL not refuse the entry or the file for another one.

#### Scenario: Fields of another form

- **WHEN** entries hold `passkey` as a text, as an empty object, without `privateKey`, with a `userHandle` of 65 bytes and with a `credential` that is no base64, a page makes a sign-in, and another entry is then saved in the popup
- **THEN** the call goes to the browser, the popup lists each entry, and after the save each field has the value that it had before

#### Scenario: Each member that is wrong alone

- **WHEN** entries hold a `passkey` that is right but for one member: each of the six members as a number, `credential` empty, `privateKey` empty and one that is no base64, `userHandle` empty and one that is no base64, and `rpId` empty, and a page makes a sign-in with each alone in the vault
- **THEN** each time no question is shown, and the call goes to the browser

### Requirement: The copies of an entry keep its passkey

The vault program and the extension SHALL leave the field `passkey` of each entry as it was, a member that they do not know among them, when they write the file for another reason than a creation. A match, a backup and a restore SHALL carry it as each other field of the entry. `vault key run` and `vault-key-code` SHALL read a file with such an entry as they read one without.

#### Scenario: The vault program writes the file

- **WHEN** an entry holds a passkey with a member that no program knows, and `vault login add` changes the password of that entry and adds another one, `vault key add --vault` adds a key, `vault login remove` and `vault key remove --vault` each take another one out, and `vault master change` and `vault master recovery-key` are run
- **THEN** after each the field has the value that it had before, and it signs in at the service

#### Scenario: The popup changes the entry

- **WHEN** an entry holds a passkey with a member that the extension does not know, and its title, its user name, its password and its note are changed in the popup
- **THEN** the field has the value that it had before, with that member

#### Scenario: Another device of the person

- **WHEN** a passkey is kept on one device, it matches and then a second device of the account does, and a page makes a sign-in on the second
- **THEN** the service accepts the assertion that the second device gives

#### Scenario: A backup

- **WHEN** a backup with an entry with a passkey is restored
- **THEN** a sign-in with the passkey is accepted by the service

#### Scenario: A command that uses a key

- **WHEN** a file holds a key and a login with a passkey, `vault key run` names the key, and in a second run on a Mac that `vault-key-code enroll` enrolled with that file the keys are opened with `vault-key-code open` and a code
- **THEN** each time the command is served with the key

### Requirement: An entry that moved counts once

While the file holds the entry that the field `movedTo` of another one names, as the spec `entries-of-a-company` gives that field, the extension SHALL use the passkey of the named entry alone and offer the named entry alone as `보관할 항목`. A passkey SHALL be written into the named entry when the chosen one moved while the question stood.

#### Scenario: A moved login with a passkey

- **WHEN** the entry of a company with a passkey for the RP ID is changed to `개인` on a device without a network, and a page makes a sign-in
- **THEN** the question shows one button for it, without the name of the company, and the service accepts the assertion

#### Scenario: A move under a question

- **WHEN** the question of a creation stands at an entry of the person, the entry is moved to the company `플리앤드` meanwhile, and the person presses `금고에 보관`
- **THEN** the entry that the move made holds the passkey, and the old one does not

### Requirement: `vault key add --vault` makes no key of a login with a passkey

When `vault key add <name> --vault --scheme <scheme>` would make a key of a login that has the field `passkey`, it SHALL end with 1 and change nothing. It SHALL ask for no confirmation and for no value, and its message SHALL be `"<title>" 항목에는 패스키가 있어 키로 바꿀 수 없습니다. 키에는 다른 이름을 쓰세요.` with the title of the entry.

#### Scenario: A login with a passkey

- **WHEN** a person runs `vault key add records --vault --scheme bearer --url https://api.example.com/`, and once more with `--environment staging`, on a vault that holds a login `Records` with a passkey and no key of that name
- **THEN** each command ends with 1 with the message and `"Records"` in it, the terminal asked for the master password alone, and the vault file is as it was

#### Scenario: A login and a key of one name

- **WHEN** the vault holds that login and a key `records` of `staging`, and a person runs the command with `--environment staging`, confirms and types a value
- **THEN** the key has the new value, and the login holds its passkey as before

### Requirement: A paired device gets the passkey of an entry that is sent to it

An entry that a person sends to a paired device SHALL be saved there with its passkey. A received `passkey` of another form SHALL be left out, and the entry saved without it.

#### Scenario: An entry with a passkey

- **WHEN** an entry with a passkey is sent to a paired device, and a page makes a sign-in there
- **THEN** the service accepts the assertion that the paired device gives

#### Scenario: A passkey of another form

- **WHEN** a paired device receives an entry whose `passkey` has no `privateKey`
- **THEN** it saves the entry without the field `passkey`

### Requirement: A passkey of an entry of a company works for each member

The extension SHALL use the passkey of an entry of a company on each device that holds the entry as one of an entry of the person.

#### Scenario: Two members and one account

- **WHEN** a member keeps a passkey in an entry of the company, both members match, and a page makes a sign-in on the device of the second member, and again after the entries of the company were removed from that device
- **THEN** the service accepts the first assertion, and the second call goes to the browser

### Requirement: A new passkey takes the mark of a passkey to change away

When a creation writes a passkey into an entry with the field `passkeyToChangeSince`, the extension SHALL take that field out of the entry and leave the field `passwordToChangeSince`.

#### Scenario: The passkey after a member left

- **WHEN** an entry of a company holds a passkey and both fields, and a person who presses `패스키 바꾸기` for its account keeps a new passkey in it
- **THEN** the entry has the new passkey and `passwordToChangeSince` with its value, and no `passkeyToChangeSince`

### Requirement: The popup says which entries have a passkey

In the list of the popup an entry with a passkey SHALL carry `패스키`. The screen that edits such an entry SHALL show under the label `패스키` its RP ID and the time at which it was added, told as the options page tells that of a passkey of the vault, and no control that takes the passkey out alone. An entry without one SHALL show neither.

#### Scenario: Two entries

- **WHEN** the popup is opened on 22 December 2026 on an entry with a passkey for `example.com` that was added three minutes ago and one without, and each is opened for editing
- **THEN** the first carries `패스키` in the list and shows `example.com` and `3분 전 추가` on its screen, with no button beside them, and the second shows no `패스키` in either

### Requirement: The popup marks a passkey to change

In the list of the popup an entry with the field `passkeyToChangeSince` SHALL carry `패스키를 바꿔 주세요`, beside the mark of a password to change where the entry has both. An entry without the field SHALL not carry it, and the screen that edits an entry SHALL show it for none.

#### Scenario: A passkey to change, and both

- **WHEN** the file holds an entry of a company with a passkey and the field `passkeyToChangeSince` alone, one with that field and `passwordToChangeSince`, and one with a passkey and neither field, and the popup is opened and each is opened for editing
- **THEN** in the list the first carries `패스키를 바꿔 주세요` and not `비밀번호를 바꿔 주세요`, the second both, and the third neither, and no screen of the three shows `패스키를 바꿔 주세요`

### Requirement: The deletion of an entry with a passkey says that the passkey goes too

`삭제` at an entry with a passkey SHALL ask `이 항목을 삭제할까요? 패스키도 함께 삭제돼서 이 패스키로 로그인할 수 없고, 되돌릴 수 없어요`, in a dialog with the buttons `삭제` and `취소` that takes the focus and closes with Escape as with `취소`. Only `삭제` of the question SHALL delete the entry. An entry without a passkey SHALL be deleted as before.

#### Scenario: `삭제` and its question

- **WHEN** the person presses `삭제` at an entry with a passkey and then `삭제` in the question
- **THEN** the question had the sentence, the two buttons and the focus, and the file holds the entry no more

#### Scenario: `취소` and Escape

- **WHEN** the person presses `삭제` at that entry and then `취소`, and then `삭제` and Escape
- **THEN** each time the file has the bytes that it had before

#### Scenario: An entry without a passkey

- **WHEN** the person presses `삭제` at an entry without a passkey
- **THEN** no dialog is shown, and the button reads `한 번 더 누르면 삭제`

### Requirement: `vault login remove` says that the passkey goes too

At an entry with the field `passkey`, `vault login remove` SHALL ask `"<title>" 항목을 지우면 이 항목의 패스키도 함께 지워지고, 되돌릴 수 없습니다. 지울까요?`, and SHALL take the entry out only after the person confirmed. At an entry without the field it SHALL ask what it asked before.

#### Scenario: A login with a passkey

- **WHEN** a person runs `vault login remove` on a login `메일` with a passkey and does not confirm, and runs it again and confirms
- **THEN** each time the question was the sentence with `"메일"`, after the first the vault file is as it was, and after the second it holds the entry no more

#### Scenario: A login without a passkey

- **WHEN** a person runs `vault login remove` on a login `메일` without a passkey
- **THEN** the question is `"메일" 항목을 지울까요?`

### Requirement: An entry with a passkey and no password fills the user name alone

A fill from an entry with an empty password SHALL write the user name and leave each password field of the page as it is. The screen that edits such an entry SHALL show no `저장된 비밀번호`, and SHALL save it also when no password is typed.

#### Scenario: A fill

- **WHEN** a page has a field for the user name and a password field with `typed`, and the person fills it from an entry with a passkey and no password, from the popup and from the icon in the field
- **THEN** each time the user name is in its field, and the password field holds `typed`

#### Scenario: The screen of the entry

- **WHEN** the person opens that entry for editing, changes its name and saves, and then opens it again, types a password twice and saves
- **THEN** `저장된 비밀번호` was not shown before the password was saved and is after it, and the entry holds the new name, the password and the passkey

### Requirement: `vault login list` says nothing of a passkey

`vault login list` SHALL print for a login with a passkey the line that it prints for one without.

#### Scenario: A list with a passkey

- **WHEN** `vault login list` is run on a file with a login, and after a passkey was kept in that login
- **THEN** the two outputs are the same
