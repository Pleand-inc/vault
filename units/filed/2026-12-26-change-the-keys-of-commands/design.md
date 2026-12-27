# Design

## Context

Read on 2026-12-26, with `develop` at c6caa2c. Nothing was run, and no service was asked for a key.

- A command that runs under `vault-key` gets an address of its own computer and a token. `vault-key` puts the value of the key into each request that it sends on. No program but `vault-key` holds the value.
- `vault-key` reads the value when the keys are opened and holds it for `keyMinutes`, 1440 at most. A key that another device gave is held for the same minutes at most.
- `src/change-of-a-password.ts` changes a password by the steps of a recipe in a tab: it writes the new password into the entry, matches, compares its agreement with the content, and then touches the site. An alarm begins one change each ten minutes.
- An entry with a `level` that is not `asked` is no key for `vault-key` (`src/keys.rs`), for the approvals of the extension (`src/keys-for-an-approval.ts`) and for the app (`Entry.swift`). The extension hides the value of each entry with `kind: key`, whatever its level.
- `src/share.ts` leaves a `level` out that it does not know when it takes an entry from a paired device. Such an entry would become an open key there.
- A match joins two versions of an entry by three parts: the password with its fields, `change`, and the rest.
- The extension may send requests to each `https` address and to `http://localhost`.

What services offer was read in their documentation on the same day: AWS IAM, Cloudflare, Neon, Vercel, Resend, OpenAI, Supabase and Google Cloud let a program make a second key and end the first one. At each of them the call for a new key takes a key that may do so, and the new value is given once.

The unit touches the architecture, in what the extension, the account and an issuer hold, the screen, in one choice with its sentences and a mark in the list, and the words.

## Goals / Non-Goals

**Goals:**

- A copied key is worth something for the period and seven days at most, and no longer until somebody notices.
- No command, no program and no person has to do anything when a key changes.
- A change that is cut at any point leaves a key that works, and no key at the issuer that nobody knows.

**Non-Goals:**

- To answer a theft within minutes. That needs a sign that starts a change, and an end of the old key before its time.
- To change a key of a real service. The way is built against an issuer of the tests first.
- To change a key that a program outside the vault holds. The vault cannot give the new value to it.

## Decisions

### A device whose vault is open changes the key

- Reason: the server holds no key that opens an entry. A change on the server would take that from the account.
- Reason: the device that writes a password today writes a key in the same way, with the same match and the same agreement.
- Rejected: a change by `vault-key`. It runs on a Mac alone, reads the file and never writes it, and holds no connection to the account that takes entries.
- Cost: while no connected device has its vault open, no key is changed and no replaced key ended. The first alarm after an opening does both.

### A key is changed only when the person chose a period for it

- Reason: the vault cannot see whether a program outside it holds a copy of the key, such as the environment of a server. Such a program would be refused seven days after the change.
- Rejected: to change each key that an issuer serves. The person would learn from a service that stopped which key was also in use elsewhere.
- The description under the choice says for which keys to leave it at `안 함`.

### The new key is made beside the old one, and the old one ends seven days later

- Reason: each of the services read lets two keys be valid at once, so that no request is refused during a change.
- Reason for seven days: a process holds a value for 24 hours at most, but a device reads the new value only after a match, and a match needs an open vault. A laptop that was closed over a weekend, and a Mac whose Chrome is locked for days while its commands run, go on with the old value until then.
- Rejected: 24 hours. It covers the process and not the device.
- Rejected: to end the old key at once. Each open key would be refused.
- Cost: a copied value works for up to seven days more. A key of a person who left a company is such a value too. How soon a key ends that is changed for a reason is decided with the signs of a theft, before an issuer of a real service is added.

### What is about to be done is in the account before the issuer is asked

The name of the new key is written and matched before the issuer is asked to make it, and its value before it is tried.

- Reason: the issuer gives the value once. When the answer is lost, the key stays valid at the issuer and nobody holds it. Its name leads back to it.
- Reason: a device that breaks after the value was written loses nothing. Another device of the person goes on.
- Rejected: to store the value only after the change ended, as some programs that change secrets do. A cut change leaves a key there that nobody knows.
- The name is random and holds nothing of the entry, because the issuer and everybody who sees its list of keys read it.

### A cut change is settled after 15 minutes by whichever device comes first

- 15 minutes are the longest time of a change of a password too. A change of a key takes about three minutes at most: three requests of 30 seconds and a try of two minutes, beside the matches.
- With the value the device goes on, and without it it ends what it finds by the name and counts a failure. No person is asked, unlike at a password: the issuer says which keys it takes, and a second key does no harm.
- Two devices that settle the same change do the same twice: they end one key, or write one value.
- Reason for counting a failure after a search: an issuer that makes keys and never answers would otherwise get a key each 15 minutes.

### One list holds the keys that the vault answers for

`keysAtTheIssuer` holds the present key with its identifier and each replaced one with the time of its end. The present key is the item whose value is that of the entry.

- Reason: a value that a person types, also with an earlier version of `vault` that knows no such field, makes the earlier item a replaced one by itself. A field with the identifier of the present key would then name a key that is no longer the present one.
- Reason: a new key that failed its try, and one whose change was called off, are items whose time has come. One path ends each of them.
- The issuer stands in each item, because the address of the entry can change.
- When a match joins two versions of an entry, it joins the two lists. The list is in none of the three parts, because one device ends a replaced key while another one changes the value. With the list in the part of the password both would have changed that part, and the entry would stand twice. An item that one side took out comes back by the joining, and goes again when the issuer refuses its value at the next alarm.
- A value that an entry in use holds is not ended, also when a person put the replaced value back or added it as a second entry.
- Rejected: `passwordKept`, which holds the replaced passwords of a login. A person can see those, and they are forgotten after 30 days. A replaced key is shown to nobody and stays until it ended.

### A person has the last word on a running change

A change is called off when the person turned it off, gave the key another value or made it a key of a shop after the change began. It then leaves the value, ends the key that it made and counts no failure.

- Reason: a value that somebody just typed would otherwise be replaced within minutes and ended seven days later.
- The device sees another value by `passwordChangedAt`, which each program sets at such a write, and which is then later than the `since` of the change. No further field is needed, and a device that finds the cut change sees the same.

### An end counts when the issuer refuses the value

- Reason: the answer to an end says what the issuer means to do. A service may take some time for it, and an identifier of another account is answered as one that is not there.
- An item leaves the list only after the issuer refused its value. A key that a person ended leaves it in the same way.
- A key that was made by hand has an identifier that some issuers tell and others do not. The vault cannot end one that is not told. It says so in the list, in place of leaving a valid key that nobody thinks of.
- Rejected: to say it only after a second failed day, so that an issuer that is away once asks nothing of a person. It needs one more rule, and the next try takes the text away by itself.

### The maker is a key with a level of its own

A maker is an entry with `kind: key` and `level: maker`.

- Reason: each program that was released takes such an entry as no key and hands it out to nobody, and the extension hides its value. An entry with a new `kind` would be a login for the extension of today, which would show and fill it.
- Reason: it is added and changed with `vault add` as each key is.
- It is sent to no paired device, because an earlier version there would make an open key of it.
- The vault does not change it. A maker that makes its own successor would be ended by an error in one step, and no key could be changed any more.
- Rejected: a field in the entry of each key that names its maker. The vault finds the maker by the place, the host and the account, and a person has nothing to connect.

### The issuer says which maker fits

A change asks for the account of the present key and of each maker, and takes the first maker whose account is the same.

- Reason: a person can hold makers for two accounts of one service. A key of the wrong account would replace one that works, and each request would reach other things.
- The new key is asked for its account once more before it is taken.
- What the new key may do beside its account, such as the project that it reaches, is not compared here. The test issuer knows one sort of key. A module of a real service has to say how it gives the new key the reach of the present one, before it is added.

### An issuer is a module of the build

It names the hosts of its keys and the address of its interface, and has four functions: `about` a value, `make`, `find` and `end`.

- Reason: services differ in code and not in data: in how a key is asked for, how its account is told, and how a list is gone through. A recipe of a site is data because its steps are of a fixed set.
- Reason: a module is checked by the compiler and by tests against a server of the tests, and no entry and no server can add an address to which a maker is sent.
- Compared on paper with four services: Neon (`GET /auth`, `POST`, `GET` and `DELETE` of `/api_keys`), Vercel (`tokens/current` and the same three of `/user/tokens`), Cloudflare (`tokens/verify` and the same three of `/user/tokens`) and Resend (the same three of `/api-keys`). Each has the last three. Neon and Resend do not tell the identifier of a value. Resend was not seen to tell the account of a value, so that its module would have to compare something else that both keys can read.
- `test-issuer` is in each build, as the recipe `test-site` is. It serves `localhost:47319` alone.

### An alarm of its own changes each due key

- Reason: a change of a key needs no tab and no window, and takes seconds. A change of a password may take 15 minutes and goes one at a time. On one alarm the keys would wait for the passwords.
- Reason for each due key at one alarm: when the key of a company turns, each of its keys is due at once.
- The change begins only on a connected device, as that of a password does. One rule holds for both, and a vault with a copy in the account is the one that can be opened again after its file was lost.

### A failure is tried again each day and stops nothing

- Reason: three failures stop the change of a password so that a site does not lock the account. An issuer has nothing to lock, and an attempt that fails leaves the present key as it is.
- After the third failure the key gets the mark that the list shows, so that a person learns of it.
- `why` is kept for the two reasons at which a person can do something: a present key that the issuer refuses, and a maker that is missing or does not fit. A maker that is put in anew ends the wait.

### What both changes share moves out of the change of a password

The write into the file with its tries, the match, the comparison with the agreement and the end of a move are the same for both, and go into one module that both use. The steps in a tab, and the calls of an issuer, stay apart.

- In `agreements.ts` `keyBeingMade` is a field of the password. Otherwise a note that one device changed while another changed the key would leave two entries. `joined-entry.ts` joins the two lists.

### A new value of a key is dealt with as a new password of a login

`vault add` and the popup set `passwordChangedAt` and take `changeFailure` out for a key too. The exception for keys goes out of both programs.

- A login that `vault add` makes a key loses the fields that a change of its password left, and gets no `passwordChangedAt`. Its replaced passwords belong to a site, and no issuer would take one of them.

### The words

- The choice is `키 자동 변경`, beside `비밀번호 자동 변경` for a login. The values of the two are the same.
- A maker is `발급용 키` on the screens, in the terminal and in the documents, and `--maker` in the command, whose options are English words.
- The issuer is `서비스`, or `키를 만든 서비스` where another service could be meant.
- The screen says nothing of a replaced key that will end by itself. It speaks of one only when a person has to end it.
- `vault` speaks in `합니다`, and the extension in 해요체, each as today.

## What the unit raises of the cost of an attack, and how each is checked

| Attack | What it was worth before | What it is worth after | The check |
| --- | --- | --- | --- |
| Somebody copies the value of a key once | Until a person notices it and changes the key by hand | Until the next change and seven days, so 37 or 97 days where a vault is opened in time and the issuer answers | "A copy of the old value" |
| Somebody copies the value from a backup of the file or from an old computer | The same | The same bound, counted from the backup | The same |
| A command, or an agent that starts commands, wants the maker | There was none | It gets none, whatever name it gives | "A run that names a maker", "An approval that names a maker" |
| A page or an entry leads the maker to another service | There was none | The address stands in the build | "An issuer that an entry names", "A redirect" |
| Somebody opens the vault itself | Each key, until each is changed | The same, and the maker: new keys can be made with it that a change does not end | None. It is accepted |

The time is bounded by the period and not by the theft. A copied key that is used on the day of the theft is not stopped by this unit.

## What is accepted

- A maker reaches as far as the service lets it, at most services further than the keys that it makes. A person who opens the vault gets it too. In a company each member holds the makers of the company, as they hold its keys.
- The vault does not change the maker. A person does, at the service and with `vault add`.
- A device that did not match for seven days after a change gives its commands a value that the issuer refuses, until its next match.
- A run that holds a key goes on with the old value, for 24 hours at most. A sign of theft does not take it from the run.
- A key that is deleted from the vault stays valid at the issuer, as today, and so do the replaced keys that its entry held.
- When a person deletes an entry while its key is being made, and the issuer answers no request for two minutes, the new key stays valid at the issuer and nobody holds it.
- For a key that became one of a shop of a customer the vault sends the issuer nothing more. It tells the replaced keys as ones that a person has to end.
- The fields for the value on the edit screen, and the mark that a key gets after three failures, say `비밀번호` for a key, as they do today.
- When the browser ends in the moment between the making of a key and the write of its value, the key is valid at the issuer for 15 minutes or until the next opening of a vault, and nobody holds its value.
- An extension of an earlier version joins a note and a changed key into two entries. It is replaced by its own update.
- Keys of services that let no program make one, such as the keys of the Claude API and the personal tokens of GitHub, cannot get an issuer.

## The questions of the design levels

| Level | Question | Where it is answered |
| --- | --- | --- |
| Code | Is the responsibility of a module clear? | An issuer knows one service and no entry. The module of the due keys decides from entries and a time, and asks nobody. The change orders the writes and the calls |
| Code | Are external values kept apart from internal assumptions? | Each answer of an issuer is read by a schema, and one of another form is no answer. The fields of an entry are read as those of a login are: "Keys without the choice", "An issuer that an entry names" |
| Code | Does each function's success also hold on the combined path? | "A change from its beginning to its end", "What leaves the extension during a change" |
| Architecture | Who owns each piece of data and each rule? | The issuer owns which value it takes. The account owns the entry. When both changed the value, the match decides as for a password. The list of the keys at the issuer is joined |
| Architecture | Do dependencies point in the intended direction? | The change knows the issuers by their interface. `vault-key`, the app and the server know nothing of a change |
| Architecture | What is compatible and what changed? | Fields and a level that earlier programs keep and do not use: "A maker beside a key", "The file as `vault-key` reads it", "Each program that writes the file keeps the fields of a change of a key" |
| Architecture | How far does a partial failure reach? | "A cut change goes on from the value that it wrote", "A cut change that wrote no value ends what was made", "A change that is called off leaves the present value", "A new key that does not become the present one is ended", "The next try comes 24 hours after a failure" |
| Architecture | Is something put right in silence? | A cut change, a slow issuer and a second device. A key that could not be ended, and a third failure, are told |
| Screen | Do the current state and the available actions match? | One sentence for each state, and what the person can do where there is something |
| Screen | Does a change of state move only what the user asked to move? | The sentence stands below the choice, where that of a login stands. It is drawn at the opening of the screen and does not change while it is open |
| Screen | Does the information shown help the action? | The row in the list carries a mark only when a person has to end a key |
| Content | Are the words those of the person? | The section on the words |

## Risks / Trade-offs

- [The issuer of a real service behaves in another way than its documentation says] → Each is added as a unit of its own, after a key of a development account was made and ended there.
- [The service worker is stopped during the two minutes of a try] → Each try asks the storage of the extension whether the vault is open, which keeps the worker. A change that is stopped anyway goes on after 15 minutes.
- [Two entries hold one value, and the change of one breaks the other] → No change begins for either, and the edit screen says so.
- [A person ends the present key at the service by hand] → The next change fails with `key-refused`, and the screen asks for a new value.
- [The clock of a device is off] → A `since` ahead of the clock by more than 15 minutes counts as old. The worst is a key that is made and ended for nothing.

## How it is tested

- The due keys, the fields, the words and the form of the name with a set clock, without an issuer.
- The change with devices of the tests that share a server of the tests, as the changes of a password are, and with an issuer in memory that can wait, refuse, lose an answer and count.
- The module `test-issuer` against a server at `localhost:47319`, with an answer of another form, a redirect and no answer.
- One change from the choice to the refused copy in the built extension in a browser, on a computer of the tests of the pull request, with the clock of the extension moved as in the tests of a password.
- `vault add --maker`, the list and a new value in the tests of `vault`; that a maker is no key in those of `vault-key`, of the approvals and of the app.

## Scenario review

Searched: 44 requirements with 117 scenarios. The run returned 144 clauses, 42 of them not shown or shown in part, and 11 behaviors.

Ended: 2026-12-26T06:38:03Z

Cut:

Each split parts behaviors that can break apart from each other.

- Split out of "A save with another choice turns the change of a key on or off": "A save that makes a key one of a shop turns its change off".
- Split out of "The alarm changes each key that is due": "The changes of two alarms do not run at once".
- Split out of "Keys are changed on a connected device after a match that went to its end": "Keys are changed and ended on a connected device alone" and "A change begins after a match that went to its end".
- Split out of "A maker of the account of the key makes the new key": "A change without a key or a maker that the issuer takes fails with its reason".
- Split out of "The account holds the name of the new key before the issuer is asked for it": "The name of a new key says nothing of its entry" and "A change that may not ask for its key takes the name out".
- Split out of "A key that the vault could not end is told": "A key that was not ended is tried again each day" and "The popup tells of a key that the vault could not end".
- Split out of "A change that was cut goes on by itself": "A cut change goes on from the value that it wrote" and "A cut change that wrote no value ends what was made".
- Split out of "The next try comes 24 hours after a failure": "The third failure in a row marks the key and stops no try".
- Split out of "A new value that a person gives a key ends its failure and counts as its last change": "A key of the vault that a person replaced ends seven days later".
- Split out of "The values of a change go to the issuer alone": "A request to an issuer follows no redirect and ends after 30 seconds" and "Only the present value of a key is given on".
- Written: "A request for a new key without a clear answer leaves its name", with "A refusal" and "An error of the issuer": what a refused request leaves and what an unclear one leaves stood in no requirement.
- Written: "Two names", "An issuer that says it ended a key and takes its value", "A key whose change was turned off", "A cookie of the issuer" and "An answer of another form".
- "A failure a day ago" lets the question about the present value fail, because a request for a new key that is answered 500 leaves the name and is no failure.
- "A key that was made by hand" and "A key that the person ends" show the daily try and the two texts apart.
- "A computer that slept" and "A person who turns the change off meanwhile" say what the entry holds afterwards.
- The scenario "A program from before the makers" was taken out, because "A key with an environment or a level of another form" and "A maker beside a key" show that a level other than `asked` is no key, and no program of an earlier version is run by a test.
- Three requirements of `keys-for-commands` are modified, and each keeps its scenarios under their names. "Flags that do not go together" names the pairs with `--maker` too.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| The choice of a key whose `change` names an issuer that does not serve it | – | "Keys that an issuer serves" names it |
| How a change stands, for a key of a shop and on a device without the words | – | "A key with the word of a shop" and "A device without the words" name it |
| `changeFailure` goes at a save with another period | – | "On, another period and off" names it |
| `changeFailure` goes at a save that makes a key one of a shop | – | "A save that gives a key the word of a shop" names it |
| One key after the other | – | "Two keys that are due" |
| A key that is not in use, and one that its issuer does not serve, is not due | – | "Keys that no change concerns" |
| A second key and the end of a replaced one at an alarm during a change | – | "An alarm during a change" names them |
| A cut change on a device that is not connected | – | "A device that is not connected" names it |
| A company match that did not go to its end | – | "A key of a company" names it |
| The first maker of two that fit, and a refused maker before it | – | "Four makers", which was "Two makers of two accounts" |
| No answer of the issuer about a maker | – | "A maker about which the issuer gives no answer" |
| The date in UTC, and the random source of the browser | – | "Two names" names them |
| A vault that is locked before the request, and a ciphertext over the size | The sentence on what the device takes out now begins "When it does not ask in an open vault" | "A vault that locks meanwhile", and "A server that does not take the name" names the second |
| No answer, and one of another form, to the request for a new key | – | "An error of the issuer" names them |
| Every five seconds, at the try and at the end, and the two minutes at the end | – | "A key that works later", "An end that counts later" and "An issuer that says it ended a key and takes its value" name them |
| The agreement at the end of a replaced key | – | "A write that the account did not take" |
| The maker of the account of the key to be ended | "with the first maker of the key whose account is that of the key to be ended" | "Makers of two accounts at the end" |
| A match before a cut change goes on or is looked for | – | "A match that does not go to its end" |
| Each maker looks for the name, and the failure has no `why` | – | "An answer that was lost" names them |
| The new key goes into the list in the write that takes `keyBeingMade` out | – | "A try that failed" names each version of the file |
| What a failure takes out, writes and leaves | – | "A failure a day ago" names them |
| `keyBeingMade` stays at a value that a person gives | – | "The value as it was, and the field of a change" |
| The place of the sentence, a device that is not connected beside another state, and a `change` with another issuer | – | "Each sentence", "Two states at once" and "A key that is not changed" name them |
| No value in a log | – | "The screens, an approval and a paired device" names the console |
| A write of the key itself keeps the fields | – | "Writes for another entry" names a note and a move |
| The message of `vault add` when the level was left | – | "A maker that gets another value" names it, and "An asked key that gets another value" |
| A standing address for a maker | – | "A run that names a maker" names it |
| The marks of the two parts of an entry, and that of a part that no side changed | – | "The marks of two parts" of `entries-of-an-account` |
| The key of a shop gets a new value from a change that began earlier | "no change SHALL begin or go on, and no key SHALL be ended", and what makes a change called off | "A cut change that is turned off" and "A key of a shop" |
| The old key is ended while a second entry holds its value | "No device SHALL end a key whose value is the password of an entry in use of the file" | "A second entry with the old value" |
| The old key is ended after a person put it back | The same, and "SHALL take its `until` and its `triedAt` out" | "The old value put back" |
| A second change drops an earlier key from the list | "It SHALL leave the other keys of the list" | "A list that holds an earlier key" |
| An issuer that is away at the end leaves no trace | "whatever the reason, it SHALL write `triedAt`" | "An issuer that is away at the end" |
| A cut change goes on after the person turned it off | "A change that is called off SHALL leave the present value and count no failure" | "A cut change that is turned off" |
| The search for a name without a maker forgets the made key | "While the issuer takes no maker of the key, … the field SHALL stay for the next alarm" | "A maker that was deleted meanwhile" |
| The end of a new key whose entry was deleted is tried once | "and ask again every five seconds for two minutes at most while the issuer gives no answer" | "An entry that is deleted meanwhile" names it |
| A running change replaces and ends the value that a person just gave | The sentence on a change that is called off | "A value that a person gives during a change" |
| The keys of a deleted entry stay at the issuer and nobody is told | "When a person deleted the entry, no device SHALL end the keys that it held", and a line of the proposal | "An entry that was deleted" |
| A key stands twice after one device ended a replaced key while another changed the value | "The one entry SHALL hold in `keysAtTheIssuer` each key that a side holds there", and the list is in none of the three parts | "A key that is changed while another device ends a replaced one" |

Asked:

No team member was asked: each of the 11 behaviors is a detail that the design rules.

- A value that a person gave, a change that was turned off and a key that became one of a shop: "A person has the last word on a running change".
- A value that another entry holds or that was put back, an earlier key of the list, and two devices that change one list: "One list holds the keys that the vault answers for".
- An issuer that is away: "An end counts when the issuer refuses the value".
- The keys of a deleted entry, and a new key whose entry was deleted: "What is accepted".

Dropped:

- The issuers come from no storage and no server: the sentence now says that they come from the build alone, which "The issuers of a build" and "An issuer that an entry names" show.
- The agreement before the issuer is asked for a key: "A server that does not take the name".
- No one entry of the two when both sides changed one part: "Two devices change one password" and "Two devices change the note" of `entries-of-an-account`.

Not searched: the sentences and the scenarios that the rows of Added name, the words "whose `since` is less than 15 minutes away" in the table of the sentences on the edit screen, and the lines of the proposal that changed with them.
