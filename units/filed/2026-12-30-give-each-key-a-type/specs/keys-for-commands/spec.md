## RENAMED Requirements

- FROM: `### Requirement: A key keeps its kind, its scheme, its environment and its level when the vault file is written`
- TO: `### Requirement: A key keeps its fields when the vault file is written`
- FROM: `### Requirement: An entry that is sent to another device keeps its kind, its scheme, its environment and its level`
- TO: `### Requirement: An entry that is sent to another device keeps the fields of a key`
- FROM: `### Requirement: A change of a key without a word on its level keeps the level`
- TO: `### Requirement: A change of a key keeps what the command gives no word on`
- FROM: `### Requirement: `vault key add --vault` says how a changed level counts at once`
- TO: `### Requirement: `vault key add --vault` says how a change of what is asked for counts at once`
- FROM: `### Requirement: A level counts as it was read at the opening of the keys`
- TO: `### Requirement: Whether a key is asked for counts as it was read at the opening of the keys`
- FROM: `### Requirement: The edit screen of a key shows no control for its environment and its level`
- TO: `### Requirement: The edit screen of a key shows no control for its environment`

## MODIFIED Requirements

### Requirement: A key is an entry of the vault with a kind, an address and a scheme

An entry of the vault is a key when its `kind` is `key`, its `url` is an `https` address with a host, and its `scheme` is one of `x-api-key`, `apikey-and-bearer`, `sigv4` and `bearer`. Its `title` is the name that a run gives for it. An address without a path has the path `/`. A key may hold an `environment`, which is a word of 1 to 32 characters, each a lower-case letter, a digit or a hyphen, a `level`, which is `asked` or `maker`, a `type` and a `confirmation`. A key with the level `maker` is a maker. Which other key is an asked key say the requirements "A key is an asked key by its own choice, its level or its type" and "The type of a key is one of six, of which four are important". An entry that is no key holds none of the four. The process that holds the keys takes every other entry as no key: an entry without `kind`, a maker, and an entry with `kind: key` whose address, scheme, `environment` or `level` is not of this form. What a `type` or a `confirmation` holds makes no key an entry that is none.

#### Scenario: An entry without a kind

- **WHEN** the process that holds the keys reads a vault whose entry has a title, an address and a password and no `kind`
- **THEN** no run finds a key by the title of that entry

#### Scenario: A key of each scheme

- **WHEN** the process that holds the keys reads a vault that holds four entries with `kind: key` and an `https` address, one with each of the schemes `x-api-key`, `apikey-and-bearer`, `sigv4` and `bearer`
- **THEN** a run finds each of the four by its title

#### Scenario: An address without a path

- **WHEN** the process that holds the keys reads a vault whose key has the address `https://api.anthropic.com`
- **THEN** a run finds the key by its title, and a request of that run with the path `/v1/messages`, and one with the path `/api/hello`, is sent on

#### Scenario: A key with an address or a scheme of another form

- **WHEN** the process that holds the keys reads a vault whose entry has `kind: key` and an address that starts with `http://`, or an address `https:///v1/` without a host, or a scheme that is not one of the four
- **THEN** no run finds a key by the title of that entry

#### Scenario: An entry of another kind, or a key without an address

- **WHEN** the process that holds the keys reads a vault whose entry has `kind: login`, an `https` address and the scheme `bearer`, or `kind: key`, the scheme `bearer` and no `url`
- **THEN** no run finds a key by the title of that entry

#### Scenario: A key with an environment and a level

- **WHEN** the process that holds the keys reads a vault whose keys have the environments `production`, `a`, `eu-1` and one of 32 letters, the first with `level: asked`
- **THEN** a run finds each by its title and its environment

#### Scenario: A key with an environment or a level of another form

- **WHEN** the process that holds the keys reads a vault whose entry is of the form of a key but has the `environment` `Production`, an empty one or one of 33 letters, or has the `level` `open` or `high`
- **THEN** no run finds a key by the title of that entry

#### Scenario: An entry that is no key

- **WHEN** a person adds a login with `vault login add`, and saves another in the extension
- **THEN** neither entry has an `environment`, a `level`, a `type` or a `confirmation`

#### Scenario: A maker beside a key

- **WHEN** the process that holds the keys reads a vault that holds two entries of the form of a key, `records` without a level and `records-maker` with `level: maker`
- **THEN** a run finds a key by the title `records` and none by the title `records-maker`

#### Scenario: A key with a type or a choice of another form

- **WHEN** the process that holds the keys reads a vault with five keys, one with the `type` `other`, one with the number 7 as its `type`, one with the `confirmation` `high`, one with an empty `confirmation` and one with the number 7 as its `confirmation`
- **THEN** a run finds each of the five by its title

### Requirement: A key keeps its fields when the vault file is written

When `vault` or the extension writes the vault file for a change of another entry or of no entry, each key of the vault has the `kind`, the `scheme`, the `environment`, the `level`, the `type` and the `confirmation` that it had, and none of the last four that it did not have. When the extension saves the key itself from its edit screen, that holds for the `kind`, the `scheme` and the `environment`, for the `type` when the person left `종류` as it stood, and for the `level` and the `confirmation` when the person left `쓸 때 확인` as it stood.

#### Scenario: The Go code writes another entry

- **WHEN** a person adds a login with `vault login add` to a vault that holds a key with an environment, a level, a type and a `confirmation`, one with none of the four, and one with `type: other` and `confirmation: high`
- **THEN** each key has its `kind` and its `scheme`, the first has its `environment`, its `level`, its `type` and its `confirmation`, the second has none of the four, and the third has `type: other` and `confirmation: high`

#### Scenario: The extension writes another entry

- **WHEN** a person saves a login in the extension, in a vault that holds a key with an environment, a level, a type and a `confirmation`, one with none of the four, and one with `type: other` and `confirmation: high`
- **THEN** each key has its `kind` and its `scheme`, the first has its `environment`, its `level`, its `type` and its `confirmation`, the second has none of the four, and the third has `type: other` and `confirmation: high`

#### Scenario: The extension saves the key

- **WHEN** a person saves the edit screen of a key with the environment `production`, `level: asked`, `type: usage-fees` and no `confirmation`, after typing another title and another note
- **THEN** the saved entry has the new title, the new note, the `kind`, the `scheme`, the `environment`, the `level` and the `type` that it had, and no `confirmation`

#### Scenario: The extension saves a key with neither

- **WHEN** a person saves the edit screen of a key without an environment, a level, a type and a `confirmation` after typing another title
- **THEN** the saved entry has the new title, the `kind` and the `scheme` that it had, and none of the four

#### Scenario: The vault file is written for a change of no entry

- **WHEN** a person sets another master password with `vault master change` and in the extension, makes a new recovery key with `vault master recovery-key` and in the extension, and adds a passkey and takes one out in the extension, on a vault that holds a key with an environment, a level, a type and a `confirmation`, one with none of the four, and one with `type: other` and `confirmation: high`
- **THEN** after each of these each key has the `kind` and the `scheme` that it had, the first has the `environment`, the `level`, the `type` and the `confirmation` that it had, the second has none of the four, and the third has `type: other` and `confirmation: high`

#### Scenario: The extension saves a key with a type that it does not know

- **WHEN** a person saves the edit screen of a key with `type: other` and `confirmation: high` after typing another title
- **THEN** the saved entry has the new title, `type: other` and `confirmation: high`

### Requirement: `vault key list --vault` lists the keys of the file of the vault

`vault key list --vault` prints each key of the file of the vault on a line of its own, in the order of the names without regard to case, with its name, its environment when it has one, its address, the name of its type when its `type` is one of the six words, and the mark of a key, an asked key with the second mark `[중요한 키]` and a maker with the second mark `[발급용]`, and then the count of the keys. It prints no login, no access key id, no value and no note. `vault login list` prints no mark. A key is here each entry with `kind: key`, whatever its address and its scheme. For a vault without a key `vault key list --vault` says `금고 파일에 저장된 키가 없습니다. vault key add <이름> --vault --scheme <방식> --url <주소> 로 추가하세요.`, prints no count and ends with 0.

#### Scenario: A list with a key and a login

- **WHEN** a person runs `vault login list` and `vault key list --vault` on a vault that holds one login and one key
- **THEN** the first shows the line of the login without a mark and no line of the key, and the second the line of the key with its name, its address and the mark and no line of the login, and each shows `1개` after an empty line

#### Scenario: A list with two environments of one name

- **WHEN** a person runs `vault key list --vault` on a vault that holds the key `records` for `production` with `level: asked`, and for `staging` without a level
- **THEN** each of the two has a line with `records`, its environment, its address and the mark of a key, and the line of `production` alone holds `[중요한 키]`

#### Scenario: A list with a maker

- **WHEN** a person runs `vault key list --vault` on a vault that holds the key `records` with `level: asked` and the maker `records-maker`
- **THEN** the line of `records-maker` holds the mark of a key and `[발급용]`, and that of `records` holds no `[발급용]`

#### Scenario: Keys in the order of their names

- **WHEN** a person runs `vault key list --vault` on a vault that holds the key `beta` with an access key id and the key `Alpha`, listed in this order in the file, each with a value and a note
- **THEN** the terminal shows the line of `Alpha`, the line of `beta`, an empty line and `2개` in this order, and no access key id, no value and no note

#### Scenario: A key with an address of another form

- **WHEN** a person runs `vault key list --vault` and `vault login list` on a vault that holds the login `Mail` and an entry `old` with `kind: key` and the address `http://api.example.com/`
- **THEN** the first shows a line with `old` and the mark of a key, and the second the line of `Mail` and none of `old`, and each shows `1개`

#### Scenario: A list of the keys of an empty vault

- **WHEN** a person runs `vault key list --vault` on a vault without an entry
- **THEN** the terminal shows `금고 파일에 저장된 키가 없습니다. vault key add <이름> --vault --scheme <방식> --url <주소> 로 추가하세요.` and no count, and the command ends with 0

#### Scenario: A list of the keys of a vault with logins alone

- **WHEN** a person runs `vault key list --vault` on a vault that holds the login `Mail` and no key
- **THEN** the terminal shows `금고 파일에 저장된 키가 없습니다. vault key add <이름> --vault --scheme <방식> --url <주소> 로 추가하세요.`, no line of the login and no count, and the command ends with 0

#### Scenario: A list with types

- **WHEN** a person runs `vault key list --vault` on a vault that holds the keys `panel` with `type: service-management`, `letters` with `type: sending-and-malls`, `members` with `type: customer-data`, `signing` with `type: server-secrets`, `answers` with `type: usage-fees` and `pages` with `type: team-internal`, the key `old` with `type: other` and the key `plain` without a type, none of them with an environment, a level or a `confirmation`
- **THEN** the line of `panel` holds `서비스 관리`, that of `letters` `발송과 쇼핑몰`, that of `members` `고객 데이터` and that of `signing` `서버 비밀값`, each with `[중요한 키]`, that of `answers` holds `사용료` and that of `pages` `팀 내부`, each without `[중요한 키]`, and those of `old` and `plain` hold none of the six names, no `other` and no `[중요한 키]`

#### Scenario: A key with a scheme of another form

- **WHEN** a person runs `vault key list --vault` on a vault that holds an entry `old` with `kind: key`, the address `https://api.example.com/` and the scheme `basic`, and no other key
- **THEN** the terminal shows a line with `old` and the mark of a key, and `1개`

#### Scenario: A list with a choice for one key

- **WHEN** a person runs `vault key list --vault` on a vault that holds the key `first` with `level: asked` and `confirmation: usual`, and the key `second` with `confirmation: important` and no level
- **THEN** the line of `second` holds `[중요한 키]`, and that of `first` does not

### Requirement: An entry that is sent to another device keeps the fields of a key

When the extension sends an entry to another device, the entry that the other device saves has the `kind`, the `scheme`, the `environment`, the `level`, the `type` and the `confirmation` of the entry that was sent. The device that receives leaves out a `type` that is none of the six words and a `confirmation` that is neither `important` nor `usual`.

#### Scenario: A key is sent

- **WHEN** the extension sends an entry with `kind: key` and the scheme `sigv4` to another device
- **THEN** the entry that the other device saves has `kind: key` and the scheme `sigv4`

#### Scenario: A login is sent

- **WHEN** the extension sends an entry without `kind`
- **THEN** the entry that the other device saves has no `kind`, no `scheme`, no `environment`, no `level`, no `type` and no `confirmation`

#### Scenario: An asked key is sent

- **WHEN** the extension sends a key with the environment `production` and `level: asked`, and a key with neither, to another device
- **THEN** the first entry that the other device saves has the environment `production` and `level: asked`, and the second has neither

#### Scenario: A key with a type and a choice is sent

- **WHEN** the extension sends a key with `type: service-management` and `confirmation: usual`, a key with `type: usage-fees` alone, and a key with neither, to another device
- **THEN** the first entry that the other device saves has `type: service-management` and `confirmation: usual`, the second has `type: usage-fees` and no `confirmation`, and the third has neither

#### Scenario: A type and a choice of another form arrive

- **WHEN** a paired device sends a key with `type: other` and `confirmation: high`
- **THEN** the entry that is saved has `kind: key`, no `type` and no `confirmation`

### Requirement: `vault key add --vault` gives a key its level

`vault key add <name> --vault --scheme <scheme> --url <address>` writes `level: asked` and `confirmation: important` when it is given `--asked`, no `level` and `confirmation: usual` when it is given `--open`, and `level: maker`, no `confirmation` and no `type` when it is given `--maker`. Given none of the three, it writes a key that it adds, or that a login becomes, without a `confirmation`, and with `level: asked` when the environment is `production` and the command gives the key no type, and else without a `level`. The last message of the command calls the key `중요한 키` when the key is an asked key after the command, and says that the vault makes other keys with it and gives it to no command when it wrote or left `level: maker`. The command refuses two of `--asked`, `--open` and `--maker` together, and `vault login add` refuses each of them, before they ask for the master password, and they write nothing then.

#### Scenario: A key of production without a word on its level

- **WHEN** a person adds the key `records` with `--environment production` and none of `--type`, `--asked` and `--open`
- **THEN** the key has `level: asked` and no `confirmation`, and the last message of the command calls the key `중요한 키`

#### Scenario: A key of production that is open

- **WHEN** a person adds the key `records` with `--environment production` and `--open`
- **THEN** the key has `confirmation: usual` and no `level`, and the last message of the command does not hold `중요한 키`

#### Scenario: A key of another environment

- **WHEN** a person adds one key with `--environment staging`, and one without `--environment`
- **THEN** neither key has a `level` or a `confirmation`

#### Scenario: A key that is asked for

- **WHEN** a person adds one key with `--environment staging` and `--asked`, and one with `--asked` and no `--environment`
- **THEN** each of the two has `level: asked` and `confirmation: important`, and the last message of each command calls the key `중요한 키`

#### Scenario: A change that names the level

- **WHEN** a person changes a key that has `level: asked` with `--open`, and one that has no `level` with `--asked`
- **THEN** the first has `confirmation: usual` and no `level`, and the second has `level: asked` and `confirmation: important`

#### Scenario: A login that becomes a key of production

- **WHEN** a person runs `vault key add records --vault --scheme bearer --url https://api.example.com/ --environment production` on a vault that holds a login `records` and no key of that name, confirms, and types a value
- **THEN** the vault holds one entry `records`, with `kind: key`, the environment `production`, `level: asked` and no `confirmation`

#### Scenario: A login that becomes a key of another environment

- **WHEN** a person makes a key of one login with `vault key add records --vault --scheme bearer --url https://api.example.com/ --environment staging`, and of another with `vault key add works --vault --scheme bearer --url https://api.example.com/`, confirms, and types a value
- **THEN** neither key has a `level` or a `confirmation`

#### Scenario: A login that becomes a key of production with a type

- **WHEN** a person runs `vault key add records --vault --scheme bearer --url https://api.example.com/ --environment production --type usage-fees` on a vault that holds a login `records` and no key of that name, confirms, and types a value
- **THEN** the vault holds one entry `records`, with `kind: key`, the environment `production` and `type: usage-fees`, and without a `level` and a `confirmation`

#### Scenario: Flags that do not go together

- **WHEN** a person runs `vault key add records --vault --scheme bearer --url https://api.example.com/ --asked --open`, or with `--asked --maker`, or with `--open --maker`, or `vault login add work-mail --asked`, or `vault login add work-mail --open`, or `vault login add work-mail --maker`
- **THEN** the command ends with 1 and asks for no password, its message names the flags that do not go together or says that a level belongs to a key and names `vault key add --vault`, and the vault file is as it was

#### Scenario: A maker

- **WHEN** a person adds one key with `--maker`, and one with `--environment production` and `--maker`
- **THEN** each of the two has `level: maker`, and the last message of each command says that the vault makes other keys with it and gives it to no command

#### Scenario: A maker that gets another value

- **WHEN** a person gives a maker another value with its name and with none of `--asked`, `--open` and `--maker`
- **THEN** it has `level: maker`, and the last message of the command says that the vault makes other keys with it and gives it to no command

#### Scenario: An asked key that gets another value

- **WHEN** a person gives a key with the environment `staging` and `level: asked` another value with none of `--asked`, `--open` and `--maker`
- **THEN** it has `level: asked`, and the last message of the command calls the key `중요한 키`

#### Scenario: A key of production with a type and without a word on its level

- **WHEN** a person adds one key with `--environment production --type service-management`, and one with `--environment production --type team-internal`
- **THEN** neither key has a `level` or a `confirmation`, the last message of the first command calls the key `중요한 키`, and that of the second does not

#### Scenario: A type beside a word on the level

- **WHEN** a person adds one key with `--type team-internal --asked`, and one with `--type service-management --open`
- **THEN** the first has `type: team-internal`, `level: asked` and `confirmation: important`, the second has `type: service-management`, `confirmation: usual` and no `level`, and the last message of the first command alone calls the key `중요한 키`

#### Scenario: A key with a choice and a type that becomes a maker

- **WHEN** a person changes a key that has `level: asked`, `confirmation: important` and `type: usage-fees` with `--maker`
- **THEN** it has `level: maker`, no `confirmation` and no `type`

### Requirement: A change of a key keeps what the command gives no word on

When `vault key add --vault` changes a key and is given neither `--type` nor `--maker`, the key has the `type` that it had, or none when it had none. When it is given none of `--asked`, `--open` and `--maker`, the key has the `level` and the `confirmation` that it had, or none when it had none, also when its environment is `production` and also when the command has `--type`.

#### Scenario: A change without a word on the level

- **WHEN** a person changes a key of the environment `production` that has no `level`, and one of the environment `staging` that has `level: asked`, each with its name and environment and with neither `--asked` nor `--open`
- **THEN** the first has no `level`, the second has `level: asked`, and the last message of the second command alone calls the key `중요한 키`

#### Scenario: A change without a word on the type and the level

- **WHEN** a person changes a key that has `type: service-management` and `confirmation: usual`, and one that has `confirmation: usual` and no `type`, each with its name and with none of `--type`, `--asked`, `--open` and `--maker`
- **THEN** the first has `type: service-management`, the second has no `type`, and each has `confirmation: usual` and no `level`

#### Scenario: A change that gives the type alone

- **WHEN** a person changes, each with `--type team-internal` and none of `--asked`, `--open` and `--maker`, a key of `production` that has `type: usage-fees` and `level: asked`, and one of `production` that has `confirmation: usual`
- **THEN** each has `type: team-internal`, the first has `level: asked` and no `confirmation`, and the second has `confirmation: usual` and no `level`

#### Scenario: A change that gives the level alone

- **WHEN** a person changes a key that has `type: service-management` with `--open`
- **THEN** it has `type: service-management`, `confirmation: usual` and no `level`

### Requirement: `vault key add --vault` says how a change of what is asked for counts at once

When a change of a key with `vault key add --vault` makes an asked key of one that was none, or none of one that was, or makes a key a maker or a maker a key, the last message of the command says that this counts from the next opening of the keys, and that `vault key lock` makes it count at once.

#### Scenario: A change of the level

- **WHEN** a person changes a key that has `level: asked` with `--open`, and one that has no `level` with `--asked`
- **THEN** the last message of each command says so and names `vault key lock`

#### Scenario: A change that keeps the level

- **WHEN** a person changes a key that has `level: asked` with `--asked`, and one that has no `level` with neither `--asked` nor `--open`
- **THEN** no message of the two commands names `vault key lock`

#### Scenario: A maker that becomes a key, and a key that becomes a maker

- **WHEN** a person changes a maker with `--open`, and a key that has no `level` with `--maker`
- **THEN** the last message of each command says so and names `vault key lock`

#### Scenario: A type that changes whether the key is asked for

- **WHEN** a person changes a key without an environment, a `level` and a `type` with `--type service-management`, and one with `type: service-management` and without the other two with `--type none`
- **THEN** the last message of each command says so and names `vault key lock`

#### Scenario: A type that leaves whether the key is asked for

- **WHEN** a person changes, each with `--type service-management`, a key that has `level: asked`, one that has `confirmation: usual`, and one of the environment `staging` without a `level`
- **THEN** no message of the three commands names `vault key lock`

### Requirement: Whether a key is asked for counts as it was read at the opening of the keys

The process that holds the keys takes the `level`, the `type` and the `confirmation` of each key from the vault file when it opens the keys, and at no other time. A key of which one of the three is changed after that is an asked key, or none, as it was at the opening, for each run and each standing address, until the keys are opened again.

#### Scenario: A key that becomes an asked key while the keys are open

- **WHEN** the keys were opened by a presence, the key `first` without a level is given `level: asked` in the vault, a run of `first` is started, `vault key lock` is run, the person gives their presence for a run of `second`, a key that is not asked, and another run of `first` is started
- **THEN** the first run of `first` starts its command without a presence, and the second asks for the presence of a person for `first`

#### Scenario: A key that is no longer an asked key while the keys are open

- **WHEN** the keys are open, the level of an asked key without an approval is taken away in the vault, a run of the key is started and the person cancels the prompt, `vault key lock` is run, the person gives their presence for a run of another key, and a second run of the key is started
- **THEN** the first run of the key ends with 1, and the second starts its command without a presence

#### Scenario: A standing address

- **WHEN** the keys are open, `first` is given `level: asked` in the vault, `vault key stand first` is started, and a program sends a request
- **THEN** no presence is asked, and the request is sent on

#### Scenario: A key that gets an important type while the keys are open

- **WHEN** the keys were opened by a presence, the key `first` without an environment, a level and a type is given `type: service-management` in the vault, a run of `first` is started, `vault key lock` is run, the person gives their presence for a run of `second`, a key that is not asked, and another run of `first` is started
- **THEN** the first run of `first` starts its command without a presence, and the second asks for the presence of a person for `first`

#### Scenario: A key that gets a choice of its own while the keys are open

- **WHEN** the keys are open, an asked key without an approval is given `confirmation: usual` in the vault, a run of the key is started and the person cancels the prompt, `vault key lock` is run, the person gives their presence for a run of another key, and a second run of the key is started
- **THEN** the first run of the key ends with 1, and the second starts its command without a presence

### Requirement: The edit screen of a key shows no control for its environment

The edit screen that the extension shows for a key has no field, no list and no button for the `environment` of the key.

#### Scenario: The edit screen of a key with both

- **WHEN** a person opens the edit screen of a key with the environment `production` and `level: asked`, and that of a key with neither, on a device that shares the entries of no company, where no issuer serves the two keys, no use of them was recorded and neither holds an earlier value or a passkey
- **THEN** each of the two screens shows the fields `이름`, `사이트 주소`, `아이디`, `비밀번호`, `비밀번호 확인` and `메모`, the lists `종류` and `쓸 때 확인`, the buttons `삭제`, `다른 기기로 보내기`, `취소` and `저장`, and no other control, and no control of the first has `production` or `asked` as its value

## ADDED Requirements

### Requirement: A key is an asked key by its own choice, its level or its type

Whether a key that is no maker is an asked key SHALL be said by the first of these that holds:

1. its `confirmation` is `important`: it is an asked key;
2. its `confirmation` is `usual`: it is not;
3. its `level` is `asked`: it is an asked key;
4. its `type` is important, and its `environment` is `production` or it has none: it is an asked key.

A key for which none of the four holds SHALL not be an asked key. A `confirmation` that is neither of the two words SHALL count as none.

#### Scenario: `important` on a key that is else not asked

- **WHEN** the keys are open, and a run is started of a key with `confirmation: important`, `type: team-internal`, the environment `staging` and no `level`
- **THEN** presence is asked for that key before the command is started

#### Scenario: `usual` beside the level `asked`

- **WHEN** the keys are open, and a run is started of a key with `confirmation: usual` and `level: asked`
- **THEN** the command is started, and no presence is asked

#### Scenario: `usual` beside an important type

- **WHEN** the keys are open, and a run is started of a key of `production` with `confirmation: usual` and `type: service-management`
- **THEN** the command is started, and no presence is asked

#### Scenario: The level `asked` beside a type that is not important

- **WHEN** the keys are open, and a run is started of a key with `level: asked`, `type: team-internal` and no `confirmation`
- **THEN** presence is asked for that key before the command is started

#### Scenario: An important type of `production` and without an environment

- **WHEN** the keys are open, and a run is started of a key of `production` with `type: service-management`, and one of a key with that type and no environment, neither with a `level` or a `confirmation`
- **THEN** presence is asked for each of the two before its command is started

#### Scenario: An important type of another environment

- **WHEN** the keys are open, and a run is started of a key of `staging` with `type: service-management` and neither a `level` nor a `confirmation`
- **THEN** the command is started, and no presence is asked

#### Scenario: A key without a type and a choice

- **WHEN** the keys are open, and runs are started of a key of `staging` with `level: asked` and of a key of `production` without a `level`, neither with a `type` or a `confirmation`
- **THEN** presence is asked for the first before its command is started, and none for the second

#### Scenario: A choice of another form

- **WHEN** the keys are open, and runs are started of a key with `confirmation: high` and `level: asked`, and of a key with `confirmation: high` alone
- **THEN** presence is asked for the first before its command is started, and none for the second

#### Scenario: A maker with a type and a choice

- **WHEN** the process that holds the keys reads a vault whose entry `records-maker` is of the form of a key and has `level: maker`, `type: team-internal` and `confirmation: usual`, and a run names `records-maker`
- **THEN** the run ends with 1 as for a name that no key has

### Requirement: The type of a key is one of six, of which four are important

The `type` of a key SHALL be one of these words.

| Word | Name | Important |
| --- | --- | --- |
| `service-management` | `서비스 관리` | yes |
| `sending-and-malls` | `발송과 쇼핑몰` | yes |
| `customer-data` | `고객 데이터` | yes |
| `server-secrets` | `서버 비밀값` | yes |
| `usage-fees` | `사용료` | no |
| `team-internal` | `팀 내부` | no |

A `type` that is none of the six words SHALL count as none, and is not important.

#### Scenario: The four important types

- **WHEN** the keys are open, and a run is started of each of four keys without an environment, a `level` and a `confirmation`, one with each of the types `service-management`, `sending-and-malls`, `customer-data` and `server-secrets`
- **THEN** presence is asked for each key before its command is started

#### Scenario: The two types that are not important

- **WHEN** the keys are open, and a run is started of each of two keys without an environment, a `level` and a `confirmation`, one with the type `usage-fees` and one with `team-internal`
- **THEN** each command is started, and no presence is asked

#### Scenario: A type of another form

- **WHEN** the keys are open, and a run is started of each of four keys without an environment, a `level` and a `confirmation`, one with the type `Service-Management`, one with `none`, one with an empty one and one with the number 7
- **THEN** each command is started, and no presence is asked

### Requirement: The process and the extension decide by one file of cases whether a key is asked for

The file `test-vectors/asked-keys.json` SHALL hold cases. A case SHALL give what an entry that is otherwise of the form of a key holds as `environment`, `level`, `type` and `confirmation`, and say whether the entry is an asked key, a key that is not asked, or no key to a run and an approval. What it says SHALL be what the requirements "A key is an entry of the vault with a kind, an address and a scheme" and "A key is an asked key by its own choice, its level or its type" give for that entry. The tests of the code that the process that holds the keys decides with and those of the extension SHALL each read every case from that file, and fail when their side decides one otherwise than it says.

#### Scenario: What the cases cover

- **WHEN** the file is read
- **THEN** it holds a case for each of the six types without an environment, which says of the four important ones that the entry is an asked key and of the two others that it is a key that is not asked, for an important type of `production`, an asked key, and of another environment, a key that is not asked, for each of the two words of `confirmation` against a `level` and against a type that say the other, for the `level` `asked` beside a type that is not important, an asked key, for an entry with none of the four, a key that is not asked, for a `type` and a `confirmation` that are no word of theirs and that are no text, and for the `level` `maker`, a `level` that is no word of its own and an `environment` that is not of its form, such as `Production`, each of which is no key

#### Scenario: One side that decides otherwise

- **WHEN** the word that is read first is changed from `confirmation` to `level`, or one type is made important that is not, or an entry with the `level` `maker` is taken as a key, each in the process, and in a second run in the extension
- **THEN** a test of that side fails each time

#### Scenario: A case that no side decides so

- **WHEN** a case is added to the file that says of an entry with `type: usage-fees` and none of the other three that it is an asked key, and the tests of the two sides are run with no test changed
- **THEN** a test of the process and one of the extension fail

### Requirement: `vault key add --vault` gives a key its type

`vault key add <name> --vault --scheme <scheme> --url <address> --type <word>` SHALL write the word as the `type` of the key when it is one of the six types. The command SHALL refuse a word that is neither one of the six nor `none` before it asks for the master password, name the six words with their names and `none` with `없음`, write nothing and end with 1. A key that a command without `--type` adds, or that a login becomes by one, SHALL have no `type`.

#### Scenario: Each of the six words

- **WHEN** a person adds six keys, one with each of the six words after `--type`
- **THEN** each key has its word as its `type`

#### Scenario: A word that is no type

- **WHEN** a person runs `vault key add records --vault --scheme bearer --url https://api.example.com/` with `--type other`, with `--type Usage-Fees`, with `--type 사용료` and with `--type ''`
- **THEN** each command ends with 1 and asks for no password, its message names the six words, each with its name, and `none` with `없음`, and the vault file is as it was

#### Scenario: A key without a word on its type

- **WHEN** a person adds a key without `--type`, and makes a key of a login without it
- **THEN** neither key has a `type`

#### Scenario: A login that becomes a key with a type

- **WHEN** a person runs `vault key add records --vault --scheme bearer --url https://api.example.com/ --type usage-fees` on a vault that holds a login `records` and no key of that name, confirms, and types a value
- **THEN** the vault holds one entry `records`, with `kind: key` and `type: usage-fees`

### Requirement: `vault key add --vault --type none` takes the type of a key away

`vault key add --vault` with `--type none` SHALL leave the key without a `type`, and SHALL write `none` into no entry. It gives the key no type: what it writes as the `level` and the `confirmation` SHALL be what the same command writes without `--type`.

#### Scenario: The type is taken away

- **WHEN** a person changes, each with `--type none` and none of `--asked`, `--open` and `--maker`, a key that has `type: usage-fees`, `level: asked` and `confirmation: important`, and one that has no `type`, no `level` and no `confirmation`
- **THEN** neither key has a `type`, the first has `level: asked` and `confirmation: important`, and the second has neither

#### Scenario: `none` at a key that is added

- **WHEN** a person adds one key with `--environment production --type none`, and one with `--environment staging --type none`
- **THEN** neither key has a `type` or a `confirmation`, the first has `level: asked`, and the second has no `level`

### Requirement: `vault key add --vault` refuses a type for a maker

`vault key add --vault` SHALL refuse `--type`, whatever word follows it, together with `--maker`, before it asks for the master password. It SHALL refuse `--type` for a name and an environment whose key is a maker, also beside `--asked` or `--open`, after the master password that opens the vault and before it asks for a confirmation or a value. It SHALL write nothing then and end with 1, and its message SHALL say that a maker has no type.

#### Scenario: Both options on one command line

- **WHEN** a person runs `vault key add records --vault --scheme bearer --url https://api.example.com/ --maker` with `--type service-management` and with `--type none`
- **THEN** each command ends with 1 and asks for no password, its message names `--type` and `--maker` and says that a maker has no type, and the vault file is as it was

#### Scenario: A key that is a maker

- **WHEN** a person changes the maker `records-maker` with `--type service-management`, with `--type none`, with `--type service-management --open` and with `--type service-management --asked`, and types the master password
- **THEN** each command ends with 1 and asks for neither a confirmation nor a value, its message says that `records-maker` is a maker and has no type, and the vault file is as it was

### Requirement: The commands call an asked key `중요한 키`

Each message and each help of a command that names the asked keys SHALL call them `중요한 키`. None SHALL hold `쓸 때마다`.

#### Scenario: The help

- **WHEN** `vault help` and `vault key --help` are run
- **THEN** each names `중요한 키` at `--asked`, at `key run` and at `key stand`, and `보통 키` at `--open`, and neither holds `쓸 때마다`

#### Scenario: The state after a code

- **WHEN** a code opened keys with an asked key among them, and a person runs `vault key state` before the end of `askedMinutes` and after it
- **THEN** the second line of each output calls the asked keys `중요한 키`, and neither output holds `쓸 때마다`

#### Scenario: The refusal of a standing address

- **WHEN** a person runs `vault key stand records` for the asked key `records`
- **THEN** the message calls `records` `중요한 키` and does not hold `쓸 때마다`

#### Scenario: The last message of an add and the mark of the list

- **WHEN** a person adds the key `records` with `vault key add --vault` and `--asked`, and runs `vault key list --vault`
- **THEN** the last message of the first command calls the key `중요한 키`, the line of `records` holds `[중요한 키]`, and neither output holds `쓸 때마다`

### Requirement: The edit screen of a key shows its type

The edit screen of a key that is no maker SHALL show, between `아이디` and the fields for a new value, a list with the label `종류`. It SHALL hold `없음` and then the names of the six types in the order `서비스 관리`, `발송과 쇼핑몰`, `고객 데이터`, `서버 비밀값`, `사용료` and `팀 내부`. It SHALL stand at the name of the `type` of the key, and at `없음` for a key without a `type` or with one that is none of the six words.

#### Scenario: What the list holds

- **WHEN** a person opens the edit screen of a key
- **THEN** the list `종류` stands between `아이디` and the fields for a new value, and holds `없음` and the six names in that order

#### Scenario: Where the list stands

- **WHEN** a person opens, one after another, the edit screens of six keys with the types `service-management`, `sending-and-malls`, `customer-data`, `server-secrets`, `usage-fees` and `team-internal`, of a key without a `type` and of a key with `type: other`
- **THEN** the list stands at `서비스 관리`, `발송과 쇼핑몰`, `고객 데이터`, `서버 비밀값`, `사용료` and `팀 내부` in this order, and then twice at `없음`

### Requirement: The edit screen of a key writes the type that a person chose

When a person saves the edit screen of a key with another choice of `종류` than the one at which it stood, the extension SHALL write the word of the chosen type as `type`, and take `type` out for `없음`. It SHALL leave the `level` and the `confirmation` of the key as they were, unless the person changed the other list in the same save, which is then written as its own requirement says.

#### Scenario: Each of the six names

- **WHEN** a person saves the edit screens of six keys without a `type`, with `서비스 관리`, `발송과 쇼핑몰`, `고객 데이터`, `서버 비밀값`, `사용료` and `팀 내부` in this order
- **THEN** the saved entries have the types `service-management`, `sending-and-malls`, `customer-data`, `server-secrets`, `usage-fees` and `team-internal` in this order

#### Scenario: A type is chosen

- **WHEN** a person saves the edit screen of a key of `production` with `level: asked` and without a `type`, with `팀 내부`
- **THEN** the saved entry has `type: team-internal`, `level: asked` and no `confirmation`

#### Scenario: A type is chosen for a key with a choice of its own

- **WHEN** a person saves the edit screen of a key with `type: usage-fees`, `confirmation: usual` and no `level`, with `고객 데이터` and `쓸 때 확인` as it stood
- **THEN** the saved entry has `type: customer-data`, `confirmation: usual` and no `level`

#### Scenario: The type is taken out

- **WHEN** a person saves the edit screen of a key with `type: usage-fees`, with `없음`
- **THEN** the saved entry has no `type`

### Requirement: The edit screen of a key shows how its use is confirmed

The edit screen of a key that is no maker SHALL show, directly below `종류`, a list with the label `쓸 때 확인` that holds `종류대로`, `중요한 키` and `보통 키` in this order, the first with the addition of the requirement "The choice `종류대로` says what the type gives the key". It SHALL stand at `중요한 키` for the `confirmation` `important` and at `보통 키` for `usual`. For a key with neither it SHALL stand at `중요한 키` when the `level` is `asked`, and at `종류대로` otherwise.

#### Scenario: What the list holds

- **WHEN** a person opens the edit screen of a key without a `type`
- **THEN** the list `쓸 때 확인` stands directly below `종류` and holds `종류대로 (보통 키)`, `중요한 키` and `보통 키` in this order

#### Scenario: A key with a choice of its own

- **WHEN** a person opens the edit screen of a key with `confirmation: important` and no `level`, and that of a key with `confirmation: usual` and `level: asked`
- **THEN** the list stands at `중요한 키` for the first and at `보통 키` for the second

#### Scenario: A key with the level `asked` alone

- **WHEN** a person opens the edit screen of a key with `level: asked` and no `confirmation`
- **THEN** the list stands at `중요한 키`

#### Scenario: A key with neither

- **WHEN** a person opens the edit screens of a key with `type: service-management` and of a key without a type, neither with an environment, a `level` or a `confirmation`
- **THEN** the list stands at `종류대로 (중요한 키)` for the first and at `종류대로 (보통 키)` for the second

#### Scenario: A choice of another form

- **WHEN** a person opens the edit screens of a key with `confirmation: high` and `level: asked`, and of a key with `confirmation: high` alone
- **THEN** the list stands at `중요한 키` for the first and at `종류대로 (보통 키)` for the second

### Requirement: The choice `종류대로` says what the type gives the key

The first choice of the list `쓸 때 확인` SHALL read `종류대로 (중요한 키)` when the type at which the list `종류` stands on the screen is important and the key has the environment `production` or none, and `종류대로 (보통 키)` otherwise, at `없음` too. The `level` and the `confirmation` of the key SHALL not count for it. When the person changes `종류`, the words SHALL follow at once, before a save, and the list `쓸 때 확인` SHALL stay at the choice at which it stood.

#### Scenario: An important type of `production` and of no environment

- **WHEN** a person opens the edit screens of a key of `production` and of a key without an environment, each with `type: customer-data`
- **THEN** the first choice reads `종류대로 (중요한 키)` each time

#### Scenario: An important type of another environment

- **WHEN** a person opens the edit screen of a key of `staging` with `type: customer-data`
- **THEN** the first choice reads `종류대로 (보통 키)`

#### Scenario: A type that is not important

- **WHEN** a person opens the edit screen of a key of `production` with `type: usage-fees`
- **THEN** the first choice reads `종류대로 (보통 키)`

#### Scenario: No type

- **WHEN** a person opens the edit screen of a key of `production` with `level: asked` and without a `type`
- **THEN** the first choice reads `종류대로 (보통 키)`, and the list stands at `중요한 키`

#### Scenario: Another type on the open screen

- **WHEN** a person opens the edit screen of a key without an environment, a `type`, a `level` and a `confirmation`, picks `서비스 관리` in `종류`, then `사용료`, and presses `취소`
- **THEN** the list `쓸 때 확인` stands at `종류대로 (보통 키)`, after the first pick at `종류대로 (중요한 키)` and after the second at `종류대로 (보통 키)`, and the entry is as it was

### Requirement: The edit screen of a key writes how a person wants its use confirmed

When a person saves the edit screen of a key with another choice of `쓸 때 확인` than the one at which it stood, the extension SHALL write what the choice says, and leave the `type` of the key as it was, unless the person changed the other list in the same save, which is then written as its own requirement says:

| Choice | `confirmation` | `level` |
| --- | --- | --- |
| `종류대로`, with either addition | none | none |
| `중요한 키` | `important` | `asked` |
| `보통 키` | `usual` | none |

#### Scenario: `중요한 키` is chosen

- **WHEN** a person saves the edit screen of a key with `type: usage-fees` and neither a `level` nor a `confirmation`, with `중요한 키`
- **THEN** the saved entry has `confirmation: important`, `level: asked` and `type: usage-fees`

#### Scenario: `보통 키` is chosen

- **WHEN** a person saves the edit screen of a key with `type: service-management`, `level: asked` and no `confirmation`, with `보통 키`
- **THEN** the saved entry has `confirmation: usual`, `type: service-management` and no `level`

#### Scenario: `종류대로` is chosen

- **WHEN** a person saves the edit screen of a key with `type: usage-fees`, `confirmation: important` and `level: asked` with `종류대로 (보통 키)`, and that of a key with `type: customer-data` and `level: asked` and without an environment and a `confirmation` with `종류대로 (중요한 키)`
- **THEN** neither saved entry has a `confirmation` or a `level`, the first has `type: usage-fees`, and the second has `type: customer-data`

#### Scenario: One save writes both lists

- **WHEN** a person saves the edit screen of a key without a `type`, a `confirmation` and a `level`, with `고객 데이터` and `보통 키`
- **THEN** the saved entry has `type: customer-data`, `confirmation: usual` and no `level`

### Requirement: The edit screen of a maker and of a login shows neither `종류` nor `쓸 때 확인`

The screen that adds an entry, the edit screen of a login and that of a maker SHALL show neither the list `종류` nor the list `쓸 때 확인`. A save of one of them SHALL write no `type` and no `confirmation`, and SHALL leave those that the entry of a maker holds.

#### Scenario: The screens without the lists

- **WHEN** a person opens the screen for a new entry, the edit screen of a login and that of a maker, after the edit screen of a key with `type: customer-data` and `confirmation: usual`
- **THEN** none of the three shows `종류` or `쓸 때 확인`

#### Scenario: A maker is saved

- **WHEN** a person saves the edit screens of a maker without a `type` and a `confirmation`, and of a maker with `type: service-management` and `confirmation: usual`, each with another note
- **THEN** each saved entry has `level: maker`, the first has no `type` and no `confirmation`, and the second has `type: service-management` and `confirmation: usual`

#### Scenario: A new entry is saved after a key

- **WHEN** a person opens the edit screen of a key with `type: customer-data` and `confirmation: usual`, presses `취소`, and saves the screen that adds an entry with a name and a password
- **THEN** the new entry has no `type` and no `confirmation`

#### Scenario: A login is saved after a key

- **WHEN** a person opens the edit screen of a key with `type: customer-data` and `confirmation: usual`, presses `취소`, and saves the edit screen of a login with another note
- **THEN** the saved login has no `type`, no `confirmation` and no `level`
