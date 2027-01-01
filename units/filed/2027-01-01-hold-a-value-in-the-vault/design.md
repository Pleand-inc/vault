# Design

## Context

Read in the code at `4ce82dc`.

- An entry of the kind `key` has one of four schemes, and each says where a request holds the key. The text of an entry on the account is read with that list, so an entry with another scheme is not read at all.
- One function decides whether a key can go to a computer without a person, for a permission and for an offer. An approval reads the entries with the same schema.
- A command reads the copy of an allowed key with the scheme `variable`, an empty `url` and null as `username`, and gives its value to one variable. It asks for no approval of such a key.
- The commands keep an added value on the computer and offer it to nobody.

The unit touches the architecture, in what an entry can hold, and the code. No screen gets a new part, and the form of an entry leaves two fields out for a value.

## Goals / Non-Goals

Goals:

- A value that a computer got stands in the vault, and each computer to which it is allowed gets its changes.
- No run gets a value from an approval that showed a key of a service.

Non-Goals:

- Offering a value from the commands.
- Making a value by hand, and choosing one for a computer.

## Answers to the questions of the design levels

### Architecture

- **Who owns each piece of data.** As with each key of the person: the account holds the entry, and the computer its copy.
- **Compatibility.** The server sees ciphertext alone and needs no change. The commands and the host of an earlier version find no key under the scheme. An extension of an earlier version cannot read the entry, says so, and takes no offer while one stands.

### Code

- **Responsibilities.** `vault.ts` names the schemes, those of a service and that of a value apart. `keys-for-an-approval.ts` holds the form of each, and says which of the two an approval reads. `popup.ts` leaves the fields `사이트 주소` and `아이디` out of the form of a value, which starts at the name.
- **External values.** The plaintext of an offer is read with one schema for a key of a service and one for a value.

## Decisions

### A value is a key with a scheme of its own

- Decision: a value is an entry of the kind `key` with the scheme `variable`.
- Reason: its name, its environment, its type and its permissions are those of a key, and the commands have that scheme for an added value already.
- Rejected: a new kind of entry. Each place that treats a key apart from a login would need the third kind, and an earlier extension would not read it either.

### No approval gives a value

- Decision: a question that names a value is answered as if the vault did not hold it.
- Reason: a run that asks for an approval takes keys that go into a request. With the value in the answer it would refuse its command after the person had approved.
- Cost: the line of the command says that the vault has no such key. A person who reads it finds the value in the vault.

### An entry with the scheme of a value and an address is no value

- Decision: such an entry counts as a key that no command can use, and its permission ends.
- Reason: the address would say that the value goes to that host, and nothing keeps it to that.

## Limits

- A device of an earlier version cannot read an entry that holds a value and takes no offers until it is updated. All devices of a person have to be updated first.
- A value of a company can be read by no colleague with an earlier version.
- The screen that allows keys to a computer does not exist yet on this line of work. It groups keys by host, and needs a group for values.
- The form of an entry takes a new value of one line, because its field holds one. A value of several lines comes into the vault from a computer and cannot be changed in the form.
- A value and a key of a service of one name and one environment that are both allowed to one computer are two descriptions of one name. The commands take neither and ask for an approval, which gives the key of the service.
- A value that did not change for 90 days carries the mark of each key, whose sentence speaks of a new key at the service.

## Scenario review

6 requirements and 16 scenarios were searched. The run returned 36 clauses, 8 clauses not shown, of which 7 are shown in part, and 4 behaviors.

Ended: 2027-01-01T06:57:32Z

Cut:

- "A value is a key without an address and without a user name" and "A value is given to a computer to which it is allowed" were written as two requirements from the start: the form of an entry, and who gets it.
- "A plaintext that does not fit" names the scheme `variable` beside an address and beside a user name in place of that scheme alone, and an empty address beside another scheme.
- No scenario joins a value with a company, and none says that the commands find no value in the file of a Mac: other specs show both.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| "its `kind` is `key`" | | The scheme beside another kind |
| "its `url` and its `username` are missing or empty" | | Missing fields and empty ones |
| "its `environment` and its `level` are of the form", for those that fit | | Missing fields and empty ones, and A value that the person made important |
| "SHALL count as a key that no command can use" | | The name of an entry of another form |
| "A value that is asked each time SHALL be allowed to no asking device", for a new permission, a level and a type | | A value that the person made important, and An offer of a value that is important already |
| "A value SHALL not stand in the way of a key of a service", outside an approval | The sentence speaks of an approval alone now: the spec `keys-offered-by-a-computer` has each other key hold its name against an offer | A key of a service with the name of a value |
| "`scheme`, one of those that an entry of the vault can hold" | | A plaintext that does not fit, with `basic` |
| "its `url` SHALL be an empty text and its `username` `null`", for an empty user name and a missing address | | A plaintext that does not fit |
| The card shows a value as a key that the device holds, and the press sends that it has none | "the card SHALL show it as such a key" | A run that asks for the name of a value |

Asked:

- none

Dropped:

- The app for iPhone gives a value in an answer. The spec `approvals-on-a-phone` has an entry that opens to what is no entry count as one that the account does not hold, and the app reads no key with another scheme than the four.
- The row of a value carries `키를 바꿔 주세요` after 90 days. The spec `uses-of-keys` marks the row of each key, and a value is one.
- The form drops the line feeds of a new value of several lines. The spec `entries-in-the-popup` gives the form one field for a typed password. It stands under Limits.
- A level of another form than `asked`: `maker` shows it.

Not searched: the scenarios and the sentences that the table names.
