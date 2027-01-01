## MODIFIED Requirements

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
