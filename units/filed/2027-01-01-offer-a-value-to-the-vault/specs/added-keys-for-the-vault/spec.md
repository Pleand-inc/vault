## MODIFIED Requirements

### Requirement: A key that is added on a connected Mac waits for the vault

`vault key add` SHALL make a key a waiting one when the commands are connected to an account, with a new UUID as the identifier of its offer and the asking device of the account that a run asks first. It SHALL write both with the key. It SHALL make no waiting key with `--only-here`, with `--until`, and on a Mac whose commands are not connected. Such a key, and one that an earlier `vault` added without an offer, SHALL never be offered by a later command.

#### Scenario: A key for the vault

- **WHEN** `records` is added for `staging`
- **THEN** the server got one offer of A, whose identifier is a UUID in lower case, the file of the added keys holds that identifier and A with the key, and a run of `records` of `staging` is served with `the-value` without a person

#### Scenario: Keys that stay on the Mac

- **WHEN** `records` is added with `--only-here`, `dated` with `--until 2099-01-01` and `database` with the scheme `variable` and `--only-here`, a run of each is started ten minutes later, and `other` is added with `--only-here` after that
- **THEN** the server got no request for an offer, each run starts its command, and the line of each add says nothing of the vault

#### Scenario: A value for the vault

- **WHEN** `database` is added with the scheme `variable`
- **THEN** the server got one offer of A, the line of the add says that the key was sent to the vault, and a run of `database` with one variable gives the value to its command without a person

#### Scenario: A Mac that is connected later

- **WHEN** `records` is added while the commands are not connected, they are connected, and a run of `records` is started ten minutes later
- **THEN** the server got no request for an offer

#### Scenario: A value that an earlier vault added

- **WHEN** the file of the added keys holds `database` with the scheme `variable` and without an offer, a run of it with one variable is started on the connected Mac, and `records` is added ten minutes later
- **THEN** the server got the offer of `records` alone

#### Scenario: Two accounts

- **WHEN** M is connected to a further account too, and `records` is added, and in another run M is connected to two further accounts alone
- **THEN** the server of the first account got the offer and the other none, and in the other run the account with the lower identifier got it alone

### Requirement: An offer holds the key sealed for the devices of the person

The command SHALL send `PUT /api/asking-devices/<asking device>/offered-keys/<identifier>` with the `sealedKey` of the spec `keys-offered-by-a-computer`, whose plaintext holds the name, the environment or null, the scheme, the address as `url`, the identifier of the access key or null as `username`, and the value as `password`, and nothing else. For the scheme `variable` the `url` SHALL be an empty text and the `username` null. The body of the request SHALL hold `sealedKey` alone. The command SHALL send it only after the file of the added keys was written, signed by the asking device.

#### Scenario: What the devices open

- **WHEN** `records` is added for `staging`, and `store` with the scheme `sigv4` and the identifier `AKIDEXAMPLE` without an environment
- **THEN** each sealed key opens with the key of the questions, bound to the person, A and the identifier of its offer, as the key that was added, with null for the `username` of the first and for the `environment` of the second, and with no other field

#### Scenario: What the devices open of a value

- **WHEN** `database` is added with the scheme `variable` and a value of two lines
- **THEN** the sealed key opens as that value with both lines, with `variable` as `scheme`, an empty `url`, and null as `username` and as `environment`

#### Scenario: What the server gets

- **WHEN** `records` is added
- **THEN** its body holds the one field `sealedKey`, neither its body nor its address holds `records`, `bearer`, `api.example.com` or `the-value` in the clear or in base64, and its signature holds under the key of A

#### Scenario: A file that cannot be written

- **WHEN** the file of the added keys is kept from being replaced, and `records` is added
- **THEN** the add ends with 1, and the server got no offer

### Requirement: The Mac takes an added key away when the vault gives it the key

When the server answers the offer of a waiting key with 409 and `another-state`, the command SHALL ask for the permissions of that account and SHALL take the added key out of the file when it opened, as the spec `keys-allowed-to-a-computer` says, a copy with the name and the environment of the key that the server gave then and not a kept one, and the permission of that copy has the identifier of the offer, or the copy holds the scheme, the address, the identifier of the access key and the value of the added key, where one that is missing counts as an empty text. It SHALL keep that copy as a kept copy. It SHALL take out only a key that still has the offer that it sent. Before it takes the key out it SHALL append one line to the record file, of the form of the line of a removal, with the `act` `hand-over` and without a program. After it, the command SHALL write one line to its standard error that names the key and says that the vault has it now. The run SHALL then use the key as an allowed one.

#### Scenario: A key that the vault took

- **WHEN** `records` was added, a device took its offer and allowed it, and a run of `records` is started ten minutes later
- **THEN** the service receives the value of the copy, the standard error holds the one line, the record holds a line with an identifier, the time of the run, `hand-over`, `records`, its environment and its scheme before the line of the run, which says that the key was allowed, and the file of the added keys no longer holds `records`

#### Scenario: A value that was changed in the vault

- **WHEN** a device took the offer of `records`, the person changed its value and the copy follows it, and a run of `records` is started ten minutes after the add
- **THEN** the service receives the changed value, and the file of the added keys no longer holds `records`

#### Scenario: A value of the scheme variable

- **WHEN** `database` was added with the scheme `variable`, a device took its offer, allowed it and then changed its value, and a run of `database` with one variable is started ten minutes after the add
- **THEN** the command gets the changed value, the standard error holds the one line, and the file of the added keys no longer holds `database`

#### Scenario: A key that the vault had and allowed before

- **WHEN** the vault holds the same `records` and allows it to A under another identifier, a device ended the offer, and a run of `records` is started ten minutes after the add
- **THEN** the file of the added keys no longer holds `records`, and the service receives the value

#### Scenario: A value that the vault had and allowed before

- **WHEN** the vault holds the same `database` with the scheme `variable` and allows it to A under another identifier, a device ended the offer of `database`, and a run of `database` with one variable is started ten minutes after the add
- **THEN** the file of the added keys no longer holds `database`, and the command gets the value

#### Scenario: An add that meets it

- **WHEN** a device took the offer of `records`, and `other` is added ten minutes after `records`
- **THEN** the file of the added keys holds `other` alone, and the standard error of the add holds the one line on `records`

#### Scenario: A value that is added between the request and the write

- **WHEN** a device took the offer of `records`, and `records` is added with `second-value` while a run waits for the answer about the permissions
- **THEN** the file of the added keys holds `records` with `second-value` after the run

#### Scenario: The network is gone after it

- **WHEN** a run of `other` took the added `records` away, and the server gives no answer to a run of `records` an hour later
- **THEN** the command of that run is started with the kept copy, and no presence was asked

#### Scenario: A record that cannot be written

- **WHEN** a device took the offer of `records`, the record file cannot be written, and a run of `records` is started ten minutes later
- **THEN** the run is refused as the spec `keys-that-a-program-adds` says, and the file of the added keys holds `records` as before
