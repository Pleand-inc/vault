# keys-that-the-vault-changes

## Purpose

States how the extension changes a key at the service that made it: for which keys a person can turn the change on, when a change begins, which maker it takes, in which order it writes the file, matches and asks the issuer, how a cut change goes on, when the old key ends, what a failure leaves, and what a person sees of it.

An issuer is a service that makes keys and ends them. The extension knows an issuer by a module of its build that names the hosts of its keys and the address of its programming interface, and that asks it four things: which account and which identifier a value has, to make a key with a name, to find a key by its name, and to end a key by its identifier. The repository holds one, `test-issuer`, whose keys have the host `localhost:47319` and whose interface is at `http://localhost:47319`, and none for a real service.

A key, a maker, an asked key and the scheme of a key are those of the spec `keys-for-commands`. A key is in use when it has no field `movedTo` that names another entry of the file. The place of an entry is the company that its field `company` names, or the person. An issuer serves a key when the key is no maker, its scheme is not `sigv4`, and the host of its address, with its port where it has one, is one of the issuer's hosts. A maker of a key is a maker in use that is in the place of the key and whose address has a host of the same issuer.

A change is called off when the key, after the change wrote its `keyBeingMade`, holds no `change` with that issuer any more, holds a `passwordChangedAt` that is later than the `since` of the field, or became one of a shop of a customer.

The words of the shops, and what makes an entry one of a shop of a customer, are those of the spec `passwords-that-the-vault-changes`.

A key holds these fields, each of them only where it applies. A time has the form of `createdAt`.

| Field | What it holds |
| --- | --- |
| `change` | `issuer`, the identifier of an issuer, and `days`, the period, 30 or 90 |
| `keyBeingMade` | `issuer`, `name`, the name of the new key at the issuer, `since`, the time at which the name was written, and, once the issuer made the key, its `id` and its value as `password` |
| `keysAtTheIssuer` | a list of the keys that the vault made or replaced and whose end it did not see, each with `issuer`, `password`, `id` where the vault knows it, `until`, the time after which it is ended, for one that is not the present key, and `triedAt`, the time of the last try that did not end it |
| `passwordChangedAt` | the time of the last change |
| `changeFailure` | `at`, the time of the last failure, `count`, how many came in a row, and `why`, which is `key-refused` or `no-maker`, where one of the two was the reason |

The present key is the one whose value is the field `password`. A match, an agreement and a connected device are those of the specs `entries-of-an-account` and `account-of-a-device`, and a company match and a device that shares the entries of a company those of `entries-of-a-company`.

In the scenarios the test issuer is what the tests serve at `http://localhost:47319`. K is a key with the name `db-dev`, the scheme `bearer`, the address `https://localhost:47319/`, the value `old-key-1` and `change` with `test-issuer` and 30 days, whose last change was 31 days ago. M is a maker with the name `db-maker`, the address of K and the value `maker-key-1`. The test issuer takes both values as keys of the account `acct-1`, and tells the identifier of a value only where a scenario says so. "The alarm" is the alarm of the changes of keys. D1 and D2 are connected devices of one person, whose file holds K and M. A and E1 are those of the spec `entries-of-a-company`. The device of a scenario is connected, its vault is open, and it holds the words of the shops, where the scenario does not say otherwise.

## Requirements

### Requirement: The extension takes its issuers from its build alone

The extension SHALL send a request about a key to no address but that of the interface of an issuer of its build. It SHALL take the issuers and their addresses from its build alone.

#### Scenario: The issuers of a build

- **WHEN** the extension is built
- **THEN** it knows the issuer `test-issuer` and no other

#### Scenario: An issuer that an entry names

- **WHEN** a file holds a key for `https://api.example.com/` with `change` that names the issuer `https://api.example.com`, one with the issuer `gone`, and one with `test-issuer`, each due, a maker for each address, and the alarm comes
- **THEN** no request goes to a service, and the file has the bytes that it had

### Requirement: The edit screen offers the change for a key that an issuer serves

The screen that edits a key SHALL show, below the fields for a new value, the choice `키 자동 변경` with `안 함`, `30일마다` and `90일마다` and the description `금고가 열려 있을 때 새 키로 바꿔요. 금고 밖에서도 쓰는 키라면 안 함으로 두세요`, when an issuer serves the key and the file holds a maker of the key or the key holds `change` with that issuer. The choice SHALL stand at the period of `change` when the issuer that `change` names serves the key, and at `안 함` otherwise. On the screen of every other key the popup SHALL show no such choice.

#### Scenario: Keys that an issuer serves

- **WHEN** the edit screen is opened for a key as K without `change`, for K, for one with 90 days, and for one whose `change` names the issuer `gone`, each beside M
- **THEN** each shows the choice below the fields for a new value with its description, at `안 함`, at `30일마다`, at `90일마다` and at `안 함`

#### Scenario: Keys without the choice

- **WHEN** the edit screen is opened for M, for a key with the address `https://localhost:47320/`, for one as K with the scheme `sigv4`, for one as K without `change` in a file without a maker, and for one as K without `change` in a file whose one maker is of a company
- **THEN** none shows the choice

#### Scenario: A key whose maker was deleted

- **WHEN** the edit screen of K is opened in a file without a maker
- **THEN** it shows the choice at `30일마다`

### Requirement: The key of a shop of a customer is never changed

For a key that is of a shop of a customer, and on a device that does not hold the words of the shops, the edit screen SHALL show neither the choice `키 자동 변경` nor how a change stands, no change SHALL begin or go on, and no key SHALL be ended, whatever the key holds. No change SHALL take a maker that is of a shop of a customer.

#### Scenario: A key with the word of a shop

- **WHEN** a file holds K with the name `SAMPLEMALL1 key`, in another run with a note that holds `smplst`, and in a third with M under the name `smplst`, and the alarm comes for each
- **THEN** no request goes to the test issuer, the file has the bytes that it had, and the edit screen of K shows neither the choice nor a sentence on how its change stands in the first two

#### Scenario: A device without the words

- **WHEN** a connected device has not got the words of the shops yet, the edit screen of K is opened, and the alarm comes while the server answers the question for the words with 503
- **THEN** the screen shows neither the choice nor a sentence on how the change stands, and no request goes to the test issuer

### Requirement: A save with another choice turns the change of a key on or off

When a person saves the edit screen of a key with another choice of `키 자동 변경` than the one at which it stood, the popup SHALL write `change` with the issuer that serves the key and the chosen period, or take `change` out for `안 함`, and take `changeFailure` out. A save with the choice as it stood SHALL leave both.

#### Scenario: On, another period and off

- **WHEN** a person saves a key as K without `change` with `30일마다`, after a change of it failed with `90일마다`, and after a further one failed with `안 함`
- **THEN** the key holds `change` with `test-issuer` and 30, then with 90 and no `changeFailure`, and then neither `change` nor `changeFailure`, and its other fields but `updatedAt` are as they were

#### Scenario: Another field alone

- **WHEN** the note of K, which holds a `changeFailure`, is changed and saved
- **THEN** K holds `change` and `changeFailure` as before

### Requirement: A save that makes a key one of a shop turns its change off

A save in the popup after which a key is of a shop of a customer SHALL take `change` and `changeFailure` out, whichever choice the person made in that save.

#### Scenario: A save that gives a key the word of a shop

- **WHEN** a person saves K, which holds a `changeFailure`, with a note that holds `smplst` and the choice as it stood, and in another run with `90일마다`
- **THEN** each time K holds neither `change` nor `changeFailure`

### Requirement: The alarm changes each key that is due

While the vault is open, an alarm of the background script SHALL come each ten minutes and change each key that is due, one after the other, whether or not the browser has a window. A key in use with `change` whose issuer serves it is due when it holds `passwordToChangeSince`, when it has no `passwordChangedAt`, and when `days` days passed since `passwordChangedAt`.

#### Scenario: The time between two alarms

- **WHEN** the background script starts
- **THEN** Chrome holds an alarm of the changes of keys with a period of ten minutes

#### Scenario: The period

- **WHEN** the last change of K was 29 days and 23 hours ago and the alarm comes, and 30 days ago and the alarm comes, and with 90 days in `change` 89 days ago and 90 days ago
- **THEN** the test issuer makes a key at the second and at the fourth alarm alone

#### Scenario: A key without a last change, and one with the mark

- **WHEN** a key as K has no `passwordChangedAt`, another one was changed yesterday and holds `passwordToChangeSince`, a third one was changed yesterday, a fourth one has `passwordToChangeSince` and no `change`, and the alarm comes once
- **THEN** the first two have a new value each, and the two others are as they were

#### Scenario: Two keys that are due

- **WHEN** K and a second key are due, the alarm comes, and the test issuer lets the question about the value of the first one wait for ten seconds
- **THEN** no request about the second one goes out in these ten seconds, and each of the two has a new value after the alarm

#### Scenario: Keys that no change concerns

- **WHEN** the old entry of a move with the field `movedTo` holds `change`, and a key with the address `https://localhost:47320/` holds `change` with `test-issuer`, neither has a `passwordChangedAt`, and the alarm comes
- **THEN** no request goes to the test issuer

#### Scenario: A locked vault

- **WHEN** K is due, and the alarm comes while the vault is locked
- **THEN** no request goes to the test issuer, and the file has the bytes that it had

#### Scenario: A browser without a window

- **WHEN** K is due, and the alarm comes while the vault is open and the browser runs without a window
- **THEN** K has a new value

### Requirement: The changes of two alarms do not run at once

An alarm that comes while the changes of an earlier one run on the device SHALL begin nothing.

#### Scenario: An alarm during a change

- **WHEN** K and a second key are due, a replaced key of a third one is to be ended, the test issuer lets the change of K wait, and the alarm comes again meanwhile
- **THEN** no request about the two others goes out while the change of K waits, and the test issuer makes one key for K and one for the second

### Requirement: Keys are changed and ended on a connected device alone

A device that is not connected SHALL begin no change of a key, go on with none and end no key.

#### Scenario: A device that is not connected

- **WHEN** K is due and holds a key in `keysAtTheIssuer` whose `until` passed, on a device that never was connected, and in another run holds a `keyBeingMade` with a value that is an hour old, and the alarm comes
- **THEN** each time no request goes to the test issuer or to a server, and the file has the bytes that it had

### Requirement: A change begins after a match that went to its end

When a key is due on a connected device, the device SHALL first run a match, and begin the change only when that match went to its end and the key is still due in the file after it. For a key of a company it SHALL also need that the company match of that company went to its end and that the device shares the entries of the company.

#### Scenario: Another device was first

- **WHEN** K is due on D1 and on D2, D2 changed it and matched, and the alarm of D1 comes
- **THEN** D1 holds K with the value that D2 wrote, and the test issuer made one key

#### Scenario: A server that is away

- **WHEN** K is due, `GET /api/entries` is answered 503, and the alarm comes
- **THEN** no request goes to the test issuer, and the first alarm with a match that goes to its end changes K

#### Scenario: A key of a company

- **WHEN** a key of A as K and a maker of A are in the file of E1, and the alarm comes while E1 waits for the key of the newest generation, while the entries of A are answered 503, and while E1 shares the entries of A
- **THEN** the key is changed at the third alarm alone

### Requirement: A key whose value another entry holds is not changed

While another entry in use of the file holds the value of a key as its password, no change SHALL begin for the key.

#### Scenario: Two entries with one value

- **WHEN** the file holds K and a second key with the value `old-key-1` for another environment, and the alarm comes, and comes again after the second one was deleted
- **THEN** no request goes to the test issuer at the first alarm, and K is changed at the second

#### Scenario: The old entry of a move

- **WHEN** the file holds K, which the person moved out of a company, and the old entry of that move with the field `movedTo`, and the alarm comes
- **THEN** K is changed

### Requirement: A maker of the account of the key makes the new key

A change SHALL take the first maker of the key, in the order of the file, that the issuer takes and whose account at the issuer is that of the present key. While the file holds no maker of the key at all, no change SHALL begin.

#### Scenario: Four makers

- **WHEN** the file holds, in this order, a maker whose value the test issuer refuses, one of the account `acct-2`, M, and a second one of the account `acct-1`, K is due, and the alarm comes
- **THEN** the new key is made with `maker-key-1`, and none with another maker

#### Scenario: A maker of another place

- **WHEN** K is a key of A, the one maker of the file is of the person, and the alarm comes
- **THEN** no request goes to the test issuer, and K holds no `changeFailure`

### Requirement: A change without a key or a maker that the issuer takes fails with its reason

When the issuer refuses the present key, the change SHALL end as a failure with `why` as `key-refused`. When no maker of the key is of the account of the present key, or the issuer does not let the one that is make a key, it SHALL end as a failure with `why` as `no-maker`. When the issuer gives no answer about one of them, it SHALL end as a failure without `why`.

#### Scenario: A maker of another account alone

- **WHEN** the one maker of K is of the account `acct-2`, and in another run the test issuer refuses the value of M, and in a third it takes the value and answers the making with 403
- **THEN** each time the test issuer made no key, and K holds the value `old-key-1` and `changeFailure` with the count 1 and `no-maker`

#### Scenario: A present key that the issuer refuses

- **WHEN** a person ended the key of K at the issuer, and the alarm comes
- **THEN** the test issuer made no key, and K holds `changeFailure` with the count 1 and `key-refused`

#### Scenario: A maker about which the issuer gives no answer

- **WHEN** the test issuer answers the question about the value of M with 503
- **THEN** the test issuer made no key, and K holds `changeFailure` with the count 1 and no `why`

### Requirement: The account holds the name of the new key before the issuer is asked for it

A change SHALL write `keyBeingMade` with the issuer, a name and the time into the key, match, and ask the issuer for the new key only when its agreement for the entry then has the digest of the content with that field.

#### Scenario: The account at the request for the new key

- **WHEN** K is due, the alarm comes, and the entries of the account are opened at the moment at which the test issuer is asked for a key
- **THEN** the newest version of K holds the value `old-key-1` and `keyBeingMade` with `test-issuer`, the name that the test issuer is asked for and the time

### Requirement: The name of a new key says nothing of its entry

The name SHALL be `vault-`, the date in UTC as eight digits, `-` and 16 hexadecimal digits from the random source of the browser.

#### Scenario: Two names

- **WHEN** two keys, one of them with the name `운영 DB`, are changed on a computer in Seoul at 08:00 on 27 December 2026
- **THEN** the test issuer is asked for two names that differ, each `vault-20261226-` and the 16 digits that the random source of the browser gave for it

### Requirement: A change that may not ask for its key takes the name out

Right before a change asks for the new key, the device SHALL read the file again, and ask only while the vault is open, the key holds the `keyBeingMade` that the change wrote, its `since` is less than 15 minutes away, and the change is not called off. When it does not ask in an open vault, it SHALL take that `keyBeingMade` out, and count a failure without `why` only when the server refused the write of the entry or its ciphertext is over the size.

#### Scenario: A server that does not take the name

- **WHEN** the match before the change went to its end, and the `PUT` of K is answered 503, in another run 400, and in a third the ciphertext of K with the field is over 65,536 bytes
- **THEN** each time the test issuer made no key and K holds no `keyBeingMade`, and after the 400 and in the third run alone K holds `changeFailure` with the count 1 and no `why`

#### Scenario: Two devices with one alarm

- **WHEN** K is due on D1 and D2, both wrote a `keyBeingMade`, the server takes the `PUT` of D1 and answers that of D2 with 409, and D2 matches again
- **THEN** the test issuer makes the key of D1 alone, and the file of D2 holds K once, with the `keyBeingMade` of D1 and no `changeFailure`

#### Scenario: A computer that slept

- **WHEN** the device sleeps after the match and wakes 15 minutes after `since`
- **THEN** the test issuer is not asked for a key, and K holds neither `keyBeingMade` nor `changeFailure`

#### Scenario: A vault that locks meanwhile

- **WHEN** the vault locks while the match goes on
- **THEN** the test issuer is not asked for a key, and K holds `keyBeingMade` with the name alone at the next opening

#### Scenario: A person who turns the change off meanwhile

- **WHEN** the person saves K with `안 함` while the match goes on
- **THEN** the test issuer is not asked for a key, and K holds no `keyBeingMade`

### Requirement: A request for a new key without a clear answer leaves its name

When the issuer refuses to make the key, the change SHALL end as a failure. When the request ends without an answer, with a status from 500 on or with an answer that is not of the form of the issuer, the device SHALL leave `keyBeingMade` with the name alone and end the change without a failure.

#### Scenario: A refusal

- **WHEN** the test issuer answers the request for a new key with 422
- **THEN** K holds the value `old-key-1`, `changeFailure` with the count 1 and no `why`, and no `keyBeingMade`

#### Scenario: An error of the issuer

- **WHEN** the test issuer makes the key and answers with 500, in another run with 200 and the text `ok`, and in a third not within 30 seconds
- **THEN** each time K holds the value `old-key-1`, `keyBeingMade` with the name and without an identifier and a value, and no `changeFailure`

### Requirement: The new key is in the account beside the present one before it is tried

When the issuer made the key, the change SHALL write its identifier and its value into `keyBeingMade`, leave the present value as it is, and match. It SHALL go on only when its agreement for the entry has the digest of that content.

#### Scenario: The account at the first try

- **WHEN** the entries of the account are opened at the first request that the test issuer gets with the new value
- **THEN** the newest version of K holds the value `old-key-1` and, in `keyBeingMade`, the identifier and the value of the new key

#### Scenario: A server that goes away after the key was made

- **WHEN** the match after the making does not go to its end, and the server is back at an alarm 15 minutes later
- **THEN** K holds the value `old-key-1` until then, and that alarm makes the new value the present one, without a further key

### Requirement: The new key is tried before it takes the place of the present one

The change SHALL ask the issuer for the account of the new value, every five seconds for two minutes at most, until the issuer takes the value. The new key SHALL become the present one only when its account is that of the present key. When it is another one, or the issuer did not take the value in that time, the change SHALL end as a failure without `why`.

#### Scenario: A key that works later

- **WHEN** the test issuer refuses the new value for 60 seconds and takes it then
- **THEN** the test issuer was asked about it every five seconds, and K holds the new value

#### Scenario: A key that never works, and one of another account

- **WHEN** the test issuer refuses the new value for longer than two minutes, and in another run says that it is of the account `acct-2`
- **THEN** each time K holds the value `old-key-1`, no `keyBeingMade`, and `changeFailure` with the count 1 and no `why`

### Requirement: A new key that was tried becomes the present one

The device SHALL then write the new value as `password`, `passwordChangedAt` with the `since` of the change, and into `keysAtTheIssuer` the new key with its identifier and the replaced one with `until` seven days after the write. It SHALL take `keyBeingMade`, `changeFailure` and `passwordToChangeSince` out, but leave a `passwordToChangeSince` that is later than `since`. It SHALL leave the other keys of the list and every other field but `updatedAt`, and match after the write.

#### Scenario: A change from its beginning to its end

- **WHEN** K holds a `changeFailure` and `passwordToChangeSince`, the alarm comes, and the change ends
- **THEN** K holds the value that the test issuer made, `passwordChangedAt` with the time at which the change began, `keysAtTheIssuer` with the new key and its identifier and with `old-key-1` and an `until` seven days later, and none of the three other fields, its name, address, scheme, environment, level, note and `change` are as they were, and D2 holds the same after its next match

#### Scenario: A list that holds an earlier key

- **WHEN** `keysAtTheIssuer` of K holds an earlier replaced key with `triedAt`, and K is changed
- **THEN** the list holds that key as it was, beside the new key and `old-key-1`

#### Scenario: The note is changed during the change

- **WHEN** the person saves another note of K while the test issuer makes the key
- **THEN** K holds that note and the new value

#### Scenario: A key that is moved during the change

- **WHEN** the person moves K to a company whose entries the device shares while the test issuer makes the key
- **THEN** the entry in the company holds the new value, and the old entry of the move the value `old-key-1`

#### Scenario: A mark that comes during the change

- **WHEN** a match gives K a `passwordToChangeSince` that is later than the beginning of the change that goes on
- **THEN** K holds the new value and that mark, and the next alarm changes it again

#### Scenario: The file as `vault key run` uses it

- **WHEN** the process that holds the keys reads the file that a change wrote
- **THEN** a run that names `db-dev` finds one key, with the new value, and the values in `keysAtTheIssuer` are in nothing that the process answers or `vault key run` prints

### Requirement: A replaced key ends seven days after the change

At the first alarm after the `until` of a key of `keysAtTheIssuer`, a connected device SHALL match, and when that match went to its end and its agreement has the digest of the entry, end that key at the issuer with the first maker of the key whose account is that of the key to be ended. Until then no device SHALL end it. The device SHALL do so whether or not the entry holds `change`. When a person deleted the entry, no device SHALL end the keys that it held.

#### Scenario: A command that holds the old value

- **WHEN** K was changed six days and 23 hours ago, the alarm comes, and a program sends the test issuer a request with `old-key-1`
- **THEN** the test issuer takes it

#### Scenario: A copy of the old value

- **WHEN** somebody copied the value `old-key-1`, K was changed seven days ago, the test issuer tells the identifier of a value, the alarm comes, and the test issuer gets a request with the copy
- **THEN** the test issuer refuses it, and takes the present value

#### Scenario: The second change

- **WHEN** the vault changed K twice, 30 days apart, the test issuer never tells the identifier of a value, and the alarm comes seven days after the second change
- **THEN** the test issuer refuses the value that the first change made, which it ended by the identifier that the vault had kept

#### Scenario: A change that was turned off

- **WHEN** the person saved K with `안 함` three days after a change, and the alarm comes seven days after the change
- **THEN** the replaced key is ended

#### Scenario: A device whose match does not go to its end

- **WHEN** `until` passed, and the alarm comes while `GET /api/entries` is answered 503
- **THEN** no request goes to the test issuer

#### Scenario: A write that the account did not take

- **WHEN** the note of K was changed after its last match, the match of the alarm ends while the `PUT` of K is answered 400, and `until` of its replaced key passed
- **THEN** no request that ends a key goes to the test issuer

#### Scenario: Makers of two accounts at the end

- **WHEN** a maker of the account `acct-2` stands before M in the file, and the alarm comes after `until`
- **THEN** the replaced key was ended with `maker-key-1`, and the test issuer got no request that ends a key with the other maker

#### Scenario: An entry that was deleted

- **WHEN** the person deletes K three days after a change, and the alarm comes seven days after the change
- **THEN** no request goes to the test issuer, and it takes the present value and `old-key-1`

### Requirement: A value that an entry uses is not ended

No device SHALL end a key whose value is the password of an entry in use of the file. When a key of `keysAtTheIssuer` with an `until` is the present key again, the first alarm that finds it so on a connected device SHALL take its `until` and its `triedAt` out.

#### Scenario: The old value put back

- **WHEN** a person gives K the value `old-key-1` again three days after a change, and the alarm comes, and comes again seven days later
- **THEN** `old-key-1` has no `until` after the first, and after the second the test issuer takes `old-key-1` and refuses the value that the change had made

#### Scenario: A second entry with the old value

- **WHEN** a person adds a second key with the value `old-key-1` three days after a change of K, the alarm comes seven days after the change, and comes again after the second key was deleted
- **THEN** the test issuer takes `old-key-1` after the first and refuses it after the second

### Requirement: A key leaves the list when the issuer refuses its value

After the end of a key the device SHALL ask the issuer about its value, every five seconds for two minutes at most, and take the key out of `keysAtTheIssuer` when the issuer refuses the value. When the issuer refuses the value before the end, the device SHALL take the key out without ending one. The present key SHALL stay in the list.

#### Scenario: An end that counts later

- **WHEN** the test issuer answers the end of `old-key-1`, takes the value for 30 seconds more and refuses it then
- **THEN** the test issuer was asked about the value every five seconds, and K holds `keysAtTheIssuer` with the present key alone after it, and no `triedAt`

#### Scenario: A key that a person ended

- **WHEN** the person ended the replaced key at the issuer, and the alarm comes after its `until`
- **THEN** the device sends no request that ends a key, and `keysAtTheIssuer` of K holds the present key alone

### Requirement: A key that was not ended is tried again each day

When a device was to end a key and did not see the issuer refuse its value, whatever the reason, it SHALL write `triedAt` with the time into the key and try again at the first alarm 24 hours later. That an entry uses the value, and that a match did not go to its end, is no such try. For a key of a shop of a customer the device SHALL write `triedAt` without a request.

#### Scenario: A key that was made by hand

- **WHEN** the test issuer does not tell the identifier of a value, and the alarm comes seven days after the first change of K, and 23 hours and 24 hours after that
- **THEN** `old-key-1` has `triedAt` with the time of the first of the three alarms after the first and the second, and with that of the third after it, and the test issuer still takes the value

#### Scenario: A maker that was deleted

- **WHEN** the person deleted M three days after a change, and the alarm comes seven days after the change
- **THEN** the key of the list has `triedAt`, and it is ended at the first alarm a day later when a maker of its account is there again

#### Scenario: An issuer that says it ended a key and takes its value

- **WHEN** the test issuer answers the end of the replaced key and takes its value for longer than two minutes, and refuses it at the first alarm 24 hours later
- **THEN** the test issuer was asked about the value for two minutes and no longer, the key of the list has `triedAt` after the first alarm, and the list does not hold it after the second

#### Scenario: An issuer that is away at the end

- **WHEN** the test issuer answers each request with 503 at the alarm after `until`, and each as it should ten minutes and 24 hours later
- **THEN** the key of the list has `triedAt` after the first two alarms, and is ended at the third

#### Scenario: A key of a shop

- **WHEN** K holds a replaced key whose `until` passed, its note got the word `smplst`, and the alarm comes
- **THEN** the replaced key has `triedAt`, and no request goes to the test issuer

### Requirement: The popup tells of a key that the vault could not end

While a key of `keysAtTheIssuer` has `triedAt`, the row of the entry in the list of the popup SHALL carry `전에 쓰던 키를 지워 주세요`, and its edit screen SHALL show `전에 쓰던 키를 금고가 끝내지 못했어요. 키를 만든 서비스에서 지워 주세요`, whether or not it shows the choice.

#### Scenario: A key that the person ends

- **WHEN** a replaced key of K has `triedAt`, the popup is opened, the person ends that key at the issuer, and the alarm comes 24 hours after `triedAt`
- **THEN** the row and the edit screen of K show the two texts before the alarm and neither after it

#### Scenario: A key whose change was turned off

- **WHEN** a key with the address `https://localhost:47320/`, which no issuer serves, holds no `change` and a replaced key with `triedAt`
- **THEN** its row and its edit screen show the two texts, and the screen no choice

#### Scenario: A replaced key before its time

- **WHEN** K was changed yesterday, and the popup is opened
- **THEN** neither its row nor its edit screen says anything of the replaced key

### Requirement: A cut change goes on from the value that it wrote

When a key in use holds a `keyBeingMade` with a value whose `since` is 15 minutes or more away, the first alarm of a connected device after a match that went to its end SHALL go on from the try of the value, whichever device began the change, unless the change is called off. No device SHALL touch a `keyBeingMade` that is younger, but the one whose change wrote it.

#### Scenario: A change that was cut after the value was written

- **WHEN** the browser of D1 ends after the new value was written into `keyBeingMade` and matched, and the alarm of D2 comes 14 minutes and 15 minutes after `since`
- **THEN** K is as it was after the first, and holds the new value after the second, and the test issuer made one key

#### Scenario: A match that does not go to its end

- **WHEN** K holds a `keyBeingMade` with a value that is 15 minutes old, in another run one with a name alone, and the alarm comes while `GET /api/entries` is answered 503
- **THEN** each time no request goes to the test issuer, and K is as it was

### Requirement: A cut change that wrote no value ends what was made

When a key in use holds a `keyBeingMade` without a value whose `since` is 15 minutes or more away, the first alarm of a connected device after a match that went to its end SHALL look for a key of that name with each maker of the key, end what it finds, take the field out and, unless the change is called off, count a failure without `why`. While the issuer takes no maker of the key, or gives one no answer to that, the field SHALL stay for the next alarm.

#### Scenario: An answer that was lost

- **WHEN** a maker of the account `acct-2` stands before M, the test issuer made the key with M and its answer did not reach the device, and the alarm comes 15 minutes after `since`, and again 24 hours later
- **THEN** the key of that name is ended after the first, K holds the value `old-key-1` and `changeFailure` with the count 1 and no `why`, and no `keyBeingMade`, and the second makes a further key and makes it the present one

#### Scenario: A change that was cut before the issuer was asked

- **WHEN** the vault locks after the name was written, and is opened a day later, and the alarm comes
- **THEN** the test issuer ends no key, and K holds `changeFailure` with the count 1 and no `keyBeingMade`

#### Scenario: An issuer that is away at the search

- **WHEN** a key was made and its answer was lost, and the test issuer answers the search for the name with 503 at one alarm and finds the key at the next
- **THEN** K holds `keyBeingMade` after the first, and the key is ended at the second

#### Scenario: A maker that was deleted meanwhile

- **WHEN** a key was made and its answer was lost, the person deletes M, the alarm comes 15 minutes after `since`, and comes again after the person added M anew
- **THEN** K holds `keyBeingMade` after the first, and the key is ended after the second

### Requirement: A change that is called off leaves the present value

A change that is called off SHALL leave the present value and count no failure, whether it runs or was cut.

#### Scenario: A change that is turned off after the key was made

- **WHEN** the person saves K with `안 함` while the new key is tried, and the next alarm comes
- **THEN** K holds the value `old-key-1` and no `keyBeingMade`, and the test issuer refuses the new value

#### Scenario: A cut change that is turned off

- **WHEN** a change of K was cut after the new value was written, in another run after the name, the person saves K with `안 함`, in a third run after the new value with a note that holds `smplst`, and the alarm comes 15 minutes after `since`
- **THEN** each time K holds the value `old-key-1` and neither `keyBeingMade` nor `changeFailure`

#### Scenario: A value that a person gives during a change

- **WHEN** a person gives K another value while the new key is tried, and in another run after the change was cut there, and the alarm comes 15 minutes after `since`
- **THEN** each time K holds the value of the person and neither `keyBeingMade` nor `changeFailure`, and the test issuer refuses the value that the change had made

### Requirement: A new key that does not become the present one is ended

When a change that had its new key made ends without making it the present one, the device SHALL write the new key into `keysAtTheIssuer` with the time of the write as its `until`, in the same write that takes `keyBeingMade` out, so that the next alarm ends it. When the file no longer holds an entry with that `keyBeingMade`, it SHALL end the key at once, and ask again every five seconds for two minutes at most while the issuer gives no answer.

#### Scenario: A try that failed

- **WHEN** the test issuer refused the new value for longer than two minutes and takes it later, and the next alarm comes
- **THEN** each version of the file from the making of the key until that alarm holds the new value, the test issuer refuses the value after the alarm, and `keysAtTheIssuer` of K does not hold it

#### Scenario: An entry that is deleted meanwhile

- **WHEN** the person deletes K while the test issuer makes the key, and the test issuer answers the first request that ends it with 503
- **THEN** the test issuer refuses the new value when the change ended, takes `old-key-1`, and the file holds no entry that a change added

### Requirement: The next try comes 24 hours after a failure

A failure SHALL take `keyBeingMade` out and write `changeFailure` with the time, a count one higher than before and its `why` where it has one, and leave the present value. No change of the key SHALL begin within 24 hours after `at`, unless `why` is `no-maker` and a maker of the key has an `updatedAt` later than `at`.

#### Scenario: A failure a day ago

- **WHEN** K holds a `changeFailure` with the count 1 and `no-maker` from yesterday, a change of it fails because the test issuer answers the question about the present value with 500, and the alarm comes 23 hours and 24 hours after it
- **THEN** K holds `old-key-1`, no `keyBeingMade`, and `changeFailure` with the time of the second failure, the count 2 and no `why`, and the test issuer is asked for a key at the second alarm alone

#### Scenario: A maker that is put in anew

- **WHEN** a change of K failed with `no-maker`, the person gives M a value that the test issuer takes an hour later, and the alarm comes
- **THEN** K holds the new value and no `changeFailure`

### Requirement: The third failure in a row marks the key and stops no try

With the third failure in a row and each further one the device SHALL give the key `passwordToChangeSince` with the time of the failure, unless it has the field. The tries SHALL go on each day however many failed.

#### Scenario: Three failures and a fourth

- **WHEN** four changes of K fail, each a day after the other, and the fifth is taken
- **THEN** K holds no `passwordToChangeSince` after the second, the field with the time of the third failure after the third and after the fourth, and neither the field nor `changeFailure` after the fifth

### Requirement: A new value that a person gives a key ends its failure and counts as its last change

When `vault key add --vault`, or a save in the popup, gives a key another value than the one that it held, it SHALL take `changeFailure` out and set `passwordChangedAt` to the time of the write, and leave `change`, `keyBeingMade` and `keysAtTheIssuer`.

#### Scenario: A value from the terminal and one from the popup

- **WHEN** K holds a `changeFailure`, its last change was made by the vault, and a person gives it another value with `vault key add db-dev --vault --scheme bearer --url https://localhost:47319/`, and in another run in the popup
- **THEN** each time K holds that value, `passwordChangedAt` with the time of the write, `change` and `keysAtTheIssuer` as before, and no `changeFailure`, and the alarm that comes then makes no key

#### Scenario: The value as it was, and the field of a change

- **WHEN** a person runs `vault key add --vault` on K and types the value that it holds, and in another run another one while K holds a `keyBeingMade`
- **THEN** K holds each of the five fields as before, and in the other run `keyBeingMade` as before

### Requirement: A key of the vault that a person replaced ends seven days later

When a key of `keysAtTheIssuer` is not the present one and has no `until`, the first alarm that finds it so on a connected device SHALL write one, seven days after it.

#### Scenario: The key that the vault had made

- **WHEN** a person gave K another value after a change of the vault, and the alarm comes, and comes again seven days later
- **THEN** the key that the vault had made has an `until` seven days after the first, and the test issuer refuses its value after the second

### Requirement: The edit screen says how the change of a key stands

Below the choice `키 자동 변경` and its description the screen SHALL show the first of these that holds for a key that holds `change` with the issuer that serves it, and none of them for another one. A time in the past SHALL be told from now for up to a month and as a date after that.

| What holds | The sentence |
| --- | --- |
| The key holds a `keyBeingMade` whose `since` is less than 15 minutes away | `지금 새 키로 바꾸고 있어요` |
| Another entry holds the value | `값이 같은 항목이 또 있어서 바꾸지 않아요. 하나만 남겨 주세요` |
| The device is not connected | `이 기기가 계정에 연결되어 있지 않아서 바꾸지 않아요. 계정에 연결해 주세요` |
| The file holds no maker of the key, or the last failure has `no-maker` | `이 키의 계정에서 새 키를 만들 발급용 키가 없어요. 터미널에서 vault key add --vault --maker로 넣어 주세요` |
| The last failure has `key-refused` | `서비스가 지금 키를 받지 않아요. 새 키를 넣어 주세요` |
| Another failure | `지난번에 바꾸지 못했어요. <the time 24 hours after the failure> 뒤에 다시 바꿔요` |
| The key has `passwordChangedAt` | `마지막으로 바꾼 때: <time>` |
| None of these | `곧 처음으로 바꿔요` |

#### Scenario: Each sentence

- **WHEN** the edit screen of K is opened on 26 December 2026 in each state of the table, with the last failure at 15:00 of that day, and with the last change three days ago and on 7 October 2026
- **THEN** it shows the sentence of that state below the description of the choice, with `지난번에 바꾸지 못했어요. 12월 27일 오후 3시 뒤에 다시 바꿔요`, `마지막으로 바꾼 때: 3일 전` and `마지막으로 바꾼 때: 10월 7일`

#### Scenario: Two states at once

- **WHEN** K holds a `keyBeingMade` and a `changeFailure`, in another run a `changeFailure` with `no-maker` and a second entry with its value, in a third the device is not connected and the file holds no maker, and in a fourth K holds a `keyBeingMade` that is an hour old and the file holds no maker
- **THEN** the first shows `지금 새 키로 바꾸고 있어요` alone, the second the sentence on the value alone, the third the one on the device alone, and the fourth the one on the missing maker alone

#### Scenario: A key that is not changed

- **WHEN** the edit screen is opened for a key as K with a last change three days ago, without `change` and with one that names the issuer `gone`
- **THEN** each shows the choice and none of the sentences

### Requirement: The values of a change go to the issuer alone

The value of a key or of a maker SHALL leave the extension for a change in the `authorization` header of a request to the interface of its issuer alone, beside the ciphertexts of a match.

#### Scenario: What leaves the extension during a change

- **WHEN** a change goes from its beginning to the end of the replaced key, and each request, each message to the host and each line of the console of the extension is read
- **THEN** the values of K, of M and of the new key are in none of them in clear, in base64 or in base64url, but in the `authorization` header of the requests to the test issuer, and in the answer in which it gives the new one

### Requirement: A request to an issuer follows no redirect and ends after 30 seconds

A request to an issuer SHALL carry no cookie and follow no redirect. One without an answer after 30 seconds SHALL end as one that was not answered, and so SHALL one whose answer is not of the form of the issuer.

#### Scenario: A cookie of the issuer

- **WHEN** the browser holds a cookie for `localhost:47319`, and K is changed
- **THEN** no request of the change holds it

#### Scenario: A redirect

- **WHEN** the test issuer answers the question about a value with a redirect to another port of the own computer
- **THEN** nothing is sent to that port, and the change ends as a failure

#### Scenario: An issuer that does not answer

- **WHEN** the test issuer takes the request for a new key and sends no answer
- **THEN** the request ends after 30 seconds, and K holds `keyBeingMade` with the name alone

#### Scenario: An answer of another form

- **WHEN** the test issuer answers the question about the present value with 200 and the text `ok`
- **THEN** no key is made, and K holds `changeFailure` with the count 1 and no `why`

### Requirement: Only the present value of a key is given on

The value of a key that is being made, or of a replaced one, SHALL be shown on no screen, given to no approval, sent to no paired device and written to no log. The fields of a change SHALL be sent to no paired device.

#### Scenario: The screens, an approval and a paired device

- **WHEN** K holds `keyBeingMade` with a value and a replaced key, its edit screen is opened, an approval of `db-dev` is answered with `승인`, and K is sent to a paired device, while each line of the console of the extension is read
- **THEN** the screen and the console hold none of the three values, the answer holds the present value alone, and the entry that the paired device saves holds the present value and none of the five fields

### Requirement: Each program that writes the file keeps the fields of a change of a key

The vault program and the extension SHALL leave each of the five fields of a key as it was, with a field inside it that they do not know, when they write the file for another reason than those that this spec gives.

#### Scenario: Writes for another entry

- **WHEN** the file holds K with each of the five fields, one with a further field inside it, `vault login add` and `vault key add --vault` each add an entry, `vault login remove` and `vault key remove --vault` each take another one out, `vault master change` is run, another entry is saved in the popup, a match takes an entry in, and K itself gets another note in the popup and is moved to a company
- **THEN** K holds the five fields with their values, and in the company too

### Requirement: The extension does not reload itself during a change of a key

While the changes of an alarm run, the extension SHALL not reload itself for an installed update, and SHALL do so at the first check after they ended.

#### Scenario: An update that was installed

- **WHEN** the installed manifest has another version than the loaded one, a change of K runs, and a page asks for the state of the icon in its field
- **THEN** the extension is not reloaded before the change ended, and is reloaded at the next such question after it

### Requirement: A change of a key is no use of the vault

A change of a key SHALL not count as a use of the vault that puts off its automatic lock.

#### Scenario: The automatic lock

- **WHEN** a change of K runs to its end in a vault that locks by itself at a set time
- **THEN** that time is what it was before the change

### Requirement: The parts of a change of a key fit the popup

The popup SHALL not scroll sideways at its width of 360 CSS pixels and at 320 with the parts that this spec adds, and each sentence SHALL be shown whole.

#### Scenario: The longest screen

- **WHEN** the edit screen shows K with the sentence on the missing maker and the one on a key that the vault could not end, and the list shows its row with the mark, at 360 and at 320 CSS pixels
- **THEN** neither scrolls sideways, and each sentence is inside the screen
