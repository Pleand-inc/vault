# keys-offered-by-a-computer

## Purpose

States what a connected device does with a key that a computer offers to the vault of its person: how the offer is sealed, when the device writes it as an entry of the vault, when it allows that key to the computer that offered it, when it ends the offer, and which offers it leaves as they are.

A connected device, its connection and the key of the account are those of the spec `account-of-a-device`, and a match, an agreement and the entries of the person are those of the spec `entries-of-an-account`. An asking device, its seal and the key of the questions are those of the spec `connection-of-the-commands`. A permission is that of the specs `keys-allowed-to-a-computer` and `permissions-of-the-extension`. A key that is asked each time and the settings that a device follows are those of the spec `settings-of-the-keys`. The server is the one that `docs/requests-of-the-server.md` describes.

An offer is one key that an asking device leaves for the vault of its person. The server holds for it an `id`, the asking device, the time `offeredAt` and a `sealedKey`, and cannot open the `sealedKey`. It ends an offer itself when its asking device ends.

In the scenarios D1 and D2 are two connected devices of one person, whose vaults are open and agree with the account, and A and B are two asking devices of that person. The vault holds no key. A offered the key `first` without an environment, with the scheme `bearer` and the address `https://api.example.com/v1`, which the server lists. All of this holds unless a scenario says otherwise. "The vault takes `first`" means that the entry of the offer stands in the account.

## Requirements

### Requirement: A device looks at the offers after a match

After the matches of the entries of the person, of its companies and of the permissions, a connected device SHALL send one `GET /api/offered-keys` to the server of that account, and look at the offers of the answer in their order.

#### Scenario: A vault without a key and without an offer

- **WHEN** A offered nothing, and D1 matches
- **THEN** D1 sent one `GET /api/offered-keys` after its requests for the entries and the companies, and no other request for the offers

#### Scenario: An offer beside a permission

- **WHEN** `second` of the vault is allowed to A, and D1 matches
- **THEN** D1 sent `GET /api/offered-keys` after `GET /api/allowed-keys`

#### Scenario: An offer in a further account

- **WHEN** D1 holds a further account of another person, A is an asking device of that person, and D1 matches each of its files
- **THEN** the entry stands in the file of the further account alone, and the requests about it went to the server of that account

### Requirement: An offer is opened only as one that its asking device sealed

The `sealedKey` of an offer SHALL be the byte 1, a vector of 12 bytes, and the ciphertext and tag of AES-256-GCM under the key of the questions of its asking device, with the UTF-8 bytes of `pleand-vault/offered-key/v1`, the person, the asking device and the `id`, joined by line feeds, as the associated data. A device SHALL take an offer only when `GET /api/asking-devices` lists its asking device as not ended, the seal of that asking device holds, and the `sealedKey` opens in this way.

#### Scenario: An offer that was sealed outside the extension

- **WHEN** D1 matches, and the `sealedKey` of `first` was made by another program from the bytes that this requirement names
- **THEN** the vault of D1 holds the value that was sealed

#### Scenario: An offer of another place

- **WHEN** the associated data of the offer names another person, in further runs the asking device B, another `id` and another name in the first line, and D1 matches
- **THEN** each time the file of D1 is as it was, and D1 sent neither a `DELETE` for the offer nor a permission

#### Scenario: An offer under another key

- **WHEN** the offer was sealed under the key of the questions of B, and in a further run its first byte is 2, and D1 matches
- **THEN** each time the file of D1 is as it was, and D1 sent neither a `DELETE` for the offer nor a permission

#### Scenario: An asking device that is not of the account

- **WHEN** the server lists A with a seal that no device of the account made, in further runs as ended and not at all, and D1 matches
- **THEN** each time the file of D1 is as it was, and D1 sent neither a `DELETE` for the offer nor a permission

### Requirement: An offer that a device takes becomes a key of the vault

The plaintext of an offer SHALL be a JSON object with `name`, 1 to 64 lowercase letters, digits and hyphens, `environment`, `null` or an environment of a key, `scheme`, one of those that an entry of the vault can hold, `url`, an address that a key can hold, `username`, a text or `null`, and `password`, a text that is not empty. With the scheme `variable` its `url` SHALL be an empty text and its `username` `null`, and the entry SHALL be a value of the spec `values-in-the-vault`. The device SHALL write the offer into its file as an entry of the person of the kind `key` whose identifier is the `id` of the offer, whose title is the `name`, which has the other fields that are not `null` under their own names, and whose times of making and of change are `offeredAt`. It SHALL give the entry no `level`, no `type` and no `confirmation`. It SHALL match once more right after, so that the account holds the entry. A device SHALL leave an offer whose plaintext does not have this form as it is, and SHALL pass over a field that this spec does not name.

#### Scenario: A key without an environment and without a user name

- **WHEN** D1 matches
- **THEN** the file of D1 and the account hold one entry of the kind `key` with the title `first`, the address, the scheme and the value of the offer, the identifier of the offer and `offeredAt` as both times, without an environment, a user name, a `level`, a `type` and a `confirmation`

#### Scenario: A key with an environment and an identifier of an access key

- **WHEN** A offered `store-2` with the environment `production`, the scheme `sigv4`, a `username`, a `level`, a `type`, a `confirmation` and a field that this spec does not name, and D1 matches
- **THEN** the entry holds the environment, the scheme and the user name, and nothing of the four others

#### Scenario: The further schemes and the longest name

- **WHEN** A offered a key with a name of 64 letters and the scheme `x-api-key`, and one with the scheme `apikey-and-bearer`, and D1 matches
- **THEN** the vault holds both

#### Scenario: A value

- **WHEN** A offered `database` of `production` with the scheme `variable`, an empty `url`, `null` as `username` and a value of two lines, and D1 matches
- **THEN** the vault holds `database` of `production` as a value with both lines, A opens that value, and the server lists no offer

#### Scenario: The same value from a second computer

- **WHEN** the vault holds the value `database` as A offered it, B offers it too, and in a further run another value under that name, and D1 matches
- **THEN** the vault holds the one value of A, B opens it in the first run, and in the further run the offer of B stands

#### Scenario: A plaintext that does not fit

- **WHEN** the plaintext is no JSON, in further runs a list, an object that lacks each of the six fields in turn, one with a number in the place of each, with an empty `name`, with the `name` `First Key`, with a name of 65 letters, with the environment `Pro duction`, with the scheme `basic`, with the scheme `variable` beside an address, with that scheme beside a user name, beside an empty text as `username` and beside `null` as `url`, with an empty address beside another scheme, with the address `http://api.example.com` and with an empty `password`, and a second offer that fits follows, and D1 matches
- **THEN** each time the file of D1 holds the second alone, and D1 sent no `DELETE` for the first offer

#### Scenario: A file that changed while the device wrote

- **WHEN** another program added a login to the file after D1 read it and before D1 wrote the entry of the offer
- **THEN** the file of D1 holds the login and `first`

### Requirement: An offer does not take a name that the vault holds

A device SHALL not write an offer whose name and environment are those of another key in its file, whether that key is of the person, of a company, a maker of keys, one that waits for its place elsewhere or one that no command can use. It SHALL leave such an offer as it is, except for one that holds the same key as the requirement "An offer of a key that the vault holds already is allowed at once" says. Of two offers with one name and environment in one list, it SHALL write the first alone.

#### Scenario: Each key that holds the name

- **WHEN** the file of D1 holds a key `first` of the person with another value, in further runs one of a company with the value of the offer, one of the person with that value that waits for its place in a company, one that is a maker of keys with another value, one without an address, and two of the person of which one has the value of the offer, and D1 matches
- **THEN** each time the file of D1 holds the entries that it held, with the values that they had, and D1 sent neither a `DELETE` for the offer nor a permission

#### Scenario: A login of that name and a key of that name in another environment

- **WHEN** the file of D1 holds a login with the title `first` and a key `first` with the environment `staging`, and D1 matches
- **THEN** the vault takes `first`

#### Scenario: A name that became free

- **WHEN** the vault holds a key `first` with another value, D1 matches, the person deletes that key, and D1 matches again
- **THEN** the vault takes `first` at the second match

#### Scenario: Two offers of one name

- **WHEN** A offered `first` with one value and then B `first` with another, and D1 matches twice
- **THEN** the vault holds one key `first` with the value of A, and the offer of B stands

### Requirement: A key that was taken is allowed to the computer that offered it

When the file of a device holds the entry of an offer, and its agreement with the account holds the content of that entry, the device SHALL send `PUT /api/allowed-keys/<id>` with the `id` of the offer, the asking device of the offer, that entry and the version of the agreement. The key is sealed and described as the spec `keys-allowed-to-a-computer` says, and the description holds the seal that the spec `permissions-of-the-extension` gives a permission, so that a later change of the key is sealed again for that asking device. It SHALL send `DELETE /api/offered-keys/<id>` after the server took that permission, and after the server refused it with 409 and the reason `another-state`, which says that the permission of that `id` ended or that the key is allowed to that asking device already. After any other answer, and after none, the offer SHALL stand, and the next match of a device SHALL look at it again.

#### Scenario: The way of one offer

- **WHEN** D1 matches
- **THEN** A lists `first` with the `id` of the offer and opens the value that it offered, A may use it without an approval, and the server lists no offer

#### Scenario: A change after the offer ended

- **WHEN** D1 matched, the person changes the value of `first` on D2, and D2 matches
- **THEN** A opens the new value

#### Scenario: A change before the permission

- **WHEN** D1 took `first` and its `PUT /api/allowed-keys/<id>` got no answer, the person changes the value on D2 and D2 matches
- **THEN** A opens the new value, and the server lists no offer

#### Scenario: A permission whose offer was not ended

- **WHEN** D1 took `first`, the server took the permission and the `DELETE /api/offered-keys/<id>` got no answer, and in a further run the person ended the permission after that, and D1 matches again
- **THEN** each time the server lists no offer and the vault holds one key `first`, and after the further run A has no permission

#### Scenario: Each other refusal of the permission

- **WHEN** the server answers the `PUT /api/allowed-keys/<id>` of D1 with 409 and the reason `another-version`, in further runs with 404 and 503, and D1 matches again
- **THEN** each time D1 sent no `DELETE` for the offer before the second match, and after it A opens the value of `first`

#### Scenario: An entry that the account did not take

- **WHEN** the server refuses the entry of `first` with 403, and D1 matches
- **THEN** D1 sent neither a permission nor a `DELETE` for the offer, and the file of D1 holds `first` once after a further match

### Requirement: An offer of a key that the vault holds already is allowed at once

When the one key in the file with the name and the environment of an offer is of the person and has its scheme, its address, its user name and its value, the device SHALL write no entry, and SHALL allow that key to the asking device of the offer and end the offer as the requirement "A key that was taken is allowed to the computer that offered it" says.

#### Scenario: The same key from a second computer

- **WHEN** the vault holds `first` as A offered it, B offers the same key under an `id` of its own, and D1 matches
- **THEN** the vault holds one key `first`, B lists it with the `id` of its offer and opens its value, and the server lists no offer

#### Scenario: Another field

- **WHEN** the vault holds `first` with the value of the offer and another address, in further runs with another scheme and with another user name, and D1 matches
- **THEN** each time the vault holds `first` as it was, D1 sent no permission, and the offer stands

#### Scenario: A key that is allowed to that computer already

- **WHEN** `first` of the vault is allowed to A, A offers the same key, and D1 matches
- **THEN** the server lists no offer, and A has the one permission that it had

### Requirement: An offer allows no key that is asked each time

Before it allows a key, the device SHALL read `GET /api/key-confirmation`, and SHALL send no permission without an answer. For a key that is asked each time by the settings of the person in that answer, for a maker of keys and for a key that no command can use, it SHALL send no permission and SHALL end the offer with `DELETE /api/offered-keys/<id>`. For one that is asked each time only by the settings that the device follows, it SHALL send neither.

#### Scenario: A key that the person made important

- **WHEN** the vault holds `first` as A offered it with `confirmation: important`, and in a further run with a type that the person made important on the web, and D1 matches
- **THEN** each time A has no permission for `first`, the server lists no offer, and `first` is in the vault as it was

#### Scenario: A key that no command can use any more

- **WHEN** D1 took `first` and its `PUT /api/allowed-keys/<id>` got no answer, the person makes `first` a maker of keys, and in a further run gives it the address `http://api.example.com`, and D1 matches
- **THEN** each time A has no permission for `first`, and the server lists no offer

#### Scenario: A looser setting that the person did not confirm on the device

- **WHEN** the vault holds `first` as A offered it with a type that is important by the settings that D1 follows and not by those of the web, and D1 matches
- **THEN** D1 sent neither a permission nor a `DELETE` for the offer

#### Scenario: No answer with the settings

- **WHEN** the vault holds `first` as A offered it, the server answers `GET /api/key-confirmation` with 503, and D1 matches
- **THEN** D1 sent neither a permission nor a `DELETE` for the offer

### Requirement: An offer is written only when the device knows each entry of the account

A device SHALL write an offer only in a run in which its match of the entries and its matches of the companies came to their end with nothing that calls for a further match at once. Right before it writes one, it SHALL read the list of the entries of the account again, and SHALL write nothing and leave the offer when it got no answer that fits, and when the list holds an entry that is not deleted at a version that the device did not agree on. So a name that another device gave to a key a moment ago SHALL hold an offer back. A company that did not admit the device yet SHALL hold no offer back.

#### Scenario: A key that another device sent during the match

- **WHEN** D2 adds a key `first` with another value and sends it after D1 read the list of the entries in its match, and before D1 looks at the offers
- **THEN** the file of D1 holds no key with the value of the offer, and the offer stands

#### Scenario: The same key from two computers on two devices

- **WHEN** A and B offered the same key, and D1 takes the offer of A and ends it after D2 read the list of the entries in its match, and before D2 looks at the offers, and both match until nothing is left to match
- **THEN** the vault holds one key `first`, and A and B each have a permission for it

#### Scenario: A company that stopped

- **WHEN** the person is in a company whose state the server answers with 503, and D1 matches, and matches again once the server answers
- **THEN** the file of D1 holds no key `first` after the first match, and the vault takes it at the second

#### Scenario: A company that did not admit the device

- **WHEN** the person is in a company in which D1 waits to be admitted, and D1 matches
- **THEN** the vault takes `first`

#### Scenario: An entry that the device cannot read

- **WHEN** the account holds an entry whose ciphertext D1 cannot open, in a further run with the identifier of the offer, and D1 matches
- **THEN** each time the file of D1 is as it was, and the offer stands

#### Scenario: No answer with the list

- **WHEN** the server answers the second `GET /api/entries` of a match with 503, and D1 matches twice
- **THEN** the file of D1 was as it was after the first match, and the vault takes `first` at the second

### Requirement: An offer brings back no entry that the account holds as deleted

When that list holds an entry with the `id` of the offer as deleted, the device SHALL write nothing and end the offer. A key that the person deleted before the account held it SHALL count as one that was never taken, and comes back while its offer stands.

#### Scenario: A key that the person deleted

- **WHEN** D1 took `first` and its `DELETE /api/offered-keys/<id>` got no answer, the person deletes `first` on D1, and D2 and D1 match
- **THEN** neither vault holds `first`, and the server lists no offer

#### Scenario: A key that the person moved to a company

- **WHEN** D1 took `first` and its `DELETE /api/offered-keys/<id>` got no answer, the person moves `first` to a company and gives it there the title `second`, and D1 matches until the move ended
- **THEN** the vault holds `second` of the company and no `first`, and the server lists no offer

#### Scenario: A key that was deleted before the account held it

- **WHEN** D1 wrote `first` into its file, the server refused its entry with 403, the person deletes it on D1, and D1 matches until nothing is left to match
- **THEN** the vault holds `first`

### Requirement: Two devices that take one offer make one entry

Two devices that each write the same offer SHALL write the same content under the same identifier, so that the account and each file hold it once.

#### Scenario: Two devices at once

- **WHEN** D1 and D2 each read the list while the account holds no entry of the offer, each writes the entry, and both match until nothing is left to match
- **THEN** the account and each of the two files hold one key `first`, A has one permission for it, and the server lists no offer

### Requirement: The offers change nothing of a match

An offer in the list that lacks one of the values that this spec names SHALL make the list an answer that does not fit. An answer that does not fit, a refusal and no answer to a request for the offers SHALL leave the entries and the agreements as the match made them, and the next match SHALL look again. A 401 that no clock explains SHALL mark the connection as ended, as one in a match does. The requests for the offers SHALL be signed and sent once more with the time of the server as the requests of a match are. Without an offer, a device SHALL send no request about the offers but the one for the list.

#### Scenario: Each fault of the list

- **WHEN** a login changed on D1, the server answers `GET /api/offered-keys` with 404, in further runs with 503, not at all, and with a list in which an offer lacks each of its four values in turn beside one that has each, and D1 matches twice
- **THEN** each time the account holds the change after the first match, D1 asked for the words of the shops after it, the file of D1 held no key then, and the vault takes `first` at the second

#### Scenario: No answer to the end of an offer

- **WHEN** the server answers `DELETE /api/offered-keys/<id>` of D1 with 503, and D1 matches twice
- **THEN** D1 asked for the words of the shops after the first answer, and after the second match the vault holds one key `first`, A has one permission, and the server lists no offer

#### Scenario: A clock ten minutes ahead

- **WHEN** the clock of D1 is ten minutes ahead, and D1 matches
- **THEN** the vault takes `first`, and D1 is still connected

#### Scenario: A file that cannot be written

- **WHEN** the file of D1 refuses each write, and D1 matches, and matches again once it takes them
- **THEN** D1 asked for the words of the shops in the first match, and the vault takes `first` at the second

#### Scenario: A device that the server no longer recognizes

- **WHEN** the server answers `GET /api/offered-keys` of D1 with 401 and its own time, which is that of D1, and in further runs the `DELETE` for the offer
- **THEN** each time the page of the account of D1 says that the connection ended
