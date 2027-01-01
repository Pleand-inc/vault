# values-in-the-vault

## Purpose

States what a value is, a secret of the vault that goes into a variable of a command and into no request, and what the extension does with one: to whom it gives a value, and what it leaves out that it does with a key of a service.

A key of a service is an entry that the spec `keys-for-commands` calls a key. A connected device and the key of the account are those of the spec `account-of-a-device`, and a match is that of the spec `entries-of-an-account`. An asking device is that of the spec `connection-of-the-commands`. An approval, its question and its card are those of the spec `approvals-in-the-extension`. A permission and its copy are those of the specs `keys-allowed-to-a-computer` and `permissions-of-the-extension`.

In the scenarios D1 and D2 are two connected devices of one person, whose vaults are open and agree with the account, and A is an asking device of that person. The vault holds the value `database`, which is `postgres://name:secret@db.example.com/records`, and nothing else. All of this holds unless a scenario says otherwise.

## Requirements

### Requirement: A value is a key without an address and without a user name

An entry of the vault SHALL be a value when its `kind` is `key`, its `scheme` is `variable`, its `url` and its `username` are missing or empty, and its `environment` and its `level` are of the form that the spec `keys-for-commands` gives a key of a service, where a maker is none. Its `title` is its name. An entry with the scheme `variable` that is not of this form SHALL count as a key that no command can use.

#### Scenario: A value in the account

- **WHEN** D1 matches after `database` came into its file, and D2 matches
- **THEN** D2 holds `database` with the scheme `variable` and its value

#### Scenario: Another form

- **WHEN** `database` is allowed to A, it gets the address `https://db.example.com/` on D1, in further runs the user name `name`, the level `maker` and the environment `Pro duction`, and D1 matches
- **THEN** each time the permission of A ends

#### Scenario: Missing fields and empty ones

- **WHEN** `database` has no `url` and no `username`, in a second run both as empty texts and the environment `production`, it is allowed to A, its value changes on D1, and D1 matches
- **THEN** each time A opens the new value

#### Scenario: The scheme beside another kind

- **WHEN** an entry with the scheme `variable` has no `kind`, and A asks for its title
- **THEN** the answer is the one for a key that the vault does not hold

#### Scenario: The name of an entry of another form

- **WHEN** `database` has the address `https://db.example.com/`, A offered a value of that name, and D1 matches
- **THEN** the vault holds the one `database`, and the offer stands

### Requirement: A value is given to a computer to which it is allowed

A device SHALL seal a value for an asking device with a permission as it seals a key of a service, and the copy SHALL hold `variable` as `scheme`, an empty text as `url` and null as `username`. A value that is asked each time SHALL be allowed to no asking device.

#### Scenario: A changed value

- **WHEN** `database` is allowed to A, its value changes on D1, and D1 matches
- **THEN** A opens the new value, with the name `database`, the kind `key`, the scheme `variable`, an empty `url` and null as `username`

#### Scenario: A value that the person made important

- **WHEN** `database` is allowed to A, the person marks it as important on D1, in further runs it gets the `level` `asked` and the `type` `customer-data`, and D1 matches
- **THEN** each time the permission of A ends

#### Scenario: An offer of a value that is important already

- **WHEN** the person marked `database` as important, A offers the same value, and D1 matches
- **THEN** A has no permission, and the offer ended

### Requirement: No approval gives a value

The extension SHALL answer a question of a run that names a value as it answers one that names a key that the vault does not hold, and the card SHALL show it as such a key. In an approval, a value SHALL not stand in the way of a key of a service with its name and its environment.

#### Scenario: A run that asks for the name of a value

- **WHEN** A asks for an approval of `database`, and the person presses `이유 보내기`
- **THEN** the card showed `이 기기의 금고에 database 키가 없어요` and no `승인`, and the answer about `database` is the one for a key that the vault does not hold, and holds no value

#### Scenario: A key of a service with the name of a value

- **WHEN** the vault also holds a key of a service `database`, and A asks for `database`, and the person approves
- **THEN** the answer holds the key of the service alone

### Requirement: The vault reads and changes no value at a service

The extension SHALL offer no change of a value by itself, and SHALL send no value to a service to read its uses.

#### Scenario: A value beside a service that the extension knows

- **WHEN** the value of `database` names a host of a service whose keys the extension can change and whose uses it can read, and the vault holds a maker for that host
- **THEN** the extension names neither an issuer nor a service of uses for `database`

### Requirement: A value is shown and sent as a key

The list of the popup SHALL show a value by its name, without an address. The value itself SHALL be shown nowhere, as that of a key of a service is not. A device that receives a value from another one by a code SHALL hold it as a value.

#### Scenario: The row and the form of a value

- **WHEN** the person opens the list of the popup, and then the form of `database`
- **THEN** the row shows `database` and neither an address nor a part of the value, and the form has no control that shows the value and none for an address or a user name

#### Scenario: A value that is sent to a device

- **WHEN** the person sends `database` to another device by a code
- **THEN** that device holds `database` with the kind `key`, the scheme `variable` and its value
