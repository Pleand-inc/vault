# Design

## Context

Read in the code at `793c1c5`.

- The page of the account lists the connected Macs, each with `연결 끊기`. Every press runs in one flight at a time, and a flight that finds the vault locked shows the locked vault.
- A device seals a changed key again in a match, at the version of the agreement, when the seal of the permission holds.
- The options page confirms a looser setting of the keys with a passkey of the vault or with the master password.
- The page of a further account works on a file of its own. What opens the vault of the computer is the first file.

The unit touches a screen, its words, who may have a key sealed, and the code.

## Goals / Non-Goals

Goals:

- A person allows a key to a Mac once and is not asked for it by the commands of that Mac again.
- Somebody who finds the vault open cannot give a key away with two presses.
- The person sees before `저장` what the choice does.

Non-Goals:

- Keys of a company, and the same step in the iPhone app.

## Answers to the questions of the design levels

### Screen

- **What the person came for.** To have the commands of one Mac go on without them. The step is therefore reached from the row of that Mac, names it in its heading and says in one sentence what an allowed key does.
- **States.** Keys to offer, no key to offer, keys that are asked each time beside the others, a field of the password after the press, a change that was not taken, a server that cannot be reached and a server that does not know the requests.
- **What moves.** Only the boxes that the person pressed. The field of the password appears below them, and a press that did not confirm leaves each box as the person set it.

### Architecture

- **Who owns each piece of data.** The account owns a permission, and the server keeps it. The page reads the list at each press and keeps none of it after the step.
- **Partial failure.** Each `PUT` and each `DELETE` can fail by itself. What was taken stands, and the step shows what stands.
- **Two devices at one time.** The page sends the difference between what the step showed and what the person chose, and compares it with a list that it reads after the press. A change of another device to a key that the person did not touch stays.
- **Compatibility.** A server that answers 404 gives a sentence at the press. The commands of an older version go on asking.

### Code

- **Responsibilities.** `src/keys-of-a-mac.ts` decides which keys are offered and sends the changes. `src/confirmation-of-a-person.ts` confirms with a passkey or the master password, for this step and for the card of the changed settings. `src/reader-of-a-copy.ts` gives the public key of an asking device whose seal holds, for this step and for a match. `account/keys-of-a-mac.ts` draws.

## Decisions

### A new permission is confirmed, and its end is not

- Decision: the page asks for a passkey or the master password when a key is added, before it sends anything, and never for an end alone.
- Reason: an allowed key is used without a person from then on, by every command of that Mac. An open vault on an unattended computer would otherwise be enough to give a key away. An end takes something away from a command and gives nobody anything.
- Rejected: a question with two buttons. The one who stands at the open vault answers it.

### The field of the password comes after the press

- Decision: the step shows no field until a press needs one.
- Reason: a person who only takes a permission away never needs it, and one with a passkey does not either.

### The step sends what changed and not the whole choice

- Decision: a key whose box stands as the step showed it is neither sent nor ended.
- Reason: two devices can change the keys of one Mac at a time. A whole choice would undo what the other one did.

### A key that is not on the account yet is not offered

- Decision: a key is offered only when the file holds the content of its agreement. A key that is allowed already is shown without one, so that it can be ended.
- Reason: a permission names the version of the entry that was sealed, and the version is known only after a match. The page starts a match when it is opened.

### The settings of the web and those of the device both have to allow it

- Decision: a key that is not allowed yet is offered only when both allow it. One that is allowed already is shown also when the device alone would ask for it.
- Reason: a match ends a permission by the settings of the web and seals by both. A new permission that only one of them allows would be ended or go stale, and one that stands has to be there to be ended.

### The button stands at each confirmed Mac, whatever the server knows

- Decision: a server without permissions is told of at the press.
- Rejected: a request at each opening of the page to find out whether the button has a use. Every opening would pay for the time until a server is brought up to date.

### The first file confirms on each page

- Decision: on the page of a further account the passkey and the password of the first file confirm.
- Reason: a further file holds neither. What opens the vault of the computer is the first file, and the key of a further file is kept in it.

### Keys stand under the host of their address

- Reason: a person knows a key by the service that it is for. The names of the keys of one service resemble each other.
- A value has no address, so the values stand together after the services, under `주소 없는 값`. Values stand in no order among the services, because no service is theirs.

### What stands meanwhile

- Decision: the confirmation counts for the boxes at the press. A lock after it ends the changes that were not sent, and what was sent stands. A key that became one that is asked each time is not sent, and the step says that some keys were not saved.
- Reason: what the person confirmed is what they saw at the press, and a permission that stands is shown by the next step.

### Two keys of one name are both offered

- Reason: they are two entries, and the page knows both. A run that finds both allowed asks for an approval, as it does for two allowed keys of one name today.

### A permission without its entry is counted and not shown

- Decision: a permission whose entry the file does not hold has no box, and counts in the sentence after `저장`.
- Reason: the page has no name for it. The server ends it with the entry, so that it stands only until the file of the device is matched.

## Scenario review

18 requirements were searched. The run returned 72 clauses, 27 of them not shown or shown in part, and 6 behaviors.

Ended: 2027-01-01T01:55:07Z

Cut:

- `The step offers the keys that a command may use without a person`: the settings of the web alone and those of the device alone were taken out of "Keys that are not offered" into a scenario of their own, because a clause names each of the two.
- `The master password takes the place of a passkey that did not confirm`: split from the requirement on the confirmation, because it states what follows when the confirmation does not hold.
- `The end of a permission needs no confirmation`: split from the same requirement.
- `A copy is sealed only for a Mac whose seal holds at that time`: split from the requirement on `저장`.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| Two keys of one name | Two keys with one name and one environment SHALL each have a box | Two keys of one name |
| An allowed key that the step could no longer offer | A key that is allowed to the Mac already SHALL have its box too | An allowed key that only this device would ask for |
| A key that became one that is asked each time while the step stood | nor for one that the step would no longer offer | A key that became important meanwhile |
| A Mac whose seal no longer holds at `저장` | It SHALL otherwise send no `PUT`, and show the list of the devices | The scenario of a Mac that ended, with a run for a key that the seal does not cover |
| A box that is ticked while a press goes on | The confirmation SHALL count for the boxes as they stood at the press | A box that is ticked while a press goes on |
| A lock after the confirmation | A lock after the confirmation SHALL end the changes of the press that were not sent yet | A lock between two keys |
| The order of the services, a port, a key whose value changed, the sentence for a type, an access key id, a second permission of one key, an end in a refused press, a vault without a passkey, a further account without a passkey, a permission that is not shown, a step that cannot be read again, an answer that does not fit, a box that was unticked before `취소`, a lock while the field stands | none; each is a clause of its requirement | A scenario of its own or a condition that was added to the scenario of the clause |

Asked:

- none. Each of the six behaviors is a rare case, and the decisions above hold what was settled.

Dropped:

- none

Not searched: the scenarios and the sentences that the table names
