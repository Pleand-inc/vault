# Design

## Context

Read in the code at `5fcdb95`.

- A match runs on each device every five minutes and after each change of the vault. It ends with the entries of the companies and the words of the shops.
- An agreement holds the version of the account and a digest of the content that the two sides had.
- The answer to an approval seals a key for an asking device with `sealedForAPublicKey`, under the key of the questions.
- A device follows a looser setting of the keys only after its person confirmed it there, while the server gives the settings as the web has them.

The unit touches the architecture, in who may have a key sealed, and the code. No screen changes.

## Goals / Non-Goals

Goals:

- A Mac gets the value of today without a person.
- The server cannot bring a device to seal a key that nobody allowed.
- A match without a permission does what it did.

Non-Goals:

- Allowing a key and ending a permission by hand.

## Answers to the questions of the design levels

### Architecture

- **Who owns each piece of data.** The account owns a permission, and the server keeps it. A device keeps nothing of it: it reads the list in each match.
- **Partial failure.** Each request can fail by itself. The permission then stays as it is, and the next match of any device of the account looks again.
- **Two devices at one time.** Both seal the same content at the same version. The server lets the copy that stood first stand.
- **Compatibility.** A server that does not know the requests answers 404, and nothing more is asked.

### Code

- **Responsibilities.** `server-of-allowed-keys.ts` asks the server. `seal-of-a-permission.ts` makes and proves the seal. `copy-for-an-asking-device.ts` makes the two texts and reads the seal in one. `match-of-the-permissions.ts` decides what happens to each permission.
- **External values.** The list, its identifiers, versions and descriptions are read with schemas.

## Decisions

### The turn is a part of a match

- Decision: the permissions come after the entries, in the same run.
- Reason: a match is what brings a change of any device to the others, and its agreement is the one place that says that the file and the account hold the same content at a version.
- Rejected: to seal at the moment of a change. The version of the account is not known there, and a change that came from another device would need a second way.

### A seal of the account says who made a permission

- Decision: the description holds an HMAC over the person, the asking device, the identifier and the entry, under a key that is derived from the key of the account.
- Reason: a device seals again without a person. If it took the list of the server for the word of the person, a server could name any key for any Mac of the person and get a copy that the commands of that Mac use without an approval.
- Rejected: to take a description that opens with the key of the questions as proof. The Mac holds that key too, so the server and a program on the Mac could make one together.
- Rejected: a memory on each device. A device that was connected later would not know the permissions of the others.
- The seal stands inside the description, which the server keeps and cannot open, so the server needs no further field. The commands pass it over.
- The seal leaves the version out: it says what was allowed, and the binding of the description says at which version it was sealed.
- What stays: a server can give back a permission that has ended, with its own seal, and a device then seals the key again for it.

### The settings of the web end a permission, and those of the device hold a key back

- Decision: a permission ends by the settings in the answer of the server, and a key is sealed only when the settings that the device follows allow it too.
- Reason: a device that did not confirm a looser setting would otherwise end what another device allowed. Sealing by the settings of the server alone would let the server loosen them.
- A permission ends whether its seal holds or not. Ending a permission gives nobody a key.
- Cost: for a person whose devices all follow the stricter setting, a changed key of that type stays at its old value on the Mac until the person confirms the setting.

### Nothing is asked without a key

- Decision: a device whose file holds no key of the person sends no request for the permissions.
- Reason: most vaults hold logins alone, and a match runs every five minutes.

### An entry that the file does not hold is left

- Reason: the server ends a permission when its entry is deleted. An entry that is on the account and not in the file is one that this device could not read, and another one may hold it.

## Scenario review

10 requirements were searched, two of them for the words that this unit changes. The run returned 29 clauses, 19 of them not shown or shown in part, and 6 behaviors.

Ended: 2027-01-01T01:03:07Z

Cut:

- none

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids or allows the behavior | What shows or rejects it now |
| --- | --- | --- |
| The order after the companies, and the server of the account | | "A vault with a key and no permission", "A key of a further account" |
| A second change is never sealed, because the first `PUT` left a description of the earlier version | "with a description of that version that holds the seal of the permission" | "Two changes one after the other" |
| An older value goes over a newer copy | "It SHALL send no `PUT` for a permission at the version of the agreement or at a later one" | "A copy of a later version" |
| The bytes of the seal | | "A seal that was made outside the extension" |
| The person, the asking device, the `id`, the `entry` and the `version` of a description | | "A description of another place" |
| The person, the asking device and the `id` under the seal | | "A permission that the server made up" |
| A key that becomes asked by the settings alone keeps its permission | "whatever the version, the description and the asking device of the permission are" | "A type that the person made important on the web" |
| The permission of an important key stays because its description or its asking device is not proven | The same sentence. The two requirements on sealing now forbid the `PUT` alone | "A permission whose description does not open" |
| The `PUT` without an answer with the settings | | "No answer with the settings" |
| An entry of a company and one that waits | | "An entry that the device does not hold" |
| Nobody ends the permission of a deleted or moved entry | "What ends the permission of a deleted entry is the server" | The sentence, and the purpose, which says what the server ends itself |
| Each fault of the answers, and the next match | | "Each fault of the list", "Each fault of a further request" |
| One permission without a description is passed over alone | "A list with a permission that lacks one of the values that this spec names SHALL count as an answer that does not fit" | "Each fault of the list" |
| A 401 at each request | | "A device that the server no longer recognizes" |
| The requests for the settings and the asking devices in a match | | "A vault that holds a key, away from the page" of `account-of-a-device`, "A match that found a permission" of `settings-of-the-keys` |

Asked:

- none

Dropped:

- A `DELETE` where a scenario forbids the `PUT` alone: "The permission of a key that is to be asked each time ends" says for which keys a device sends it.

Not searched: what the table above added.
