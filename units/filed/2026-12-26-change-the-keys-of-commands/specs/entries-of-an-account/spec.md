# entries-of-an-account

## MODIFIED Requirements

### Requirement: The password and the other fields of an entry come from the side that changed them

The content of an entry has three parts: the password, which is the field `password` with the fields `passwordBeingSet`, `passwordKept`, `passwordChangedAt` and `changeFailure` of the spec `passwords-that-the-vault-changes` and `keyBeingMade` of the spec `keys-that-the-vault-changes`; the field `change` of the two specs; and the other fields. The field `keysAtTheIssuer` of the second spec is in none of the three. For an entry that is changed on the device and on the account and whose agreement holds the digests of the three parts, a match SHALL put into the file one entry that has each part from the side that changed it. A part that both sides changed SHALL come from the account when it is the field `change`, and when it is the password and both have the same `password` or the device changed `passwordBeingSet` or `keyBeingMade` alone. When both changed the password in another way, or both changed the other fields, the match SHALL make no one entry of the two. The field `passwordToChangeSince` SHALL come with the password, unless that of the account has a later time than `passwordChangedAt` of the entry, and `passkeyToChangeSince` with the other fields; with a part that no side changed they SHALL come from the account. The match SHALL keep an agreement for the version of the account, and send the entry as a change of the device when it is not equal to that of the account. The one entry SHALL hold in `keysAtTheIssuer` each key that a side holds there, once for each value, with the `id` that a side knows, the earlier `until` and the later `triedAt`, and the key whose value is its password without the two times.

#### Scenario: A note on one device and a password on another

- **WHEN** D1 and D2 matched an entry, D2 changes its note and matches, a change of D1 that ends then replaces its password, and D1 matches and then D2
- **THEN** each file holds the entry once, under its identifier, with the note of D2 and the `password`, the `passwordKept` and the `passwordChangedAt` of D1, the account lists it at the version 3 and no other entry, and a further match of each sends no `PUT`

#### Scenario: A password on the account and a note on the device

- **WHEN** D1 and D2 matched an entry, D2 changes its password and matches, D1 changes its title, and D1 matches
- **THEN** the file of D1 holds the entry once, with the title of D1 and the password of D2

#### Scenario: A password that a device was to set and did not send yet

- **WHEN** D1 and D2 matched an entry, D1 puts the field `passwordBeingSet` into it, and before D1 matches D2 changes the note and matches, and in a second run the password, and in a third run puts a `passwordBeingSet` of its own into it
- **THEN** after the match of D1 its file holds the entry once each time: with the note of D2 and the field of D1, which D1 sent; with the password of D2 and without the field; and with the field of D2, while D1 sent no `PUT` in the second and the third run

#### Scenario: The choice of the period

- **WHEN** D1 and D2 matched an entry with `change` and 30 days, D2 replaces its password and matches, D1 sets 90 days, and D1 matches, and in a second run D2 takes `change` out and matches before D1 sets 90 days and matches
- **THEN** the file of D1 holds the entry once each time, with the password of D2 and 90 days, and without `change`

#### Scenario: One answer on two devices

- **WHEN** D1 and D2 matched an entry whose password is unsure, the person keeps the present password on both, an hour apart, D2 matches and then D1
- **THEN** the file of D1 holds the entry once, with the `changeFailure` of D2

#### Scenario: A mark that is later than the new password

- **WHEN** D1 and E1 share the entries of a company and matched one, D1 replaces its password by a change, a person leaves the company after that change began, E1 matches and marks the entry with the time of the new generation, and D1 matches
- **THEN** the file of D1 holds the entry once, with the password of D1 and the mark

#### Scenario: A note on one device and a change of a key on another

- **WHEN** D1 and D2 matched a key, D2 changes its note and matches, a change of the key that D1 began ends then, and D1 matches and then D2
- **THEN** each file holds the key once, with the note of D2 and the `password`, the `passwordChangedAt` and the `keysAtTheIssuer` of D1

#### Scenario: A key that a device was to make and did not send yet

- **WHEN** D1 and D2 matched a key, D1 puts the field `keyBeingMade` into it, and before D1 matches D2 gives the key another value and matches
- **THEN** the file of D1 holds the key once after its match, with the value of D2 and without the field

#### Scenario: A key that is changed while another device ends a replaced one

- **WHEN** D1 and D2 matched a key with a replaced key in its list, D2 takes the replaced key out, and in another run writes `triedAt` into it, a change on D1 makes a new value the present one and matches, and D2 matches and then D1
- **THEN** each time each file holds the key once, with the new value and with the new key, the key of before and the replaced one in the list, the last with the `triedAt` of D2 in the other run

#### Scenario: The marks of two parts

- **WHEN** D1 and D2 matched an entry with `passwordToChangeSince` and `passkeyToChangeSince`, D2 replaces its password, which takes the first mark out, and matches, D1 replaces its passkey, which takes the second mark out, and D1 matches
- **THEN** the file of D1 holds the entry once and neither mark
