# kinds-of-numbers

## Purpose

States that the extension tells the kinds of its numbers apart, which numbers each of its readers accepts, and that what it stores, sends and shows has the form that it had before its numbers had kinds.

## Requirements

### Requirement: The type check refuses a number of one kind where another is asked for

A port, an identifier of a tab, a version of an entry, a number of a generation, a count of entries, a step of a change, a moment, a second and a length of time each have a kind of their own. `npm run typecheck`, run in `extension/`, ends with a status other than 0 for a file that gives a number of one kind, of `extension/src/kinds-of-numbers.ts` or of `code-checks`, where a number of another is asked for, and for a file that gives a number without a kind there. A kind that is made as a part of another is accepted where that other is asked for, and not the other way round.

#### Scenario: Another kind

- **WHEN** a file under `extension/src` gives an identifier of a tab to a function that takes a port, and `npm run typecheck` is run in `extension/`
- **THEN** it reports that line and ends with a status other than 0

#### Scenario: Each pair of kinds

- **WHEN** a file under `extension/src` gives, for each two of a port, an identifier of a tab, a version of an entry, a number of a generation, a count of entries, a step of a change, a moment, a second and a number of milliseconds of `code-checks`, the one where the other is asked for, and `npm run typecheck` is run in `extension/`
- **THEN** it reports each of those lines

#### Scenario: A number without a kind

- **WHEN** a file under `extension/src` gives the length of a list to a function that takes a port, and `npm run typecheck` is run in `extension/`
- **THEN** it reports that line and ends with a status other than 0

#### Scenario: A part of a kind

- **WHEN** one file under `extension/src` gives a number of a generation of at least 1 to a function that takes a generation or 0, a second file does the opposite, and `npm run typecheck` is run in `extension/`
- **THEN** it reports the line of the second file and no line of the first

### Requirement: Each reader of the extension accepts the numbers that it accepted before

A whole number here is one from -9007199254740991 to 9007199254740991 without a fraction. For each row, the reader accepts each number of the last column and refuses every other number and every value that is no number. `NaN` and the two infinities are numbers of that row alone that names them, and each other reader refuses them. A reader that asked only whether a value is a number took those three before. Of the other numbers, the last row alone accepts fewer than before, when it was each number: the extension makes those two counts by adding 1 to 0.

| What is read | From | Accepted |
| --- | --- | --- |
| The version of an entry | the agreements of a device, an answer of the server | whole, at least 1 |
| The version in the answer to a written entry | an answer of the server | whole |
| The number of a generation | an answer of the server | whole, at least 1 |
| The newest generation and the generation of the entries of a kept company | the storage of the device | whole, at least 0 |
| The count of the entries of a company that was left, and the three counts of an ended match | the storage of the device, the storage of the session | whole, at least 0 |
| The count of the tries of a change and the number of its failed step | the file of the vault | whole, at least 1 |
| The identifiers of the tabs of a change | the storage of the session | whole |
| The second at which this device last signed | the storage of the session | whole |
| The time in a refusal | an answer of the server | each number |
| The count of iterations of a master password | the file of the vault | whole, from 100000 to 10000000 |
| The minutes until the vault locks | the storage of the device | each number |
| The days between two changes of a password | the file of the vault | 30 and 90 |
| The count of the received entries that were not seen yet | the storage of the device | each number |
| The length of a password of a recipe | a recipe, `recipes.json` | whole, from 12 to 64 |
| A moment | the messages of the extension, the storage of the session | each number |
| A port | the messages of the extension, an answer of the native host | each number |
| The number of a request to the native host | an answer of the native host | each number |
| The number of an algorithm of a key | a call of a page | each number |
| The number of a call | the messages between a page and its content script | each number, the infinities and `NaN` among them |
| The pixel ratio of a page | a message of the content script | each number above 0 |
| The counts of the entries that a paired device took and did not take | the messages of the extension | whole, at least 0 |

#### Scenario: The edges of each reader

- **WHEN** each reader of the table gets, one at a time, the least and the greatest number of its last column, the whole numbers beside those that it does not accept, 1.5, 9007199254740992, `NaN`, the two infinities, `"1"` and `null`
- **THEN** it accepts those of the last column, gives each back as the same number, and refuses the others

#### Scenario: What was answered and sent before

- **WHEN** the extension reads the answers of the server and of the native host, the messages of its pages and the `recipes.json` that the tests of the version before this unit hold
- **THEN** it reads each as that version did, and refuses those alone that that version refused

#### Scenario: What a device stored before

- **WHEN** the extension reads a file of a vault, a storage of the device and a storage of the session that an extension wrote before its numbers had kinds
- **THEN** it opens the vault, reads each agreement, kept company, left company, setting and ended match in them, and removes none

### Requirement: A value that a reader refuses leaves what it left before

A reader that refuses a number of the table of the requirement above ends as it ended before its numbers had kinds: it gives what it gives for a missing or damaged value, and no error of a kind reaches a page, a match or a change. A number that the extension computes from one that it accepted is used as before, also when it has a fraction.

#### Scenario: A stored value that is damaged

- **WHEN** the storage holds `"soon"` as the minutes until the vault locks, and `-1` as the newest generation of a kept company
- **THEN** the vault locks after 1440 minutes, as in a new installation, and the device reads no kept company, as it does for an item that it cannot open

#### Scenario: A stored second that is damaged

- **WHEN** the storage of the session holds `"x"` as the second at which this device last signed, and the device signs a request
- **THEN** the request is signed with the present second of the clock

#### Scenario: A refusal with a fraction of a second

- **WHEN** the server refuses a signed request with the status 401 and the time 1700000000.5, which is more than 60 seconds from the second that was signed
- **THEN** the extension sends the request a second time, signed with a second that is computed from that time, and throws no error

#### Scenario: A stored value that is damaged, in a match

- **WHEN** the agreement of an entry in the storage holds the version `0`, and a match runs
- **THEN** the match reads the storage as one without agreements, and ends as it ends for a device that has none

#### Scenario: An answer that is damaged, in a match

- **WHEN** the server answers a match with an entry of the version `0`, or of the generation `1.5`
- **THEN** the match stops as it stops for an answer that it cannot use, and nothing of that answer is written into the file of the vault

#### Scenario: A stored value that is damaged, in a change

- **WHEN** an entry of the file holds a failure of a change with the count `0`, and its next change fails
- **THEN** the change ends, and the entry holds a failure with the count 1

#### Scenario: Each other value that is damaged

- **WHEN** each other reader of the table of the requirement above gets `-1.5`, or `"soon"` where it accepts each number
- **THEN** it gives what it gives for a value that is missing or damaged: no tab of an earlier change, no company that was left, no ended match, no answer of the host, no message, a count of 0 entries that were not seen, a file of the vault that cannot be read, and an error of the build for a recipe

#### Scenario: A generation that is left out

- **WHEN** a stored company holds no generation of its entries
- **THEN** it is read as 0

#### Scenario: A failed step that is left out

- **WHEN** an entry of the file holds a failure of a change with a count and no step
- **THEN** the failure is read, and it names no step

#### Scenario: A status that the extension does not name

- **WHEN** the server answers a request with the status 418, and with the status 599
- **THEN** the page shows the message that it shows for an answer that it cannot use, and no error is thrown

#### Scenario: A port that no computer has

- **WHEN** a person types an address with the port `99999` and presses to connect
- **THEN** the native host is asked with the port 99999, and the page shows the answer of the host

### Requirement: A number keeps its form where it is stored, sent and shown

The extension writes a number of a kind as the bare number: as a number of JSON in the file of the vault, in a storage, in a message, in a request and to the native host, and as its decimal digits where it stands in a text, such as a header, a text that is signed, a text that a ciphertext is bound to, and a sentence of a screen.

#### Scenario: The file and the storages

- **WHEN** the extension writes an entry whose change failed at step 3 for the second time, the agreement of an entry at version 7, and the minutes until the lock
- **THEN** the file and the storage hold the JSON `{"at":…,"count":2,"step":3}`, `"version":7` and `"autoLockMinutes":15` with bare numbers

#### Scenario: What is sent

- **WHEN** a connected device writes version 8 of an entry of a company at generation 2, and a page asks the background script to connect to a paired device at port 50123
- **THEN** the body of the request holds `"version":8` and `"generation":2`, its header `vault-time` holds the second as digits alone, and the message of the page and the request to the native host each hold `"port":50123`

#### Scenario: What was encrypted and signed before

- **WHEN** the extension reads a ciphertext of an entry, a wrapping of a key and a signature of a generation that an extension wrote before its numbers had kinds
- **THEN** it opens the ciphertext and the wrapping, and the signature holds

#### Scenario: A sentence of a screen

- **WHEN** a match ended that kept 3 entries, and a change of a password failed at step 5
- **THEN** the page of the account and the popup show the sentences that they showed before, with `3` and `5` in them
