# keys-for-commands

## MODIFIED Requirements

### Requirement: A key is an entry of the vault with a kind, an address and a scheme

An entry of the vault is a key when its `kind` is `key`, its `url` is an `https` address with a host, and its `scheme` is one of `x-api-key`, `apikey-and-bearer`, `sigv4` and `bearer`. Its `title` is the name that a run gives for it. An address without a path has the path `/`. A key may hold an `environment`, which is a word of 1 to 32 characters, each a lower-case letter, a digit or a hyphen, and a `level`, which is `asked` or `maker`. A key with the level `asked` is an asked key, and one with the level `maker` is a maker. An entry that is no key holds neither. `vault-key` takes every other entry as no key: an entry without `kind`, a maker, and an entry with `kind: key` whose address, scheme, `environment` or `level` is not of this form.

#### Scenario: An entry without a kind

- **WHEN** `vault-key` reads a vault whose entry has a title, an address and a password and no `kind`
- **THEN** no run finds a key by the title of that entry

#### Scenario: A key of each scheme

- **WHEN** `vault-key` reads a vault that holds four entries with `kind: key` and an `https` address, one with each of the schemes `x-api-key`, `apikey-and-bearer`, `sigv4` and `bearer`
- **THEN** a run finds each of the four by its title

#### Scenario: An address without a path

- **WHEN** `vault-key` reads a vault whose key has the address `https://api.anthropic.com`
- **THEN** a run finds the key by its title, and a request of that run with the path `/v1/messages`, and one with the path `/api/hello`, is sent on

#### Scenario: A key with an address or a scheme of another form

- **WHEN** `vault-key` reads a vault whose entry has `kind: key` and an address that starts with `http://`, or an address `https:///v1/` without a host, or a scheme that is not one of the four
- **THEN** no run finds a key by the title of that entry

#### Scenario: An entry of another kind, or a key without an address

- **WHEN** `vault-key` reads a vault whose entry has `kind: login`, an `https` address and the scheme `bearer`, or `kind: key`, the scheme `bearer` and no `url`
- **THEN** no run finds a key by the title of that entry

#### Scenario: A key with an environment and a level

- **WHEN** `vault-key` reads a vault whose keys have the environments `production`, `a`, `eu-1` and one of 32 letters, the first with `level: asked`
- **THEN** a run finds each by its title and its environment

#### Scenario: A key with an environment or a level of another form

- **WHEN** `vault-key` reads a vault whose entry is of the form of a key but has the `environment` `Production`, an empty one or one of 33 letters, or has the `level` `open` or `high`
- **THEN** no run finds a key by the title of that entry

#### Scenario: An entry that is no key

- **WHEN** a person adds a login with `vault add`, and saves another in the extension
- **THEN** neither entry has an `environment` or a `level`

#### Scenario: A maker beside a key

- **WHEN** `vault-key` reads a vault that holds two entries of the form of a key, `records` without a level and `records-maker` with `level: maker`
- **THEN** a run finds a key by the title `records` and none by the title `records-maker`

### Requirement: `vault add` gives a key its level

`vault add <name> --key <scheme> --url <address>` writes `level: asked` when it is given `--asked`, `level: maker` when it is given `--maker`, and no `level` when it is given `--open`. Given none of the three, it writes a key that it adds, or that a login becomes, with `level: asked` when the environment is `production`, and without a `level` for another environment and for none. The last message of the command says that each use of the key is asked for when it wrote or left `level: asked`, and that the vault makes other keys with it and gives it to no command when it wrote or left `level: maker`. The command refuses two of `--asked`, `--open` and `--maker` together, and each of them without `--key`, before it asks for the master password, and writes nothing then.

#### Scenario: A key of production without a word on its level

- **WHEN** a person adds the key `records` with `--environment production` and neither `--asked` nor `--open`
- **THEN** the key has `level: asked`, and the last message of the command says that each use of the key is asked for

#### Scenario: A key of production that is open

- **WHEN** a person adds the key `records` with `--environment production` and `--open`
- **THEN** the key has no `level`

#### Scenario: A key of another environment

- **WHEN** a person adds one key with `--environment staging`, and one without `--environment`
- **THEN** neither key has a `level`

#### Scenario: A key that is asked for

- **WHEN** a person adds one key with `--environment staging` and `--asked`, and one with `--asked` and no `--environment`
- **THEN** each of the two has `level: asked`, and the last message of each command says that each use of the key is asked for

#### Scenario: A change that names the level

- **WHEN** a person changes a key that has `level: asked` with `--open`, and one that has no `level` with `--asked`
- **THEN** the first has no `level`, and the second has `level: asked`

#### Scenario: A login that becomes a key of production

- **WHEN** a person runs `vault add records --key bearer --url https://api.example.com/ --environment production` on a vault that holds a login `records` and no key of that name, confirms, and types a value
- **THEN** the vault holds one entry `records`, with `kind: key`, the environment `production` and `level: asked`

#### Scenario: A login that becomes a key of another environment

- **WHEN** a person makes a key of one login with `vault add records --key bearer --url https://api.example.com/ --environment staging`, and of another with `vault add works --key bearer --url https://api.example.com/`, confirms, and types a value
- **THEN** neither key has a `level`

#### Scenario: Flags that do not go together

- **WHEN** a person runs `vault add records --key bearer --url https://api.example.com/ --asked --open`, or with `--asked --maker`, or with `--open --maker`, or `vault add work-mail --asked`, or `vault add work-mail --open`, or `vault add work-mail --maker`
- **THEN** the command ends with 1 and asks for no password, its message names the flags that do not go together or says that a level belongs to a key, and the vault file is as it was

#### Scenario: A maker

- **WHEN** a person adds one key with `--maker`, and one with `--environment production` and `--maker`
- **THEN** each of the two has `level: maker`, and the last message of each command says that the vault makes other keys with it and gives it to no command

#### Scenario: A maker that gets another value

- **WHEN** a person gives a maker another value with its name and with none of `--asked`, `--open` and `--maker`
- **THEN** it has `level: maker`, and the last message of the command says that the vault makes other keys with it and gives it to no command

#### Scenario: An asked key that gets another value

- **WHEN** a person gives a key with the environment `staging` and `level: asked` another value with none of `--asked`, `--open` and `--maker`
- **THEN** it has `level: asked`, and the last message of the command says that each use of the key is asked for

### Requirement: `vault list` marks a key

`vault list` prints a key with its name, its environment when it has one, its address and the mark of a key, and an asked key and a maker each with a second mark of its own. It prints a login without a mark.

#### Scenario: A list with a key and a login

- **WHEN** a person runs `vault list` on a vault that holds one login and one key
- **THEN** the line of the key holds its name, its address and the mark, and the line of the login holds no mark

#### Scenario: A list with two environments of one name

- **WHEN** a person runs `vault list` on a vault that holds the key `records` for `production` with `level: asked`, and for `staging` without a level
- **THEN** each of the two has a line with `records`, its environment, its address and the mark of a key, and the line of `production` alone holds the mark of an asked key

#### Scenario: A list with a maker

- **WHEN** a person runs `vault list` on a vault that holds the key `records` with `level: asked` and the maker `records-maker`
- **THEN** the line of `records-maker` holds the mark of a key and `[발급용]`, and that of `records` holds no `[발급용]`

## ADDED Requirements

### Requirement: A maker is given to no command

A maker is a key with which the vault makes other keys of the same service. No run, no standing address and no approval SHALL get its value: `vault-key` SHALL take the entry as no key, and a device that is asked for it SHALL answer as for a name that no key of its vault has.

#### Scenario: A run that names a maker

- **WHEN** a vault holds the key `records` and the maker `records-maker`, a run names `records-maker`, and `vault-key stand` names it
- **THEN** each ends with 1, its message names `records-maker`, no command is started, and no address stands

#### Scenario: An approval that names a maker

- **WHEN** an approval of a run for `records-maker` waits, and a person opens the popup of a device whose vault holds that maker and no other entry of the name
- **THEN** the card says that the vault of the device has no such key, and the answer that the person sends holds no value

### Requirement: A maker is sent to no paired device

The popup SHALL offer no way to send a maker to a paired device: the edit screen of a maker SHALL have no button `다른 기기로 보내기`, and the list from which a person picks entries to send SHALL leave makers out. The background script SHALL refuse to send one. A device that gets a maker from a paired device of an earlier version SHALL save it with the level `maker`.

#### Scenario: The screens

- **WHEN** a person opens the edit screen of a maker, and picks entries to send in the list of a vault that holds a maker, a key and a login
- **THEN** the edit screen has no such button, and the list shows the key and the login alone until the picking ends

#### Scenario: A message that names a maker

- **WHEN** a page of the extension asks the background script to send a login and a maker to a paired device
- **THEN** the paired device saves neither, and the page gets an error

#### Scenario: A maker from an earlier version

- **WHEN** a paired device sends an entry of the form of a key with `level: maker`
- **THEN** the entry that is saved has `kind: key` and `level: maker`
