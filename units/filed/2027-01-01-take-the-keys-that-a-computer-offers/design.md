# Design

## Context

Read in the code at `94d2d08`.

- A run on a device matches the entries of the person, then its companies, then the permissions, and then asks for the words of the shops. A run that says so is followed by another one at once.
- An entry keeps its identifier on the account, and a deleted one stays listed there as deleted.
- An approval for a key gives a reason in place of the value when two keys of the vault have its name and environment.
- The key of the questions is held by the asking device and by each device of the account. The server does not hold it.
- A permission is put once under one `id`. One that ended is refused with `another-state`, and so is a second permission of one key for one asking device.

The unit touches the architecture, in who may write into the vault, and the code. No screen changes.

## Goals / Non-Goals

Goals:

- A key that a computer got stands in the vault without a person.
- A program on a computer can neither replace a key of the vault nor break one.
- An offer that was carried out in part is carried out to its end by any device.

Non-Goals:

- Sending an offer.
- Settling an offer whose name is taken.

## Answers to the questions of the design levels

### Architecture

- **Who owns each piece of data.** The offer belongs to the asking device until it ends, and the entry to the account from the moment it is written. The device keeps nothing of an offer.
- **Partial failure.** Each step can be told from what the account holds: the entry by its identifier, the permission by its `id`, and the offer by the list. A device that finds a step done goes on with the next.
- **Two devices at one time.** Both write one content under one identifier, and the match settles it as it does for any entry.
- **Compatibility.** A server that does not know the requests answers 404, and nothing more is asked. A device of an earlier version takes no offer and matches the entries that another device took.

### Code

- **Responsibilities.** `server-of-offered-keys.ts` asks the server. `offered-key.ts` opens an offer and makes the entry of it. `match-of-the-offers.ts` decides what happens to each.
- **External values.** The list and the plaintext of an offer are read with schemas.

## Decisions

### The entry has the identifier of the offer

- Decision: the entry and the permission both take the `id` of the offer.
- Reason: two devices that take one offer then write one entry, and a device that finds the entry knows that the offer was taken, without a memory of its own.
- Reason: the commands find out by the `id` alone that their key is in the vault.
- Cost: the identifier of an entry is chosen by a computer. An identifier that the account knows is not written again.

### A computer may use what it offered without a person

- Decision: the device allows the key to the asking device of the offer, with no confirmation.
- Reason: that computer holds the value already, and its person connected it. A confirmation would stop the program that got the key, which is what the offer is to spare.
- Cost: the computer gets each later value of the key too, until the person ends the permission or the connection.
- A key of the vault with the same value is allowed in the same way: the computer shows with its offer that it has the value of today.

### A taken name waits

- Decision: an offer changes no key, and is not written beside a key of its name and environment.
- Reason: each program on a computer can offer. One that could replace a key would put a value or an address of its own before every other computer. One that could add a second key of a name would end each approval for it, because an approval takes a name that only one key has.
- Rejected: to write it under another name. The command that added the key asks for it by its name.

### The account is asked again before an entry is written

- Decision: the device reads the list of the entries of the account right before it writes one, and writes only when it agreed on each entry of that list and its matches of the companies did not stop.
- Reason: an offer whose end was lost would otherwise bring back a key that a person deleted. The file does not tell a deleted entry from one that never was.
- Reason: a name can be taken by a key that another device sent a moment ago. Two keys of one name end each approval for it, and two equal keys are joined by taking out one of them, with its permission.
- Cost: a device that cannot read one entry of the account takes no offer. Another device of the person does.
- What stays: two devices can still give one name to two keys within the moment between that list and the next send, as they can for a key that a person adds.

### A key that was deleted before the account held it comes back

- Decision: the device does not remember which offer it wrote.
- Reason: the account holds nothing of such a key, and the offer says that its computer still wants it in the vault. Once the account held the key, a deletion stays.

### An entry of an offer has no type

- Decision: the device gives it no type, no level and no confirmation.
- Reason: what is important is a matter of the person, and a word of a program about it would say nothing. Without a type a key is not asked each time.
- Cost: an important key that a program offers is used without an approval on that computer until a person gives it a type or a confirmation, which then ends the permission.

### The offers come in each match

- Decision: a device asks for the offers in each match, also when its file holds no key.
- Reason: the first key of a vault can come from an offer.
- Cost: one request more for each connected device every five minutes.

### What a server can do

- A server cannot make an offer, because it does not hold the key of the questions.
- A server can give back an offer that ended and say that the account never held its entry. A device then writes the key again that a person deleted. The value is one that the asking device offered.

## Scenario review

A delegated run searched 13 requirements with 53 scenarios. It returned 43 clauses, 15 of them not shown in whole or in part, and 5 behaviors that every scenario passed.

Ended: 2027-01-01T05:54:03Z

Cut:

- none

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| The offers come after the permissions | | "An offer beside a permission" |
| An asking device that the list does not hold | | "An asking device that is not of the account" |
| The form of the plaintext, field by field, and the further schemes | | "A plaintext that does not fit", "The further schemes and the longest name" |
| No `level`, no `type` and no `confirmation` from the plaintext | | "A key with an environment and an identifier of an access key" |
| A key that waits for its place elsewhere, and two keys of the name | | "Each key that holds the name" |
| A maker of keys and a key that no command can use | | "A key that no command can use any more" |
| An offer that lacks its `id`, its asking device or its time | | "Each fault of the list" |
| A request other than the one for the list that gets no answer that fits | | "No answer to the end of an offer" |
| The further requests of the background script | | "An offered key, away from the page" |
| The settings are not read for an offer that waits | | "An offer that waits" of `settings-of-the-keys` |
| An offer is written although the account holds a key of its name that the file lacks | "A device SHALL write an offer only in a run in which its match of the entries and its matches of the companies came to their end …" | "A key that another device sent during the match", "A company that stopped" |
| A later change does not reach the computer, because the description holds no seal | "… the description holds the seal that the spec `permissions-of-the-extension` gives a permission …" | "A change after the offer ended" |
| Two equal entries are joined, and one computer loses its permission | The same sentence as of the name that the account holds | "The same key from two computers on two devices" |
| A clock that is off keeps a device from the offers | "The requests for the offers SHALL be signed and sent once more with the time of the server …" | "A clock ten minutes ahead" |

Asked:

- none. That a key comes back which the person deleted before the account held it is settled in "A key that was deleted before the account held it comes back".

Dropped:

- That the offers are looked at in their order: "Two offers of one name" shows it.
- That an offer of a key that is allowed already ends after 409: "A key that is allowed to that computer already" shows it.
- That the same key has to be of the person and hold the same value: "Each key that holds the name" shows it.
- That a device without an offer sends no further request: "A vault without a key and without an offer" shows it.
- That the list read for an offered key comes after the match: "A key that another device sent during the match" shows it.

Not searched: the 12 scenarios and the sentences that the review added.
