# passwords-that-the-vault-changes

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

## Requirements

### Requirement: A recipe holds hosts, the rules of a password and steps of a fixed set

A recipe SHALL hold `hosts`, `password` and `steps`, and nothing else. `hosts` SHALL name each host exactly, in lower case, with its port where it has one. `password` SHALL hold `length`, from 12 to 64, `sets`, one or more of `lower`, `upper` and `digits`, and, where the site takes symbols, `symbols`, a text of the symbols that it takes. Each step SHALL be one of these:

| Step | What it holds |
| --- | --- |
| `open` | an address |
| `fill` | `userName`, `presentPassword` or `newPassword`, and a `selector` |
| `press` | a selector, and `sendsNewPassword: true` at the sending step |
| `waitFor` | a `selector` or a `text` |
| `expect` | a `selector` or a `text` that shows that the change was taken |

#### Scenario: The recipe of the repository

- **WHEN** the extension is built with a recipe that has each of the five steps, a `waitFor` and an `expect` of either form, and `symbols`
- **THEN** the build ends with 0, and the extension reads the recipe with each step in its order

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

### Requirement: The changes need no further permission

The manifest SHALL name for the changes no permission and no host beyond those that it names for the fill, the lock and the match.

#### Scenario: The manifest

- **WHEN** the manifest of the built extension in which the change of X runs to its end is read
- **THEN** its `host_permissions` are `https://*/*`, `http://localhost/*` and `http://127.0.0.1/*`, its `permissions` are `storage`, `activeTab`, `scripting`, `alarms`, `idle` and `nativeMessaging`, and it has no `optional_permissions`

### Requirement: The edit screen offers the change for a login that a recipe serves

The screen that edits a login SHALL show, below the field for a new password, the choice `비밀번호 자동 변경` with `안 함`, `30일마다` and `90일마다` and the description `금고가 열려 있을 때 사이트에서 새 비밀번호로 바꿔요`, when the file holds the login with a password and a recipe serves it. What the person types into the open screen SHALL not change whether the choice is shown. The choice SHALL stand at the period of `change` when the recipe that `change` names serves the login, and at `안 함` otherwise. On the screen of a new entry and of every other entry the popup SHALL show no such choice.

#### Scenario: Logins with and without a recipe

- **WHEN** the edit screen is opened for a login with the address `http://localhost:47318` and a user name and without `change`, for X, and for one with 90 days
- **THEN** each shows the choice below `새 비밀번호` with its description, at `안 함`, at `30일마다` and at `90일마다`

#### Scenario: Entries that no recipe serves

- **WHEN** the edit screen is opened for a login with the address `http://localhost:47319`, for one with `http://127.0.0.1:47318`, for one with `https://www.example.com` while a recipe names `example.com`, for X without a user name, for X with an empty password, for a key with the address `https://localhost:47318/`, and for a new entry
- **THEN** none shows the choice

#### Scenario: Another address that is typed

- **WHEN** the person types `https://www.example.com`, which no recipe serves, into the open screen of X, and types `http://localhost:47318` into that of a login for `https://www.example.com`
- **THEN** the first shows the choice, and the second does not

#### Scenario: A `change` with the recipe of another site

- **WHEN** a login that `test-site` serves holds `change` with a recipe that serves another site and 30 days, and its edit screen is opened
- **THEN** the choice stands at `안 함`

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

### Requirement: A change begins for no key and for no login without a password

No change SHALL begin for an entry of the kind `key`, for a login whose password is empty, for a login that the recipe of its `change` does not serve, and for one whose `change` names a recipe that the extension does not have or a period other than 30 and 90.

#### Scenario: Entries with `change` that are left

- **WHEN** a file holds a key with `change`, a login with an empty password, one whose address was changed to another site, one with the recipe `gone`, and one with 7 days, each else as X, and the alarm comes for each
- **THEN** no tab is opened, and the file has the bytes that it had

### Requirement: A login that shares its sign-in with another one is not changed

Two logins share a sign-in when their user names are the same, read without regard to case, and the hosts of their addresses are hosts of one recipe. While the file holds two such logins, no change SHALL begin for either.

#### Scenario: Two entries of one sign-in

- **WHEN** the file holds X and a second login with `change`, the address `http://localhost:47318/login` and the user name `Alice@example.com`, both are due, and the alarm comes, and comes again after the second one was deleted
- **THEN** the first alarm opens no tab, and the second one begins a change for X

#### Scenario: Two hosts of one service

- **WHEN** a recipe names the hosts `localhost:47318` and `localhost:47320`, the file holds X and a login without `change` with the address `http://localhost:47320` and the user name of X, and the alarm comes
- **THEN** no tab is opened

#### Scenario: The old entry of a move

- **WHEN** the file holds X, which the person moved to `플리앤드`, and the old entry of that move with the field `movedTo`, and the alarm comes
- **THEN** a change begins for X

#### Scenario: Another user name at the same site

- **WHEN** the file holds X and a login with the same address and the user name `bob@example.com`, and the alarm comes
- **THEN** a change begins for X

### Requirement: A save with another choice turns the change on or off

When a person saves the edit screen with another choice of `비밀번호 자동 변경` than the one at which it stood, the popup SHALL write `change` with the recipe that serves the login after the save and the chosen period, or take `change` out for `안 함`, and take `changeFailure` out.

#### Scenario: On, another period and off

- **WHEN** a person saves a served login without `change` with `30일마다`, then with `90일마다`, and, after a change of it failed, with `안 함`
- **THEN** the entry holds `change` with `test-site` and 30, then with 90, and then neither `change` nor `changeFailure`, and its other fields but `updatedAt` are as they were

#### Scenario: Another field alone

- **WHEN** the note of X, which holds a `changeFailure`, is changed and saved
- **THEN** X holds `change` and `changeFailure` as before

### Requirement: A save after which the password can no longer be changed turns the change off

On a device that holds the words of the shops, when the recipe that `change` names does not serve the login after a save in the popup, or the login has no password after it, the save SHALL take `change` and `changeFailure` out, unless the person chose a period in that save and a recipe serves the login after it.

#### Scenario: Another site, no user name and no password

- **WHEN** a person saves X, which holds a `changeFailure`, with the address of a site that another recipe serves, with one that no recipe serves, without a user name, and without a password, each time with the choice as it stood
- **THEN** each time X holds neither `change` nor `changeFailure`, and the next alarm opens no tab

#### Scenario: Another site with another period

- **WHEN** a person saves X with the address of a site that another recipe serves and with `90일마다`, and with an address that no recipe serves and with `90일마다`
- **THEN** the first holds `change` with that other recipe and 90, and the second no `change`

### Requirement: The alarm begins a change for a login that is due

While the vault is open and the browser has a window, an alarm of the background script SHALL come each ten minutes and begin a change for a login that is due. A login with `change` is due when it holds the mark that its password is to be changed, when it has no `passwordChangedAt`, and when `days` days passed since `passwordChangedAt`.

#### Scenario: The time between two alarms

- **WHEN** the background script starts
- **THEN** Chrome holds an alarm of the changes with a period of ten minutes

#### Scenario: The period

- **WHEN** the last change of X was 29 days and 23 hours ago and the alarm comes, and 30 days ago and the alarm comes, and with 90 days in `change` 89 days ago and 90 days ago
- **THEN** a change begins at the second and at the fourth alarm alone

#### Scenario: A login without a last change

- **WHEN** a person turns the change on for a login without `passwordChangedAt`, and the alarm comes
- **THEN** a change begins for it

#### Scenario: A login with the mark

- **WHEN** the last change of X was yesterday, X holds `passwordToChangeSince`, and the alarm comes
- **THEN** a change begins for X

#### Scenario: A mark without `change`

- **WHEN** a login that a recipe serves holds `passwordToChangeSince` and no `change`, and the alarm comes
- **THEN** no tab is opened

#### Scenario: A locked vault and a browser without a window

- **WHEN** X is due, and the alarm comes while the vault is locked, and while the browser runs without a window
- **THEN** no tab is opened, and the file has the bytes that it had

### Requirement: One change runs at a time

An alarm SHALL begin a change for one login at most, and none while a change of this extension runs.

#### Scenario: Two logins that are due

- **WHEN** X and a second login of the test site with the user name `bob@example.com` are due, the alarm comes twice while the first change runs, and once after it ended
- **THEN** one tab is opened for the first alarm, none for the second, and one for the third, for the other login

### Requirement: An alarm passes over a login for which no change may begin

An alarm SHALL take the first due login of the file for which a change may begin, and pass over each due one before it for which a requirement of this spec lets none begin at that alarm.

#### Scenario: A login of a company that cannot be changed now

- **WHEN** the first due login of the file of E1 is one of A, whose state is answered 418, the second one failed an hour ago, the third one is of the person of E1, and the alarm comes
- **THEN** a change begins for the third, and the two others are as they were

### Requirement: No change begins for a login that holds a password being set

No change SHALL begin for a login with the field `passwordBeingSet`, whichever device wrote it and however old it is. The field SHALL be read for this in the file as it stands at the write that would set it.

#### Scenario: Another device began a minute ago, and one an hour ago

- **WHEN** D1 took from the account X with a `passwordBeingSet` of D2 that is one minute old, and one that is an hour old, and the alarm of D1 comes
- **THEN** each time D1 opens no tab, and its file has the bytes that it had

#### Scenario: Two browsers on one file

- **WHEN** two browsers use the vault of one file, X is due, and the alarm comes in both, so that both read the file before either wrote it
- **THEN** one of them writes `passwordBeingSet` and opens a tab, and the other opens none

### Requirement: The file says that its vault was connected

When a device becomes connected, and before a match for which the file does not hold the field, the device SHALL write `connectedAt` with the time into the file. Where the file holds the field, the device SHALL leave it as it is, also when the connection ends.

#### Scenario: The first connection

- **WHEN** a device with a vault that never was connected becomes connected, and its connection is then ended on its page
- **THEN** the file holds `connectedAt` with the time of the connection after both, and each other field but `updatedAt` as before

#### Scenario: A device that was connected before this part

- **WHEN** a connected device has a file without `connectedAt`, and its vault is opened
- **THEN** the file holds `connectedAt` before the first request of the match

#### Scenario: Two connected browsers on one file

- **WHEN** two browsers use the vault of one file, the first is connected and matched, and the second becomes connected a day later
- **THEN** `connectedAt` holds the time that the first one wrote

### Requirement: Each program that writes the file keeps `connectedAt`

The vault program and the extension SHALL write `connectedAt` as they read it, and a restore SHALL write what the backup holds of it. The vault program SHALL add it to no file, and `vault key run` SHALL read a file with it as one without it.

#### Scenario: Each command and each write of the extension

- **WHEN** a file has `connectedAt`, `vault login add`, `vault login remove`, `vault key add --vault`, `vault key remove --vault`, `vault master change`, `vault master recovery-key` and `vault master recover` are run on it, an entry is saved in the popup, the master password is changed there, a passkey is added, and a backup of the file is restored
- **THEN** after each the file holds `connectedAt` with the value that it had

#### Scenario: A backup with another time and one without a time

- **WHEN** a file has `connectedAt`, and a backup of it whose `connectedAt` is another time is restored, and in another run a backup without the field
- **THEN** the file holds the time of the backup in the first run, and no such field in the other

#### Scenario: A file without the field

- **WHEN** `vault login add`, `vault login remove`, `vault key add --vault`, `vault key remove --vault`, `vault master change`, `vault master recovery-key` and `vault master recover` are run on a file without `connectedAt`
- **THEN** the file has no such field after each

#### Scenario: A run of a key

- **WHEN** a file has `connectedAt` and a key, and `vault key run` names the key
- **THEN** the command of the run is served with the key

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

### Requirement: A connected device begins a change after a match that went to its end

When a login is due on a connected device, the device SHALL first run a match, and begin the change only when that match went to its end and the login is still due in the file after it. For a login of a company it SHALL also need that the company match of that company went to its end and that the device shares the entries of the company.

#### Scenario: Another device was first

- **WHEN** X is due on D1 and on D2, D2 changed its password and matched, and the alarm of D1 comes
- **THEN** D1 matches, holds X with the new password, and opens no tab

#### Scenario: A server that is away

- **WHEN** X is due on D1, `GET /api/entries` is answered 503, and the alarm comes
- **THEN** no tab is opened, the file has the bytes that it had, and the next alarm with a match that goes to its end begins the change

#### Scenario: A login of a company

- **WHEN** a login of A that is due is in the file of E1, and the alarm comes while E1 waits for the key of the newest generation, while the state of A is answered 418, and while E1 shares the entries of A
- **THEN** a change begins at the last alone

### Requirement: A new password follows the rules of its recipe

The new password SHALL have the `length` of the recipe, hold one character or more of each of its `sets` and of its `symbols`, and hold no other character. Each random choice for it SHALL come from `crypto.getRandomValues`.

#### Scenario: A thousand passwords

- **WHEN** a thousand passwords are made for a recipe with `length` 12, the three sets and the symbols `!-_`, and a thousand for one with `lower` alone
- **THEN** each has 12 characters, each of the first holds a lower-case letter, a capital letter, a digit and one of the three symbols and nothing else, each of the second holds lower-case letters alone, no two are the same, and each allowed character occurs

#### Scenario: The source of the randomness

- **WHEN** two passwords are made for one recipe while `crypto.getRandomValues` gives the same values for both, and one more while it gives others, and `Math.random` throws
- **THEN** the first two are the same, the third is another, and none fails

### Requirement: The new password is in the file before the site is touched

A change SHALL write the new password and the time into `passwordBeingSet` of the login before it opens a tab, and leave the present password as it is. When the file cannot be written, it SHALL end without opening one.

#### Scenario: The file at the first request of the site

- **WHEN** X is due, the alarm comes, and the file is read at the first request that the test site gets
- **THEN** X has the password `old-secret-1` and `passwordBeingSet` with a password of the form of the recipe and the time of the write

#### Scenario: A vault program that does not write

- **WHEN** X is due, and the vault program answers the write with an error
- **THEN** no request went to the test site

### Requirement: The server holds the new password before a connected device touches the site

A connected device SHALL match after it wrote `passwordBeingSet`, and open the tab only when its agreement for the login then has the digest of the content with that field. A login of a company SHALL need the agreement of the company match.

#### Scenario: The account at the first request of the site

- **WHEN** X is due on D1, the alarm comes, and the entries of the account are opened at the first request that the test site gets
- **THEN** the newest version of X holds the `passwordBeingSet` that the file of D1 holds

#### Scenario: A turn in between

- **WHEN** a login of A is due on D1, E1 adds the next generation before the `PUT` of the login, that `PUT` is answered 409, and the further run sends the login under the new generation
- **THEN** the test site gets its first request after that second `PUT` was answered 200

### Requirement: A new password that the server did not take ends the change

When the server refused the write of the login with another answer than 409 or 503, and when the ciphertext of the login is over the size, the change failed before its sending step. When that agreement does not come for another reason, the device SHALL take `passwordBeingSet` out of each entry in which it holds the new password, write no failure, and end the change.

#### Scenario: The server goes away before the write

- **WHEN** the match before the change went to its end, and the `PUT` of X is answered 503
- **THEN** no request went to the test site, X holds no `passwordBeingSet` and no `changeFailure`, and the first alarm after the server is back begins a change

#### Scenario: An answer that was lost

- **WHEN** the server took the `PUT` of X, the answer did not reach D1, and D1 matches again
- **THEN** no request went to the test site, and the file of D1 holds X once, with the `passwordBeingSet` that the account holds

#### Scenario: A write that is refused

- **WHEN** the `PUT` of X is answered 400, and when the note of X makes its ciphertext larger than 65,536 bytes
- **THEN** each time no request went to the test site, X holds no `passwordBeingSet`, and `changeFailure` with the count 1 and no `step`

### Requirement: Of two devices that begin at once one gives way

When a device finds after the match that its file no longer holds the password that it was to set, because another device wrote a password into the login of the account, as the present one or as the one that is being set, it SHALL end the change without opening a tab and without writing a failure.

#### Scenario: Two devices with one alarm

- **WHEN** X is due on D1 and D2, both wrote a `passwordBeingSet`, the server takes the `PUT` of D1 and answers that of D2 with 409, and D2 matches again
- **THEN** the test site gets requests from D1 alone, the file of D2 holds X once, with the `passwordBeingSet` of D1 and no `changeFailure`, and no entry with `에서 바꾼 것)`

### Requirement: The steps run in a tab of their own that is closed after them

A change SHALL open one tab that is not the active one, run each step in it in the order of the recipe, and close it when the change ends, however it ends. It SHALL change nothing in another tab.

#### Scenario: A person at work in another tab

- **WHEN** a person types into a page of the test site in the active tab while a change of X runs to its end
- **THEN** that tab stayed active, its field holds what the person typed and has the focus, and the browser has the tabs that it had before the change

#### Scenario: A change that fails

- **WHEN** a selector of a step matches nothing, and when the expected text does not come
- **THEN** each time the tab of the change is closed

### Requirement: What the tab of a change opens is closed at once

The browser does not say which tab opened another one from a tab that is not active. So the extension SHALL take a tab or a window for one that the page of the tab of a change opened when it appears within one second of a press of a step and shows an address of a host of the recipe that the extension may read. It SHALL close such a tab or window at once, make the tab active again that the person had, and go on with the steps in the tab of the change. It SHALL close none while the tab that the person had active at that press shows a host of the recipe, because a tab that appears then can be one that the person opened from that page. It SHALL close no other tab.

#### Scenario: A press that opens a tab, and one that opens a window

- **WHEN** a person has a page in the active tab, and the button of the sign-in of the test site opens a page in a new tab, and in a second run a window, beside the sign-in
- **THEN** each time the change runs to its end, the browser has the tabs and the windows that it had before the change, and the tab of the person is active

#### Scenario: What a press opened while the change still runs

- **WHEN** a person has a page in the active tab, the button of the sign-in opens a page of the test site in a new tab, and in a second run in a window, and the page after the sign-in does not come yet
- **THEN** each time the new tab or window is gone and the tab of the person is active while the step after that press still waits, and the change goes on once the page comes

#### Scenario: A tab that appears while the person is at the site

- **WHEN** the active tab of the person shows a page of the test site, and within one second of a press of a step a tab with a page of the test site appears, and in a second run a window
- **THEN** that tab and that window stay open, and the change goes on in its own tab

#### Scenario: Tabs that are not of the change

- **WHEN** a person has a page of another site in the active tab, and within one second of a press of a step a tab with a page of another site appears, and two seconds after a press a tab with a page of the test site
- **THEN** both stay open

### Requirement: A step acts only on a page of a host of the recipe

At each step the extension SHALL run its code in the page of the tab only when the tab shows an address whose host is one of the `hosts` of the recipe, over `https` or on `localhost` or `127.0.0.1`. The code that fills or presses SHALL read the host of its page itself, and do nothing and give no value to the page when it is another one. While the tab shows another host the step SHALL wait.

#### Scenario: A redirect to another host

- **WHEN** the page of the new password is answered with a redirect to `http://127.0.0.1:47318`, which serves the same page, and the change runs
- **THEN** no field of that page gets a value, no button of it is pressed, and the change failed before its sending step

#### Scenario: A host of the recipe without `https`

- **WHEN** a recipe names `www.example.com`, and its page of the new password is shown over `http`
- **THEN** no field of that page gets a value, no button of it is pressed, and the change failed before its sending step

#### Scenario: A page that leaves between the look and the fill

- **WHEN** the tab showed a host of the recipe, and the code that fills runs in a page of another host
- **THEN** it reads and changes no element of that page

#### Scenario: A way over another host

- **WHEN** the sign-in of the test site goes over `http://127.0.0.1:47318` and comes back to `http://localhost:47318` after two seconds
- **THEN** the change goes on, and the page of `127.0.0.1` got no value

### Requirement: A fill takes the one field that its selector matches

A `fill` SHALL set the value when its selector matches exactly one element of the page of the tab itself, and that element is a field that is shown, takes input, and, for a password, is of the type `password`. It SHALL set it as the fill of a sign-in does, so that the page gets the events `input` and `change`. It SHALL look into no frame of the page. While that does not hold, the step SHALL wait.

#### Scenario: One field

- **WHEN** the sign-in page of the test site has one field for each selector, and its script writes down the events
- **THEN** each field holds its value, and the page got `input` and `change` for each

#### Scenario: Pages with another field

- **WHEN** the selector of the new password matches two fields, a hidden one, a disabled one, one of the type `text`, and one inside a frame alone
- **THEN** each time no field of the page gets the new password, and the change failed before its sending step

#### Scenario: A field that comes later

- **WHEN** the field of the new password comes three seconds after the step began, and, in a second run, is enabled three seconds after it
- **THEN** each time the field holds the new password, and the change goes on

### Requirement: A field that does not keep what was filled fails the change before it is sent

After a `fill` set its value it SHALL read the field again, and before the sending step presses it SHALL read again the field of each `fill` of `newPassword` before it. When such a field is not there or holds another value than the one that was filled, that step has failed at once, and the sending step presses nothing.

#### Scenario: A page that cuts the new password

- **WHEN** the page of the new password cuts the value to 16 characters at the event `input`, while the recipe asks for 20
- **THEN** the test site gets no request with a new password, X has the password `old-secret-1` and no `passwordBeingSet`, and `changeFailure` names the `fill`

#### Scenario: A page that changes the new password later

- **WHEN** the page cuts the value one second after the `fill`, before the sending step begins
- **THEN** the test site gets no request with a new password, and `changeFailure` names the sending step

### Requirement: A press clicks the one element that its selector matches

A `press` SHALL click the element when its selector matches exactly one element of the page of the tab itself that is shown and not disabled, and SHALL wait while that does not hold. It SHALL click once.

#### Scenario: A button that is enabled later

- **WHEN** the button of the sending step is disabled until both fields hold a value, and for one second after that
- **THEN** the test site gets one request with the new password

#### Scenario: Buttons that do not count

- **WHEN** the selector of the sending step matches two buttons, a hidden one, and one inside a frame alone
- **THEN** each time the test site gets no request with the new password, and the change failed before its sending step

### Requirement: A step that is not done in time has failed

A step SHALL have failed when it is not done 30 seconds after it began. No step SHALL begin later than 10 minutes after the `since` of the change.

#### Scenario: A page that is late, and one that is too late

- **WHEN** the element of a `waitFor` comes 29 seconds after the step began, and 31 seconds after it
- **THEN** the change goes on in the first case, and the step has failed in the second

#### Scenario: A computer that slept

- **WHEN** the computer sleeps for an hour before the sending step of a change, and wakes
- **THEN** no further step begins, and the change failed before its sending step

### Requirement: The expected thing is not there before the sending step

Before the sending step presses, the page SHALL show neither the selector nor the text of the first `expect` after it. While the page shows it, the step SHALL press nothing and wait.

#### Scenario: A page that shows the expected thing from the start

- **WHEN** the page of the new password shows the text of the `expect` before anything was sent, and, in a second run, an element that the selector of the `expect` matches
- **THEN** each time the test site gets no request with the new password, and the change failed before its sending step

#### Scenario: An expected text that goes away

- **WHEN** the page of the new password shows the text of the `expect` for three seconds after the sending step began
- **THEN** the test site gets one request with the new password, after those three seconds

### Requirement: The sending step begins only while the login is as the change found it

Before the sending step presses, the device SHALL read the file. When the login is gone or has no `change`, or its address, its user name or its present password is another than the change began with, or its `passwordBeingSet` another than the change wrote, it SHALL press nothing, take `passwordBeingSet` out of each entry in which it holds the new password, write no failure and end the change.

#### Scenario: A person who edits the login meanwhile

- **WHEN** a change of X waits for the page of the new password, and the person saves another password for X in the popup, or deletes X
- **THEN** the test site gets no request with the new password, X holds what the person saved, or is gone, and no failure is written

#### Scenario: A person who turns the change off, or saves another sign-in

- **WHEN** a change of X waits for the page of the new password, and the person saves X with `안 함`, with the user name `bob@example.com`, or with the address `https://www.example.com`
- **THEN** each time the test site gets no request with the new password, and X has the password `old-secret-1`, what the person saved, and neither `passwordBeingSet` nor `changeFailure`

#### Scenario: Another password being set

- **WHEN** a change of X waits for the page of the new password, and the file gets another password in the `passwordBeingSet` of X, as from another device
- **THEN** the test site gets no request with the new password of the change, and X holds that other `passwordBeingSet` as before

#### Scenario: A login that moved meanwhile

- **WHEN** D1 shares the entries of A, a change of X waits for the page of the new password, and the person moves X to `플리앤드` in the popup
- **THEN** the test site gets no request with the new password, and neither the moved login nor its old entry holds `passwordBeingSet` or `changeFailure`

### Requirement: A change that the site took makes the new password the present one

When each step is done, the change SHALL set the present password to the new one, keep the one before, set `passwordChangedAt` to `since`, and take out `passwordBeingSet`, `changeFailure` and `passwordToChangeSince`, the last one unless its time is later than `since`. It SHALL leave every other field but `updatedAt` as the file holds it at the write.

#### Scenario: A change from its beginning to its end

- **WHEN** X, which holds the mark, a failure and a field that the extension does not know, is due, the test site takes `old-secret-1` for `alice@example.com`, and the alarm comes
- **THEN** the test site takes the password of X and no longer `old-secret-1`, and X holds `passwordKept` with `old-secret-1` and the time 30 days after the beginning, `passwordChangedAt` with the time of the beginning, `change` and the unknown field as before, and none of the three other fields

#### Scenario: The note is changed during the change

- **WHEN** the person saves another note for X while the steps run
- **THEN** X holds that note and the new password

#### Scenario: The key of the company turns during the change

- **WHEN** a login of A is changed on D1, a person leaves A after the test site got the new password, and a match of D1 marks the login with the time of the new generation before the change ends
- **THEN** the login has the new password and the mark, and the next alarm begins a change for it

### Requirement: Each password that is replaced is kept for 30 days

Where this spec keeps a password, it SHALL be added to `passwordKept` as the last one, with an `until` 30 days after the `since` of the change, and each one that the list holds SHALL stay as it is. The list SHALL hold ten passwords at most: with an eleventh the one with the earliest `until` SHALL go.

#### Scenario: Two changes within 30 days

- **WHEN** X keeps `older-secret-0` until ten days from now, holds the mark, and a change of it is taken
- **THEN** `passwordKept` holds `older-secret-0` with the `until` that it had and then `old-secret-1` with one 30 days after the beginning of the change

#### Scenario: An eleventh password

- **WHEN** X keeps ten passwords, and a change of it is taken
- **THEN** `passwordKept` holds ten, without the one with the earliest `until` and with `old-secret-1` as the last

### Requirement: A password that the site took is written whatever became of the login

When each step after the sending step is done and the file no longer holds the login as the change left it, the device SHALL still write the new password. Each entry that holds it in `passwordBeingSet`, one under another identifier and the old entry of a move among them, SHALL get what the requirement "A change that the site took makes the new password the present one" says. Where the login has another present password and no `passwordBeingSet`, that password SHALL be kept. Where the login is gone, the device SHALL add it again as it was at the beginning of the change, with what the change writes, unless it is a login of a company whose entries the device no longer shares. Where the new password is the present one already, the device SHALL write nothing.

#### Scenario: A login that moved to a company

- **WHEN** D1 shares the entries of A, and its person moves X to `플리앤드` in the popup after the sending step and before the expected text
- **THEN** the moved login and its old entry have the new password, and after two matches the file of D1 holds the login once, with the company A

#### Scenario: Another password that was typed after the sending step

- **WHEN** the person saves the password `typed-secret-3` for X after the sending step and before the expected text
- **THEN** X has the new password, and `passwordKept` holds `typed-secret-3`

#### Scenario: A login that was deleted after the sending step

- **WHEN** the person deletes X after the sending step and before the expected text
- **THEN** the file holds X with the new password

#### Scenario: A device that left the company meanwhile

- **WHEN** a match removes the entries of A from E1 after the sending step of a login of A
- **THEN** the file of E1 holds no entry of A, and the file of D1 holds the login with the new password in `passwordBeingSet`

#### Scenario: A login that another device settled first

- **WHEN** D2, whose clock is 15 minutes ahead, took X with its `passwordBeingSet`, its person presses `새 비밀번호 쓰기`, D2 matches, and a match brings X to D1 before the expected text comes there
- **THEN** D1 writes nothing to its file at the end of the change, and X has the new password in it once

### Requirement: The other devices get the new password with their next match

What a change writes SHALL reach the other devices of the person, and for a login of a company those of its members, with the matches that follow the write.

#### Scenario: Another device of the person

- **WHEN** X is changed on D1, D1 matches, and then D2, which held X with `old-secret-1`
- **THEN** the file of D2 holds X once, with the new password, and with the `passwordKept` and the `passwordChangedAt` of D1

#### Scenario: A member whose vault was locked

- **WHEN** a login of A is changed on D1 while the vault of E1 is locked, and the vault of E1 is opened
- **THEN** after the match of E1 its file holds the login with the new password, the kept one and the same `passwordChangedAt` as that of D1, once, and the alarm of E1 begins no change for it

### Requirement: A change that failed before its sending step leaves the login with a failure

When a step before the sending step or the sending step itself failed before it pressed, the device SHALL take `passwordBeingSet` out and write `changeFailure` with the time, the number of that step, and a count one higher than before. The present password SHALL stay as it is.

#### Scenario: The site does not take the present password

- **WHEN** the test site refuses `old-secret-1`, so that the element after the sign-in does not come
- **THEN** X has the password `old-secret-1`, no `passwordBeingSet`, and `changeFailure` with the time, the count 1 and the number of the `waitFor` after the sign-in, and the test site got no new password

#### Scenario: A sending step that failed before it pressed

- **WHEN** X holds a `changeFailure` with the count 1, and the button of the sending step stays disabled at the next change
- **THEN** X has no `passwordBeingSet`, and `changeFailure` with the time of this failure, the count 2 and the number of the sending step

### Requirement: The next try comes 24 hours after a failure

No change SHALL begin for a login within 24 hours after the `at` of its `changeFailure`.

#### Scenario: A failure a day ago

- **WHEN** a change of X failed, and the alarm comes 23 hours and 24 hours after it
- **THEN** a change begins at the second alone

### Requirement: Three failures in a row stop the changes of a login

With the third failure in a row the device SHALL also give the login the mark that its password is to be changed, with the time of the failure, unless it has the mark. For a login with a count of 3 or more no change SHALL begin.

#### Scenario: Three failures

- **WHEN** three changes of X failed, each a day after the other, and the alarm comes a day and 31 days after the third
- **THEN** X holds `passwordToChangeSince` with the time of the third failure and `changeFailure` with the count 3, and no tab is opened

#### Scenario: A third failure of a login with the mark

- **WHEN** X holds the mark with a time a week ago and `changeFailure` with the count 2, and its next change fails
- **THEN** X holds the count 3 and the mark with the time that it had

#### Scenario: A change that is taken between failures

- **WHEN** two changes of X failed, the third was taken, and the one 30 days later failed
- **THEN** `changeFailure` has the count 1, and X has no mark

#### Scenario: The person sets the change again

- **WHEN** X holds the count 3, and the person saves it with `90일마다`
- **THEN** X holds no `changeFailure`, and the next alarm begins a change

#### Scenario: The person changed the password

- **WHEN** X holds the count 3, and the person saves another password in the popup
- **THEN** X holds `change`, no `changeFailure` and no mark, and the first alarm 30 days later begins a change

### Requirement: A change that was cut leaves both passwords

When the sending step was pressed and a later step failed, when the tab of the change was closed at any step, when the vault locked during the change, when the file could not be written at its end, and when the background script or the browser ended during it, the login SHALL keep its present password and its `passwordBeingSet`, and no failure SHALL be written. No further step SHALL run for that change. A sending step of which the extension does not learn whether it pressed SHALL count as pressed.

#### Scenario: The expected text does not come

- **WHEN** the test site takes the new password and answers with another text than the expected one, and when it refuses the new password
- **THEN** each time X has the password `old-secret-1` and `passwordBeingSet` with the password that the test site got, and no `changeFailure`

#### Scenario: A press without an answer

- **WHEN** Chrome answers the code of the sending step with an error, because the page went away, and the expected text does not come
- **THEN** X holds both passwords, and no `changeFailure`

#### Scenario: A tab that the person closes

- **WHEN** the tab of a change is closed at the sign-in, and after the sending step
- **THEN** each time X holds both passwords and no `changeFailure`

#### Scenario: A lock

- **WHEN** the vault locks while a change waits for the page of the new password
- **THEN** the test site gets no request after the lock, the tab is closed, and X holds both passwords and no `changeFailure` when the vault is opened

#### Scenario: A file that cannot be written at the end

- **WHEN** the expected text came, and the vault program answers the write with an error
- **THEN** X holds both passwords and no `changeFailure`, and the tab is closed

#### Scenario: The background script or the browser ends

- **WHEN** the background script is stopped after the sending step, and in a second run the browser is ended there and started again, and the vault is opened and the alarm comes after it
- **THEN** each time X holds both passwords and no `changeFailure`, and no change begins for it

### Requirement: A tab that a cut change left is closed

When the background script starts, and at each alarm, the extension SHALL close the tab of a change that no longer runs. For this it SHALL keep the number of that tab in `chrome.storage.session`. It SHALL leave a tab that the browser opens again after it ended.

#### Scenario: A background script that was stopped

- **WHEN** the background script is stopped while the tab of a change is open, and starts again
- **THEN** that tab is closed, and each other tab is open

#### Scenario: A tab that Chrome did not close

- **WHEN** Chrome answers the closing of the tab at the end of a change with an error, and the next alarm comes
- **THEN** that tab is closed, and each other tab is open

#### Scenario: A browser that opens its tabs again

- **WHEN** the browser ends during a change and opens each of its tabs again at its start, and the alarm comes
- **THEN** each of those tabs is open, and no step ran in one of them

### Requirement: The extension does not reload itself during a change

While a change runs, the extension SHALL not reload itself for an installed update, and SHALL do so at the first check after the change ended.

#### Scenario: An update that was installed

- **WHEN** the installed manifest has another version than the loaded one, a change runs, and a page asks for the state of the icon in its field, as the page of the change itself does
- **THEN** the extension is not reloaded before the change ended, and is reloaded at the next such question after it

### Requirement: A change is no use of the vault

A change SHALL not count as a use of the vault that puts off its automatic lock.

#### Scenario: The automatic lock

- **WHEN** a change runs to its end in a vault that locks by itself at a set time
- **THEN** that time is what it was before the change

### Requirement: The edit screen asks which password the site takes

When the password of a login is unsure, the screen that edits it SHALL show, above the field `이름`, `비밀번호를 바꾸다가 멈췄어요. 사이트에 로그인되는 비밀번호를 골라 주세요`, then a row `저장된 비밀번호` with the present password and a row `새 비밀번호` with the one that was being set, each hidden and with the button `보기`, which shows it and becomes `숨기기` as at the present password of another login, and with the button `채우기` when the page of the active tab is one that the login fills, which fills it as `채우기` in the list does, then the buttons `저장된 비밀번호 쓰기` and `새 비밀번호 쓰기`, and then `둘 다 로그인되지 않으면 사이트에서 비밀번호를 다시 정한 뒤 아래에 입력해 주세요`. The other row `저장된 비밀번호` of the screen SHALL not be shown then, and the screen SHALL have no button that copies a password. The part SHALL be shown whether or not a recipe serves the login, and SHALL not be shown while the password is being set.

#### Scenario: A change that was cut 15 minutes ago

- **WHEN** the edit screen of X is opened 14 minutes and 15 minutes after the `since` of a change that was cut, with the test site in the active tab
- **THEN** the first shows no such part, and the second shows the sentence, the two rows with `보기` and `채우기` and no other button, the two buttons and the last sentence, in that order and above the field `이름`, with neither password in clear, and one row `저장된 비밀번호`

#### Scenario: An unsure login that no recipe serves

- **WHEN** the edit screen is opened for an unsure login whose site no recipe of the build serves, and which has no `change`
- **THEN** it shows the part as for X, and no choice `비밀번호 자동 변경`

#### Scenario: Another page in the active tab

- **WHEN** the active tab shows another site
- **THEN** each row has `보기` and no `채우기`

#### Scenario: `보기` and `숨기기`

- **WHEN** the person presses `보기` at the row `새 비밀번호`, then `숨기기`, then `보기` at the row `저장된 비밀번호`, and leaves the screen and opens it again
- **THEN** the screen holds the password of that row alone after each `보기`, and neither password after `숨기기` and after it is opened again

#### Scenario: `채우기` at each row

- **WHEN** a sign-in page of the test site is in the active tab, the person presses `채우기` at the row `저장된 비밀번호`, opens the edit screen of X again and presses `채우기` at the row `새 비밀번호`
- **THEN** each time the field of the page holds the password of that row, the popup closes, and X holds both passwords as before

#### Scenario: A clock that is ahead

- **WHEN** the `since` of X is 14 minutes, and 16 minutes, after the clock of the device
- **THEN** the first shows no such part, and the second does

#### Scenario: The keyboard alone

- **WHEN** a person goes through the screen of an unsure password with the Tab key and presses `새 비밀번호 쓰기` with Enter
- **THEN** the focus went through the buttons in the order in which they stand, was visible at each, and the entry is settled

### Requirement: `새 비밀번호 쓰기` makes the new password the present one

`새 비밀번호 쓰기` SHALL write what a change that the site took writes, and show the list with `새 비밀번호를 쓰기로 했어요`, with the focus in the search field. When the file no longer holds that password in `passwordBeingSet`, it SHALL change nothing and show the list as the file stands.

#### Scenario: The site took the new password

- **WHEN** the person presses `새 비밀번호 쓰기` at X
- **THEN** X has the new password, `old-secret-1` in `passwordKept` until 30 days after `since`, `passwordChangedAt` with `since` and no `passwordBeingSet`, and the popup shows the list with the sentence and the focus in the search field

#### Scenario: Two devices that both know the new password

- **WHEN** the person presses `새 비밀번호 쓰기` for X on D2 while D1, which saw the expected text, could not match, and both match then
- **THEN** each file holds X once, with the new password

#### Scenario: A login that was settled elsewhere

- **WHEN** the screen shows the two passwords, a match brings X settled by D2, and the person presses `새 비밀번호 쓰기`
- **THEN** the file has the bytes that it had before the press, and the list is shown

### Requirement: `저장된 비밀번호 쓰기` keeps the present password and counts a failure

`저장된 비밀번호 쓰기` SHALL leave the present password, keep the one that was being set, take `passwordBeingSet` out, write `changeFailure` with the time of the press, a count one higher and no `step`, and show the list with `저장된 비밀번호를 쓰기로 했어요`, with the focus in the search field. When the file no longer holds that password in `passwordBeingSet`, it SHALL change nothing and show the list as the file stands.

#### Scenario: The site kept the present password

- **WHEN** the person presses `저장된 비밀번호 쓰기` at X, and the alarm comes 23 hours and 24 hours later
- **THEN** X has the password `old-secret-1`, the other one in `passwordKept` until 30 days after `since`, no `passwordBeingSet` and `changeFailure` with the time of the press, the count 1 and no `step`, the popup showed the list with the sentence and the focus in the search field, and a change begins at the second alarm alone

#### Scenario: A change that is taken after the press

- **WHEN** X keeps no password, the person presses `저장된 비밀번호 쓰기` at X, and the change a day later is taken
- **THEN** `passwordKept` holds the password that was not chosen and then `old-secret-1`, each with its own `until`

#### Scenario: A press after a change of ten days ago

- **WHEN** X keeps the password from before a change of ten days ago, and the person presses `저장된 비밀번호 쓰기` at X
- **THEN** `passwordKept` holds that password with the `until` that it had, and then the one that was not chosen

#### Scenario: A login that was settled elsewhere

- **WHEN** the screen shows the two passwords, a match brings X settled by D2, and the person presses `저장된 비밀번호 쓰기`
- **THEN** the file has the bytes that it had before the press, and the list is shown

#### Scenario: The third time in a row

- **WHEN** X holds a `changeFailure` with the count 2, and the person presses `저장된 비밀번호 쓰기`
- **THEN** X holds the count 3 and the mark that its password is to be changed

### Requirement: The icon in a sign-in field offers both passwords of an unsure login

For a login whose password is unsure, the icon in the field SHALL offer two rows, first the one with the title of the login, which fills the present password, and directly below it one with ` (새 비밀번호)` after the title, which fills the one that was being set. It SHALL fill neither before the person chose a row, also where the login is the only one of the page. The page and the script in it SHALL get neither password before the choice.

#### Scenario: The only login of a page

- **WHEN** X is unsure and the only login of the test site, and the person presses the icon in the field of the password, chooses the first row, presses the icon again and chooses the second
- **THEN** the first press fills nothing and shows `시험 사이트` and then `시험 사이트 (새 비밀번호)` for the title `시험 사이트`, with the focus on the first, and the field holds `old-secret-1` and then the password that was being set

#### Scenario: A login whose password is being set

- **WHEN** the `since` of X is five minutes old, and the person presses the icon
- **THEN** the field holds `old-secret-1` without a choice

#### Scenario: The answer to the script of the page

- **WHEN** X is unsure and the script in the page asks for the logins of the page
- **THEN** the answer holds neither password

### Requirement: `채우기` in the list fills the present password

`채우기` in the list of the popup SHALL fill the present password of a login whose password is being set or unsure.

#### Scenario: An unsure login in the list

- **WHEN** X is unsure, the test site is in the active tab, and the person presses `채우기` at X in the list
- **THEN** the field of the page holds `old-secret-1`

#### Scenario: A login whose password is being set in the list

- **WHEN** the `since` of X is five minutes old, and the person presses `채우기` at X in the list
- **THEN** the field of the page holds `old-secret-1`

### Requirement: The list of the popup marks an unsure password

In the list of the popup a login whose password is unsure SHALL carry `비밀번호를 확인해 주세요`, and not `비밀번호를 바꿔 주세요`. A login whose password is being set SHALL carry no further text for it.

#### Scenario: Three logins in the list

- **WHEN** the file holds X unsure and with the mark that its password is to be changed, a login whose password is being set, and one with the mark alone, and the popup is opened
- **THEN** the first carries `비밀번호를 확인해 주세요` alone, the second neither text, and the third `비밀번호를 바꿔 주세요`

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

### Requirement: The edit screen shows each kept password until its time

For each password of `passwordKept` whose `until` is ahead, the screen that edits the login SHALL show, below the row `저장된 비밀번호`, a row `보관 중인 비밀번호` with `<date>까지`, the date with its year when that is not this year, hidden and with the button `보기`, which shows it and becomes `숨기기` as at the present password. The one that was added last SHALL stand first.

#### Scenario: A kept password

- **WHEN** X holds a kept password until 21 January 2027, the edit screen is opened on 22 December 2026 and on 2 January 2027, `보기` is pressed, then `숨기기`
- **THEN** the row reads `보관 중인 비밀번호` with `2027년 1월 21일까지` and with `1월 21일까지`, shows the kept password after `보기` alone, and the entry is as it was

#### Scenario: Two kept passwords

- **WHEN** X keeps `older-secret-0` until 1 January 2027 and `old-secret-1`, which was added after it, until 21 January 2027, the edit screen is opened on 22 December 2026, and `보기` is pressed at the first row
- **THEN** the first row reads `2027년 1월 21일까지` and shows `old-secret-1`, and the second reads `2027년 1월 1일까지` and hides its password

#### Scenario: A login without one

- **WHEN** a login without `passwordKept`, and one whose every `until` passed, are opened
- **THEN** neither shows the row

### Requirement: A kept password goes after its time

At an alarm while the vault is open, the extension SHALL take each password whose `until` passed out of the `passwordKept` of each entry, and the field with the last one.

#### Scenario: One of two, and the last one

- **WHEN** X keeps two passwords, and the alarm comes a day before the first `until`, a day after it, and a day after the second
- **THEN** X holds both after the first, the second with its `until` after the second, and no `passwordKept` after the third, and its other fields but `updatedAt` are as they were

#### Scenario: Two devices

- **WHEN** D1 and D2 matched X, the `until` passes, the alarm comes on both, and both match
- **THEN** each file holds X once, without `passwordKept`

### Requirement: The parts of a change fit the popup

The popup SHALL not scroll sideways at its width of 360 CSS pixels and at 320 with the parts that this spec adds, and each sentence SHALL be shown whole.

#### Scenario: The longest screen

- **WHEN** the edit screen shows an unsure login with two kept passwords of 64 characters, `채우기` at both rows, and, for a second login, the sentence of three failures, at 360 and at 320 CSS pixels
- **THEN** neither scrolls sideways, and each sentence and each button is inside the screen

### Requirement: Another password in the popup ends what a change left

When a person saves a login in the popup with a password that differs from the present one, the popup SHALL take out `passwordBeingSet` and `changeFailure` and set `passwordChangedAt` to the time of the save. It SHALL leave `change` and each password of `passwordKept`. A save with the password as it was SHALL leave each of these fields, `passwordBeingSet` among them.

#### Scenario: Another password at an unsure login

- **WHEN** X is unsure and holds two kept passwords, and the person types `typed-secret-3` twice and saves
- **THEN** X has the password `typed-secret-3`, `passwordChangedAt` with the time of the save, `change` and both kept passwords as before, and neither of the two other fields

#### Scenario: The note alone

- **WHEN** X is unsure, and the person saves another note
- **THEN** X holds each field of a change as before

### Requirement: `vault login add` with another password ends what a change left

When `vault login add` writes to a login that exists a password that differs from the one that it held, it SHALL take out `passwordBeingSet` and `changeFailure` and set `passwordChangedAt` to the time of the write, and leave `change` and each password of `passwordKept`.

#### Scenario: Another password

- **WHEN** X is unsure and holds a failure and two kept passwords, `vault login add <title>` is run and confirmed, and another password is typed
- **THEN** X has that password, `passwordChangedAt` with the time of the write in the form of `updatedAt`, `change` and both kept passwords as before, and neither of the two other fields

#### Scenario: The password as it was

- **WHEN** `vault login add` is run on X with another address of mail and Enter at the password, and with the present password typed again
- **THEN** each time X holds each field of a change as before

### Requirement: A login that becomes a key keeps no field of a change

When `vault key add --vault` makes a login a key, it SHALL take each field of a change out of the entry.

#### Scenario: A login that becomes a key

- **WHEN** X holds each of the five fields, and `vault key add <title> --vault --scheme bearer --url https://api.example.com/` is run and confirmed with a value
- **THEN** the key holds none of the five fields

### Requirement: Each program that writes the file keeps the fields of a change

The vault program and the extension SHALL leave each field of a change as it was, with a field inside it that they do not know, when they write the file for another reason than those that this spec gives.

#### Scenario: The vault program writes the file

- **WHEN** the file holds X with each of the five fields, one with a further field inside it, and `vault login add` and `vault key add --vault` each add an entry, `vault login remove` and `vault key remove --vault` each take another one out, and `vault master change` is run
- **THEN** X holds the five fields with their values, and the added entries have none

#### Scenario: The extension writes the file

- **WHEN** the file holds X with each of the five fields, `change` and one of `passwordKept` with a further field inside it, another entry is saved and one is received from a paired device, a match takes an entry in, and the master password is changed
- **THEN** X holds the five fields with their values, the two further fields among them

### Requirement: `vault login list` and the programs of the keys do not show a change

The output of `vault login list` SHALL be the same for a login with the fields of a change as for one without them, and `vault key run` SHALL read a file with such a login as one without the fields.

#### Scenario: The list and a run

- **WHEN** a file holds X with each of the five fields and a key, `vault login list` is run, and `vault key run` names the key
- **THEN** the line of X is that of a login without the fields, and the command of the run is served with the key

### Requirement: An entry that is sent to a paired device takes no field of a change along

A login that a person sends to a paired device SHALL be saved there with its present password and without each field of a change.

#### Scenario: A login that is unsure

- **WHEN** a person sends X, which is unsure and holds each of the five fields, to a paired device
- **THEN** the entry that the paired device saves has the password `old-secret-1` and none of the five fields

### Requirement: A password of a change is in the file alone

The extension SHALL write the password that is being set and each kept password to no storage of the extension, to no log and to no request but the ciphertext of the entry and what the page of the site sends.

#### Scenario: The storages and the requests

- **WHEN** X is changed on D1, a further change is cut after its sending step, and each storage of the extension, the console of the background script, the file and each request to the server are read
- **THEN** none holds the old password or one of the two new ones, in clear, in base64 or in base64url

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
