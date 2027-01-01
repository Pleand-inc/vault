# added-keys-for-the-vault

## Purpose

States how a key that a program adds on a connected Mac gets into the vault of its person, and how the Mac goes over from its own copy to the key of the vault: which keys are offered, when an offer is sent, when the added key is taken away, and how an offer is taken back.

An added key, its file and `vault key add`, `vault key remove` and `vault key list` are those of the spec `keys-that-a-program-adds`. A connected Mac, its asking device, the connection of the commands and the key of the questions are those of the spec `connection-of-the-commands`. An account, the order in which a run asks the accounts, and a request without an answer are those of the spec `runs-that-ask-another-device`. A permission, its copy, a kept copy and a server that is away are those of the spec `keys-allowed-to-a-computer`. An offer and its bytes are those of the spec `keys-offered-by-a-computer`, and the server answers as `docs/requests-of-the-server.md` says. A waiting key is an added key whose offer has not ended.

In the scenarios M is a connected Mac with one account, A its asking device, and the server adds each offer. `records` is added with the scheme `bearer`, the address `https://api.example.com/` and the value `the-value`. All of this holds unless a scenario says otherwise.

## Requirements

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

### Requirement: An add ends with 0 whether or not its offer arrived

After a waiting key was written, `vault key add` SHALL end with 0 whatever the server answers, and its one line SHALL say that the key was sent to the vault after an answer of 200 or 201, and that it was not sent yet after any other answer and after none. An offer SHALL count as one without an answer after the time that the spec `runs-that-ask-another-device` gives a request of a run.

#### Scenario: An offer that arrived

- **WHEN** `records` is added for `staging`, and in another run the server answers the offer with 200
- **THEN** each add ends with 0, and its line holds `records` and `staging` and says that the key was sent to the vault

#### Scenario: An offer that did not arrive

- **WHEN** the server gives no answer to an add of `records`, and in other runs answers with 404, with 409 and `too-many-offers`, with 429 and with 503
- **THEN** each add ends with 0, its line says that the key was not sent yet, and a run of `records` starts its command

#### Scenario: A server that takes the offer and gives no answer

- **WHEN** the server takes the connection of an add of `records` and sends nothing
- **THEN** the add ends with 0 within 20 seconds, and its line says that the key was not sent yet

### Requirement: A later command sends the offers again

`vault key run` SHALL send the offer of each waiting key again, with the same identifier, before it looks for its own keys, and `vault key add` SHALL do so after it wrote its own key. Each of the two SHALL do it only when five minutes or more passed since a command last did, or when that moment lies ahead of the clock, and an add SHALL send the offer of its own key at any time. One command alone SHALL send the others when several start at one time. After a server that is away, the command SHALL send no further request for an offer to that account. A run SHALL go on without a word of it, and its status SHALL be that of its command.

#### Scenario: A server that was away

- **WHEN** the server gives no answer to the add of `records`, and a run of `other`, an added key with `--only-here`, is started five minutes later
- **THEN** the server got the offer of `records` with the identifier that the add sent, the command of the run is started, and the run writes no line of its own

#### Scenario: Several waiting keys

- **WHEN** `first` and `second` wait since ten minutes, and a run of `other` whose command ends with 7 is started
- **THEN** the server got the offers of both, and the run ends with 7

#### Scenario: An add with an older waiting key

- **WHEN** the server gives no answer to the add of `first`, `second` is added one minute later, and `third` five minutes after `first`
- **THEN** the server got from the second add the offer of `second` alone, and from the third those of `first`, `second` and `third`

#### Scenario: Within five minutes

- **WHEN** `records` is added, and a run of it is started four minutes later
- **THEN** the server got no request from the run

#### Scenario: A clock that was set back

- **WHEN** `records` is added, and a run of it is started after the clock was set back by a day
- **THEN** the server got the offer again

#### Scenario: Two runs at one time

- **WHEN** `records` waits since ten minutes, and two runs of it are started at one time
- **THEN** the server got one offer more, and both commands are started

#### Scenario: A server that is away with two waiting keys

- **WHEN** `first` and `second` wait since ten minutes, the server answers each request with 503, in another run it gives no answer, and a run of `first` is started
- **THEN** the server got one request from the run, and the command is started

#### Scenario: A run with one variable

- **WHEN** `records` waits since ten minutes, and a run with one variable of an added key of the scheme `variable` is started
- **THEN** the server got the offer of `records` again, and the command is started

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

### Requirement: The Mac keeps a key that the vault does not give it

When the offer of a waiting key ended and the command got an answer about the permissions of the account without a copy as the requirement before says, the key SHALL stay an added key and SHALL wait no longer, also when the vault allows a key of its name to the Mac later. While the server is away for one of these requests, the key SHALL stay a waiting one.

#### Scenario: An offer that ended without a permission

- **WHEN** the offer of `records` ended, A has no permission, and two runs of `records` are started ten and twenty minutes after the add
- **THEN** each run is served with `the-value` without a person, and the server got one offer from the two

#### Scenario: A permission that comes later

- **WHEN** the offer of `records` ended, A has no permission at a run ten minutes after the add, and is allowed `records` with another value before a run twenty minutes after the add
- **THEN** the second run is served with `the-value`

#### Scenario: Copies of no use

- **WHEN** the offer of `records` ended, and the permission with its identifier has a copy that does not open, in other runs one of another name and one of another environment, and in further runs one with another identifier and another scheme, address, identifier of the access key or value
- **THEN** each time the run is served with `the-value`, and the file of the added keys holds `records`

#### Scenario: A server that goes away between the requests

- **WHEN** the offer of `records` ended, the server answers the request for the permissions with 503 while the Mac holds a kept copy of `records` with its value, and in another run the one for the copy, and it gives the copy to a run ten minutes later
- **THEN** the first run is served with `the-value`, and the later one takes the added key away

### Requirement: A key that waits no longer takes its offer back

An add that takes the place of a waiting key, and `vault key remove` of one, SHALL write the identifier of its offer into the file as one to take back in the write that replaces or removes the key, and SHALL then send `DELETE /api/asking-devices/<asking device>/offered-keys/<identifier>`. An identifier SHALL leave the file when the server answered 204. Until then each command that sends offers SHALL send that request first, and SHALL not send the offer of a key with the name and the environment of the replaced one. `vault key remove` SHALL end with 0 whatever the server answers. For a waiting key its line SHALL say that a key that the vault took before stays in the vault, and that the offer was not taken back yet when it was not.

#### Scenario: A second value before the vault took the first

- **WHEN** `records` is added, and then added again with `second-value`
- **THEN** the server got the request that takes the first offer back before the second offer, which has another identifier and opens as `second-value`

#### Scenario: A removal

- **WHEN** `records` is added and then removed
- **THEN** the offer was taken back, the file holds neither the key nor the identifier, and the line of the removal says that a key that the vault took before stays there

#### Scenario: A command that ends before its request

- **WHEN** `records` is added, and removed by a command that is ended while the server holds its request
- **THEN** the file holds the identifier and not the key, and a run of another added key ten minutes later takes the offer back

#### Scenario: An add that takes an offer back

- **WHEN** `records` is added, and removed while the server gives no answer, and `other` is added ten minutes later
- **THEN** the server got the request that takes the offer of `records` back before the offer of `other`

#### Scenario: An offer that the server does not take back

- **WHEN** `records` is added, the server answers each `DELETE` with 404, and `records` is added again with `second-value`
- **THEN** the server got no offer of `second-value`, and the line of the add says that the key was not sent yet

#### Scenario: A server that is away at the second value

- **WHEN** `records` is added, and added again with `second-value` while the server gives no answer, and a run of it is started ten minutes later
- **THEN** the server got from the run first the request that takes the first offer back and then the offer of `second-value`

#### Scenario: A server that is away at the removal

- **WHEN** `records` is added, and removed while the server gives no answer, and another added key is run ten minutes later
- **THEN** the removal ends with 0 and its line says that the offer was not taken back yet, and the run takes it back

#### Scenario: A second value that stays on the Mac

- **WHEN** `records` is added, and then added again with `second-value` and `--only-here`
- **THEN** the first offer was taken back, and the server got no second one

### Requirement: An offer ends with the connection

When the commands are no longer connected with the asking device of a waiting key, that key SHALL stay an added key that waits no longer, and an identifier to take back for that device SHALL leave the file. When the server answers a request for an offer as the spec `runs-that-ask-another-device` says of an asking device that ended, the command, be it a run, an add or a removal, SHALL take the connection away and write the line that says so to its standard error. The line of that add SHALL say nothing of the vault.

#### Scenario: A connection that was ended at the Mac

- **WHEN** `records` waits, the connection is taken away and a new one is made, and a run of `records` is started ten minutes after the add
- **THEN** the run is served with `the-value`, and the server got no offer from the new asking device

#### Scenario: An offer to take back of an ended connection

- **WHEN** `records` was removed while the server gave no answer, the connection is taken away, and a run of another added key is started ten minutes later
- **THEN** the file of the added keys holds no identifier to take back

#### Scenario: A connection that the person ended elsewhere

- **WHEN** `records` waits, the person ended A, and a run of `records` is started ten minutes after the add
- **THEN** the connection is gone from M, the standard error says that the connection ended, and the command is started with `the-value`

#### Scenario: An add and a removal after the person ended the connection

- **WHEN** the person ended A, and `records` is added, and in another run the waiting `records` is removed
- **THEN** each command ends with 0, the connection is gone from M, the standard error says so, and the line of the add says that the key was added and nothing of the vault

### Requirement: A locked screen delays an offer

While the screen of the Mac is locked, a command SHALL send no offer, and a waiting key SHALL stay one.

#### Scenario: A screen that is locked and then open

- **WHEN** `records` waits since ten minutes, a run of it is started while the screen is locked, and another one ten minutes later with the screen open
- **THEN** the server got one offer from the two runs, the first run ends as the spec `keys-that-a-program-adds` says of a locked screen, and the second starts its command

### Requirement: An earlier `vault` uses a waiting key as an added key

A waiting key SHALL have in the file each field of an added key with its meaning, and the fields of this spec beside them.

#### Scenario: The fields of a waiting key

- **WHEN** `records` was added for `staging`, and the file is read as the file of an earlier `vault`
- **THEN** it holds `records` of `staging` with the day on which it was added, which opens as `the-value`, and the same text holds the identifier of its offer
