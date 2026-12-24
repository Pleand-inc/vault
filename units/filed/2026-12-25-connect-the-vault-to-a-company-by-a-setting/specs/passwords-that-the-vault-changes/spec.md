## Purpose

States how the extension changes the password of an entry at its site by fixed steps: what a recipe holds, for which entries a person can turn the change on, when a change begins, in which order it writes the file and touches the site, what a failure leaves, and what a person sees of it.

A recipe is a file `extension/recipes/<identifier>.json` of the repository. The repository holds one, `test-site.json`, for a site that the tests serve at `localhost:47318`, and none for a real service. A recipe for a real service is added later as a file, after it was tried against that service.

A login is an entry that is no key and that has no field `movedTo` which names another entry of the file: that other entry stands for it, as the spec `entries-of-a-company` says. A recipe serves a login when the device holds the words of the shops and neither the login nor the recipe is of a shop of a customer, the host of the address of the login, with its port where it has one, is one of the hosts of the recipe, the address is `https` or one of `localhost` and `127.0.0.1`, and the login has a user name.

The words of the shops are texts, such as the identifier of a shop of a customer, by which the extension knows a login whose password it never changes. They are in no file of the repository and in no build: the server of the connection gives them to a connected device, as `docs/requests-of-the-server.md` says. A login is of a shop of a customer when its name, address, user name or note holds one of the words, and a recipe when one of its hosts or of the addresses that it opens does, each in upper or lower case. A device holds the words when it kept a list that the server gave and can read it. A list without a word is a list.

A login holds these fields of a change, each of them only where it applies. A time has the form of `createdAt`.

| Field | What it holds |
| --- | --- |
| `change` | `recipe`, the identifier of a recipe, and `days`, the period, 30 or 90 |
| `passwordBeingSet` | `password`, the password that is being set, and `since`, the time at which it was written into the entry |
| `passwordKept` | a list of the kept passwords, in the order in which they were added, each with `password` and `until`, the time until which it is kept |
| `passwordChangedAt` | the time of the last change |
| `changeFailure` | `at`, the time of the last failure, `count`, how many failures came in a row, and `step`, the number of the step that failed, from 1, where a step failed |

The mark that a password is to be changed is the field `passwordToChangeSince` of the spec `entries-of-a-company`. The present password is the field `password`. The file of a vault that was connected to an account holds the field `connectedAt` beside its `createdAt`, a time of the same form. The version `1.0.45` of the extension reads it, and begins no change for a file that holds it on a device that is not connected.

A change is one run of the steps of a recipe for one login. The sending step is the step of a recipe that is marked as the one that sends the new password. The password of a login is being set while its `since` is less than 15 minutes away from the clock of the device, and it is unsure when the login holds `passwordBeingSet` with another `since`: the vault does not know then whether the site takes the present password or the one that was being set.

A match, an agreement and the content of an entry are those of the spec `entries-of-an-account`, a company match, a turn and a device that shares the entries of a company those of the spec `entries-of-a-company`, and the connection of a device, its server and a connected device those of the spec `account-of-a-device`. In the scenarios X is a login with the address `http://localhost:47318`, the user name `alice@example.com`, the present password `old-secret-1` and `change` with the recipe `test-site` and 30 days, whose last change was 31 days ago. The test site is what the tests serve at that address. "The alarm" is the alarm of the changes. D1 and D2 are connected devices of one person, and A, D1 and E1 are those of the spec `entries-of-a-company`. The device of a scenario is connected and holds the three words `samplemall1`, `SampleStore2` and `smplst`, where the scenario does not say otherwise.

## RENAMED Requirements

- FROM: `### Requirement: The passwords of a vault that was connected are changed only on a connected device`
- TO: `### Requirement: Passwords are changed only on a connected device`
- FROM: `### Requirement: An extension that was built without a file of words changes no password`
- TO: `### Requirement: A device without the words of the shops changes no password`
- FROM: `### Requirement: An extension that was built without a file of words leaves `change` as it is`
- TO: `### Requirement: A device without the words of the shops leaves `change` as it is`

## REMOVED Requirements

### Requirement: A build reads the words of the shops of customers from the file that it is given

### Requirement: A build prints none of the words of the shops of customers

## ADDED Requirements

### Requirement: A connected device asks its server for the words of the shops

After each match that went to its end, the background script SHALL send one signed `GET /api/words-of-the-shops`, and a change that waited for the match SHALL begin only after this request got an answer that fits, with the list of that answer.

#### Scenario: The first list

- **WHEN** a device becomes connected and matches, and the server answers with the three words
- **THEN** one `GET /api/words-of-the-shops` with the signature of the device followed the match, and the edit screen of X shows the choice `비밀번호 자동 변경`

#### Scenario: A word that came after the change was turned on

- **WHEN** a person turned the change on for a login with the user name `newmall`, the login is due, the server adds `newmall` to its list, the alarm comes, and the server answers the request for the words a second after the match went to its end
- **THEN** no tab is opened, and the login holds `change` as it did

#### Scenario: A list from before the word came

- **WHEN** the server added `newmall` to its list, another program puts back the ciphertext of the list from before that, a login with the user name `newmall` is due, and the alarm comes while the server answers the match and answers the request for the words with 503, and comes again when it answers with its list
- **THEN** no tab is opened at either alarm, and a change begins at the second for X, which is due too

### Requirement: A list of the words that fits takes the place of the one before

An answer to `GET /api/words-of-the-shops` fits when it is 200 and holds `words`, a list of at most 1,000 texts of 1 to 200 characters without a space at their ends. The list of an answer that fits SHALL take the place of the one that the device kept. For another answer than 401, and for none, the device SHALL keep the list that it has. The answer 401 SHALL count as it does for a request of a match.

#### Scenario: Another list

- **WHEN** the server gives the list `othermall` in the place of the three words, D1 matches, and the edit screens of a login with the user name `othermall` and of one with `smplst` are opened
- **THEN** the first shows no choice, and the second shows it

#### Scenario: Answers that give no list

- **WHEN** a device that holds the three words asks again, and is answered 503, 404, 200 without `words`, 200 with a list that holds an empty text, one that holds ` smplst`, one that holds a text of 201 characters, one that holds a number, and one of 1,001 words, and gets no answer, while X is due
- **THEN** each time the match counts as one that went to its end, no tab is opened, and the edit screen of X shows the choice and that of a login with the user name `smplst` does not

#### Scenario: A server that no longer recognizes the device

- **WHEN** the match went to its end, and the request for the words is answered 401 with the time of the device
- **THEN** the connection is marked as ended, and no change begins

### Requirement: The words of the shops are kept under the key of the file

The device SHALL keep the list in `chrome.storage.local`, under a name that holds the identifier of the vault, as one ciphertext of AES-256-GCM under the key of the file with that identifier in the associated data, and take it out with the connection and before the connection gets another server. A list that does not open, or that does not have the form of an answer that fits, SHALL count as none.

#### Scenario: A list that another program wrote

- **WHEN** the item of the list is replaced by a list in clear without a word, by its own bytes with one byte changed, and by the list of another vault, and the edit screen of X is opened
- **THEN** each time it shows no choice

#### Scenario: A list under the name of another vault

- **WHEN** the stored list of one vault is opened with the key of its file and the identifier of another vault
- **THEN** it does not open

#### Scenario: A list of another form

- **WHEN** the stored list opens with the key of the file and the identifier of the vault, and holds a number, and in another run 1,001 words
- **THEN** each time it counts as none

#### Scenario: Another vault, and the first one again

- **WHEN** a connected device that holds the three words restores a backup of another vault, connects that one to a server that gives `othermall`, and then restores the first vault again
- **THEN** the list of the second vault holds `othermall` alone, and that of the first the three words

#### Scenario: Another server

- **WHEN** a device that holds the three words is ended by another device, its person connects it at the server of another company, and that server answers each `GET /api/words-of-the-shops` with 404
- **THEN** the device holds no list, and no change begins on it

#### Scenario: A device that ends itself

- **WHEN** the person of D1 presses `연결 끊기` at D1 and confirms, and the server takes it
- **THEN** `chrome.storage.local` holds no list

### Requirement: The words of the shops are shown nowhere

But for the ciphertext of its list, the extension SHALL write no word of the shops that the server gave to a storage, to a file, to a log, to a message of the extension or to a screen.

#### Scenario: Where the words are

- **WHEN** a device got the three words, X was due and changed, a login with the user name `smplst` was due, and each storage of the extension, the console of the background script and of its pages, each message between the parts of the extension and to the native host, the edit screen of X, and the file of the vault without that login are read
- **THEN** none holds one of the words, in clear, in base64 or in base64url

## MODIFIED Requirements

### Requirement: The build fails for a recipe of another form

The build SHALL fail, and name the file, when a recipe is not of the form of the requirement "A recipe holds hosts, the rules of a password and steps of a fixed set", and when one of these does not hold:

- The name of the file is an identifier of 1 to 32 lower-case letters, digits and hyphens.
- No other recipe names one of its hosts.
- Each address of an `open` is an `https` address, or an `http` address of `localhost` or `127.0.0.1`, whose host is one of its hosts.
- The first step is an `open`.
- One `press`, and no other step, is the sending step, and a `fill` of `userName`, of `presentPassword` and of `newPassword` each stand before it.
- An `expect` stands after the sending step and none before it, and the last step is an `expect`.

#### Scenario: Recipes of another form

- **WHEN** the extension is built with a recipe that has a field more, a further field inside a step, a step `run` with a text of code, an `open` without an address, a `press` without a selector, a `fill` of `note`, a `waitFor` with neither form, a `length` of 11 and of 65, no `sets`, a set `digit`, an empty `hosts`, a host `Example.com`, and a file that is no JSON
- **THEN** each build ends with a status other than 0 and names the file

#### Scenario: Hosts and addresses

- **WHEN** the extension is built with a recipe whose file is named `Test_Site.json`, with one whose name has 33 characters, with two recipes that name one host, with a recipe whose host is `*.example.com`, with one that opens a host that it does not name, and with one that opens `http://example.com/`
- **THEN** each build ends with a status other than 0 and names a file of it

#### Scenario: The order of the steps

- **WHEN** the extension is built with a recipe that starts with a `press`, with one without a sending step, with one that has two, with one whose sending step is a `fill`, with one that fills no `userName`, no `presentPassword` or no `newPassword` before it, with one that has an `expect` before it, and with one whose last step is a `waitFor`
- **THEN** each build ends with a status other than 0 and names the file

### Requirement: The extension takes its recipes from its build alone

The build SHALL write each recipe of `extension/recipes` with its identifier, and nothing else, into `recipes.json` of the built extension. The extension SHALL read its recipes from that file and from no other place.

#### Scenario: The recipes of a build

- **WHEN** the extension is built, and is built again with `VAULT_WORDS_FILE` as the path of a file of three words
- **THEN** each time `recipes.json` holds the recipe `test-site` as its file has it, no other one and no list of words

#### Scenario: A recipe that a storage or an entry holds

- **WHEN** a storage of the extension and the `change` of an entry hold a whole recipe for the host of that entry, for which the build has none, and the alarm comes
- **THEN** no tab is opened, and no request went to that host

### Requirement: The password of a shop of a customer is never changed

For a login that is of a shop of a customer, the edit screen SHALL show neither the choice `비밀번호 자동 변경` nor how a change stands, and no change SHALL begin, whatever its `change` holds. A save in the popup that makes a login one of a shop SHALL take `change` and `changeFailure` out, whichever period the person chose in that save. No change SHALL begin with a recipe that is of a shop of a customer.

#### Scenario: The user name and the address of a shop

- **WHEN** a file holds X with the user name `samplemall1`, with `SAMPLESTORE2@example.com`, with `smplst`, and with the address `https://smplst.example.com`, for which the extension has a recipe, each due, and the alarm comes for each
- **THEN** no tab is opened, the file has the bytes that it had, and the edit screen of each shows no choice

#### Scenario: The name and the note of a shop

- **WHEN** a file holds X with the name `관리자 SAMPLEMALL1`, in another run with a note of two lines whose second holds `smplst`, and in a third with the note `SMPLST` and a `change` of 90 days that is due by its mark, and the alarm comes for each
- **THEN** no tab is opened, and the file has the bytes that it had

#### Scenario: The edit screen of a login with the name or the note of a shop

- **WHEN** a person opens the edit screen of a login that the recipe `test-site` would serve, with the name `관리자 SAMPLEMALL1`, and in another run with a note of two lines whose second holds `smplst`, each with a `change` that failed an hour ago, and each without a `change`
- **THEN** each time the screen shows neither the choice nor when the next change comes

#### Scenario: A save that gives a login the word of a shop

- **WHEN** a person saves X, which holds a `changeFailure`, with the name `관리자 SAMPLEMALL1` and the choice as it stood, and in another run with a note of two lines whose second holds `smplst` and the choice `90일마다`
- **THEN** each time X holds neither `change` nor `changeFailure`, and the next alarm opens no tab

#### Scenario: A recipe of a shop

- **WHEN** the extension has a recipe that names the hosts `www.example.com` and `samplemall1.example.net`, and one that names `www.example.org` and opens `https://www.example.org/samplestore2`, a file holds a login without a word for `https://www.example.com` and one for `https://www.example.org`, each due with its recipe, and the alarm comes for each
- **THEN** no tab is opened, and the edit screen of each shows no choice

#### Scenario: A storage with another list of words

- **WHEN** each storage of the extension holds, in clear, under the names `recipes.json` and `words`, a list with `othermall` as its one word, X has the user name `smplst`, and the alarm comes
- **THEN** no tab is opened, and the edit screen of X shows no choice

### Requirement: A save after which the password can no longer be changed turns the change off

On a device that holds the words of the shops, when the recipe that `change` names does not serve the login after a save in the popup, or the login has no password after it, the save SHALL take `change` and `changeFailure` out, unless the person chose a period in that save and a recipe serves the login after it.

#### Scenario: Another site, no user name and no password

- **WHEN** a person saves X, which holds a `changeFailure`, with the address of a site that another recipe serves, with one that no recipe serves, without a user name, and without a password, each time with the choice as it stood
- **THEN** each time X holds neither `change` nor `changeFailure`, and the next alarm opens no tab

#### Scenario: Another site with another period

- **WHEN** a person saves X with the address of a site that another recipe serves and with `90일마다`, and with an address that no recipe serves and with `90일마다`
- **THEN** the first holds `change` with that other recipe and 90, and the second no `change`

### Requirement: Passwords are changed only on a connected device

A device that is not connected SHALL begin no change, whether or not the file holds `connectedAt`, and whichever browser was the connected one.

#### Scenario: A vault that never was connected

- **WHEN** X is due on a device that never was connected, and on one whose first connection waits, and the alarm comes
- **THEN** each time no tab is opened, no request is sent, and the file has the bytes that it had

#### Scenario: A connection without a server

- **WHEN** X is due on a device that the version `1.0.45` connected and whose connection holds no server, and the alarm comes, and comes again after the server was written into the connection and the device matched
- **THEN** a change begins at the second alarm alone

#### Scenario: A device that lost its connection

- **WHEN** X is due on D1, and the alarm comes after D2 ended D1, after the person of D1 ended it on its page and started the browser again, while its new connection waits, and after D1 was connected again
- **THEN** a change begins at the last of the four alone

#### Scenario: A second browser on the file of a connected one

- **WHEN** two browsers use the vault of one file, the first is connected, the second never was, X is due, and the alarm comes in the second
- **THEN** no tab is opened, and the file has the bytes that it had

#### Scenario: A backup on a device that is not connected

- **WHEN** a backup of the file of D1 with X is restored on a device that never was connected, and the alarm comes there
- **THEN** no tab is opened, and the file has the bytes that it had

### Requirement: The edit screen says how the change of a login stands

For a login with a `change` whose recipe serves it, the screen SHALL show, below the choice `비밀번호 자동 변경` and its description, the first of these that holds. For another login it SHALL show none of them. A time in the past SHALL be told from now for up to a month and as a date after that.

| What holds | The sentence |
| --- | --- |
| The password is unsure | no sentence |
| The password is being set | `지금 비밀번호를 바꾸고 있어요` |
| A count of 3 or more | `세 번 이어서 바꾸지 못해서 멈췄어요. 사이트에서 비밀번호를 바꾼 뒤 '비밀번호'에 입력해 주세요` |
| The login shares its sign-in with another one | `사이트와 아이디가 같은 항목이 또 있어서 바꾸지 않아요. 하나만 남겨 주세요` |
| The device is not connected | `이 기기가 계정에 연결되어 있지 않아서 바꾸지 않아요. 계정에 연결해 주세요` |
| A count of 1 or 2 | `지난번에 바꾸지 못했어요. <the time 24 hours after the failure> 뒤에 다시 바꿔요` |
| The login has `passwordChangedAt` | `마지막으로 바꾼 때: <time>` |
| None of these | `곧 처음으로 바꿔요` |

For a failure with a `step`, ` (<n>번째 단계)` SHALL stand after `멈췄어요` and after `못했어요`.

#### Scenario: Each sentence

- **WHEN** the edit screen of X is opened on 22 December 2026 in each state of the table, with the last failure at 15:00 of that day at the step 5, with the last change three days ago and on 7 October 2026, and without a last change
- **THEN** it shows the sentence of that state, with `세 번 이어서 바꾸지 못해서 멈췄어요 (5번째 단계).`, `지난번에 바꾸지 못했어요 (5번째 단계). 12월 23일 오후 3시 뒤에 다시 바꿔요`, `마지막으로 바꾼 때: 3일 전`, `마지막으로 바꾼 때: 10월 7일` and `곧 처음으로 바꿔요`

#### Scenario: A failure without a step

- **WHEN** the server refused the write of X, and the edit screen is opened
- **THEN** the sentence reads `지난번에 바꾸지 못했어요. ` and the time, without a number of a step

#### Scenario: Logins that are not changed

- **WHEN** a login that a recipe serves has no `change` and a last change three days ago, a second one has neither, and a third one has `change`, an empty password and no last change
- **THEN** the edit screen of each shows none of the sentences

### Requirement: A device without the words of the shops changes no password

On a device that does not hold the words of the shops no change SHALL begin, and the edit screen SHALL show neither the choice `비밀번호 자동 변경` nor how a change stands.

#### Scenario: Devices without a list

- **WHEN** a file holds X, and the alarm comes on a device that holds no connection, and on a connected one that matched and whose server answered each `GET /api/words-of-the-shops` with 404
- **THEN** each time no tab is opened, the file has the bytes that it had, and the edit screen of X, which holds a `changeFailure` of an hour ago, shows no choice `비밀번호 자동 변경` and none of the sentences on how a change stands

#### Scenario: A list without a word

- **WHEN** the server of the second device then answers with a list without a word, X has the user name `smplst`, and the alarm comes
- **THEN** a change begins for X

### Requirement: A device without the words of the shops leaves `change` as it is

A save in the popup on a device that does not hold the words of the shops SHALL leave the `change` of the login as it is.

#### Scenario: Another field of a login with `change`

- **WHEN** D1 holds no words because its server answered 404 to it, D1 and D2 hold X, the note of X is changed and saved on D1, and in a second run its address, and D1 matches and then D2
- **THEN** each time the file of D1 and that of D2 hold X with what was saved and with `change` as it was
