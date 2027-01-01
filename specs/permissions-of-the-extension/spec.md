# permissions-of-the-extension

## Purpose

States what a connected device does for the keys that are allowed to the Macs of its person: when it seals a key again for a Mac after the key changed, when it ends a permission, and how it knows that a device of the account made one.

A connected device, its connection, the key of the account and a further account are those of the specs `account-of-a-device` and `accounts-of-a-vault`, and a match, an agreement and the entries of the person are those of the spec `entries-of-an-account`. An asking device, its seal and the key of the questions are those of the spec `connection-of-the-commands`. A key that is asked each time, a type of keys and the settings that a device follows are those of the spec `settings-of-the-keys`, and a maker of keys is that of the spec `keys-that-the-vault-changes`. The server is the one that `docs/requests-of-the-server.md` describes.

A permission lets one asking device use one key of its person without an approval. The server holds for it an `id`, the asking device, the `entry`, the `version` of the entry that was sealed, a `description` and the `sealedKey`, and can open neither of the two. It ends a permission itself when its asking device ends and when its entry is deleted, which a move to a company or to another account does too.

In the scenarios D1 and D2 are two connected devices of one person, whose vaults are open and agree with the account. The account holds the key `first`, which is not asked each time and has the version 1, and the asking device A. `first` is allowed to A at the version 1 by a device of the account. All of this holds unless a scenario says otherwise.

## Requirements

### Requirement: A device looks at the permissions after a match

After the matches of the entries of the person and of its companies, a device whose file holds a key of the person SHALL send `GET /api/allowed-keys` to the server of that account. It SHALL send it in no match in which the file holds no such key, where a key that waits for its place in a company or in another account counts as none.

#### Scenario: A vault with a key and no permission

- **WHEN** nothing is allowed to A, and D1 matches
- **THEN** D1 sent one `GET /api/allowed-keys` after its requests for the entries and the companies, no other request for the permissions, and no `GET /api/key-confirmation`

#### Scenario: A key of a further account

- **WHEN** a further account of D1 at another server allows its key `private` to an asking device of its own, the value of `private` changes, and D1 matches
- **THEN** that asking device opens the new value, and each request for that permission went to the server of the further account

#### Scenario: A vault without a key of the person

- **WHEN** the file of D1 holds logins alone, in another run `first` alone while it waits for its place in a company, and D1 matches
- **THEN** D1 sent no `GET /api/allowed-keys`

### Requirement: A key that changed is sealed again for its asking device

When the agreement of an entry has a later version than its permission and the entry of the file has the content of that agreement, the device SHALL seal the key anew for the asking device and send it with `PUT /api/allowed-keys/<id>` at the version of the agreement, with a description of that version that holds the seal of the permission. It SHALL send no `PUT` for a permission at the version of the agreement or at a later one, and none for a change that the account did not take yet. The bytes of both texts are those of the spec `keys-allowed-to-a-computer`.

#### Scenario: A changed value and a changed name

- **WHEN** the person gives `first` another name, value, environment and user name on D1, and D1 matches
- **THEN** the server holds the permission at the version 2, and what A opens holds the new name, value, environment and user name

#### Scenario: Two changes one after the other

- **WHEN** the value of `first` changes on D1, D1 matches, the value changes once more, and D2 matches after D1
- **THEN** A opens the newest value after the match of D1, and the permission has the version 3

#### Scenario: A device that could not send the copy

- **WHEN** the value of `first` changes on D1, the `PUT /api/allowed-keys/<id>` of D1 gets no answer, and D2 matches
- **THEN** what A opens holds the new value

#### Scenario: Nothing changed

- **WHEN** D1 matches
- **THEN** D1 sent neither a `PUT` nor a `DELETE` to `/api/allowed-keys/<id>`

#### Scenario: A copy of a later version

- **WHEN** the server lists the permission with the version 3 while the agreement of D1 has the version 2, and D1 matches
- **THEN** D1 sent no `PUT /api/allowed-keys/<id>`

#### Scenario: A change that the account did not take

- **WHEN** the value of `first` changed on D1 and the account took it, the `PUT /api/allowed-keys/<id>` got no answer, the value changes once more, and the server refuses the entry in the next match
- **THEN** D1 sent no `PUT /api/allowed-keys/<id>` in that match

### Requirement: A device seals a key only for a permission that a device of the account made

The plaintext of a `description` SHALL hold, beside `name` and `environment`, a `seal` in base64url: the output of HMAC-SHA-256 over the UTF-8 bytes of four lines joined by a line feed, the person, the asking device, the `id` and the `entry`. Its key SHALL be that of HKDF-SHA-256 over the key of the account, with an empty salt and the name `pleand-vault/account/allowed-key-seal/v1`. The device SHALL seal a key again only when the description of the permission opens with the key of the questions of its asking device, as the permission names its person, asking device, `id`, `entry` and `version`, and its seal holds. It SHALL otherwise send no `PUT` for it.

#### Scenario: A seal that was made outside the extension

- **WHEN** a computation outside the extension makes the description of the permission with its seal, the value of `first` changes, and D1 matches
- **THEN** D1 sent the `PUT`, and the seal in the new description is the one that the computation makes

#### Scenario: A description of another place

- **WHEN** the value of `first` changed, and the server lists the permission with the description of another person, in further runs with that of another asking device, of another `id`, of another `entry` and of another `version`, each with a seal that fits the permission, and D1 matches
- **THEN** each time D1 sent no `PUT /api/allowed-keys/<id>`

#### Scenario: A permission that the server made up

- **WHEN** the value of `first` changed, and the server lists the permission with a description that does not open, in further runs with one that A sealed without a `seal`, with one whose `seal` is another text, with one whose seal was made with another key than that of the account, and with ones that hold the seal of another person, of another asking device, of another `id` and of another `entry`, and D1 matches
- **THEN** each time D1 sent no `PUT /api/allowed-keys/<id>`

### Requirement: A device seals a key only for an asking device of its account

The device SHALL seal a key again only for an asking device that `GET /api/asking-devices` lists as not ended and whose seal holds. It SHALL otherwise send no `PUT` for it.

#### Scenario: An asking device that ended and one with another public key

- **WHEN** the value of `first` changed, and the server lists A as ended, in another run with an encryption key that its seal does not cover, and D1 matches
- **THEN** each time D1 sent no `PUT /api/allowed-keys/<id>`

### Requirement: The permission of a key that is to be asked each time ends

When the list holds a permission, and before it seals or ends anything, the device SHALL read `GET /api/key-confirmation`. It SHALL send `DELETE /api/allowed-keys/<id>` for a permission whose entry is, by the settings of the person in that answer, a key that is asked each time, and for one whose entry is a maker of keys or no key that a command can use, whatever the version, the description and the asking device of the permission are. Without an answer with the settings it SHALL send nothing for a permission in this match.

#### Scenario: Each way to a key that is asked or cannot be used

- **WHEN** the person marks `first` as important, in further runs gives it the type `customer-data`, makes it a maker of keys, and gives it an `http` address of another computer, and D1 matches
- **THEN** each time D1 sent `DELETE /api/allowed-keys/<id>` and no `PUT /api/allowed-keys/<id>`

#### Scenario: A type that the person made important on the web

- **WHEN** `first` has the type `usage-fees` and is allowed to A at the version of today, the person adds `usage-fees` to the important types on the web, and D1 matches
- **THEN** D1 sent `DELETE /api/allowed-keys/<id>`

#### Scenario: A permission whose description does not open

- **WHEN** the person marks `first` as important, the server lists the permission with a description that does not open, and D1 matches
- **THEN** D1 sent `DELETE /api/allowed-keys/<id>`

#### Scenario: No answer with the settings

- **WHEN** the person marks `first` as important, in another run changes its value, the server answers `GET /api/key-confirmation` with 503, and D1 matches
- **THEN** each time D1 sent neither a `PUT` nor a `DELETE` to `/api/allowed-keys/<id>`

### Requirement: A device seals no key that it would ask for itself

For a key that is not asked each time by the settings of the answer, but is by those that the device follows, the device SHALL send nothing.

#### Scenario: A looser setting that the person did not confirm on the device

- **WHEN** the person takes `customer-data` out of the important types on the web and confirms it on no device, gives `first` that type on D1, and D1 matches
- **THEN** D1 sent neither a `PUT` nor a `DELETE` to `/api/allowed-keys/<id>`

### Requirement: A permission whose entry the file does not hold is left

The device SHALL send nothing for a permission whose entry its file does not hold as an entry of the person, or whose entry waits for its place in a company or in another account. What ends the permission of a deleted entry is the server.

#### Scenario: An entry that the device does not hold

- **WHEN** the server lists a permission for an entry that the file of D1 does not hold, in further runs for one that the file holds as an entry of a company and for one that waits for its place in a company, and D1 matches
- **THEN** each time D1 sent neither a `PUT` nor a `DELETE` to `/api/allowed-keys/<id>`

### Requirement: The permissions change nothing of a match

A list with a permission that lacks one of the values that this spec names SHALL count as an answer that does not fit. An answer that does not fit, a refusal and no answer to a request for the permissions SHALL leave the entries and the agreements as the match made them, and the next match SHALL look again. A 401 that no clock explains SHALL mark the connection as ended, as one in a match does.

#### Scenario: Each fault of the list

- **WHEN** the value of `first` changed, the server answers `GET /api/allowed-keys` with 404, in further runs with 503, not at all, and with a list in which a permission has no `description` beside one that has each value, and D1 matches twice
- **THEN** each time the account holds the version 2 of `first` and D1 asked for the words of the shops after the first match, in which it sent neither a `PUT` nor a `DELETE` to `/api/allowed-keys/<id>`, and A opens the new value after the second

#### Scenario: Each fault of a further request

- **WHEN** the value of `first` changed, the server answers the `PUT` with 409, in further runs with 404, with 503 and not at all, and `GET /api/asking-devices` with 503, and D1 matches twice
- **THEN** each time the account holds the version 2 of `first` after the first match, and A opens the new value after the second

#### Scenario: A device that the server no longer recognizes

- **WHEN** the server answers `GET /api/allowed-keys` of D1 with 401 and its own time, which is that of D1, in further runs `GET /api/key-confirmation`, `GET /api/asking-devices`, the `PUT` and the `DELETE`
- **THEN** each time the page of the account of D1 says that the connection ended
