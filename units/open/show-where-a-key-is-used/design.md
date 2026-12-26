# Design

## Context

Read on 2026-12-26, with `develop` at 3cd84da, in the code of the extension, in the API specification that Neon publishes and in its pages on keys. A trial on the same day made four keys at Neon and ended each of them.

- The popup shows no time of a key: neither when it was changed nor when it was used.
- A list of keys at Neon has `created_at`, `last_used_at` and `last_used_from_addr` of each key. The last two are optional in the specification. In the trial a second use within about a second of the first one did not move the time, and one 90 seconds later did, 0.4 seconds after it.
- `GET /auth` with a key tells its account and, in `auth_data`, its number. The documentation does not describe `auth_data`.
- The list of an organization is given to a key of a person of it and to a key of the whole organization, and is refused with 404 to a key that is held to a project. The list of a person is given to a key of that person. Neon has no key that reads alone.
- `vault-key` writes each run into a record file on its Mac, with the name of the key and of the program. The extension cannot read that file.
- Neon tells the last use alone. It tells of no earlier one.

The unit touches the architecture, in what the extension asks a service and what an entry holds, the screens of the popup and their words.

## Goals / Non-Goals

**Goals:**

- A person sees when and from where a key of Neon was used.
- A person who changes a key by hand sees whether the one before is still used before they delete it.
- The extension changes nothing at the service.

**Non-Goals:**

- To find a thief by the record. An address that was not seen before is common where a server has no fixed one, so a mark on it would come often and say little.
- A record without gaps. Neon does not give one.

## Decisions

### The record stands in the entry of the key

- Decision: the lines are a field of the entry, encrypted with it and matched with the account.
- Reason: each device then shows the same record, the members of a company see that of a key of the company, and the server learns nothing of it. The server needs no change.
- Rejected: a store of its own on each device. A second computer would show another record. A table of its own at the server, which would need a new kind of ciphertext and a migration for a few lines a day.
- Cost: a key that is used all day is written once an hour, and each write is a new version of the entry at the account.

### One line for each key, address and day

- Decision: a line stands for the uses of one key from one address on one day, with the first and the last time.
- Reason: a server that uses a key all day would fill the record with one line an hour, and what a person asks is on which days and from where.
- Rejected: a line for each reading. A count of uses: Neon tells the last one alone, so a count would be one of readings.

### 90 days and 100 lines

- Decision: a line leaves the record 90 days after its last use, and the oldest leave above 100. The newest line of each key stays.
- Reason: 90 days hold the time in which a key before is watched twice over, and 100 lines keep an entry far below the greatest size of its ciphertext.

### Once an hour

- Decision: a reading an hour on each device whose vault is open.
- Reason: Neon tells one use, so a shorter time between two readings loses fewer addresses, and a longer one writes the entry less often. An hour tells the hour in which a key was used.
- Rejected: once a day. A second address on one day would then be lost in most cases.

### The lists are read before the value is asked about

- Decision: a key is matched with its number by one question with its value, after the lists were read. The digest of the value says afterwards which key it is.
- Reason: a list does not show a value, and the question is a use. Asked first, it would hide the use before it, and a key that nobody used for a year would look used today.
- Rejected: to let a person choose the key by its name. A wrong choice would show the uses of another key.

### A maker reads the lists

- Decision: the reading uses the makers that the vault knows already, with `vault add --maker`.
- Reason: a key that is held to a project does not see its list, and a reading with the key itself would be its last use. A maker is given to no command and is sent to no paired device.
- Rejected: a third level of a key that reads alone. Neon has no such key, so the level would promise what the key does not keep.
- Cost: the maker is a personal key and reaches everything that its person can at Neon. Whoever opens the vault has it. `extension/README.md` says so, and says how it is ended.

### Nobody is asked to delete a key without a reading that shows it unused

- Decision: the 35 days are counted to the last reading that told a last use of that key, and not to the present time.
- Reason: a vault that was closed for 35 days, a maker that was deleted and a service that is away all look like a key that nobody uses. A person who follows the sentence would stop a server.
- 35 days cover a job that runs once a month.

### 90 days for the age of a key

- Decision: one length for the keys of every service, from the time at which the service made the key where it is known.
- Reason: Google asks for a change at least each 90 days for the keys of its service accounts. A key of Neon that is older than its entry is told by its true age.
- Rejected: a period that a person sets for each key. Nobody asked for one, and the mark can be left.

### The icon counts what was not seen yet

- Decision: the number tells of marks that came since the list was last shown on the device. The marks stay on the rows.
- Reason: a key that a person cannot change today would hold the number for good, and it would tell nothing any more. Received entries are counted in the same way.
- The number of the approvals stands before that of the received entries, and that before the one of the keys: an approval ends after minutes, and a mark waits for days.
- What was seen is kept as digests of the identifier of an entry and its mark, outside the file, because the number stays while the vault is locked.

### No value, and no part of one

- Decision: a key is named by the name of its entry and by its name at Neon. No screen shows a value or its beginning or end.
- Reason: the extension shows no value of a key anywhere, and a part of a value helps whoever sees the screen and not the person, who can tell a key by its name.
- The entry keeps the digest of a value and not the value before. The values are random and long, so a digest does not lead back to one, and it stands in the same ciphertext as the value.

## What is accepted

- A use between two readings that was not the last one is not in the record, and neither is one while the vault of every device was closed, but for the last. The screen says so.
- The uses of a maker are not shown. The extension uses it each hour, and Neon tells the last use alone. This is the key that reaches most.
- A key that got a new value before the extension read it once is not watched, because its number was never learned.
- A use within ten minutes of the one question of the vault is taken for that question.
- An address says little where a server has no fixed one, as with workflows and functions.
- The record can be changed by each program that can write an open vault, and by a device of the person. It is no proof against one of them.
- A member of an organization who is no admin was not tried. A list that such a member sees in part would end the watching of a key without a word, and would ask nobody to delete one.

## How an attack meets this

| Attack | What it meets |
| --- | --- |
| A thief uses a key that was taken | The record shows the address within an hour while the vault is open, unless the server uses the key after the thief and before the next reading |
| A thief goes on using the key before | The row says that it is still used, and nobody is asked to delete it as unused. The sentence names the address |
| Neon, or somebody in its place, sends a name with markup or an organization that leads to another address | The text is shown as text, and an address is made of names of letters, digits and hyphens alone |
| Somebody takes the open vault | They have the maker, which makes and ends keys at Neon, as they have each other key. What a maker adds is its reach |

## Risks / Trade-offs

- [`auth_data` is not documented] → A value whose number is not told, or is in no list, leaves the entry as it was. The popup then shows no use, and says nothing wrong.
- [Many old keys carry the mark on the first day] → The number on the icon goes away when the list was seen. The rows keep the marks.
- [An extension of an earlier version beside a new one can leave an entry twice] → Both stay whole, and the release notes say to update each device.

## Migration Plan

An entry without the two fields is one of which nothing was read. The first reading adds them. An earlier extension, `vault`, `vault-key` and the app for iPhone keep fields that they do not know.

## Scenario review
