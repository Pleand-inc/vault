# Design

## Context

`vault-key` gives a command a key of the vault without giving it the value: the command gets an address on the Mac and a token, and `vault-key` attaches the value to each request and sends it to the host of the key alone. Before that the whole vault is opened once, by the presence of a person, by a code of an authenticator app or by another device, and stays open for a window of 8 hours by default. A key of the level `asked` asks once more for each use. A key without a level asks no second time, and still needs the vault opened first (`vault-key/src/desk.rs`, `open_for`).

A key goes into the vault at a terminal alone: `vault add` reads the master password and the value from `/dev/tty` (`vault/src/console/of_unix.rs`), because the entries of the file are one ciphertext under the key of the vault.

A program that works for a person, such as an agent session, therefore does not use the vault. It keeps what it makes in the keychain of the Mac and reads it there with one command, with no person. Of the 43 items of the keychain that the texts of one team name, a count of 2026-12-27 found an HTTP request to be the use, or a part of it, of 10. The others are the address of a database, the token of a command-line tool that talks to its service by itself, or a value that is piped into the secrets of another service. The proxy of `vault-key` serves none of those.

A Mac that is connected to an account already holds enclave keys that ask no person: `vault-key-presence make-asking-keys` makes them with the access `kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly` and the flag `privateKeyUsage` alone, and its act `open` opens what was sealed to one, without a prompt (`vault-key-presence/main.swift`). `docs/decisions.md` records their cost: a program of the same user that has the handle of such a key can use it.

## Goals / Non-Goals

Goals:

- A program adds a key with no person, no terminal and no secret.
- A program uses a key that it added with no person, on the Mac that added it, at once.
- A value that no HTTP request carries can be given to a command.
- Using a key through `vault-key` costs a person nothing more than the keychain does today.
- The added keys do not pile up.

Non-Goals:

- An added key in the vault itself: in the list of the extension and of `vault list`, on another device, changed by the vault on a period.
- A level for an added key. A key that is to ask a person is typed into the vault.
- A defence against a program that runs as the person. Such a program reads the keychain today.
- A change of `vault`, of the extension, of the file of the vault, of the server or of the app.

## Answers to the questions of the design levels

### Architecture

- **Who owns each piece of data and each rule.** `vault-key` owns the file of the added keys and is the one program that reads and writes it. The enclave of the Mac owns the key that opens them. The vault owns nothing of an added key in this unit.
- **Dependencies.** `vault-key` calls `vault-key-presence` beside it to make the enclave key and to open a sealed value, as it does for the asking keys of a connected Mac. It seals in its own process, with the public half. Nothing else depends on the file.
- **What is compatible.** A `vault-key` from before this unit does not know the file and the three commands. The record gains two acts, `add` and `remove`, and the word `added` for `by`; a reader that knows `run`, `stand` and `login` passes over the new lines. A key of the scheme `variable` exists among the added keys alone, so no program that reads a vault meets it.
- **Partial failure.** An add and a removal write the line of the record first and the file second, under the lock of the file, and the file is replaced whole. A command that could not write its line changes nothing. A run reads the file and writes nothing to it.
- **A silent repair.** None. A file or a key that is not of the form counts as no added key, and the next add keeps the keys that are of the form.

### Code

- **Responsibilities.** The file of the added keys with its lock, the sealing and the opening, the rules of an add (the form, the replacement, the bound, the removal after 30 days), and the choice of a key for a run are four parts. The rules read no clock and no file: their caller gives the keys and the day.
- **External values.** The words of the command are checked before the standard input is read. The file is read into a type of its own, and each key of it is checked by itself, because any program of the user can write the file.
- **The combined path.** The scenarios run the built `vault-key` with a stand-in for `vault-key-presence`, as those of the asking keys do: from `add` to the file and from the file to a request that arrives at a server of the test.

### Content

`vault-key` speaks at a terminal as its messages do today. A message says what happened and what to do, names the word that did not fit, and holds no value.

## Decisions

### An added key is kept beside the vault and not in it

Adding an entry to the vault needs the key that opens every entry, and using one needs the vault opened by a person. A file of its own, whose keys are each sealed to a key of the Mac, takes both needs away for the keys that a program adds, and leaves each entry of the vault as it is.

Rejected: wrapping the key of the vault for an enclave key that asks no person. Every entry, the logins and the keys of the level `asked` in the file among them, would open for a program of the same user. Rejected: a public key in the file of the vault to which an addition is sealed and which the next opening takes in. The key would wait for a person before its first use, which is the cost that this unit is to take away. That design is the one of the unit that brings the added keys into the vault.

### The key of the Mac is an enclave key that asks no person

The value is sealed with a one-use P-256 key, HKDF-SHA256 and AES-256-GCM, in the layout that `extension/src/wrapping-for-a-public-key.ts` writes and `vault-key` already opens through `vault-key-presence open`. The enclave key is of the kind of the asking keys, and the Swift program gains no kind of key. A copy of the file opens on no other Mac, and a copy of the disk gives no value.

Rejected: a key in a file of the user. A backup or a copied disk would hold the key beside what it opens. Rejected: an item of the keychain that `vault-key` alone may read. The programs are not signed with a stable identity, so macOS would ask at each new build.

### The fields of a key are bound to its value

The name, the environment, the scheme, the address, the identifier of the access key and the day of the end are the associated data of the sealing. Any program of the user can write the file; a changed address would send the requests of a run, with their bodies, to another host, and a changed end would keep a key alive.

### A run looks among the added keys first

A program that added a key uses it by its name, whether the vault is open or not. An order that depended on the open vault would give one command two keys at two times of a day.

Cost: an added key hides a key of the vault with the same name and environment from a run. `vault-key added` names the added keys, and `vault-key remove` takes one out.

Rejected: the key of the vault first while the vault is open. Rejected: refusing an add whose name the vault holds. The add would have to open the vault.

### An added key asks no person, whatever its environment

The key takes the place of an item of the keychain, which a program reads with no person. A level that asked a person for an added key of `production` would cost the person more than today, for a value that the same program could keep in the keychain instead.

A key that is to ask a person is typed into the vault by a person, where its level is set. An add cannot give that level: nothing says who added.

### The scheme `variable` gives the value to the command

The address of a database, a token of a tool and a value that is piped on are not carried by a request that `vault-key` could send. The run puts the value into one variable of its command and stands aside.

Cost: the value is in the environment of that command and of what it starts, and `vault-key` cannot say where it goes. This is what a command gets from the keychain today. The scheme is for the added keys alone.

Rejected: a proxy for each protocol. Rejected: writing the value to a file or to the standard input of the command. A variable is what the tools read, and a file would have to be removed again.

### The form with one variable is the scheme `variable`, and the form with two is every other scheme

A run that names a key in the form of the other scheme ends with 2. A command that expects an address would else get a value, and one that expects a value would get an address of the Mac.

### An end is optional, and counts at each request

A key that was made for one task carries the day of its end; the address of a database has none. After that day no request is sent on with the key, also for a run that goes on and for a standing address, and the key leaves the file 30 days later, at the next add or removal.

Rejected: an end for every key, a year ahead at the most. The key of a service that nothing changes yet would stop a day's work on a set day.

### An add of the same name and environment replaces

A name has one key for an environment. A program that got a new value for a service adds it under the name that its commands use.

### The file holds 256 keys

With the replacement and the end, a bound keeps a program that adds under new names from filling the file without anyone seeing it.

### An add and a removal are written into the record before the file

The record says which program added and removed which name, as it says which program ran with which key. A command that cannot leave its line does nothing, as a run does.

### A locked screen stops an add and the start of a run

The enclave key does not open while the screen is locked (`docs/platform-facts.md`). An add and the start of a run say so and end, as a run that would ask a device does. A run that has started holds its key and goes on.

### An add opens what it sealed before it writes

Sealing needs the public half alone, so an add could write a key that this Mac never opens: with a file that came from another Mac, or an enclave key that is gone. The add has the Mac open what it sealed and ends with 1 when it does not, with the path of the file, so that a program learns at the add and not at a later run. The cost is that an add needs an unlocked screen.

Rejected: making a new enclave key when the old one does not open. A failure that passes would then take every added key of the file away.

### A run keeps the key that it started with

A run opens its added keys once, at its start. A replacement, a removal, `vault-key lock`, the end of the window of the vault and a lock of the screen do not reach a run whose keys are each added, as none of them reaches a command that read its value from the keychain. A run that also names a key of the vault ends as that key has it.

Rejected: a run that reads the file at each request. A removal would then stop a run, and so would a locked screen in the middle of a long command.

### Added keys are judged before a person is asked

A run that will be refused for an added key, because it ended, does not open or was named in the wrong form, asks no presence and no device for its other keys. A person is not asked for a run that cannot start.

### What an add does not read stays in the file

A key of the file that is not of the form is no added key, and an add and a removal write it back as it is. A file that as a whole is not of the form stops an add and a removal, with its path. Nothing is dropped without a word, and a file that a later `vault-key` wrote keeps what this one does not know.

### The file is replaced whole

The file is written beside itself and put in its place, as the file of the vault is, so that an add that is cut off leaves each earlier key.

### A line of the record says that a command was to write

The line of an add or a removal is written before the file. When the write of the file then fails, the line stays and the command ends with 1. The other order would let a key change without a line. The taking out of a key 30 days after its end leaves no line: the key was already unusable for 30 days.

### The record tells a value that a command got

The line of a run names an added key by `added`, and one of the scheme `variable` by `added-as-a-value`, because only the second gives the value out of `vault-key`. A refused run of an added key leaves its line with a word of its own for each reason.

### The standard input is no terminal

A value that a person typed at a prompt of the shell would be shown as it is typed. A person types a key into the vault with `vault add`.

## What is accepted

- A program of the same user can add a key, replace one and use one. It can add, change and read an item of the keychain today.
- A program of the same user that takes the handle of the enclave key from the file can ask the enclave to open a value. `docs/decisions.md` records the same for the asking keys.
- An added key is on one Mac. A second Mac gets it by an add of its own.
- A key of the scheme `variable` is in the environment of its command.
- An added key hides a key of the vault with its name and environment from a run.
- A key without an end stays until it is replaced or removed.
- A removal and a replacement do not stop a run or a standing address that goes on.
- A command that got a value of the scheme `variable` keeps it after the end of the key.
- A key that ended stays in the file until the next add or removal, and is used by no run.
- A run and a standing address whose names are each an added key serve their requests in the process of the command, and what the serving of those requests returns as having gone wrong is dropped there (`vault-key/src/added_run.rs`).
- `vault-key-presence make-asking-keys` makes two enclave keys, and an add keeps the one that opens. The one that signs stays in the enclave and nothing uses it.
- No scenario shows that a run which is refused for an added key asks no other device, or that a refusal for a locked screen asks nobody beside a key of the vault. The scenarios show that no presence is asked. A reading of `run` of `vault-key/src/added_run.rs` says that each refusal for an added key returns before the run is handed to the process that asks a person or a device.
- The listener of each service that a scenario test starts stays open until the test process ends: `lsof` showed 201 of them after 609 tests. With the tests of this unit the process passed the 256 open files that a terminal gives, so the fixture of a test raises that limit first (`World::new` of `vault-key/tests/scenarios/support.rs`). The listeners are not closed.

## How an attack meets this

- Whoever copies the disk, a backup or the file gets sealed values and no key: the enclave key does not leave the Mac. The keychain gives this too, for a locked Mac.
- Whoever runs a program as the person can use each added key, and can open its value with the handle of the file and a call of the enclave. Reading the keychain takes one command today; here it takes a program that speaks to the enclave. The cost of that attack rises a little, and this unit does not claim more.
- Whoever changes the file can take a key away or add one of their own. A changed address, scheme or end does not open.
- What an added key gives up is what the item of the keychain gave up before it. What it gains: its uses are in the record with the program that ran, it can carry an end, and a command of the four HTTP schemes never holds its value.

## Risks / Trade-offs

- `vault-key` reaches a Mac by `scripts/install.sh` with the password of an administrator, and by no update. A person types that password once on each Mac before a program can add there.
- A Mac whose enclave makes no key keeps no added key. No Mac without an enclave was tried.
- The enclave key was tried on two Macs for the asking keys, and not for a value of 8192 bytes.
- A standing address that names an added key and a key of the vault was not run past the day of the end of the added key. A reading of `vault-key/src/client.rs` says that it sends no request on and asks the process that holds the keys again after each pause, until it is started anew.
- No key is added and no run of an added key starts while the screen is locked. A program that reads the keychain today may run then.
- Two stores hold keys until the unit that brings the added keys into the vault: a person who looks at the list of the extension does not see what a program added.

## Migration Plan

Nothing moves by itself. A Mac that gets this `vault-key` has no file of the added keys until the first add. An item of the keychain is moved by piping its value into `vault-key add`, one item at a time, by whoever owns it. Taking this unit back leaves the file, which no older `vault-key` reads.

## Scenario review

One run searched the 20 requirements of the two delta specs with their 63 scenarios. It returned 93 clauses, 33 of them not shown or shown in part, and 24 behaviors that every scenario of their requirement passed.

A second run searched three requirements of `keys-that-a-program-adds` after three of their scenarios were reworded to the form that `vault-key run` takes, with `--then` before the variables: "A run takes an added key without a person", "An added key is judged before a person is asked" and "The form of a run fits the scheme of its key". It returned 13 clauses, 8 of them shown in part, and 4 behaviors that every scenario of their requirement passed.

Ended: 2026-12-26T21:33:42Z

Ended: 2026-12-26T22:57:35Z

Cut:

- Split: "An added key is sealed to a key of the Mac that asks no person" also said what a file that is not of the form counts as. That is now "A file or a key that is not of the form is no added key", with its scenario.
- Split: "An add of a name and an environment that an added key has takes its place" also held the bound and the removal. They are now "The file holds 256 added keys at the most" and "A key leaves the file 30 days after its end", each with its scenario; the scenario of the removal names a removal too, because the clause names both writers.
- Split: "A run takes an added key without a person" also held the standing address and the locked screen. They are now "A standing address takes an added key as a run does" and "An added key is not opened while the screen is locked", whose scenario names a standing address too.
- Split: the requirement on `vault-key added` and `vault-key remove` is now one for each command.
- Kept under their names: each scenario of the four requirements of `keys-for-commands` that the delta modifies; one scenario was written for what each gains.
- Taken out: nothing.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| The options in any order; `--until` at an add | | "Options in another order" |
| "read no file of a vault", at an add and at a run | | "A key that is added" and "A run with a closed vault", each with a file of the vault that is not read; "A run right after the add", with the file taken away |
| "take one line end off": an add that takes each of them off | "one line feed off the end of the value, and no second one" | "Two line feeds at the end" |
| "print one line" | | "A key that is added" |
| Two writers at one time: a removal beside an add, two first adds | | "An add beside a removal", "Two first adds" |
| An add that is cut off loses each earlier key | "The file of the added keys is replaced whole" | "A write that fails" |
| An empty name, `http://`, an address without a host, a day that no calendar has, a word of 33 letters | "no `https` address with a host", "no day of the calendar" | "Words that are refused" |
| "read nothing from its standard input" for a refused word | | "Words that are refused": the value is still unread in its pipe |
| An empty `--access-key-id` | "or is empty", as `vault add` refuses it | "Words that are refused" |
| A carriage return; each scheme other than `bearer`; another control character in a value for a header | "a line feed, a carriage return or another control character" | "Values that are refused" |
| "The message SHALL say which" | | "Values that are refused" |
| "makes when the file holds none": an add that makes a key each time and strands the earlier ones; "used without a prompt" | "SHALL seal each later key to the one that the file holds" | "The first add makes the key" |
| The identifier of the access key is bound | | "A field that was changed" |
| An add under a locked screen; an add to a file of another Mac | "An add ends with 0 only for a key that the Mac opens" | Its three scenarios |
| A key with a wrong scheme or address that a run names; `stand`, `added` and `remove` at a file that is not of the form; an add that drops a file without a word | "SHALL leave a key that is not of the form in the file as it is", "end with 1, name the path of the file" | "A file that is not of the form", "A key that is not of the form" |
| A full file that holds a key which ended long ago | "after the keys that ended 30 days ago or more were taken out" | "A full file with a key that ended long ago" |
| A run with an environment; a key of `production` taken without a word | "whatever the environment of the key" | "A key of `production`" |
| A key that is replaced while a process holds keys; the approval of an asked key | | "A run right after the add" |
| The requests, the address, the token and the end of a run of an added key | | "The requests of a run of an added key", under a requirement of its own |
| A person is asked for a run that an added key will stop | "An added key is judged before a person is asked" | "An added key that ended beside a key of the vault" |
| A run that goes on while the key is replaced or removed, the keys are locked, the window ends or the screen is locked | "A run uses the added key as it was at its start" | Its three scenarios |
| A standing address beside an open key of the same name | | "A standing address" |
| The environment of the run beside the variable; no port; a key of the scheme `variable` after `--then`; the form that fits in the message | | "The variable", "The forms that do not fit" |
| One variable for a key of the vault or a mistyped name asks a person first | "it gives one variable and the name, with its environment, is no added key" | "One variable for a name that is no added key" |
| A standing address that is started after the day; "finish an answer that began" | | "The day of the end and the day after", "An answer that began before the end" |
| The scheme and the two days in the list; "ask no person" | "and open no key" | "A list", without the program beside `vault-key` |
| "name it in its line"; a removal without `--in` that succeeds | | "A key that is taken out", "A key without an environment" |
| The `id`, the `time` and the nulls of a line; a removal whose line cannot be written | | "The lines of an add and a removal", "A record that cannot be written" |
| A refused run of an added key has no word of its own in the record | "A refused run of an added key leaves a line with the word of its refusal" | "The word of each refusal" |
| The line of a run does not tell that the command got the value | "`added-as-a-value` for one of the scheme `variable`" | "An added key of the scheme `variable`" |
| The reason of a prompt at a run of an added key and another | | "An added key before a key of the vault" |
| A run that left out `--in` is told nothing of the added key | "also names each environment under which the name is an added key" | "A name that is an added key under another environment" |
| Second run: an added key after `--then`; a name that is an added key under another environment or under none | | "Added keys before and after `--then`", "A key of another environment" |
| Second run: a run that reads the file of the vault and goes on when the reading fails | | "A file of the vault that is a pipe" |
| Second run: a key of the vault of the run is named and opened, and the command starts after the presence | | "A run of an added key and a key of the vault", whose THEN now names them |
| Second run: a run of an added key waits while the prompt for a key of another run is shown | "A run of an added key starts at once", of the proposal; the requirement now says "SHALL start its command while that process shows the prompt", and the delta of `keys-for-commands` modifies "Other programs wait while the prompt for an asked key is shown" | "The prompt of another run" |
| Second run: an added key that stands after the key of the vault | | "An added key that ended beside a key of the vault", with both orders |
| Second run: "ask nobody" and "start no command" for each form; a key of the vault before a key of the scheme `variable`; `vault-key stand` with such a key after `--then`; the form that fits for a name that is no added key | | "The forms that do not fit" and "One variable for a name that is no added key", whose WHEN and THEN now name them |
| Second run: a run with one variable, for a name that is an added key under another environment alone, is not told that environment | "a refused name is told the environments under which it is an added key", of the proposal; the requirement now says "SHALL name each of those environments" | "One variable for a key of another environment" |

Asked:

- none. Each behavior that nothing written answered is a detail of a command and not a choice between structures; the section Decisions settles each, and the proposal states those that a reader of it meets.

Dropped:

- A key that ended stays in the file for a year without an add: "Nothing else SHALL take an ended key out" allows it, and "A year without an add" shows it.
- A command that got a value of the scheme `variable` goes on with it past the end of the key: "The command keeps the value that it got" allows it.
- `vault-key added` lists a key that this Mac does not open: "open no key" allows it, and an add writes no such key.
- The record holds the line of an add whose write failed, and no line for a key that was taken out after its end: "it stays when the write of the file fails after it" and "SHALL leave no line of its own" allow them, and "A write that fails after the line" and "A key that ended long ago" show them.
- A run of an added key ends with 1 while the screen is locked and nobody is at the Mac: the requirement asks for it, and the proposal now names the locked screen.
- Second run: a run of an added key ends with 1 while the settings file holds `keyMinutes: 0`: the scenario "A window outside its range" of `keys-for-commands` asks it of each run, and a reading of `places` of `vault-key/src/places.rs`, which each run calls first, says that the build does it.
- Second run: a run that was started at 23:59 of the last day of an added key starts its command when the presence for another key comes at 00:01: "A run and a standing address that go on past the end of that day SHALL send no further request on with the key" allows it.

Not searched: each requirement, sentence and scenario that this review added, which are those of the table above, the rows of the second run among them.
