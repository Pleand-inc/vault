# Design

## Context

Read in the code at `845abd3`.

- The record of uses and the last use on the edit screen are made from `uses` and `keysSeen` of the entries, which the reading of Neon writes into the file. Both screens are drawn from what the file holds and wait for no request.
- The popup sends no request to a server. Each request away from the page of the account comes from the background script, which stops at a lock.
- The server answers `GET /api/allowed-key-uses?timeZone=<name>` to a device of the person with `{ value: [{ entry, askingDevice, firstAt, lastAt, times }] }`: each line is one entry, one asking device and one day of that time zone, the newest first, of the last 90 days and at most 300 lines. It counts each time that an asking device got the value of an allowed key. A server that does not know the request answers 404.
- The name of a computer stands in the description of its asking device, which the key of the account opens. `GET /api/asking-devices` lists those that ended too.

The unit touches the architecture, in what is asked and when, the screens of the popup, and the code.

## Goals / Non-Goals

Goals:

- A person sees which computer used which key and when, without leaving the popup.
- What the record does not know is said, and not shown as an empty record.

Non-Goals:

- Judging a use.
- Keeping the uses on the device.

## Answers to the questions of the design levels

### Architecture

- **Who owns each piece of data.** The server owns the uses. The extension asks for them at each opening and keeps nothing.
- **Partial failure.** One of two accounts can be read and the other not. The lines that came are shown, with the sentence that the uses were not read.
- **Compatibility.** A server without the request answers 404, and the popup shows what it showed before.
- **What the server learns.** The time zone of the device, and the moments at which a person opens the vault in the popup. The names of the keys and of the computers stay on the device.

### Screens

- **Where the person looks.** The screen `사용 기록` exists and answers one question, where a key was used. The uses at the computers answer the same question, so they stand there and get no screen of their own.
- **States.** Nothing to read, being read, read without a line, read with lines, not read.
- **What is left out.** The entry without a use, and the line of an entry that the vault no longer holds.

### Code

- **Responsibilities.** `uses-at-the-computers.ts` asks the server and names the computers. `messages-of-the-uses.ts` is the form of the question of the popup and of its answer. `popup/uses.ts` joins the lines with the entries at the moment of drawing.
- **External values.** The answer of the server and the message between the popup and the background script are read with schemas.

## Decisions

### The uses are asked for at the opening of the vault

- Decision: the popup asks once when it shows the open vault, and not at each look at the record.
- Reason: the edit screen shows the last use, and a person opens it from the list. A question at the record alone would leave that screen without it.
- Cost: two requests at each opening also when the person looks at no record. A use that comes while the popup is open is shown at the next opening.

### The screens do not wait

- Decision: the list, the edit screen and the record are shown at once, and the two that show uses are drawn again when the answer comes. On the edit screen only the part with the uses is drawn again.
- Reason: a server that is slow must not hold back a person who came for a password. What the person typed stays.

### A computer that is not confirmed has no name

- Decision: a use whose asking device has a seal that does not hold, or that the server does not list, is shown with `확인되지 않은 컴퓨터`.
- Reason: the name would be one that the server chose. Leaving out the line would hide the use that a person most needs to see.

### A sentence says what is not recorded

- Decision: above the lines stands that each getting of a key is recorded and that a use without the server is not.
- Reason: a computer uses the last copy for up to a day while it cannot reach the server. An empty record could otherwise be read as no use.
- On the record of one key of Neon that no computer used, the sentence on Neon stands alone, because the other would speak of lines that are not there.

### The uses are not written into the file

- Decision: the uses at the computers are not kept among `uses` of an entry.
- Reason: each opening would write the file and have every device of the person match it. The server holds them for 90 days, as long as the file keeps the lines of Neon.
- Cost: without a connection to the server the record shows no use at a computer, and says so.

### What a server can do

- A server can leave out a use, move its time or make one up. It cannot give a use the name of another computer that the person did not connect. The person sees what the server tells, as on the record of the page of the account.
- A day is one of the time zone of the device. When the time zone changes, the same uses can fall on other days at the next opening.

### A screen does not take an unread use for none

- Decision: while the uses at the computers are read, or when they were not read, no screen says that there is no use. The edit screen says too that they were not read.
- Reason: a person who decides whether a key may go reads the last use there. An older use, or none, would be taken for the newest.
- When the names of the computers cannot be read, no use of that account is shown, because a line with `확인되지 않은 컴퓨터` would make a known computer look like a strange one.

### What the lines do not tell apart

- Decision: two computers of one name have a line each and are not told apart, a use of a key from before its value changed is a use of the key, and the lines of two accounts do not name their account.
- Reason: each is rare, and the lines of Neon do not name the account either. The screen of the allowed keys shows which computers are connected.
- Cost: after a change of a value that leaked, the record alone does not say whether a use of the same day was before or after the change. The times of `바꾼 때` and of `마지막으로 쓴 때` tell it on the edit screen.

## Scenario review

One run searched the 6 requirements of the two deltas, of the last one only what it says of the uses at the computers: 56 clauses, of which 18 were not shown or shown in part, and 8 behaviors.

Ended: 2027-01-01T11:03:19Z

Cut:

- "The popup asks for the uses at the computers when it opens the vault", "A use at a computer is told with the name of the computer" and "The popup says when the uses at the computers are not there" were written as three requirements, because asking, naming and the state of the answer can each break alone.
- The line of the record and the last use on the edit screen were written into the two requirements that hold them for Neon, and got no requirement of their own.
- "The sentences above the lines" was written apart from "The lines of computers and of Neon", because which sentence stands there follows from other conditions than the lines.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| A vault that is opened in the popup, and the background script as the one that asks | | "Two accounts" |
| The time zone of the device | | "A device in another time zone" |
| A late answer takes the field from a person who types | The field in which a person types is kept | "An answer that comes late" |
| The sentence on the reading stays after the answer came | | "An answer that comes late" |
| An entry that is held and not in use | | "A key that was deleted" |
| Two computers of one name | Computers of one name have a line each | "Two computers of one name" |
| The ten seconds are of both requests, a list that cannot be read, the lines of another account, a record without a line | | "A server that is slow and one that is away" |
| A list of computers that did not come makes each computer one that is not confirmed | No use at a computer of that account is shown then | "A server that is slow and one that is away" |
| A lock is told as uses that were not read | | "A lock during the questions" |
| The edit screen takes uses that were not read for none | It shows no `아직 쓴 기록이 없어요`, and that the uses were not read | "The edit screen without an answer" |
| A key of Neon without a line that a computer used | | "A key that Neon and a computer tell of" |
| A reading of exactly two days ago | | "A reading of two days ago" |
| A use from before the value changed | It counts as one of the key | "A use from before a new value" |
| Two days and two keys at one computer, several uses at one time | | "The lines of computers and of Neon" |
| The lines of computers stand before those of Neon | They stand together, by their `last` | "The lines of computers and of Neon" |
| The sentence on the computers on a device without a connection | | "The sentences above the lines" |
| A device without a connection whose vault holds a key | | "A vault that is not connected" |

Asked:

- none. Whether a late answer, two computers of one name, a list that did not come, a use from before a change, the order within a day and the edit screen without an answer are treated as above follows from what the screen is for, and was settled here as a detail of the approved screen.

Dropped:

- A file whose only key was moved: a moved entry is out of use only while the file holds the entry that took its place, and that one is a key in use.
- "When the entry has no maker, it SHALL show how to add one" for a key of another service: "A key without a maker" shows that it does not, and the sentence is that of the main spec, which this unit does not change.
- The lines of two accounts do not say which account each belongs to: the section "What the lines do not tell apart" says so.

Not searched: what the table above added.

## Use as the user

No run looked at this unit, before the build or after it. A person meets what it changes only on a device that is connected to an account on a server, after a computer used a key that was allowed to it. The run of a look has neither. The lines of a computer are shown by the tests in Node alone, such as `screens-of-uses-at-computers.test.ts`. The browser test `test:uses-of-keys` opens the record with the lines of Neon, and with none of a computer.

## Open questions

None.
