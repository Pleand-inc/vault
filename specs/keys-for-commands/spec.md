# keys-for-commands

## Purpose

States what a key of the vault holds, how a person puts one in, what the extension does with one, how a person enrolls a Mac, when the presence of a person is asked and for how long the keys stay open, what a command that `vault key run` starts receives, which requests are sent on and how the value of a key is attached to them, and what is refused.

A run asks at the Mac when it needs a presence for its keys, or a code. Every run does so on a Mac that is not connected, which the spec `connection-of-the-commands` describes. On a connected Mac a run asks another device in that place, and at the Mac only where the spec `runs-that-ask-another-device` says so. That spec also says how the process holds the keys that a device gave. The Mac of each scenario is not connected unless the scenario says so.

On a connected Mac the settings that a person and their companies chose take the place of the window, of `keyMinutes` and `askedMinutes`, and of the table that says which types are important. The spec `settings-on-a-mac` says for how long a presence and a code open each key there, when a run and a standing address ask again, and what `vault key state` says of it. What this spec says of these four holds for every other computer, and for a connected Mac where that spec says nothing else.

The process that holds the keys is one that `vault` started from its own file: `vault part agent` for a run, or `vault part hold <vault file>`, which a right code starts. In the scenarios `vault part hold` is given the path of the vault file in use, unless the scenario says another word.

The helper is the program that makes and uses the keys that no program can copy, and that has macOS ask for the presence of a person. On macOS it is a part of `vault`. On Linux it is `vault-key-presence` beside `vault`, which hands its act to the helper of Windows that the spec `key-program-under-wsl` describes. Where a scenario has the helper end or answer in a way that the scenario gives, a program of the test stands in its place, as the spec `checks-of-the-extension` says.

The keys are open while the window of a presence or of a code goes on, and on a connected Mac while a key that is no asked key and that a presence or a code opened is. A key that another device gave is an open key too, for its own minutes, and does not make the keys open.

The process may also hold logins that another device gave. The spec `logins-that-ask-another-device` says how, and what a run, `vault key stand` and `vault part hold` do with a process that holds one.

## Requirements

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

### Requirement: `vault key add --vault` writes a key of the scheme that it is given

`vault key add <name> --vault --scheme <scheme> --url <address>` writes an entry with `kind: key`, the name as its title, the address and the scheme. It asks for the value at the prompt of the terminal and shows no character of it, and with the scheme `sigv4` it asks for the access key id before the value. The access key id is the username of the entry, and an entry with another scheme has no username. When a key has the name and the environment that the command gives, or has the name and no environment for a command that gives none, it changes that key after the person confirmed, as it does for a login, and the question names the environment of the key. When there is no such key and a login has the name, it changes the login after the person confirmed, and the login becomes a key, but a login with a passkey, which it refuses as the spec `passkeys-of-services` says. In every other case it adds an entry, and leaves a key of that name with another environment as it is. It refuses a scheme that is not one of the four, an address that is not `https` with a host, an empty access key id and an empty value, and writes nothing then. Without a name it asks for nothing and ends with 1, and its message names `vault key add <이름> --vault --scheme <방식> --url <주소>`.

#### Scenario: A key with a scheme that attaches a header

- **WHEN** a person runs `vault key add measuring-1 --vault --scheme x-api-key --url https://api.anthropic.com/v1/`, or `vault key add works --vault --scheme apikey-and-bearer --url https://example.supabase.co/rest/v1/`, or `vault key add subscription-1 --vault --scheme bearer --url https://api.anthropic.com/`, in a terminal and types the master password and a value
- **THEN** the vault holds an entry with `kind: key`, that name as its title, that address, that scheme, the value as its password and no username, and the terminal showed no character of the value

#### Scenario: A key that signs

- **WHEN** a person runs `vault key add records --vault --scheme sigv4 --url https://example.r2.cloudflarestorage.com/records/` and types the master password, an access key id and a value
- **THEN** the vault holds an entry with `kind: key`, the scheme `sigv4`, the access key id as its username and the value as its password

#### Scenario: A name that an entry has

- **WHEN** a person runs `vault key add measuring-1 --vault --scheme x-api-key --url https://api.anthropic.com/v1/` on a vault that holds a login `measuring-1` with an email, confirms, and types a value
- **THEN** the vault holds one entry `measuring-1`, with `kind: key`, that address, that scheme, the new value and no username

#### Scenario: A person who does not confirm

- **WHEN** a person runs `vault key add measuring-1 --vault --scheme x-api-key --url https://api.anthropic.com/v1/` on a vault that holds a login `measuring-1`, and does not confirm
- **THEN** the command asks for no value and does not end with 0, and the vault file is as it was

#### Scenario: A key that signs without an access key id

- **WHEN** a person runs `vault key add records --vault --scheme sigv4 --url https://example.r2.cloudflarestorage.com/records/` and types nothing for the access key id
- **THEN** the command ends with 1, its message says that the access key id is needed, and the vault file is as it was

#### Scenario: A key without a value

- **WHEN** a person runs `vault key add measuring-1 --vault --scheme x-api-key --url https://api.anthropic.com/v1/` and types nothing for the value each of the three times it is asked
- **THEN** the command ends with 1, and the vault file is as it was

#### Scenario: A scheme that is not one of the four

- **WHEN** a person runs `vault key add measuring-1 --vault --scheme basic --url https://api.anthropic.com/v1/`
- **THEN** the command ends with 1, its message names the four schemes, and the vault file is as it was

#### Scenario: An address that is not https with a host

- **WHEN** a person runs `vault key add measuring-1 --vault --scheme x-api-key` with `--url http://api.anthropic.com/v1/`, with `--url https:///v1/`, or without an address
- **THEN** the command ends with 1, its message says that the address of a key starts with `https://` and names a host, and the vault file is as it was

#### Scenario: A key with the name and the environment

- **WHEN** a person runs `vault key add records --vault --scheme bearer --url https://api.example.com/v2/ --environment staging` on a vault that holds the key `records` for `production`, listed first, for `staging` and without an environment, confirms, and types a value
- **THEN** the question held `records` and `staging`, the key of `staging` has the new address and the new value, the other two are as they were, and the vault holds no further entry

#### Scenario: A key with the name and no environment

- **WHEN** a person runs `vault key add records --vault --scheme bearer --url https://api.example.com/v2/` on a vault that holds the key `records` for `production`, listed first, and without an environment, confirms, and types a value
- **THEN** the key without an environment has the new address and the new value, the key of `production` is as it was, and the vault holds no further entry

#### Scenario: A change of a key that is not confirmed

- **WHEN** a person runs `vault key add records --vault --scheme bearer --url https://api.example.com/v2/ --environment staging` on a vault that holds the key `records` for `staging`, and does not confirm
- **THEN** the command asks for no value and does not end with 0, and the vault file is as it was

#### Scenario: A key beside one of another environment

- **WHEN** a person runs `vault key add records --vault --scheme bearer --url https://api.example.com/ --environment staging` on a vault that holds the key `records` for `production` alone, and types a value
- **THEN** the command asks to confirm no change, the vault holds a further key `records` with the environment `staging`, and the key of `production` is as it was

#### Scenario: A key without a name

- **WHEN** a person runs `vault key add --vault --scheme bearer --url https://api.example.com/`
- **THEN** the command ends with 1 and asks for no password, its message names `vault key add <이름> --vault --scheme <방식> --url <주소>`, and the vault file is as it was

### Requirement: `vault login add` does not change a key

`vault login add <name>`, for a name that a key has, in either case, changes nothing: its prompts would take an email and a password in the place of the access key id and the value of the key. It ends after the master password and before the question for an email. Its message names `vault key add <name> --vault --scheme <scheme>` with the scheme of that key, and `--environment` with its environment when it has one, for each key of that name.

#### Scenario: The name of a key without a scheme

- **WHEN** a person runs `vault login add measuring-1 --url api.anthropic.com` on a vault that holds a key `measuring-1` with the scheme `x-api-key`, and on one that holds it with the scheme `sigv4`
- **THEN** the command asks for the master password, shows no question for an email and ends with 1, its message names `vault key add measuring-1 --vault --scheme x-api-key` for the first and `vault key add measuring-1 --vault --scheme sigv4` for the second, and the vault file is as it was

#### Scenario: The name of two keys

- **WHEN** a person runs `vault login add records` on a vault that holds the key `records` for `production` with the scheme `bearer` and for `staging` with the scheme `x-api-key`
- **THEN** the command ends with 1, its message names `vault key add records --vault --scheme bearer --environment production` and `vault key add records --vault --scheme x-api-key --environment staging`, and the vault file is as it was

#### Scenario: The name of a key in another case

- **WHEN** a person runs `vault login add RECORDS` on a vault that holds the key `records` with the scheme `bearer` and no login of that name
- **THEN** the command shows no question for an email and ends with 1, its message names `vault key add records --vault --scheme bearer`, and the vault file is as it was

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

### Requirement: The extension gives no value of a key

No screen of the extension has a control that shows the value of a key or that copies it. The edit screen of a key changes neither its address nor its username: the address is saved as it was written, with its path, and the username, which is the access key id of a key that signs, is shown and not changed. The value of a key leaves the extension only inside the ciphertexts of an entry that is matched or sent to another device, inside the answer of `승인` to an approval, and inside the copy of a key that a person allowed to a Mac. The last two are sealed for an asking device whose seal holds and for no other.

#### Scenario: The answer to an approval

- **WHEN** a person presses `승인` at an approval of a key, and each request and each message to the host that the extension sends for it is read
- **THEN** the value of the key is in none of them in clear, in base64 or in base64url, and the answer opens with the private key of that asking device alone

#### Scenario: An asking device whose seal does not hold

- **WHEN** an approval of a key that the vault holds waits, whose asking device has a seal of another key, and a person opens the popup and presses what it offers there
- **THEN** no request and no message to the host of the extension holds an answer to that approval

#### Scenario: A key that is matched and sent to another device

- **WHEN** a key is matched with the account and sent to a paired device, and each request and each message to the host that the extension sends for the two is read
- **THEN** the value of the key is in none of them in clear, in base64 or in base64url

#### Scenario: The card of an approval

- **WHEN** a person opens the popup while an approval of a key that the vault holds waits, and presses `승인`
- **THEN** the card holds the value of the key neither before nor after the press, and no control that shows it or that copies it

#### Scenario: The screens of a key

- **WHEN** a person opens the list and the edit screen of an entry with `kind: key`
- **THEN** neither screen holds a control that shows the saved value or that copies it

#### Scenario: The access key id on the edit screen

- **WHEN** a person opens the edit screen of a key with the scheme `sigv4` and an access key id
- **THEN** the screen shows that access key id

#### Scenario: A key is saved from the edit screen

- **WHEN** a person saves the edit screen of a key with the scheme `sigv4`, the address `https://example.r2.cloudflarestorage.com/records/` and an access key id, after typing another username
- **THEN** the saved entry has that address with its path, and the access key id that it had

#### Scenario: The copy for a Mac

- **WHEN** a person allows a key to a Mac on the page of the account, and each request and each message to the host that the extension sends for it is read
- **THEN** the value of the key is in none of them in clear, in base64 or in base64url, and the copy opens with the private key of that asking device alone

#### Scenario: A Mac whose seal does not hold

- **WHEN** a person ticks a key in the step of a Mac, the server lists that Mac with another encryption key from then on, and the person presses `저장` and confirms
- **THEN** no request and no message to the host of the extension holds a copy of the key

### Requirement: The extension fills no form with a key

The extension offers no key to fill a form.

#### Scenario: A page on the host of a key

- **WHEN** a person opens a page with a login form on the host of the address of a key
- **THEN** the extension offers no entry for that form because of the key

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

### Requirement: `vault key enroll` wraps the key of the vault for the presence of a person

`vault key enroll` reads the master password, or for a vault without a master password its recovery key with the prompt `복구 키: `, from the controlling terminal alone. With the right one it wraps the key of the vault so that it is unwrapped only with the presence of a person, and writes the result into the presence file, readable by its owner alone, with the id of the vault. The presence file is beside the vault file, and its path is the path of the vault file with `.presence` after it.

#### Scenario: The right password

- **WHEN** a person runs `vault key enroll` in a terminal and types the master password of the vault
- **THEN** the command ends with 0, the presence file exists with the mode 0600 and holds the id of the vault, and a run after it opens the keys after presence was given and not before

#### Scenario: The recovery key of a vault without a master password

- **WHEN** a person runs `vault key enroll` in a terminal on a vault with a passkey and no master password, and types its recovery key in lower case with spaces in place of the hyphens
- **THEN** the terminal showed `복구 키: ` and no prompt for a master password, the command ends with 0, the presence file holds the id of the vault, and a run after it opens the keys after presence was given and not before

#### Scenario: A wrong password

- **WHEN** a person runs `vault key enroll` in a terminal and types a password that does not open the vault
- **THEN** the command ends with 1, and no presence file is written or changed

#### Scenario: A wrong recovery key

- **WHEN** a person types, for a vault without a master password, the recovery key of another vault, and the master password that the vault had before
- **THEN** each time the command ends with 1, and no presence file is written or changed

#### Scenario: No terminal

- **WHEN** `vault key enroll` is started without a controlling terminal, with a password on its standard input, and again on a vault without a master password with its recovery key on its standard input
- **THEN** the command ends with 2 and reads nothing from its standard input

#### Scenario: A password as an argument

- **WHEN** `vault key enroll` is run with a word after `enroll`
- **THEN** the command ends with 2, shows how it is used, and writes no presence file

#### Scenario: A Mac that was enrolled before

- **WHEN** a person runs `vault key enroll` where a presence file exists, and types the right password
- **THEN** the presence file holds a newly wrapped key, and a run opens the keys with it

### Requirement: The presence is asked by the helper of `vault` alone

`vault` makes and uses the key that asks for presence through its helper alone. On macOS the helper is the file of `vault` itself, started with `part presence` and the act, and `vault` starts no file `vault-key-presence`, wherever it stands. On Linux the helper is `vault-key-presence` in the folder that holds the file of `vault` itself, which is the folder of that file and not of a link to it, started with the act, and `vault` starts no program of that name from another folder. The prompt of macOS names `vault` as the program that asks. When the helper ends with 3 the prompt was cancelled, and with another status than 0 the keys are not opened. When it ends with another status than 0 at `vault key enroll`, the enrollment ends with 1 and leaves the presence file of an earlier enrollment as it was. A message that tells a person to run `vault key enroll` gives the path of the file of `vault` itself, as the command to run: `이 vault 의 경로는 <path> 입니다. 그 경로로 실행하세요.` A presence file that an earlier install wrote opens the keys as one that `vault` writes does.

#### Scenario: The key is made

- **WHEN** `vault key enroll` asks the helper for a new key
- **THEN** it starts the helper with `make`, and the key is the handle and the public key that the helper prints

#### Scenario: A program of that name earlier in the path

- **WHEN** a folder first in `PATH` holds another program named `vault-key-presence`, a run is started on an enrolled Mac, where one more is beside `vault`, and the person gives their presence, and in another case a run is started on Linux, where none is beside `vault`
- **THEN** on the Mac the command is started, on Linux the run ends with 1, and none of these programs was started

#### Scenario: A link to `vault` in another folder

- **WHEN** a run is started through a symbolic link to `vault`, in a folder that holds another program named `vault-key-presence`, once on an enrolled Mac, where the person gives their presence, and once on Linux, where no such program is beside the file of `vault`
- **THEN** on the Mac the command is started, on Linux the run ends with 1, and the other program was not started

#### Scenario: The helper on Linux

- **WHEN** on Linux without added keys `vault` is started through a link in the folder that is first on the `PATH`, that folder holds another program named `vault-key-presence`, one more stands beside the file of `vault`, and `vault key add records --scheme variable` is run with a value piped into it
- **THEN** the add ends with 0, the program beside the file of `vault` was started with `make-asking-keys` and then with `open`, and the other program was not started

#### Scenario: The program that the prompt names

- **WHEN** a run is started on an enrolled Mac, no process holds the keys open, and macOS shows its prompt
- **THEN** the prompt names `vault` and not `vault-key-presence` as the program that asks, and holds the reason of the run

#### Scenario: The program fails without a word

- **WHEN** the helper ends with 1 and writes nothing to its standard error
- **THEN** the message of the failure gives the status of the helper and says to install `vault` again

#### Scenario: The program ends with 3

- **WHEN** the helper ends with 3 when it is asked to use the key, and in another case when `vault key enroll` asks it to make one
- **THEN** in the first the keys are not opened, and the message of the run says that the keys were not opened, and in the second the enrollment ends with 1, says `등록하지 못했습니다. 인증을 받지 못했습니다.` and writes no presence file

#### Scenario: The program fails

- **WHEN** the helper ends with 1 when it is asked to use the key
- **THEN** the keys are not opened

#### Scenario: An enrollment that fails over an earlier one

- **WHEN** a presence file of an earlier enrollment is there, `vault key enroll` is run and the right master password is typed, the helper ends with 1 when it is asked for a new key, and a run of a key of the vault is started after it, for which the person gives their presence
- **THEN** the enrollment ends with 1, its message begins with `등록하지 못했습니다. `, the presence file has the bytes that it had, and the command of the run is started

#### Scenario: The path in a message that asks for an enrollment

- **WHEN** a run is started on a Mac through a symbolic link to `vault` in another folder, and no presence file holds the id of the vault in use
- **THEN** the message of the run names `vault key enroll` and holds the line `이 vault 의 경로는 <path> 입니다. 그 경로로 실행하세요.` with the path of the file of `vault`, and not that of the link

#### Scenario: A presence file of an earlier install

- **WHEN** the presence file is a JSON object with `vaultId`, `enclaveKey`, `publicKeyOfTheWrapping` and `wrapped`, as an earlier install wrote it, whose `enclaveKey` is a key that the `vault-key-presence` of that install made on this Mac and whose `iv` and `ct` hold the key of the vault sealed for the purpose `vault-key/presence/v1`, a run is started, and the person gives their presence
- **THEN** presence was asked once, the command is started, and the presence file has the bytes that it had

### Requirement: A run asks for the presence of a person when the keys are not open

When a run that asks at the Mac is started, one of its names is no added key of the Mac in the sense of the spec `keys-that-a-program-adds`, and no process holds the keys open, macOS is made to ask for the presence of a person, with a reason that names the first key of the run that is no added key, and the environment when the run asked for one. The command of the run starts only after the presence was given, and a run waits for it as long as macOS shows its prompt. A run without a presence file for the vault in use, a run that the person refuses, and a run whose presence file no longer opens the vault end without starting the command. A process that holds keys which another device gave, and none that a presence or a code opened, opens the keys for such a run as a process that was just started does, also when a code had opened the keys before, and keeps the keys that it holds.

#### Scenario: The keys are not open and the person is present

- **WHEN** `vault key run measuring-1 ADDRESS TOKEN -- <command>` is started, no process holds the keys open, and the person gives their presence
- **THEN** presence was asked once with a reason that holds `measuring-1`, and the command is started

#### Scenario: A prompt that waits

- **WHEN** a run is started, no process holds the keys open, and the person gives their presence 5 minutes after the prompt appeared
- **THEN** the run was going on until then, presence was asked once, and the command is started after it

#### Scenario: The person refuses

- **WHEN** a run is started, no process holds the keys open, and the person cancels the prompt
- **THEN** the run ends with 1, its message says that the keys were not opened, and the command is not started

#### Scenario: The Mac is not enrolled

- **WHEN** a run is started and no presence file holds the id of the vault in use
- **THEN** the run ends with 1 without asking for presence, its message names `vault key enroll` and the path of the file of `vault` itself, and the command is not started

#### Scenario: The presence file does not open the vault

- **WHEN** a run is started, the person gives their presence, and the key that the presence file unwraps does not open the vault file
- **THEN** the run ends with 1, its message names `vault key enroll`, and the command is not started

#### Scenario: A run that asks for an environment

- **WHEN** `vault key run records --environment staging ADDRESS TOKEN -- <command>` is started, no process holds the keys open, and the person gives their presence
- **THEN** presence was asked once with a reason that holds `records` and `staging`, and the command is started

#### Scenario: A process that holds keys of another device alone

- **WHEN** on a connected Mac whose server cannot be reached a process holds `third`, which another device gave and the vault file of the Mac does not hold, and no other key, once a process that a run started and once one that `vault part hold` started and whose window ended, a run of `first` is started, the person gives their presence, and a run of `third` is started
- **THEN** each time presence was asked once with a reason that holds `first`, and the commands of both runs are started

#### Scenario: Each name is an added key

- **WHEN** a run names two added keys of the Mac, and no process holds the keys open
- **THEN** no presence is asked, and the command is started

#### Scenario: An added key before a key of the vault

- **WHEN** a run names the added key `first` and then `second` and `third`, which are no added keys, and no process holds the keys open
- **THEN** presence is asked once, with a reason that holds `second` and neither `first` nor `third`

### Requirement: After one presence the keys stay open for the window

After the presence that opened the keys was given, every key of the vault that is not an asked key is open to runs until the window ends, counted from the moment of that presence and not from a later run or from an approval of an asked key. The window is 480 minutes, or the number that `keyMinutes` of the settings file gives, from 1 to 1440. Its length is the one that the settings file gave at the presence, and a later change of the file does not move its end. It is counted on the clock of the day, so the minutes in which the Mac sleeps count. The settings file is `vault-key.json` in the folder that holds `config.json` of `vault`. A run of such a key within the window asks for no presence. A run after the window asks again.

#### Scenario: A second run within the window

- **WHEN** presence was given for a run of `measuring-1`, and a run of another key, `records`, is started 10 minutes later, with no `keyMinutes` in the settings file
- **THEN** no presence is asked and the command is started

#### Scenario: A run after the window

- **WHEN** a run is started 470 minutes after the presence was given, and another 481 minutes after it, with no `keyMinutes` in the settings file
- **THEN** the first asks for no presence, and the second asks before its command is started

#### Scenario: A window from the settings file

- **WHEN** the settings file holds `keyMinutes: 5` and a run is started 4 minutes after the presence was given and another 6 minutes after it, or it holds `keyMinutes: 600` and a run is started 599 minutes after the presence and another 601 minutes after it
- **THEN** the first run of each asks for no presence, and the second asks before its command is started

#### Scenario: The ends of the range of the window

- **WHEN** the settings file holds `keyMinutes: 1` and a run is started 30 seconds after the presence was given and another 61 seconds after it, or it holds `keyMinutes: 1440` and a run is started 1439 minutes after the presence and another 1441 minutes after it
- **THEN** the first run of each asks for no presence, and the second asks before its command is started

#### Scenario: The settings file is changed while the keys are open

- **WHEN** presence was given with no `keyMinutes` in the settings file, the file is given `keyMinutes: 1440`, and a run is started 481 minutes after the presence
- **THEN** presence is asked again before the command is started

#### Scenario: The Mac slept

- **WHEN** the Mac sleeps for 9 hours after the presence was given, with no `keyMinutes` in the settings file, and a run is started when it wakes
- **THEN** presence is asked again before the command is started

#### Scenario: A window outside its range

- **WHEN** the settings file holds `keyMinutes: 0`, or `keyMinutes: 1441`, and a run is started
- **THEN** the run ends with 1 without asking for presence, and its message names `keyMinutes` and the range from 1 to 1440

#### Scenario: An approval within the window

- **WHEN** the keys were opened by a presence, with no `keyMinutes` in the settings file, an asked key is approved 475 minutes after it, and a run of a key that is not asked is started 481 minutes after the presence that opened the keys
- **THEN** presence is asked again before the command is started

### Requirement: The end of the window closes the keys for a run that is going on

When the window ends while the command of a run is still going, a request that the command sends after that is not sent on: the command receives 403, with a body that says that the keys are closed. No presence is asked for it.

#### Scenario: A request after the window ended

- **WHEN** the command of a run sends a request 481 minutes after the presence was given, with no `keyMinutes` in the settings file
- **THEN** the command receives 403, the service receives no request, and no presence is asked

### Requirement: The open keys are those that the vault held at the presence

Among the keys that a presence or a code opened, a key that is put into the vault, changed or taken out while they are open is, until the keys are opened again, what it was at that opening. A key that another device gave is what that device gave until its minutes end, also when it is changed or taken out in the vault of that device.

#### Scenario: A key that was added after the presence

- **WHEN** a key is put into the vault while the keys are open, a run names that key within the window, and another does after `vault key lock` and a new presence
- **THEN** the first run ends with 1, its message says that the key is not among the open keys and names `vault key lock`, and its command is not started, and the second starts its command

#### Scenario: A key that was changed or taken out after the presence

- **WHEN** the value of an open key is changed in the vault, or the key is taken out, the command of a run of that key sends a request within the window, and another run of it is started after `vault key lock` and a new presence
- **THEN** the service receives the value that the key had at the first presence, and from the second run the new value, or, where the key was taken out, that run ends with 1

#### Scenario: Keys that change after a code

- **WHEN** `vault part hold` opened the keys, the value of `first` is changed in the vault and `third` is put into it, and within the window the command of a run of `first` sends a request and a run of `third` is started
- **THEN** the service receives the value that `first` had when `vault part hold` opened the keys, and the run of `third` ends with 1 with a message that says that the key is not among the open keys

#### Scenario: A key that changes on the device that gave it

- **WHEN** another device gave `first` to a connected Mac, its value is changed in the vault of that device an hour later, and in another case the key is taken out there, within its minutes the command of a run of `first` sends a request, and another run of `first` is started after its minutes ended
- **THEN** each time the service receives, for the first of the two runs, the value that the device gave before the change, no approval was added for that run, and one was added for the second; the second run sends the changed value where the value was changed, and its command is not started where the key was taken out

### Requirement: `vault key lock` closes the keys

`vault key lock` ends the process that holds the keys open, and with it each address of a run and each connection that a command had opened to one. It ends with 0 also when no process holds the keys. A program that speaks to the process has 5 seconds to send its request, and holds a `vault key lock` off no longer than that. The time in which the process answers, in which macOS may show a prompt, is not counted in the 5 seconds. A request of more than 64 KiB gets no answer.

#### Scenario: The keys are open

- **WHEN** a person runs `vault key lock` within the window, and a run is started after it
- **THEN** presence is asked again before the command of that run is started

#### Scenario: A run is going on

- **WHEN** `vault key lock` is run while the command of a run is still going
- **THEN** a request that the command sends to its address after that gets no answer from a service

#### Scenario: A connection that was opened before

- **WHEN** the command of a run opens a connection to its address, `vault key lock` is run, and the command sends a request on that connection
- **THEN** the command receives no answer, the service receives no request, and the process has ended

#### Scenario: A program that sends its request slowly

- **WHEN** a program opens a connection to the process and sends a part of a request every 2 seconds, and `vault key lock` is run
- **THEN** `vault key lock` ends within 7 seconds

#### Scenario: A prompt that is answered late

- **WHEN** a run asks for the presence of a person, and the person answers the prompt after 6 seconds
- **THEN** the run is given its address and its token

#### Scenario: A request over 64 KiB

- **WHEN** a program sends the process a request of 64 KiB, and another program one that is a byte longer
- **THEN** the first gets an answer, the second gets none, and the record of the process says that the request was too long

#### Scenario: No process holds the keys

- **WHEN** a person runs `vault key lock` and no process holds the keys open
- **THEN** the command ends with 0

### Requirement: A run gives its command an address and a token, and not the value

`vault key run <name> <variable of the address> <variable of the token> -- <command>` starts the command with the environment of the run and two more variables: the first holds an `http` address on `127.0.0.1` with a port that this run alone has, and the second holds a token that is made for this run. A run of a key of the scheme `variable` gives its command the value in one variable, as the spec `keys-that-a-program-adds` says, and this requirement does not hold for it.

#### Scenario: The two variables

- **WHEN** `vault key run measuring-1 ADDRESS TOKEN -- <command>` is started with `OTHER=1` in its environment
- **THEN** `ADDRESS` of the command starts with `http://127.0.0.1:`, `TOKEN` is not the value of the key, and `OTHER` of the command is `1`

#### Scenario: Two runs at one time

- **WHEN** two runs of the same key are going at one time
- **THEN** their addresses have different ports, and their tokens differ

#### Scenario: A key of the scheme `variable`

- **WHEN** a run names an added key of the scheme `variable` with one variable
- **THEN** the command gets that variable with the value, and no variable with an address or a token

### Requirement: A run ends with the status of its command

`vault key run` ends when its command ends, with the status of the command, also when the keys were closed while the command was going.

#### Scenario: The status of the command

- **WHEN** the command of a run ends with 7
- **THEN** the run has ended within one second after it, with 7

#### Scenario: The keys were closed while the command was going

- **WHEN** `vault key lock` is run while the command of a run is going, and the command ends 2 seconds later with 0
- **THEN** the run does not end before its command, and ends with 0

### Requirement: A run names one open key

A run takes a name and an environment that an added key of the Mac has from the added keys, as the spec `keys-that-a-program-adds` says. It names every other key as an open key, by its name and its environment, and without an environment the open key of that name that has none. A run refuses a name that two open keys of the same environment, or without one, have, and, when it asks at the Mac, a name that no open key has. The message of that refusal also names each environment under which the name is an added key of the Mac.

#### Scenario: A name that no key has

- **WHEN** a run names `absent` and no open key has that title
- **THEN** the run ends with 1, its message names `absent`, and the command is not started

#### Scenario: A name that two keys have

- **WHEN** a run names `measuring-1` and two open keys without an environment have that title, or a run names `measuring-1 --environment staging` and two open keys of `staging` have that title
- **THEN** the run ends with 1, its message says that two keys have the name, and the command is not started

#### Scenario: A key without an environment beside one with an environment

- **WHEN** the vault holds the key `measuring-1` for `production` and without an environment, each with a value of its own, and the command of a run of `measuring-1` without `--environment` sends a request
- **THEN** the service receives the value of the key without an environment

#### Scenario: A key with an environment beside one without

- **WHEN** the vault holds the same two keys, and the command of a run of `measuring-1 --environment production` sends a request
- **THEN** the service receives the value of the key of `production`

#### Scenario: A name that an added key has

- **WHEN** a run names `records`, which is an added key of the Mac, and no open key has that title, and in another run a run names `records` with `--environment staging`, which is an added key under that environment alone
- **THEN** each command is started with the added key

#### Scenario: A name that is an added key under another environment

- **WHEN** `records` is an added key of `staging` alone, no open key has that title, and a run names `records` without `--environment`
- **THEN** the run ends with 1, its message names `records` and `staging`, and the command is not started

### Requirement: A request of the run is sent on to the host of the key

A request that reaches the address of a run with the token of that run in the place of its scheme, and a path that starts with the path of the address of the key, is sent to the host of the key over `https` with the same method, path, query and body, and with each header of the command other than `host`, the header of its token, `authorization` and the headers that hold for one connection alone, such as `connection`. The status, the headers and the body of the answer are returned to the command as the service gave them, a part at a time. When the service gives no answer, the command receives 502 and the keys stay open.

#### Scenario: A request with a query, a header and a body

- **WHEN** the command of a run sends `POST /v1/messages?beta=true` with the header `anthropic-version: 2023-06-01`, a body and its token, and the service answers 200 with the header `request-id: 7` and a body
- **THEN** the service receives `POST /v1/messages?beta=true` with that header and the same body, and the command receives 200, `request-id: 7` and the body of the service

#### Scenario: An answer that comes in parts

- **WHEN** the service answers a request of the command with a body that it sends in parts over 5 seconds
- **THEN** the command receives the first part before the service sent the last

#### Scenario: A service that gives no answer

- **WHEN** the host of a key accepts no connection, and the command of a run sends a request and then starts a second run
- **THEN** the command receives 502, and the second run asks for no presence

### Requirement: A request whose body has no length is not sent on

The address of a run answers 411, and sends nothing to a service, for a request with a `transfer-encoding`, for a request whose `content-length` is no number and for a request with two `content-length` headers: the address of a run sends a body on with its length.

#### Scenario: A body in chunks

- **WHEN** the command of a run sends a request with `transfer-encoding: chunked`, with `content-length: many`, or with the two headers `content-length: 0` and `content-length: 4`, and its token
- **THEN** the command receives 411, and the service receives no request

#### Scenario: A body with its length

- **WHEN** the command of a run sends a request with a body of 23 bytes and `content-length: 23`
- **THEN** the service receives the body with `content-length: 23`

### Requirement: The value is attached by the scheme of the key

The value of a key is its `password`. The place of the token in a request of the command, and what the request that is sent on holds in its place:

- `x-api-key`: the token is the header `x-api-key`, and the request that is sent on has the value in that header.
- `apikey-and-bearer`: the token is the header `apikey`, and the request that is sent on has the value in `apikey` and in `authorization` after `Bearer `.
- `sigv4`: the token is the access key id in the credential of the header `authorization`, and the request that is sent on is signed with the `username` of the key as the access key id and with the value, for the region `auto` and the service `s3`.
- `bearer`: the token is the header `authorization` after `Bearer `, and the request that is sent on has the value in `authorization` after `Bearer `.

No header of the command that holds its token, and no `authorization` of the command, is sent on.

#### Scenario: A key in one header

- **WHEN** the command of a run of a key with the scheme `x-api-key` sends a request with its token in `x-api-key` and an `authorization` of its own
- **THEN** the service receives the password of the key in `x-api-key`, and no header of that request holds the token or the `authorization` of the command

#### Scenario: A key in two headers

- **WHEN** the command of a run of a key with the scheme `apikey-and-bearer` sends a request with its token in `apikey` and in `authorization`
- **THEN** the service receives the password of the key in `apikey` and `Bearer ` with it in `authorization`, and no header of that request holds the token

#### Scenario: A key that signs

- **WHEN** the command of a run of a key with the scheme `sigv4` sends `PUT /records/abc` with a body and an `authorization` whose credential starts with its token
- **THEN** the credential of the `authorization` that the service receives holds the username of the key, `auto` and `s3`, its signature is the one that the password of the key gives for that method, path, host, time and body, and no header of that request holds the token

#### Scenario: A key after Bearer

- **WHEN** the command of a run of a key with the scheme `bearer` sends a request with `authorization: Bearer ` and its token, and with the header `anthropic-beta: oauth-2025-04-20`
- **THEN** the service receives `Bearer ` with the password of the key in `authorization` and that `anthropic-beta`, and no header of that request holds the token

#### Scenario: A token of a bearer key in another place

- **WHEN** the command of a run of a key with the scheme `bearer` sends a request with its token in `x-api-key` and no `authorization`, or with `authorization: Basic ` and its token
- **THEN** the command receives 403, and the service receives no request

#### Scenario: The token in a second header

- **WHEN** the command of a run of a key with the scheme `bearer` sends a request with `authorization: Bearer ` and its token, and with its token in the header `x-api-key` too
- **THEN** the service receives `Bearer ` with the password of the key in `authorization` and no header `x-api-key`, and no header of that request holds the token

### Requirement: A signed request signs its body and each header of the service that is sent on

A request that is sent on with the scheme `sigv4` holds in `x-amz-content-sha256` the SHA-256 of its body, which is signed. Each `x-amz-` header of the command that is sent on is among the signed headers, and so are `host` and `content-type`.

#### Scenario: A body and its type are signed

- **WHEN** the command sends `PUT` with a body and `content-type: application/json` through a run of a key with the scheme `sigv4`
- **THEN** `x-amz-content-sha256` of the request that the service receives is the SHA-256 of that body, and `x-amz-content-sha256`, `host` and `content-type` are among its signed headers

#### Scenario: A header of the service from the command

- **WHEN** the command sends `x-amz-meta-run: 3` with its request
- **THEN** the request that the service receives holds `x-amz-meta-run: 3`, and `x-amz-meta-run` is among its signed headers

### Requirement: A request that cannot be signed whole is not sent on

With the scheme `sigv4`, a request whose `content-encoding` holds `aws-chunked`, and a request whose body is longer than 64 MiB, is not sent on.

#### Scenario: A chunked upload

- **WHEN** the command sends a request with `content-encoding: aws-chunked`
- **THEN** the command receives 400, and the service receives no request

#### Scenario: A body over the limit

- **WHEN** the command sends a body of 64 MiB and one byte
- **THEN** the command receives 413, and the service receives no request

### Requirement: A request that is not of the run is refused

The address of a run answers 403, and sends nothing to a service, for a request without the token of that run in the place of its scheme, for a request whose `host` is not the address of the run, for a request whose path does not start with the path of the address of the key, and for a request whose path holds a part `.` or `..`, written as it is or with `%2e`.

#### Scenario: A request without the token

- **WHEN** a program other than the command sends a request to the address of a run with another value in the place of the token, or with none
- **THEN** it receives 403, and the service receives no request

#### Scenario: A request with another host

- **WHEN** a request reaches the address of a run with the token and with `host: example.com`
- **THEN** it receives 403, and the service receives no request

#### Scenario: A path outside the address of the key

- **WHEN** the command of a run of a key whose address is `https://api.anthropic.com/v1/` sends `GET /api/hello` with its token
- **THEN** the command receives 403, and the service receives no request

#### Scenario: A path that climbs out of the address of the key

- **WHEN** the command of a run of a key whose address is `https://api.anthropic.com/v1/` sends `GET /v1/../api/hello`, or `GET /v1/%2e%2e/api/hello`, with its token
- **THEN** the command receives 403, and the service receives no request

### Requirement: The address of a run ends with its command

After the command of a run ended, the address of that run accepts no connection.

#### Scenario: After the command ended

- **WHEN** the command of a run ended, and a program connects to the address that the run had
- **THEN** the connection is refused

### Requirement: A request is sent to the host of the key and to no other

A request is sent on to the host of the address of the key, over TLS that is checked against the roots that the program of the address was built with. The address of a run follows no redirect: an answer that redirects is returned to the command as it is. It reads no proxy and no certificate from the environment. It refuses a request whose target is a full address, and the method `CONNECT`, with the text `vault 는 프록시가 아닙니다. 경로로 시작하는 요청만 받습니다.`

#### Scenario: An answer that redirects

- **WHEN** the service answers a request with 307 and a `location` on another host
- **THEN** the command receives the 307 with that `location`, and the other host receives no request

#### Scenario: A proxy in the environment

- **WHEN** a run is started with `HTTPS_PROXY` and `ALL_PROXY` set to the address of a listening program, and its command sends a request
- **THEN** that program receives no connection

#### Scenario: A certificate file in the environment

- **WHEN** a run is started with `SSL_CERT_FILE` set to the certificate of a program that answers in the place of the service with a certificate of its own
- **THEN** the request fails, and that program receives no value of a key

#### Scenario: A full address as the target

- **WHEN** a request reaches the address of a run with the token and with the target `https://example.com/v1/messages`, or with the method `CONNECT`
- **THEN** it receives 400 with that text, and no host receives a request

### Requirement: Nothing that the commands of the keys print or answer holds a secret

No command of `vault key` without `--vault` and no part that `vault` starts with `part` prints the value of a key, the key of the vault, the master password or the recovery key, or a part of one, to its standard output or its standard error. The one exception is the answer of the helper on its standard output, which goes to the program that started it alone and holds what `open` opened. No answer that the address of a run itself makes to a command, and none that the process which holds the keys makes to a program that speaks to it, holds one of them or a part of one. Where the user name and the password of a login that another device gave go is said in the spec `logins-that-ask-another-device`.

#### Scenario: The output of the commands

- **WHEN** a person runs `vault key enroll` and types the master password, a run of a key is started and ends, `vault key add` adds another key whose value is piped into it, `vault key list`, `vault key record` and `vault key state` are run, `vault key stand` serves the first key until it gets the signal 15, and `vault key remove` of the added key and `vault key lock` are run
- **THEN** the output of each command holds no part of 8 characters or more of the master password, of the key of the vault in base64 or in hexadecimal, or of the value of either key

#### Scenario: A short part of a value

- **WHEN** the master password of the vault, the value of its key `records` and the value that is piped into `vault key add works --scheme bearer --url https://api.example.com/` are each a row of the letters `Q`, `X` and `Z`, `vault key enroll` with that password, that add, `vault key list`, a run of `records` whose command sends a request with the method `CONNECT` to its address, `vault key record`, `vault key state` and `vault key lock` are run, and a program asks the process that holds the keys for its state before the lock
- **THEN** no output of the commands of `vault key` and none of the two answers holds two of these letters side by side

#### Scenario: The answer of the helper

- **WHEN** on macOS `vault key add records --scheme variable` with a value piped into it and `vault key run records VALUE -- true` are run in a terminal, each with its standard output and its standard error sent to a file
- **THEN** each started the helper with `open`, whose answer holds the value, and neither the terminal nor one of the files holds a part of 8 characters or more of the value or of its base64

#### Scenario: The output of a part that does its work

- **WHEN** on a connected Mac `vault part presence make`, `agree` with its handle, for which the person gives their presence, `make-asking-keys` and `sign` are run, then `vault part login ask`, whose login is given, `vault part asking-device status`, `keys`, `connect` with a connection for those keys, and `forget` of its asking device, then `vault part agent`, which opens the keys for a run by a presence, `vault part lock`, which closes them, `vault part hold` with the key of the vault, and `vault part lock` once more, and on macOS then, each by the user that it is for, `vault part code enroll` with the master password and a right first code typed at the terminal, `open` with a right code, `forget`, and `adopt` on an enrollment that the `vault-key-code` of an earlier install wrote
- **THEN** each ends with 0, and no output of one of them holds a part of 8 characters or more of the key of the vault in base64 or in hexadecimal, of the value of a key, of the master password or of the recovery key

#### Scenario: The output of a part that fails

- **WHEN** `vault part hold` is started with the key of another vault, with the key of the vault less its last character, and with the key of the vault while the settings file holds `keyMinutes: 0`, `vault part agent` where the folder of its socket cannot be made, `vault part asking-device connect` with a request that is no JSON, and, on macOS, `vault part presence open` with the sealed value of an added key and other authenticated data than it was sealed with
- **THEN** each ends with a status other than 0, and its output holds no part of 8 characters or more of the line that `part hold` was given, of the key of the vault in base64 or in hexadecimal, or of the value of a key

#### Scenario: The output of an enrollment with a recovery key

- **WHEN** a person runs `vault key enroll` on a vault without a master password with a wrong recovery key, and then with the right one
- **THEN** the output of the two commands holds no part of 8 characters or more of either key, with its hyphens and without them, or of the key of the vault in base64 or in hexadecimal

#### Scenario: The answers of the address of a run and of the process

- **WHEN** the command of a run sends one request of each kind that is refused, and a program sends the process which holds the keys each request that it answers and one that it does not know
- **THEN** no answer holds a part of 8 characters or more of the master password, of the key of the vault in base64 or in hexadecimal, or of the value of a key

#### Scenario: The answers on a Mac that a recovery key enrolled

- **WHEN** a person ran `vault key enroll` on a vault without a master password with its recovery key, the command of a run sends one request of each kind that is refused, and a program sends the process which holds the keys each request that it answers and one that it does not know
- **THEN** no answer holds a part of 8 characters or more of the recovery key, with its hyphens and without them

### Requirement: The process that holds the keys answers eight requests alone

The process that holds the keys open answers a program that speaks to it eight requests: to open the keys, to take the keys that another device gave, to give a run its address and its token, to end that run with a status, to say whether the keys are open and when the window ends, with the end of the asked keys when a code opened them and with the end of each key that a device gave, to take a login that another device gave an asking device for an origin, to give the login that it holds for an origin, and to close. It takes the request to end a run on the connection alone on which it gave the run its address, and answers whether the end was recorded. It takes keys that another device gave only when each is of the form in which an entry of the vault is a key, and its minutes are a whole number from 1 to 5,256,000, which is 3650 days, for an asked key too; else it refuses the request and holds none of its keys. With the request for the address of a run a program can hand it keys that another device gave for that run alone; it gives the run its address with them when each is of that form, refuses the request when one is not, and holds them for no other run. It takes a login only when the login fits the origin, in the sense of the spec `logins-that-ask-another-device`, and its minutes are a whole number within the range of `loginMinutes`; else it refuses the request and holds nothing of it. For each login that it gives, whichever program asked for it, it writes the line that the same spec describes into the record file before it answers. It answers every other request that it does not know it.

#### Scenario: The three requests

- **WHEN** a program asks the process to open the keys, then for the address and the token of a run of an open key, then to close
- **THEN** the first answer says that the keys are open, the second holds an address and a token, and after the third the process has ended

#### Scenario: The request for the state

- **WHEN** a program asks the process whether the keys are open, once while they are and once after the window ended
- **THEN** the first answer says that they are open and holds the end of the window, the second says that they are closed, and neither made the process ask for presence

#### Scenario: The state of keys that a code opened

- **WHEN** `vault part hold` opened the keys of a vault that holds an asked key at 09:00, with no `keyMinutes` and no `askedMinutes` in the settings file, and a program asks the process at 09:10 whether the keys are open
- **THEN** the answer holds 17:00 as the end of the window and 09:15 as the end of the asked keys

#### Scenario: The request to end a run

- **WHEN** a program was given the address of a run, and tells the status 7 on the same connection
- **THEN** the answer says that the end was recorded, the line of the end holds 7, and the address of the run accepts no connection after it

#### Scenario: An end that another connection tells

- **WHEN** a program was given the address of a run, and tells the status 7 on another connection
- **THEN** the process answers that it does not know the request, the record file holds no line of an end of that run, and the address of the run still accepts a connection

#### Scenario: An end that cannot be recorded

- **WHEN** a program was given the address of a run, the record file is made one that cannot be written, and the program tells the status 7 on the same connection
- **THEN** the answer says that the end was not recorded

#### Scenario: The request to take keys

- **WHEN** a program hands the process that holds no key open the key `first` as one that a device gave, then asks for the address and the token of a run of `first`, and for the state
- **THEN** the first answer says that the key is open, the second holds an address and a token, the third holds the end of `first`, none of them holds its value, and no presence was asked

#### Scenario: Keys that the process does not take

- **WHEN** a program hands the process `first` with an address that starts with `http://`, with a scheme that is not one of the four, with the environment `Production`, with the levels `maker` and `high`, with 5,256,001 minutes and with 1.5 minutes, an asked key with 5,256,001 minutes, and in one request `second`, which fits, with `first` with 0 minutes
- **THEN** each request is refused, those with a level as ones that the process does not know, and after them neither `first`, nor the asked key, nor `second` is open

#### Scenario: The longest minutes of a key of a device

- **WHEN** a program hands the process `first` and an asked key, each with 5,256,000 minutes, and asks for the state
- **THEN** the first answer says that the keys are open, and the state holds for each an end 3650 days later

#### Scenario: Keys for one run alone

- **WHEN** a program asks the process, which holds no open key, for the address of a run of `first` and hands it `first` with the request, in a second run `first` with an address that starts with `http://`, and another program asks after it for the address of a run of `first` without a key
- **THEN** the first request is answered with an address and a token, that of the second run is refused, the other program gets no address each time, and no presence was asked

#### Scenario: The requests to take and to give a login

- **WHEN** a program on a connected Mac hands the process a login with the address `https://shop.example.com`, which a device gave the asking device of that Mac, for the origin `https://www.shop.example.com` with 15 minutes, then asks for the login of that origin, as a second program does after it, and then for that of `https://shop.example.com`
- **THEN** the first answer says that the login is held and holds neither its user name nor its password, the second and the third hold both, the fourth says that no login is held, no presence was asked, and the record file holds two more lines, one for each time that the login was given

#### Scenario: A login that cannot be recorded

- **WHEN** the process holds a login for an origin, the record file is made one that cannot be written, and a program asks for the login of that origin
- **THEN** the answer holds neither its user name nor its password

#### Scenario: Logins that the process does not take

- **WHEN** a program hands the process, for the origin `https://shop.example.com`, a login with the address `https://bank.example.com`, one that fits with 0 minutes, one that fits with 1.5 minutes, and one that fits with 481 minutes
- **THEN** each request is refused, and no login is held for that origin

#### Scenario: A request that the process does not know

- **WHEN** a program sends the process a request other than the eight
- **THEN** the process answers that it does not know the request

### Requirement: `scripts/install.sh` installs `vault` for the keys and signs it

`scripts/install.sh` signs `vault` with an ad hoc signature and the hardened runtime. `vault` and the folder that it installs `vault` into have the mode 0755 after the script, owned by root, or by the user who runs the script when `VAULT_SUDO` is empty. When `VAULT_BIN_DIR` is not set, the script gives the folder `/Library/Application Support/vault`, in which that folder lies, the same owner and mode, whether it existed or not. A folder further above keeps its owner and its mode, and so does a folder `/usr/local/bin` that is there. The script makes no code folder, which is `/Library/Application Support/vault/code`, and leaves one that is there as it is. It builds and installs neither a file `vault-key`, nor a file `vault-key-code`, nor a file `vault-key-presence`. With `VAULT_STAGE_ONLY`, which makes the files of the signed update, it signs `vault` in the same way.

#### Scenario: An install

- **WHEN** `scripts/install.sh` is run on a Mac with an empty folder of the build
- **THEN** `vault` and the folder that holds it are owned by root and have the mode 0755, `codesign -dv` of `vault` names `adhoc` and `runtime`, and neither that folder nor the folder of the build holds a program `vault-key`, `vault-key-code` or `vault-key-presence`

#### Scenario: A folder above that belongs to the user

- **WHEN** `scripts/install.sh` is run on a Mac where `/usr/local` belongs to the user who runs it and has the mode 0775, and `/usr/local/bin` too
- **THEN** it ends with 0, both folders belong to that user and have the mode 0775, and `vault` and the folder that holds it are owned by root and have the mode 0755

#### Scenario: The code folder of an install

- **WHEN** `scripts/install.sh` is run on a Mac where `/Library/Application Support/vault` belongs to the user who runs it and holds a folder `code` of root with the mode 0700, and in another run where it is not there
- **THEN** each time `/Library/Application Support/vault` is owned by root and has the mode 0755, `/Library/Application Support` has the owner and the mode that it had, in the first run `code` has the owner and the mode that it had, and in the second there is no folder `code`

#### Scenario: An install without sudo

- **WHEN** `scripts/install.sh` is run with `VAULT_SUDO` empty and `VAULT_BIN_DIR` set to a folder of the user
- **THEN** `vault` is in that folder and no `vault-key-presence`, the file and the folder are owned by that user and have the mode 0755, and `codesign -dv` of `vault` names `adhoc` and `runtime`

#### Scenario: The code folder

- **WHEN** `scripts/install.sh` is run with `VAULT_SUDO` empty and `VAULT_BIN_DIR` set to a folder of the user
- **THEN** neither that folder nor the folder above it holds a folder `code`

#### Scenario: The files of the signed update

- **WHEN** `scripts/install.sh` is run with `VAULT_STAGE_ONLY` set to a folder and with an empty folder of the build
- **THEN** that folder holds `vault` and the extension, and neither `vault-key-presence` nor `vault-key-code`, the folder of the build holds no file `vault-key-code`, and `codesign -dv` of `vault` names `adhoc` and `runtime`

### Requirement: `vault part hold` opens the keys with the key of the vault from its standard input

`vault part hold <vault file>` reads one line from its standard input, the key of the vault in base64, and reads nothing from a terminal. When that key opens the vault file that its word names, whatever `VAULT_FILE` and the configuration file name, it holds the keys of the vault that are not asked keys open for the window, counted from that moment and with the length that the settings file gives then, writes one line to its standard output that says that the keys are open, closes its standard output, and serves runs as the process that a run starts does. It asks for no presence. A run finds a key by its name among those that the process holds, whichever vault file is in use when the run is started, and says nothing of the other vault file. When the process that holds the socket is from before the environments and the levels of keys, `vault part hold` ends it as a run does, says so in the line on its standard error that a run writes, and goes on. When the process that holds the socket holds keys that another device gave, and none that a presence or a code opened, `vault part hold` ends it as `vault key lock` does and goes on, so that those keys are closed. It ends no process before the key opened the vault file and the minutes of the settings file were found within their ranges. It ends with 1, without holding a key, when the line is no key of the vault, when the key does not open the vault file, when any other process that answers the eight requests holds the socket of the keys, when the process that it ends has not ended within 10 seconds, when `keyMinutes` is outside its range, and when `askedMinutes` is outside its range or no whole number. Its message for a process that holds keys which another device gave, and that has not ended by then, is `다른 기기가 준 키를 쥔 vault 프로세스가 아직 끝나지 않았습니다. 잠시 뒤에 다시 실행하세요.`

#### Scenario: A key that opens the vault

- **WHEN** `vault part hold` is started with the key of the vault in use on its standard input, and a run of a key of that vault is started after its line appeared
- **THEN** the line says that the keys are open, no presence is asked, and the command of the run is started

#### Scenario: A key that does not open the vault

- **WHEN** `vault part hold` is started with 32 bytes in base64 that are not the key of the vault in use
- **THEN** it ends with 1, its message says that the key does not open the vault, and a run after it asks for presence

#### Scenario: A line that is no key

- **WHEN** `vault part hold` is started with an empty standard input, with a line that is no base64, or with a line of 16 bytes in base64
- **THEN** it ends with 1, and no process holds the keys

#### Scenario: A refused start beside keys that it would close

- **WHEN** `vault part hold` is started with 32 bytes in base64 that are not the key of the vault in use, again with that key while the settings file holds `keyMinutes: 0`, and a third time with it while the settings file holds `askedMinutes: 481`, once while a process holds `third`, which another device gave, and no other key, and once while a process that knows no environment holds the keys open
- **THEN** each time it ends with 1, its standard error holds no line on an update, and the process goes on with the keys that it held

#### Scenario: A terminal and an empty standard input

- **WHEN** `vault part hold` is started in a terminal with an empty standard input
- **THEN** it ends with 1, and nothing was asked at or read from the terminal

#### Scenario: What reads the line

- **WHEN** a program starts `vault part hold` with the key of the vault and reads its standard output to the end
- **THEN** the program reads the one line and reaches the end while `hold` goes on

#### Scenario: Another process holds the socket

- **WHEN** `vault part hold` is started with the key of the vault while a process holds the keys open, and in another case while one goes on whose window ended during a run that it serves
- **THEN** each time it ends with 1, its message names `vault key lock`, and the other process goes on, in the first case with its keys open

#### Scenario: A process from before the environments and the levels holds the socket

- **WHEN** `vault part hold` is started with the key of the vault while a process that knows no environment holds the keys open, and a run of a key is started after its line appeared
- **THEN** that process has ended, the standard error of `vault part hold` holds one line that says that the keys were closed because of an update, its standard output holds the line that says that the keys are open, no presence is asked, and the command of the run is started

#### Scenario: A process that holds keys of another device alone holds the socket

- **WHEN** on a connected Mac a process holds `third`, which another device gave and the vault file of the Mac does not hold, and no other key, `vault part hold` is started with the key of the vault, and runs of `first` and of `third` are started after its line appeared
- **THEN** that process has ended, no presence is asked, the command of the run of `first` is started, and the run of `third` adds an approval

#### Scenario: A process that holds keys of another device and does not end

- **WHEN** `vault part hold` is started with the key of the vault while such a process holds the socket and goes on after it was told to close, and in another case while one that knows no environment does
- **THEN** each time it ends with 1 within 15 seconds and holds no key, in the first case with that message, and in the second with `업데이트하기 전의 vault 프로세스가 아직 키를 쥐고 있습니다. 잠시 뒤에 다시 실행하세요.`

#### Scenario: The window of a hold

- **WHEN** `vault part hold` opened the keys of a vault that holds the asked key `second`, with no `keyMinutes` in the settings file, a run of `first`, which is no asked key, and one of `second` are started 470 minutes after its line, and another of `first` 481 minutes after it
- **THEN** the first asks for no presence and starts its command, the one of `second` ends with 1, and the last asks before its command is started

#### Scenario: A window from the settings file

- **WHEN** the settings file holds `keyMinutes: 60` when `vault part hold` opens the keys and is changed to `keyMinutes: 600` after its line, and a run is started 59 minutes after the line and another 61 minutes after it
- **THEN** the first asks for no presence, and the second asks before its command is started

#### Scenario: A window outside its range

- **WHEN** the settings file holds `keyMinutes: 0` or `keyMinutes: 1441`, and `vault part hold` is started with the key of the vault
- **THEN** it ends with 1, and its message names `keyMinutes` and the range from 1 to 1440

#### Scenario: Minutes of an asked key outside their range

- **WHEN** the settings file holds `askedMinutes: 0`, `askedMinutes: 481`, `askedMinutes: "60"` or `askedMinutes: 1.5`, and `vault part hold` is started with the key of the vault
- **THEN** it ends with 1, no process holds the keys, and its message names `askedMinutes` and the range from 1 to 480

#### Scenario: A vault file that is not the one in use

- **WHEN** `VAULT_FILE`, and in another case the configuration file, names one vault file, and `vault part hold` is started with the path of another one and the key of that other one, and in a run of its own with that path and the key of the named one
- **THEN** in each case the line of the first says that the keys are open, and the second ends with 1 and says that the key does not open the vault

#### Scenario: A run while the process holds the keys of another vault file

- **WHEN** `vault part hold` opened the keys of a vault file that holds `first` and no `third`, the vault file in use is another one, which holds `first` with another value and `third`, and a run of `first`, whose command sends a request, and a run of `third` are started without `VAULT_FILE`
- **THEN** no presence is asked, the service receives the value that `first` has in the vault file of `vault part hold`, the first run writes nothing on its standard error, and the second ends with 1 with a message that says that the key is not among the open keys

### Requirement: `vault part hold` takes one word, the path of the vault file

`vault part hold` with no word after `hold`, or with two, ends with 2 before it reads its standard input.

#### Scenario: A key as an argument

- **WHEN** `vault part hold` is run with the path of the vault file and a second word after it, and in another run with no word, each with a key of the vault on its standard input
- **THEN** each ends with 2, nothing was read from its standard input, and no process holds the keys

### Requirement: `vault key state` says whether the keys are open, and asks for no presence

`vault key state` writes whether the keys are open. When a presence or a code opened them, it writes the time of the day at which the window ends, with the date before it when the window ends on another day than today, and ends with 0. When a code opened the keys and an asked key is among them, it writes one more line, which says until when the asked keys are open, in the same form, or, after that, that the asked keys are closed and that a new code opens them. When a presence opened the keys, it says nothing of asked keys. For each key that another device gave and whose minutes have not ended, it writes one more line with the name of the key, its environment when it has one, and the time at which its minutes end, in the same form, and ends with 0, also when no other key is open. When no process holds the socket of the keys, and when the process that holds it has no key open, it ends with 3. When that process is from before the environments and the levels of keys, it ends with 3 too, and writes `업데이트하기 전의 vault 가 키를 쥐고 있습니다. vault 가 업데이트되어 다음 실행이 그 키를 닫습니다.` On a connected Mac it does the same when that process takes no key of another device. It starts no process, ends none and makes macOS ask for nothing.

#### Scenario: The keys are open

- **WHEN** the keys were opened at 09:00 with no `keyMinutes` in the settings file, and `vault key state` is run at 10:00
- **THEN** the command ends with 0, and its output says that the keys are open until 17:00

#### Scenario: A window that ends on another day

- **WHEN** the keys were opened at 09:00 on 2026-12-21 with `keyMinutes: 1440` in the settings file, and `vault key state` is run at 10:00 of that day
- **THEN** its output says that the keys are open until 2026-12-22 09:00

#### Scenario: Asked keys that a code opened

- **WHEN** `vault part hold` opened the keys of a vault that holds an asked key at 09:00, with no `keyMinutes` and no `askedMinutes` in the settings file, and `vault key state` is run at 09:10 and at 09:20, and in another case it opened them at 20:00 on 2026-12-21 with `keyMinutes: 1440` and `askedMinutes: 480`, and the state is asked at 20:10
- **THEN** each time it ends with 0 and writes two lines, the first of which says that the keys are open until 17:00, and the second says at 09:10 that the asked keys are open until 09:15, and at 09:20 that they are closed and that a new code opens them, and in the other case the two lines hold 2026-12-22 20:00 and 2026-12-22 04:00

#### Scenario: A code opened a vault without an asked key

- **WHEN** `vault part hold` opened the keys of a vault that holds no asked key, and `vault key state` is run
- **THEN** it ends with 0 and writes the one line that says until when the keys are open

#### Scenario: Asked keys where a presence opened the keys

- **WHEN** a presence opened the keys, an asked key was approved, and `vault key state` is run
- **THEN** it ends with 0, and its output says nothing of asked keys

#### Scenario: Keys that a device gave

- **WHEN** another device gave `first` at 09:00 and the asked key `records` of `production` at 09:05, on a connected Mac with no `keyMinutes` and no `askedMinutes` in the settings file, no other key is open, and `vault key state` is run at 09:10 and at 09:30
- **THEN** each time it ends with 0, at 09:10 it writes that `first` is open until 17:00 and `records (production)` until 09:20, and at 09:30 the line of `first` alone

#### Scenario: Keys that a device gave beside those of the vault

- **WHEN** a presence opened the keys of a connected Mac at 09:00, and in another case `vault part hold` those of a vault that holds an asked key, another device gave `third` at 09:05, with no `keyMinutes` and no `askedMinutes` in the settings file, and `vault key state` is run at 09:10
- **THEN** each time it ends with 0 and writes that the keys are open until 17:00 and that `third` is open until 17:05, and in the second case also that the asked keys are open until 09:15

#### Scenario: A key of a device whose minutes end on another day

- **WHEN** another device gave `first` at 09:00 on 2026-12-21 with `keyMinutes: 1440` in the settings file, and `vault key state` is run at 10:00 of that day
- **THEN** its output says that `first` is open until 2026-12-22 09:00

#### Scenario: No process holds the keys

- **WHEN** `vault key state` is run and no process holds the socket of the keys
- **THEN** the command ends with 3, its output says that the keys are closed, no process holds the socket after it, and no presence was asked

#### Scenario: The window ended

- **WHEN** the keys were opened, the command of a run is still going 481 minutes later with no `keyMinutes` in the settings file, and `vault key state` is run
- **THEN** the command ends with 3, and no presence was asked

#### Scenario: A process from before the environments and the levels

- **WHEN** `vault key state` is run while a process that knows no environment holds the keys open, once one that answers a request for the state and once one that does not know that request
- **THEN** each time the command ends with 3, its output is `업데이트하기 전의 vault 가 키를 쥐고 있습니다. vault 가 업데이트되어 다음 실행이 그 키를 닫습니다.`, no presence was asked, and the process still holds the keys

#### Scenario: A process that takes no key of another device

- **WHEN** `vault key state` is run while a process that knows the environments and answers five requests holds the keys open until 17:00, once on a connected Mac and once on one that is not connected
- **THEN** on the first it ends with 3 and says that the next run closes the keys because of an update, on the second it ends with 0 and says that the keys are open until 17:00, and on both the process still holds the keys

### Requirement: A run may name more keys, each after `--then`

`vault key run <name> --then <name> <variable of the address> <variable of the token> -- <command>` names the keys of a run in their order, with `--then` and a name as many times as there are more keys. Each name is one open key, as the name of a run with one key is. A run refuses two names of one key, and keys whose hosts, whose paths or whose schemes differ, and starts no command then.

#### Scenario: A run with three keys

- **WHEN** `vault key run first --then second --then third ADDRESS TOKEN -- <command>` is started and the three are open keys with the scheme `bearer` and the address `https://api.anthropic.com/`
- **THEN** the command is started with one address in `ADDRESS` and one token in `TOKEN`, and its first request is sent with the value of `first`

#### Scenario: A later name that no key has

- **WHEN** a run names `first --then absent` and no open key has the title `absent`
- **THEN** the run ends with 1, its message names `absent`, and the command is not started

#### Scenario: A later name that two keys have

- **WHEN** a run names `first --then second` and two open keys have the title `second`
- **THEN** the run ends with 1, its message says that two keys have the name, and the command is not started

#### Scenario: One key named twice

- **WHEN** a run names `first --then first`
- **THEN** the run ends with 1, its message says that `first` is named twice, and the command is not started

#### Scenario: Keys that differ

- **WHEN** a run names `first --then other`, and `other` has another host than `first`, or another path, or another scheme
- **THEN** the run ends with 1, its message says that the keys of a run have one address and one scheme, and the command is not started

#### Scenario: A `--then` without a name

- **WHEN** `vault key run first --then -- <command>` is started
- **THEN** the run ends with 2 and the command is not started

### Requirement: A run ends a process from before the environments and the levels and goes on

A process that holds the keys and is from before the environments and the levels of keys knows a key by its name alone and asks for no approval, so it serves no run and no standing address of `vault`. `vault key run` and `vault key stand` that meet such a process, whether a presence or a code opened it, end it as `vault key lock` does and wait until it has ended. They write on their standard error the one line `vault 가 업데이트되어 열려 있던 키를 닫았습니다.`, and go on as they do when no process holds the keys. They end no process that knows the environments and the levels, also when another run started it in the meantime.

#### Scenario: A process from before this change

- **WHEN** `vault key run first --then second ADDRESS TOKEN -- <command>` is started while a process that answers a run with the name `first` alone, and no other kind of run, holds the keys, and the person gives their presence
- **THEN** that process has ended, the standard error of the run holds the one line `vault 가 업데이트되어 열려 있던 키를 닫았습니다.`, presence was asked once with a reason that holds `first`, and the command is started after it

#### Scenario: A run with one name and a process from before this change

- **WHEN** `vault key run first ADDRESS TOKEN -- <command>` is started while such a process holds the keys, and the person gives their presence
- **THEN** that process has ended, the run says so in the same line, presence was asked once, and the command is started after it

#### Scenario: A process that knows the names after `--then` and the standing address

- **WHEN** `vault key run first --environment production ADDRESS TOKEN -- <command>` is started while a process that answers a run with one name, a run with more names and a standing address, and knows no environment, holds the keys, a run that it serves is going on, and the person gives their presence
- **THEN** that process has ended, a request of the run that it served gets no answer, presence was asked once with a reason that holds `first` and `production`, and the command is started after it

#### Scenario: A standing address

- **WHEN** `vault key stand first` is started while such a process holds the keys, and the person gives their presence
- **THEN** that process has ended, the standard error of `vault key stand` holds that line, presence was asked once, and a request to the standing address is sent on

#### Scenario: A process that a code opened

- **WHEN** a run is started while a process from before the environments and the levels, which a code started, holds the keys, on a Mac whose presence file holds the id of the vault in use, and the person gives their presence
- **THEN** that process has ended, the run says so in that line, presence was asked once, and the command is started after it

#### Scenario: The person refuses after the update

- **WHEN** a run is started while such a process holds the keys, and the person cancels the prompt
- **THEN** that process has ended, the run ends with 1 after that line, its message says that the keys were not opened, and the command is not started

#### Scenario: Two runs at one time

- **WHEN** two runs are started at one time while such a process holds the keys, and the person gives their presence
- **THEN** presence was asked once, and the command of each is started

### Requirement: A request that is answered with 429 is sent again with the next key of the run

A run has a current key, which is at its start the key named first. A request is sent with the current key. When the service answers 429, the address of the run sends the same request at once, without waiting for a time that the answer names, with the same method, path, query, headers and body, with the key that follows in the order of the run, the first following the last, until an answer is not 429 or each key of the run was tried once for that request. The command receives the last answer alone, and no part of an answer before it. The key of an answer that is not 429 becomes the current key when that request found the current key full, and not when another request moved the run on in the meantime. When each key was answered with 429, the current key stays as it was. When the service gives no answer to a try, no further key is tried, the command receives 502 as it does for a request of a run with one key, and the current key stays as it was. When the keys were closed after a try, by the end of the window or by `vault key lock`, no further key is tried, and the command receives no part of the 429: after the end of the window it receives 403 as a request that is sent after it does, and after `vault key lock` its connection is ended as each connection of a run is. When the keys are open and an approval of an asked key of the run ended after a try, so that the run is served no longer, no further key is tried, and the command receives the 429 as the service gave it.

#### Scenario: The first key is full

- **WHEN** the command of a run of `first --then second` sends `POST /v1/messages?beta=true` with a body, and the service answers 429 to the value of `first` and 200 to the value of `second`
- **THEN** the service received `POST /v1/messages?beta=true` twice with the same body and headers other than the value, once with each value, and the command receives the 200 and its body and no byte of the 429

#### Scenario: The run goes on with the key that was answered

- **WHEN** the first request of a run of `first --then second` was answered 429 for `first` and 200 for `second`, and the command sends a second request
- **THEN** the service receives the second request once, with the value of `second`

#### Scenario: The order goes round

- **WHEN** the current key of a run of `first --then second --then third` is `second`, and the service answers 429 to the values of `second` and `third` and 200 to the value of `first`
- **THEN** the service received the request with the values of `second`, `third` and `first` in that order, the command receives the 200, and its next request is sent with the value of `first`

#### Scenario: Each key is full

- **WHEN** the command of a run of `first --then second` sends a request, and the service answers 429 to both values, with the header `retry-after: 30` for `first` and `retry-after: 60` for `second`
- **THEN** the service received the request once with each value within 5 seconds, the command receives 429 with `retry-after: 60`, and its next request is sent with the value of `first` before any other

#### Scenario: A key that gives no answer after a full one

- **WHEN** the command of a run of `first --then second --then third` sends a request, the service answers 429 to the value of `first`, and the connection of the try with the value of `second` is dropped without an answer
- **THEN** the command receives 502 and no byte of the 429, the service received no request with the value of `third`, and the next request of the command is sent with the value of `first` before any other

#### Scenario: A first key that gives no answer

- **WHEN** the command of a run of `first --then second` sends a request, and the connection of the try with the value of `first` is dropped without an answer
- **THEN** the command receives 502, the service received no request with the value of `second`, and the next request of the command is sent with the value of `first` before any other

#### Scenario: The window ended during a try

- **WHEN** the command of a run of `first --then second` sends a request, and the window ends while the service holds the try with the value of `first`, which it then answers with 429
- **THEN** the service received no request with the value of `second`, and the command receives 403 with a body that says that the keys are closed

#### Scenario: The approval of an asked key ended during a try

- **WHEN** the command of a run of `first --then second`, two asked keys, sends a request, and within the window the approval of `first`, and in another run that of `second`, ends while the service holds the try with the value of `first`, which it then answers with 429 and `retry-after: 60`
- **THEN** each time the service received no request with the value of `second`, and the command receives the 429 with `retry-after: 60`

#### Scenario: The keys were locked during a try

- **WHEN** the command of a run of `first --then second` sends a request, and `vault key lock` is run while the service holds the try with the value of `first`, which it then answers with 429
- **THEN** the service received no request with the value of `second`, and the connection of the command is ended without a byte of the 429

#### Scenario: The current key after each key was full

- **WHEN** the current key of a run of `first --then second` is `second`, the service answers 429 to both values for one request, and the command sends another request
- **THEN** the service receives that other request with the value of `second` before any other

#### Scenario: A slow answer of a key that the run has left

- **WHEN** a request of a run of `first --then second --then third` that was sent with the value of `first`, and in another case one that was answered 429 for `first` and sent again with the value of `second`, is answered 200 after another request found `first` and `second` full and moved the run to `third`
- **THEN** each time the next request of the command is sent with the value of `third`

#### Scenario: A run with one key

- **WHEN** the command of a run of one key sends a request and the service answers 429
- **THEN** the service received the request once, and the command receives the 429 as the service gave it

#### Scenario: Another status

- **WHEN** the command of a run of `first --then second` sends a request and the service answers 401, 500 or 529 to the value of `first`
- **THEN** the service received the request once, the command receives that answer, and its next request is sent with the value of `first`

#### Scenario: Two requests at one time

- **WHEN** the command of a run of `first --then second` sends two requests at one time, and the service answers 429 to the value of `first` and 200 to the value of `second`
- **THEN** the command receives 200 for both, and the service received each of the two with the value of `first` once at most

### Requirement: `vault key stand` serves the keys it names at the address of the settings file

`vault key stand <name> --environment <environment> --then <name>` names its keys as a run does, without `--environment` and without names after `--then` too, and refuses what a run refuses of them. Each word after the first name is `--then` or the name that follows one, or `--environment` or the environment that follows it. It ends with 2 for any other word, and for an `--environment` for which a run ends with 2. It starts no command. It serves requests at `http://127.0.0.1:<port>`, with the port that `standing.port` of the settings file gives and with the text of `standing.token` as its token, and each request to that address is judged, sent on and sent again with the next key as a request of a run is. It asks for the presence of a person at its start as a run does when the keys are not open, and ends as a run does when the keys are not opened. It prints the address and never the token.

#### Scenario: A request to the standing address

- **WHEN** the settings file holds `standing` with the port 18100 and a token of 32 characters, `vault key stand first --then second` is started while the keys are open, and a program sends a request to `http://127.0.0.1:18100` with that token in the place of the scheme of `first`
- **THEN** the service receives the request with the value of `first`, and what `vault key stand` printed holds `http://127.0.0.1:18100` and not the token

#### Scenario: A full key at the standing address

- **WHEN** a program sends a request to the standing address of `first --then second` and the service answers 429 to the value of `first` and 200 to the value of `second`
- **THEN** the program receives the 200, and its next request is sent with the value of `second`

#### Scenario: A request without the token of the settings file

- **WHEN** a program sends a request to the standing address with another value in the place of the token, or with none
- **THEN** it receives 403, and the service receives no request

#### Scenario: A request that a run refuses

- **WHEN** a program sends to the standing address of a key whose address is `https://api.anthropic.com/v1/`, with the token, a request with `host: example.com`, or `GET /api/hello`, or `GET /v1/../api/hello`, or a request with `transfer-encoding: chunked`
- **THEN** it receives 403 for the first three and 411 for the last, and the service receives no request

#### Scenario: A name that no key has

- **WHEN** `vault key stand absent` is started and no open key has the title `absent`
- **THEN** it ends with 1, its message names `absent`, and nothing listens at the port

#### Scenario: Names that a run refuses

- **WHEN** `vault key stand` is started with `first` while two open keys have that title, or with `first --then first`, or with `first --then other` while `other` has another host than `first`
- **THEN** it ends with 1 with the message that a run gives for those names, and nothing listens at the port

#### Scenario: The keys are not open at the start

- **WHEN** `vault key stand first` is started, no process holds the keys open, and the person gives their presence
- **THEN** presence was asked once with a reason that holds `first`, and a request to the standing address is sent on after it

#### Scenario: The keys are not opened at the start

- **WHEN** `vault key stand first` is started while no process holds the keys open, and the person cancels the prompt, or no presence file holds the id of the vault in use, or the presence file does not open the vault file
- **THEN** it ends with 1 with the message that a run gives for that, and nothing listens at the port

#### Scenario: Another word after a name

- **WHEN** `vault key stand first second` is started, or `vault key stand first --then`, or `vault key stand first ADDRESS TOKEN -- <command>`
- **THEN** it ends with 2, nothing listens at the port, and no command is started

#### Scenario: The keys of an environment

- **WHEN** the vault holds the keys `first` and `second`, each for `staging` and without an environment, no process holds the keys, `vault key stand first --environment staging --then second` is started, the person gives their presence, and the service answers 429 to the first request to the standing address
- **THEN** presence was asked once with a reason that holds `first` and `staging`, and the service receives the value of `first` of `staging` and then the value of `second` of `staging`

#### Scenario: An environment that the name does not have

- **WHEN** the one open key of the name `records` is of `production`, and `vault key stand records --environment staging` is started, and `vault key stand records`
- **THEN** each ends with 1 with the message that a run gives for that, and nothing listens at the port

#### Scenario: An `--environment` that names no environment

- **WHEN** `vault key stand first --environment` is started, or `vault key stand first --environment staging --environment production`, or `vault key stand first --environment Production`
- **THEN** it ends with 2 without asking for presence, and nothing listens at the port

### Requirement: `vault key stand` starts only with a port and a token of the settings file

`vault key stand` ends with 1 without asking for presence, and with a message that names `standing`, when the settings file holds no `standing`, when `standing.port` is absent or is no number from 1024 to 65535, and when `standing.token` is absent or is no text of 32 characters or more. It ends with 1 without asking for presence, with a message that names the settings file, when another user than its owner can read that file. It ends with 1, with a message that names the port, when another program listens at the port.

#### Scenario: No standing in the settings file

- **WHEN** `vault key stand first` is started with a settings file without `standing`, or without a settings file
- **THEN** it ends with 1 without asking for presence, and its message names `standing`

#### Scenario: A port of another form

- **WHEN** `vault key stand first` is started and `standing` of the settings file holds a token of 32 characters and no `port`, or `port: 80`, or `port: 70000`, or `port: "18100"`
- **THEN** it ends with 1 without asking for presence, and its message names `standing`

#### Scenario: A token of another form

- **WHEN** `vault key stand first` is started and `standing` of the settings file holds the port 18100 and no `token`, or a `token` of 31 characters, or `token: 12345678901234567890123456789012`
- **THEN** it ends with 1 without asking for presence, its message names `standing`, and nothing listens at the port

#### Scenario: A settings file that another user can read

- **WHEN** `vault key stand first` is started and the settings file has the mode 0644, or 0640
- **THEN** it ends with 1 without asking for presence, and its message names the settings file

#### Scenario: The port is in use

- **WHEN** `vault key stand first` is started while another program listens at the port of the settings file
- **THEN** it ends with 1, and its message names the port

### Requirement: A standing address goes on until it is ended, and asks for the keys again when they close

After it began to stand, `vault key stand` ends by itself in one case alone, which is that it can no longer take connections at the port, and then with 1. It holds the port from that moment until it ends, so that no other program listens there in between. When the keys close while it stands, by the end of the window or by `vault key lock`, it asks for the keys again as it does at its start, with the same reason: presence is asked once, however many requests arrive, and after it the address serves again with the same port and the same token. When a process holds the keys closed, as one does while a run of a command goes on after the window, it closes them with what `vault key lock` does before it asks. A process that holds a key which another device gave is not closed for it: it opens the keys for the address and keeps that key. From the closing until that presence no request to the address is sent on, and a program that sends one receives 503 with the header `retry-after` within 5 seconds, while a prompt is shown and between two prompts alike. An answer that is being returned when the keys close is ended within 5 seconds, also when the service has not answered and when the connection to the service is not made yet. At its start it raises the limit of open files of its process, and of the process that holds the keys, to the most that the Mac allows them, and at least 200 requests that the service has not answered go on at once. A connection that cannot be taken for want of an open file is refused alone: it closes no keys and ends neither process. When that prompt ends without a presence, as it does with the status 3 of the program of presence for a cancel by the person and for one by macOS alike, it does not end: it asks again 60 seconds after the prompt ended, and again after each prompt that ends so. When the keys are open again and a run is refused for a key that it names, as for one that is no longer in the vault, it does not end either: it writes the refusal to its standard error, answers as while the keys are closed, and tries again every 60 seconds without a further presence. The vault is read at an opening of the keys, so that a key that is put back serves after a `vault key lock` and a presence. It goes on when nobody reads its standard output or its standard error. A process that it started and that has ended is not left in the table of processes. It ends within 5 seconds when it receives the signal SIGINT or SIGTERM, also while a request has no answer, and nothing listens at the port after that.

#### Scenario: The window ended while it stands

- **WHEN** `vault key stand first` stands, 1441 minutes pass after the presence with `keyMinutes: 1440` in the settings file, a program sends two requests while the prompt is shown, and the person then gives their presence
- **THEN** presence was asked once more and no more, without a new start, with a reason that holds `first`; each of the two requests was not sent on and received 503 with `retry-after` within 5 seconds; and a request that is sent after the presence to the same address with the same token is sent on

#### Scenario: The keys were locked while it stands

- **WHEN** `vault key lock` is run while `vault key stand first` stands, a program sends a request while the prompt is shown, and the person then gives their presence
- **THEN** presence was asked again, the request before the presence was not sent on and received 503 with `retry-after` within 5 seconds, and a request that is sent after it to the same address with the same token is sent on

#### Scenario: Another program wants the port while the keys are closed

- **WHEN** the keys close while `vault key stand first` stands, and another program tries to listen at the port while the prompt is shown, and again in the 60 seconds after a prompt that ended without a presence
- **THEN** that program cannot listen at the port either time, and a request that is sent after the presence is sent on by `vault key stand`

#### Scenario: An answer that the service holds when the keys close

- **WHEN** a program has sent a request through the standing address, the service has not answered it, and `vault key lock` is run, or the window ends
- **THEN** the connection of the program is ended within 5 seconds, presence is asked again, and after it a request to the same address is sent on

#### Scenario: A connection to the service that is not made when the keys close

- **WHEN** a program has sent a request through the standing address for a key whose service takes no connection, and `vault key lock` is run before that connection is made or refused
- **THEN** the connection of the program is ended within 5 seconds, a request that is sent then receives 503 with `retry-after` within 5 seconds, and presence is asked again

#### Scenario: Many connections at once

- **WHEN** `vault key stand first` is started with a limit of 256 open files, and 200 programs, one after another, each send a request through the standing address that the service takes and does not answer
- **THEN** the service holds the 200 requests at once, no program has an answer before the service ends its connection, and each has the 502 of a service that did not answer after that

#### Scenario: More connections than open files

- **WHEN** `vault key stand first` stands and programs open connections to the address until one is refused for want of an open file, and then close them
- **THEN** the keys are not closed, no presence is asked, and a request that is sent after that is sent on

#### Scenario: A process that holds the keys closed

- **WHEN** `vault key stand first` stands, the window ends while the command of a `vault key run` is still going, so that a process still holds the socket of the keys, and the person gives their presence at the prompt
- **THEN** presence was asked, the address of that run is ended as after a `vault key lock`, and a request that is sent to the standing address after the presence is sent on

#### Scenario: A process that holds a key of another device

- **WHEN** `vault key stand first` stands on a connected Mac with no `keyMinutes` in the settings file, another device gave `third`, which the vault file of the Mac does not hold, 100 minutes after the presence, the window ends, the person gives their presence at the prompt, and a run of `third` is started 490 minutes after the first presence
- **THEN** presence was asked once more, a request that is sent to the standing address after it is sent on, and the run of `third` starts its command without an approval of its own

#### Scenario: The prompt ends without a presence

- **WHEN** the keys close while `vault key stand first` stands, the program of presence ends with 3 at the first prompt and at the second, a program sends a request between the first prompt and the second, and the person gives their presence at the third
- **THEN** it did not end, the second prompt was asked 60 seconds after the first ended and the third 60 seconds after the second ended, the request between the prompts received 503 with `retry-after` within 5 seconds, no process that it started and that ended is left in the table of processes, and a request that is sent after the presence is sent on

#### Scenario: A key that is gone after a closing

- **WHEN** `first` is taken out of the vault while `vault key stand first` stands, the keys close, the person gives their presence, a program sends a request, `first` is then put back, and `vault key lock` and a presence follow
- **THEN** it did not end, the request received 503 with `retry-after` within 5 seconds, no presence was asked between the first presence after the closing and the lock, and a request that is sent after the last presence is sent on

#### Scenario: Nobody reads what it writes

- **WHEN** `vault key stand first` stands, the reading ends of its standard output and of its standard error are closed, and the keys close
- **THEN** it does not end, presence is asked, and a request that is sent while the keys are closed receives 503

#### Scenario: A signal

- **WHEN** `vault key stand first` stands and receives SIGTERM, or SIGINT, with no request going on, or with a request that the service has not answered
- **THEN** it ends within 5 seconds, and a connection to the port is refused after that

### Requirement: `vault key add --vault` writes the environment of a key

`vault key add <name> --vault --scheme <scheme> --url <address> --environment <word>` writes the word as the `environment` of the key. The word is of 1 to 32 characters, each a lower-case letter, a digit or a hyphen. A command without `--environment` writes a key without an `environment`. The command refuses a word of another form, and `vault login add` refuses `--environment`, before they ask for the master password, and they write nothing then.

#### Scenario: One name with a value for each environment

- **WHEN** a person runs `vault key add records --vault --scheme bearer --url https://api.example.com/` three times on a vault without an entry `records`, once with `--environment production`, once with `--environment staging` and once without `--environment`, and types another value each time
- **THEN** no command asks to confirm a change, and the vault holds three keys with the title `records`, one with the environment `production`, one with `staging` and one without `environment`, each with the value that was typed for it

#### Scenario: The forms that a word may have

- **WHEN** a person adds one key with `--environment 7`, one with `--environment eu-1` and one with a word of 32 letters
- **THEN** each key has the word as its `environment`

#### Scenario: A word of another form

- **WHEN** a person runs `vault key add records --vault --scheme bearer --url https://api.example.com/` with `--environment Production`, with `--environment pro_duction`, with an empty word, or with a word of 33 letters
- **THEN** the command ends with 1 and asks for no password, its message says which characters and how many an environment has, and the vault file is as it was

#### Scenario: An environment for a login

- **WHEN** a person runs `vault login add work-mail --environment production`
- **THEN** the command ends with 1 and asks for no password, its message says that an environment belongs to a key and names `vault key add --vault`, and the vault file is as it was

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

### Requirement: `vault key remove --vault` takes out the key of one environment

`vault key remove <name> --vault --environment <word>` takes out the key with that name and that environment, after the person confirmed a question that names both. `vault key remove <name> --vault` takes out the key of that name that has no environment, after the person confirmed a question that names it. The name counts in either case. A word after `--environment` that is no environment, the empty word among them, it refuses: it asks for nothing, changes nothing and ends with 1. When the name has keys and none of them is the one that the command names, it takes out nothing, and its message names the environments that the name has.

#### Scenario: One of two environments

- **WHEN** a person runs `vault key remove records --vault --environment staging` on a vault that holds the key `records` for `production` and for `staging`, and confirms
- **THEN** the question held `records` and `staging`, and the vault holds the key `records` of `production` with its value and no other entry `records`

#### Scenario: The entry without an environment

- **WHEN** a person runs `vault key remove records --vault` on a vault that holds the key `records` for `production`, listed first, and a key `records` without an environment, and confirms
- **THEN** the question held `records` and no environment, and the vault holds the key `records` of `production` and no other entry `records`

#### Scenario: A person who does not confirm a removal

- **WHEN** a person runs `vault key remove records --vault --environment staging` on a vault that holds that key, and does not confirm
- **THEN** the command does not end with 0, and the vault file is as it was

#### Scenario: An environment that the name does not have

- **WHEN** a person runs `vault key remove records --vault`, or `vault key remove records --vault --environment staging`, on a vault that holds the key `records` for `production` alone, or `vault key remove records --vault --environment preview` on one that holds it for `production` and for `staging`
- **THEN** the command ends with 1 and asks for no confirmation, its message names `--environment` and each environment that the name has, and the vault file is as it was

#### Scenario: A name in another case

- **WHEN** a person runs `vault key remove RECORDS --vault --environment staging` on a vault that holds the key `records` for `staging`, and confirms
- **THEN** the question held `records` and `staging`, and the vault holds no key `records`

#### Scenario: A word that is no environment

- **WHEN** a person runs `vault key remove records --vault` with `--environment Staging` and with `--environment ''` on a vault that holds the key `records` for `staging` and without an environment
- **THEN** each ends with 1 and asks for no password and no confirmation, and the vault file is as it was

### Requirement: `vault key add --vault` and `vault key remove --vault` change no key when two keys have the name and the environment

When two keys of the vault have the name that `vault key add <name> --vault --scheme <scheme>` or `vault key remove <name> --vault` gives, and both have the environment that it gives, or both have none for a command that gives none, the command ends with 1 and changes nothing. Its message says that two keys have that name, and that one of them is to be deleted in the extension.

#### Scenario: Two keys of one environment

- **WHEN** the vault holds two keys `records` of `staging`, and a person runs `vault key add records --vault --scheme bearer --url https://api.example.com/ --environment staging`, and `vault key remove records --vault --environment staging`
- **THEN** each command ends with 1 with that message, asks for no confirmation and no value of a key, and the vault file is as it was

#### Scenario: Two keys without an environment

- **WHEN** the vault holds two keys `records` without an environment, and a person runs `vault key add records --vault --scheme bearer --url https://api.example.com/`, and `vault key remove records --vault`
- **THEN** each command ends with 1 with that message, asks for no confirmation and no value of a key, and the vault file is as it was

### Requirement: A run with `--environment` names the key of that environment

`vault key run <name> --environment <environment> <variable of the address> <variable of the token> -- <command>` names the key that has the name and that environment. `--environment` stands once, after the name and before the variables, and before or after the names that follow `--then`. It holds for each name of the run. A run ends with 2, before a presence is asked, when `--environment` has no word after it, stands twice, or has a word after it that is not of the form of an environment.

#### Scenario: Two environments of one name

- **WHEN** the vault holds the key `records` for `production` and for `staging`, each with a value of its own, and `vault key run records --environment staging ADDRESS TOKEN -- <command>` is started and its command sends a request
- **THEN** the service receives the value of `staging`

#### Scenario: More keys of one environment

- **WHEN** the vault holds the keys `first` and `second`, each for `staging` and without an environment, and a run is started with `first --environment staging --then second`, and another with `first --then second --environment staging`, and the service answers 429 to the first request of each
- **THEN** the service receives, for each run, the value of `first` of `staging` and then the value of `second` of `staging`

#### Scenario: An `--environment` that names no environment

- **WHEN** a run is started with `records --environment -- <command>`, with `records --environment staging --environment production` before its variables, or with `records --environment Production` before its variables
- **THEN** the run ends with 2, no presence is asked, and the command is not started

### Requirement: A run is refused when its name has no key for its environment

When an open key has a name that a run which asks at the Mac gives, and none of the open keys with that name has the environment that the run asks for, the run ends with 1 and its command is not started. For a run without `--environment` that is a name whose keys all have an environment. The message holds that name and each environment that the open keys of that name have, says so when one of them has none, names `--environment` when the run was given none, and names `vault key lock`, after which a key that was just added is among the open keys. No request of any run is sent with the value of another environment.

#### Scenario: An environment that the name does not have

- **WHEN** the open keys of the name `records` are one for `production` and one for `staging`, and a run names `records --environment preview`
- **THEN** the run ends with 1, its message names `records`, `preview`, `production`, `staging` and `vault key lock`, and the command is not started

#### Scenario: No environment is asked for

- **WHEN** the one open key of the name `records` is of `production`, and a run names `records` without `--environment`
- **THEN** the run ends with 1, its message names `records`, `production` and `--environment`, and the command is not started

#### Scenario: A key without an environment

- **WHEN** the one open key of the name `records` has no environment, and a run names `records --environment production`
- **THEN** the run ends with 1, its message says that the key `records` has no environment, and the command is not started

#### Scenario: A later name without the environment

- **WHEN** `first` is an open key of `staging`, the one open key of the name `second` is of `production`, and a run names `first --environment staging --then second`
- **THEN** the run ends with 1, its message names `second` and `production`, and the command is not started

#### Scenario: Another environment on a connected Mac

- **WHEN** `records` of `production` is open on a connected Mac, a run of `records --environment staging` gets its approval, and its command sends a request
- **THEN** the service receives the value of `staging`, and no request with the value of `production`

### Requirement: A run of an asked key asks for the presence of a person for that key

When a run that asks at the Mac names an asked key that has no approval, macOS is made to ask for the presence of a person, with a reason that names the key and its environment, also while the keys are open. The presence is the approval of that key and of no other. A run that names more than one such key asks for each by itself, in the order of the run. The command starts only after each approval was given. A run whose names are refused while the keys are open asks for nothing. The process that holds the keys asks, whichever program speaks to it, and asks for nothing when `vault key run` tells it that the run asks another device.

#### Scenario: An asked key while the keys are open

- **WHEN** the keys were opened by a presence for `measuring-1`, and a run of `records --environment production`, an asked key, is started 10 minutes later and the person gives their presence
- **THEN** presence was asked once more, with a reason that holds `records` and `production`, and the command is started after it

#### Scenario: Another key of the same name

- **WHEN** the asked key `records` of `production` was approved, and a run of the asked key `records` of `staging` is started 1 minute later
- **THEN** presence is asked with a reason that holds `records` and `staging` before the command is started

#### Scenario: Two asked keys in one run

- **WHEN** the keys are open, and a run names `first --then second --then third`, of which `first` and `third` are asked keys without an approval, and the person gives their presence each time
- **THEN** presence was asked twice, first with a reason that holds `first` and then with one that holds `third`, and the command is started after the second

#### Scenario: Names that are refused

- **WHEN** the keys are open, and a run names an asked key and then `--then absent`, a name that no open key has
- **THEN** the run ends with 1, and no presence was asked

#### Scenario: A program that speaks to the process itself

- **WHEN** the keys are open, and a program other than `vault key run` asks the process that holds the keys for the address and the token of a run of an asked key without an approval
- **THEN** presence is asked for that key, and the program is given an address and a token only after it was given

#### Scenario: A run that asks another device while the keys are open

- **WHEN** a presence opened the keys of a connected Mac, a run of `records --environment production`, an asked key without an approval, is started, and the person approves it on another device
- **THEN** no further presence was asked, and the command is started

### Requirement: Other programs wait while the prompt for an asked key is shown

While macOS shows the prompt for an asked key, the process that holds the keys answers no other program, as while the keys are being opened: a run that names a key that is no added key, a `vault key state` and a `vault key lock` that are started then wait until the prompt has ended. A request of a run that is going on does not wait. A run whose names are each an added key asks that process nothing and does not wait, as the spec `keys-that-a-program-adds` says.

#### Scenario: Commands that are started during the prompt

- **WHEN** the keys are open, the prompt for an asked key is shown, a run of a key that is not asked and `vault key state` are started, and the person gives their presence 10 seconds later
- **THEN** neither the command of that run is started nor `vault key state` ends before the presence, and both go on as they do while the keys are open after it

#### Scenario: A lock during the prompt

- **WHEN** the keys are open, the prompt for an asked key is shown, `vault key lock` is started, and the person gives their presence 10 seconds later
- **THEN** `vault key lock` ends with 0 after the presence and not before, and no process holds the keys after it

#### Scenario: A request of a run that is going on

- **WHEN** the command of a run of a key that is not asked sends a request while the prompt for an asked key is shown
- **THEN** the request is sent on, and the command receives its answer before the prompt has ended

### Requirement: An asked key that was not approved ends its run and leaves the keys open

When the keys are open and the person refuses the prompt for an asked key, no presence file holds the id of the vault in use, the presence file no longer opens the vault, or the helper fails, the run ends as a run does for the same when the keys are not open. The keys stay open, and an approval that was given before holds.

#### Scenario: The person refuses

- **WHEN** the keys are open, a run names `first --then second`, two asked keys without an approval, and the person gives their presence for `first` and cancels the prompt for `second`
- **THEN** the run ends with 1 with the message of a run whose prompt was cancelled while the keys were not open, the command is not started, a run of a key that is not asked starts its command without a presence, and so does a run of `first`

#### Scenario: No presence can be given

- **WHEN** the keys are open, the asked key `first` was approved, a run of an asked key without an approval is started where the presence file was taken away, and another where the key that the presence file unwraps does not open the vault file
- **THEN** each run ends with 1, its message names `vault key enroll`, its command is not started, the first asks for no presence and names the path of the file of `vault` itself too, and after each a run of a key that is not asked and one of `first` start their commands without a presence

#### Scenario: The program that asks for the presence fails

- **WHEN** the keys are open, the asked key `first` was approved, a run of an asked key without an approval is started where the helper cannot be started, and another where it ends with a failure of its own
- **THEN** each run ends with 1, its message says what failed, its command is not started, and after each a run of a key that is not asked and one of `first` start their commands without a presence

### Requirement: An approval of an asked key holds for `askedMinutes`

An approval holds for 15 minutes, or for the number that `askedMinutes` of the settings file gives, from 1 to 480, counted from the moment at which it was given, on the clock of the day. Its length is the one that the settings file gave at that moment, and a later change of the file does not move its end. It ends before that when the keys close. A run of that key while its approval holds asks for no presence and does not lengthen it. A run after it asks again.

#### Scenario: Within the approval and after it

- **WHEN** an asked key was approved, no `askedMinutes` is in the settings file, and a run of the key is started 14 minutes after the approval and another 16 minutes after it
- **THEN** the first asks for no presence, and the second asks before its command is started

#### Scenario: Minutes from the settings file

- **WHEN** the settings file holds `askedMinutes: 60`, an asked key is approved, the file is then given `askedMinutes: 480`, and a run of the key is started 59 minutes after the approval and another 61 minutes after it
- **THEN** the first asks for no presence, and the second asks before its command is started

#### Scenario: The ends of the range of the minutes

- **WHEN** an asked key is approved with `askedMinutes: 1` in the settings file and a run of it is started 30 seconds after the approval and another 61 seconds after it, and with `askedMinutes: 480` and `keyMinutes: 1440` and a run is started 479 minutes after the approval and another 481 minutes after it
- **THEN** the first of each asks for no presence, and the second asks before its command is started

#### Scenario: The Mac slept within the approval

- **WHEN** the Mac sleeps for 20 minutes after an asked key was approved, with no `askedMinutes` in the settings file, and a run of the key is started when it wakes
- **THEN** presence is asked again before the command is started

#### Scenario: The keys close before the approval ends

- **WHEN** an asked key was approved, `vault key lock` is run, and a run of the key is started 1 minute after the approval; or the settings file holds `keyMinutes: 5`, and a run of an asked key is started 6 minutes after the presence that opened the keys and approved it
- **THEN** each asks for presence before its command is started

### Requirement: The presence that opens the keys approves the asked key that it named

When a run asked for the presence that opened the keys, with a reason that names an asked key and its environment, that presence is the approval of that key. An asked key that the reason did not name is asked for by itself.

#### Scenario: A run of an asked key while no process holds the keys

- **WHEN** no process holds the keys, and a run of an asked key is started, and the person gives their presence
- **THEN** presence was asked once, the command is started, and a run of a key that is not asked asks for no presence 60 minutes later

#### Scenario: A later name that is asked for

- **WHEN** no process holds the keys, a run names `first --then second`, of which `second` alone is an asked key, and the person gives their presence each time
- **THEN** presence was asked twice, first with a reason that holds `first` and then with one that holds `second`

### Requirement: The end of an approval closes a run of the key that is going on

A run that names an asked key is served until the first of the approvals of its asked keys ends, as they stood when the run was given its address. A request that its command sends after that is answered as one that is sent after the window ended: the command receives 403 with a body that says that the keys are closed, whichever key of the run is the current one, and no presence is asked. The answer to a request that was sent on before that is given to the command to its end. A later approval of the key does not open that run again. Other runs go on.

#### Scenario: A request after the approval ended

- **WHEN** the command of a run of an asked key, and the command of a run of a key that is not asked, each send a request 16 minutes after the asked key was approved, with no `askedMinutes` in the settings file
- **THEN** the first receives 403 with a body that says that the keys are closed, its service receives no request, no presence is asked, and the request of the second is sent on

#### Scenario: An answer that goes on when the approval ends

- **WHEN** the approval of the asked key of a run ends while the service sends the answer to a request of its command, and, for another request, after the request was sent on and before the service began its answer of 200
- **THEN** the command receives each answer whole

#### Scenario: Two approvals that end at different times

- **WHEN** `second` was approved 10 minutes before `first`, a run of `first --then second` was then started, and its command sends a request 16 minutes after the approval of `second`, with no `askedMinutes` in the settings file
- **THEN** the command receives 403, and the service receives no request

#### Scenario: A new approval while the run goes on

- **WHEN** the approval of an asked key ended while the command of a run of it is going, another run of the key is approved, and the command of the first run sends a request
- **THEN** the command of the first run receives 403, and a request of the second is sent on

### Requirement: An asked key that a code opened is open for `askedMinutes` after the code

A process that `vault part hold` started asks for no presence until its window has ended. The moment at which it opened the keys is the approval of each asked key of the vault, for the minutes that `askedMinutes` of the settings file gives then. After them a run of an asked key that asks at the Mac ends with 1 without asking for presence, its message says to open the keys with a new code of the authenticator app, and its command is not started, while the keys that are not asked stay open until the window ends. A new code is a new start of `vault part hold`, and so a new approval of each asked key.

#### Scenario: Within the minutes and after them

- **WHEN** `vault part hold` opened the keys, with no `keyMinutes` and no `askedMinutes` in the settings file, a run of an asked key is started 14 minutes after its line and another 16 minutes after it, and a run of a key that is not asked is started 16 minutes after it
- **THEN** no presence is asked, the first and the third start their commands, and the second ends with 1, its message says to give a new code, and its command is not started

#### Scenario: Minutes from the settings file for the keys of a code

- **WHEN** the settings file holds `askedMinutes: 60` when `vault part hold` opens the keys and is given `askedMinutes: 480` after its line, and runs of two asked keys, `first` and `second`, are started 59 minutes after the line and again 61 minutes after it
- **THEN** both runs at 59 minutes start their commands, and both at 61 minutes end with 1 with a message that says to give a new code

#### Scenario: A new code

- **WHEN** the minutes of the asked keys ended, `vault key lock` is run, `vault part hold` is started again with the key of the vault, and a run of an asked key is started
- **THEN** the command is started and no presence is asked

### Requirement: `askedMinutes` outside its range opens no key and approves none

When `askedMinutes` of the settings file is less than 1, more than 480 or no whole number, a run that would open the keys, and a run of an asked key that has no approval, end with 1 without asking for presence, and the message names `askedMinutes` and the range from 1 to 480. A run of a key that is open is started as before.

#### Scenario: The keys are not open

- **WHEN** the settings file holds `askedMinutes: 0`, or `askedMinutes: 481`, no process holds the keys, and a run of a key is started
- **THEN** the run ends with 1 without asking for presence, and its message names `askedMinutes` and the range from 1 to 480

#### Scenario: Minutes that are no whole number

- **WHEN** the settings file holds `askedMinutes: "60"`, or `askedMinutes: 1.5`, and a run of a key is started while no process holds the keys, and a run of an asked key without an approval while the keys are open
- **THEN** each run ends with 1 without asking for presence, and its message names `askedMinutes` and the range from 1 to 480

#### Scenario: The keys are open

- **WHEN** the settings file is given `askedMinutes: 481` while the keys are open, and a run of an asked key without an approval is started, a run of an asked key whose approval holds, and a run of a key that is not asked
- **THEN** the first ends with 1 without asking for presence, and its message names `askedMinutes` and the range from 1 to 480, and the second and the third start their commands without a presence

### Requirement: `vault key stand` refuses an asked key

When an asked key is among the keys that `vault key stand` names, it ends with 1, its message names that key and says to use it with `vault key run`, and nothing listens at the port. It asks for no approval of the key, also when the key has one. The process that holds the keys refuses it, whichever program asks for a standing address. A key that became an asked key while the address stands is refused when the keys are opened again, as a key is that is no longer in the vault.

#### Scenario: The keys are open

- **WHEN** the keys are open, and `vault key stand` is started with an asked key without an approval, with one that was approved 1 minute before, and with `first --then second`, of which `second` alone is an asked key
- **THEN** each ends with 1 without asking for presence, its message names the asked key and `vault key run`, and nothing listens at the port

#### Scenario: The keys are not open

- **WHEN** no process holds the keys, `vault key stand` is started with an asked key, the person gives their presence, and a run of that key is started 1 minute later
- **THEN** presence was asked once before `vault key stand` ended with 1 with that message, nothing listens at the port, and presence is asked again before the command of the run is started

#### Scenario: Another program asks for a standing address

- **WHEN** the keys are open, and a program other than `vault key stand` asks the process that holds the keys for a standing address of an asked key that was approved 1 minute before
- **THEN** the program is given no address, and no presence is asked

#### Scenario: A key that became an asked key while the address stands

- **WHEN** `vault key stand first` stands, `first` is given `level: asked` in the vault, a program sends a request, `vault key lock` is run, the person gives their presence, and the program sends a second request
- **THEN** the first request was sent on, `vault key stand` did not end, it wrote the refusal to its standard error, the second request received 503 with `retry-after`, and no further presence was asked

### Requirement: A run on a Mac without a presence file says to give a new code when it ended an older process

When `vault key run` or `vault key stand` ended a process from before the environments and the levels, and no presence file holds the id of the vault in use, no presence can be asked. It ends with 1, and its message says to open the keys with a new code of the authenticator app, beside what it says of `vault key enroll`.

#### Scenario: A code opened the keys and no presence can be asked

- **WHEN** a process from before the environments and the levels, which a code started, holds the keys, no presence file holds the id of the vault in use, and a run is started, and in another case `vault key stand first`
- **THEN** each ends with 1 without asking for presence, its message says that the keys were closed because of an update and to give a new code, and names `vault key enroll`, no command is started, nothing listens at the port of the standing address, and the process has ended

#### Scenario: A presence opened the keys and the presence file is gone

- **WHEN** a process from before the environments and the levels, which a presence opened, holds the keys, the presence file is taken away, and a run is started
- **THEN** it ends with 1 without asking for presence, its message says to give a new code and names `vault key enroll`, the command is not started, and the process has ended

#### Scenario: A new code after the update

- **WHEN** a process from before the environments and the levels, which a code started, holds the keys, `vault key lock` is run, `vault part hold` is started with the key of the vault, and a run of a key is started
- **THEN** `vault key lock` ends with 0, the command of the run is started, no presence is asked, and the run says nothing of an update

### Requirement: An older process that does not end ends the run

When a process from before the environments and the levels has not ended within 10 seconds after `vault key run`, `vault key stand` or `vault part hold` told it to close, that command ends with 1 without asking for presence, its message says that the older process still holds the keys and to start again, and no command is started.

#### Scenario: A process that ends late

- **WHEN** a run, and in other cases `vault key stand first` and `vault part hold` with the key of the vault, is started while a process holds the keys that knows no environment and ends 8 seconds after it was told to close, and the person gives their presence where it is asked
- **THEN** the run and the standing address asked for presence after that process had ended, the command is started, a request to the standing address is sent on, and `vault part hold` asked for none and writes that the keys are open

#### Scenario: A process that goes on

- **WHEN** a run, and in other cases `vault key stand first` and `vault part hold` with the key of the vault, is started while a process holds the keys that knows no environment and goes on after it was told to close
- **THEN** each ends with 1 within 15 seconds, its message says so, no presence was asked, no command is started, and nothing listens at the port of the standing address

### Requirement: A request of a program from before the environments is served as one without an environment

The process that holds the keys serves a program from before the environments and the levels, such as a standing address that was started before an install and goes on after it, as it serves a run or a standing address that asks for no environment. The level of a key holds for it.

#### Scenario: A run of a program from before the environments

- **WHEN** a program from before the environments asks for a run of `records`, once with one name and once with a further name, while each name has an open key of `production` and one without an environment, and the one of `records` without an environment is an asked key without an approval
- **THEN** presence is asked for `records` once, and each run is given the keys without an environment

#### Scenario: A name whose keys all have an environment

- **WHEN** a program from before the environments asks for a run of `records`, whose one open key is of `production`
- **THEN** the run is refused, and it is given no address and no token

#### Scenario: A standing address of a program from before the environments

- **WHEN** a standing address from before the environments asks for the keys again, once with a name that has an open key without an environment and once with one whose key is an asked key
- **THEN** the first stands with the key without an environment, and the second is refused

### Requirement: Each run leaves a line in the record file before its first request

The process that holds the keys appends a line to the record file for each run that it lets through and for each run that it refuses, whichever program asked it. The line of a run that asked another device and got no key from it is written by `vault key run`, before it ends. The process writes the line of a run that it lets through before it gives the run its address and its token, and the line of a refused run before it answers the refusal. Each program that writes to the record file holds a lock of it for its write, so that no line which another writes at that time is lost. The record file is `vault-key-record.jsonl` in the folder of the settings file.

#### Scenario: A run that is let through

- **WHEN** a run of a key is started, and its command reads the record file before it sends a request
- **THEN** the command finds one more line than before the run, and that line is the one of this run

#### Scenario: A run that was refused

- **WHEN** a run names `absent` and no open key has that name, and another run is started whose prompt the person cancels
- **THEN** the record file holds one more line when the first has ended, and one more when the second has ended

#### Scenario: A program that speaks to the process itself

- **WHEN** a program other than `vault key run` asks the process for the address and the token of a run of an open key, and receives them
- **THEN** the record file holds one more line than before, without a program

#### Scenario: A run that another device refused

- **WHEN** no process holds the keys of a connected Mac, and the person refuses the approval of a run on another device
- **THEN** the record file holds one more line when the run has ended, and no process holds the keys

#### Scenario: Two programs that write at one time

- **WHEN** the record file of a connected Mac holds 10,000 lines, and while the process that holds the keys lets 100 runs through, 100 further runs end because their question is too long
- **THEN** the record file holds 10,000 lines, and among them the first line of each of the 200 runs

### Requirement: The end of a run leaves a second line

When a run that was let through ends, the process that holds the keys appends a line of its end to the record file. `vault key run` tells the process the status of the run and waits for that line before it ends. A program that closes its connection without telling a status ends its run with that. When the keys are closed by `vault key lock` while a run goes on, it writes the line then, and no further one when the command ends. A process that is killed writes no line of the end.

#### Scenario: A run that was served

- **WHEN** the command of a run ends, and the run with it
- **THEN** the record file holds two lines of the run, and it held one while the command was going

#### Scenario: A run that goes on past the end of the window

- **WHEN** the command of a run sends one request within the window and goes on until 10 minutes after the window ended
- **THEN** the record file holds one line of the run when the window ended, and the line of its end with 1 request when the run has ended

#### Scenario: The keys are locked while a run goes on

- **WHEN** the command of a run sent one request that was sent on, and `vault key lock` is run while the command goes on
- **THEN** the record file holds the line of the end of that run when the process that held the keys has ended, with 1 request and without a status, and no third line of the run after the command ended

#### Scenario: A program that closes its connection

- **WHEN** a program other than `vault key run` was given the address and the token of a run, and closes its connection without telling a status
- **THEN** the record file holds the line of the end of that run within one second, without a status

#### Scenario: The process is killed

- **WHEN** the process that holds the keys receives SIGKILL while a run goes on
- **THEN** the record file holds the first line of the run and no line of its end

### Requirement: A line of an end that cannot be written is told and changes no status

When the line of the end of a run cannot be written, the process that holds the keys tells `vault key run` so. `vault key run` then writes one line to its standard error, which says that the end of the run was not recorded and names the record file, and ends with the status that it ends with when the line is written. For the line of the end of a standing address it tells `vault key stand`, which writes the same line to its standard error, and goes on or ends as it does when the line is written.

#### Scenario: A record file that can no longer be written

- **WHEN** the record file is made one that cannot be written while the command of a run goes, and the command ends with 0, and in another run with 7
- **THEN** the first run ends with 0 and the second with 7, each with one line on its standard error that names the path of the record file

#### Scenario: A record file that can no longer be written while an address stands

- **WHEN** the record file is made one that cannot be written while `vault key stand first` stands, and `vault key lock` is run, and in another case `vault key stand` receives SIGTERM
- **THEN** each time the standard error of `vault key stand` holds one line that says that the end was not recorded and names the path of the record file, and it does not end in the first case and ends within 5 seconds in the second

### Requirement: The first line of a run says which keys it uses, how and for which program

The line that is written when a run is let through or refused is one JSON object with these fields:

- `id`: the identifier of the run, 16 hexadecimal digits, which no other run has and which is no part of the token of the run.
- `time`: when the run was let through or refused, in UTC, in the form `2026-12-22T09:00:00Z`.
- `act`: `run`, or `stand` for a standing address.
- `environment`: the environment that the run asked for, or null when it asked for none.
- `keys`: an object for each name of the run, in its order, with `name`, `level`, which is `asked` or `open`, and `by`, which is `added` for an added key of the Mac and `added-as-a-value` for one of the scheme `variable`, `allowed` for an allowed key of the spec `keys-allowed-to-a-computer` and `allowed-as-a-value` for one of the scheme `variable`, each of these with the `level` `open`, `device` for a key that another device gave, `code` for another key when a code opened the keys, and else `presence` for an asked key and `window` for another. In the line of a refused run `level` and `by` are null.
- `refused`: null, or one word for the reason of the refusal.
- `program`: the file name of the program that the run starts, or was to start when it was refused, without its folder and without an argument, or null when the process was not told one.

#### Scenario: A run of an asked key

- **WHEN** a run of the asked key `records` of `production` is let through at 09:00:00 UTC on 2026-12-22 after a presence, and starts `/usr/bin/curl` with arguments
- **THEN** its first line holds an `id` of 16 hexadecimal digits, the time `2026-12-22T09:00:00Z`, `run`, the environment `production`, one key with the name `records`, the level `asked` and `presence`, null for `refused`, and the program `curl`

#### Scenario: Keys that are not asked for

- **WHEN** a run of `first --then second`, two keys without an environment and without a level, is let through while the keys are open by a presence
- **THEN** its first line holds null for `environment`, and the keys `first` and `second` in that order, each with the level `open` and `window`

#### Scenario: Keys that a code opened

- **WHEN** `vault part hold` opened the keys, and a run of an asked key and a run of another key are started
- **THEN** the first line of each holds `code` for its key

#### Scenario: A key that a device gave

- **WHEN** a run of the asked key `records` of `production` on a connected Mac is let through after another device gave the key
- **THEN** its first line holds the level `asked` and `device` for its key

#### Scenario: A key that a device gave beside one that a code opened

- **WHEN** `vault part hold` opened the keys of a connected Mac, another device gave `third`, which is no asked key and which the vault file of the Mac does not hold, and a run of `first --then third` is let through
- **THEN** its first line holds `code` for `first`, and the level `open` and `device` for `third`

#### Scenario: The identifiers of two runs

- **WHEN** two runs of `first` are let through
- **THEN** the `id` of the one differs from that of the other, and the token of neither run holds its `id`

#### Scenario: A standing address and a program that tells no name

- **WHEN** `vault key stand first` begins to serve, and a program other than `vault key run` is given the address and the token of a run without telling the name of a program
- **THEN** the first line of the standing address holds `stand` and that of the run holds `run`, and each holds null for `program`

#### Scenario: The time of a refusal

- **WHEN** a run is started at 09:00:00 UTC on 2026-12-22 while the keys are not open, and the person cancels the prompt at 09:00:20
- **THEN** its line holds the time `2026-12-22T09:00:20Z`

#### Scenario: The word of each refusal

- **WHEN** runs are refused, one after another, because no presence file holds the id of the vault, the person cancelled the prompt, the presence file does not open the vault file, no open key has the name, the name has no key for the environment, two open keys have the name, a name is given twice, the keys of the run differ in their address, the minutes of an asked key that a code opened have ended, `keyMinutes` or `askedMinutes` is outside its range, the program of the presence failed, a program other than `vault key run` asked for a run while the keys were not open, and `vault key stand` named an asked key
- **THEN** their lines hold in that order `not-enrolled`, `presence-refused`, `presence-stale`, `no-key`, `no-key-for-the-environment`, `two-keys`, `named-twice`, `keys-differ`, `new-code-needed`, `minutes-out-of-range`, `trouble`, `keys-not-open` and `asked-key`, each with null for the `level` and the `by` of each key, each but the last two with the file name of the program that `vault key run` was to start, and the record file holds no line of an end of one of them

#### Scenario: An added key

- **WHEN** a run of an added key of the Mac is let through while no process held keys, and in another run after a code opened the keys of the vault
- **THEN** each line holds that key with `open` and `added`

#### Scenario: An added key of the scheme `variable`

- **WHEN** a run of an added key of the scheme `variable` is let through
- **THEN** its line holds that key with `open` and `added-as-a-value`

#### Scenario: An allowed key

- **WHEN** a run of `first`, which is allowed to a connected Mac, is let through, in another run `first --then second`, of which `second` is an added key, and in a third `first --then third`, of which a device gave `third`
- **THEN** the first line of each holds `first` with `open` and `allowed`, that of the second holds `second` with `added`, and that of the third `third` with `device`

#### Scenario: An allowed key of the scheme `variable`

- **WHEN** a run of `database`, which is allowed to a connected Mac and has the scheme `variable`, is let through with one variable, and in another run the key of that name of a further account is
- **THEN** the line of each holds `database` with `open` and `allowed-as-a-value`, and that of the second holds the address of the person of the further account

### Requirement: The line of an end says how many requests were sent on and with which status the run ended

The line of the end of a run is one JSON object with these fields:

- `id`: the identifier that the first line of the run holds.
- `time`: when the run ended, or when the keys were closed while it went on, in UTC, in the form of the first line.
- `requests`: how many requests of the run were sent on. A request that is sent again with a further key counts once, and one that is refused does not count.
- `status`: the status that the run ended with, or null for a standing address and for a run whose status the process was not told.

#### Scenario: A request that is answered and one that is refused

- **WHEN** the command of a run sends one request that the service answers and one that is refused with 403 for its path, and the run ends with 7 at 09:05:00 UTC on 2026-12-22
- **THEN** the line of its end holds the `id` of its first line, the time `2026-12-22T09:05:00Z`, 1 request and the status 7

#### Scenario: A request that is sent again with a further key

- **WHEN** the service answers 429 to the one request of a run of `first --then second` with the value of `first` and 200 with the value of `second`, and the run ends with 0
- **THEN** the line of its end holds 1 request and the status 0

#### Scenario: Two runs at a time

- **WHEN** a run is started, a second is started, the first ends with 1, and the second ends with 2
- **THEN** the two first lines hold two identifiers, the line of an end with the identifier of the first run holds the status 1, and that with the identifier of the second holds 2

### Requirement: A standing address leaves its two lines for each time that it stood

A standing address is recorded as a run is: its first line is written each time before it begins to serve, and the line of its end each time that it closes or ends, with the requests that were sent on since it last began to serve.

#### Scenario: An address that closed and served again

- **WHEN** `vault key stand first` stands, two requests are sent on, `vault key lock` is run, the person gives their presence, one request is sent on, and `vault key stand` is ended by SIGTERM
- **THEN** the record file holds four more lines, a first line with `stand` and the key `first`, the line of its end with 2 requests and null for `status`, a first line with another `id`, and the line of its end with 1 request and null for `status`

### Requirement: A standing address that is refused again for the same reason adds no line

A refusal of a standing address gets a line. It gets none when the last line of the record file is a refusal of a standing address with the same keys, the same environment and the same reason.

#### Scenario: The same refusal again and again

- **WHEN** the keys close while `vault key stand first` stands, and the person cancels its prompt three times
- **THEN** the record file holds one line with `stand` and `presence-refused` for the three

#### Scenario: Another line between two refusals

- **WHEN** a prompt of `vault key stand first` was cancelled, a run is refused after it, and the next prompt of `vault key stand first` is cancelled
- **THEN** the record file holds a line for each of the three

#### Scenario: Refusals that differ

- **WHEN** no presence file holds the id of the vault in use, and `vault key stand first`, `vault key stand second` and `vault key stand second --environment staging` are started one after another, a presence file is then written, and the prompt of a second `vault key stand second --environment staging` is cancelled
- **THEN** the record file holds four more lines, one for each

### Requirement: The record holds no secret, no address of a run and no argument

No line of the record file holds the value of a key, the access key id of a key, the key of the vault, the master password, the token or the address of a run, the token of the settings file, an argument of a command, a path, a header or a body of a request, or the user name or the password of a login.

#### Scenario: What a line leaves out

- **WHEN** a run of a key with the scheme `sigv4` starts a command with the argument `an-argument-of-the-command`, the command sends `PUT /records/a-path-of-the-request` with a header and a body of known texts, the run ends, a run that names `absent` is refused with the same command, and a standing address is served and ended
- **THEN** the record file holds no part of 8 characters or more of the value of a key, of the key of the vault in base64 or in hexadecimal, of the master password, or of the token of the run or of the settings file, and neither the access key id, nor the port of the run, nor any of those texts of the command and of its request

#### Scenario: What the line of a login leaves out

- **WHEN** another device gave a login, and it was given again while the process held it
- **THEN** the record file holds neither its user name nor a part of 8 characters or more of its password

### Requirement: The record file is read by its owner alone

The process that holds the keys gives the record file the mode 0600 each time it writes to it.

#### Scenario: A new record file

- **WHEN** no record file exists, and a run is let through
- **THEN** the record file has the mode 0600 while the command of the run goes

#### Scenario: A record file that was wider

- **WHEN** the record file is given the mode 0644 while the command of a run goes, and the run ends, and it is given that mode again, and another run is let through
- **THEN** the record file has the mode 0600 after the end of the first run, and while the command of the second goes

### Requirement: The record file keeps the newest 10,000 lines

When a line, a first one or one of an end, is written to a record file that holds 10,000 lines or more, the oldest lines are taken out, whichever run they are of, so that the file holds 10,000 lines with the new one.

#### Scenario: A full record file

- **WHEN** the record file holds 10,000 lines, and a run is let through and ends
- **THEN** it holds 10,000 lines, the first is the one that was the third, and the last two are the lines of that run

#### Scenario: One line below the bound

- **WHEN** the record file holds 9,999 lines, and a run is refused
- **THEN** it holds 10,000 lines, and the first is the one that was the first

#### Scenario: More lines than the bound

- **WHEN** the record file holds 10,500 lines, and a run is refused
- **THEN** it holds 10,000 lines, the first is the one that was the 502nd, and the last is the line of that run

#### Scenario: A run that is longer than the record

- **WHEN** a run is let through, 10,000 lines are written after its first line, and the run ends
- **THEN** the record file holds 10,000 lines, the last is the line of its end, and no other line holds its `id`

### Requirement: A run that could not be recorded is not let through

Before it asks for presence, the process that holds the keys opens the record file for writing, and it gives a run or a standing address its address only after it wrote the first line. When it cannot open the file or cannot write that line, it refuses the run or the standing address, whichever program asks, and its answer names the record file. `vault key run`, and `vault key stand` at its start, then end with 1 with that message, and no command is started.

#### Scenario: A record file that cannot be opened

- **WHEN** a folder has the name of the record file, or the record file cannot be written, and a run and a `vault key stand` are started, once while the keys are open and once while no process holds them
- **THEN** each ends with 1 without asking for presence, its message names the path of the record file, no command is started, and nothing listens at the port of the standing address

#### Scenario: A line that cannot be written

- **WHEN** the record file can be opened for writing and the disk that holds it is full, and a run of an open key is started
- **THEN** the run ends with 1, its message names the path of the record file, and the command is not started

#### Scenario: Another program asks for a run that cannot be recorded

- **WHEN** the keys are open, the record file cannot be written, and a program other than `vault key run` asks the process for the address and the token of a run, and for a standing address
- **THEN** each answer is a refusal that names the path of the record file, and holds no address and no token

### Requirement: `vault key record` prints the last lines of the record

`vault key record` writes the last 20 lines of the record file to its standard output, as they stand in the file and in their order, and ends with 0. `vault key record --last <count>` writes as many as the count says, from 1 to 10,000, or each line when the file holds fewer. When the file does not exist or is empty, it writes nothing to its standard output, says on its standard error that no run is recorded, and ends with 0. When the file exists and cannot be read, it writes nothing to its standard output, names the file on its standard error, and ends with 1. For any other word after `record`, and for a count of another form, it ends with 2. It starts no process and asks for no presence.

#### Scenario: Without a count

- **WHEN** the record file holds 30 lines, and `vault key record` is run while no process holds the keys
- **THEN** it ends with 0, its standard output holds the last 20 lines of the file in their order, no process holds the keys after it, and no presence was asked

#### Scenario: With a count

- **WHEN** the record file holds 30 lines, and `vault key record --last 1`, `vault key record --last 25` and `vault key record --last 10000` are run
- **THEN** the first writes the last line, the second the last 25 lines, and the third the 30

#### Scenario: No record

- **WHEN** no record file exists, or it is empty, and `vault key record` is run
- **THEN** it ends with 0, its standard output is empty, and its standard error says that no run is recorded

#### Scenario: A record file that cannot be read

- **WHEN** the record file has the mode 0000, or a folder has its name, and `vault key record` is run
- **THEN** it ends with 1, its standard output is empty, and its standard error holds the path of the record file and does not say that no run is recorded

#### Scenario: Another word

- **WHEN** `vault key record` is run with `--last`, with `--last 0`, with `--last 10001`, with `--last many`, or with `records`
- **THEN** it ends with 2, shows how it is used, and writes no line of the record

### Requirement: The edit screen of a key shows no control for its environment

The edit screen that the extension shows for a key has no field, no list and no button for the `environment` of the key.

#### Scenario: The edit screen of a key with both

- **WHEN** a person opens the edit screen of a key with the environment `production` and `level: asked`, and that of a key with neither, on a device that shares the entries of no company, where no issuer serves the two keys, no use of them was recorded and neither holds an earlier value or a passkey
- **THEN** each of the two screens shows the fields `이름`, `사이트 주소`, `아이디`, `새 비밀번호` and `메모`, the lists `종류` and `쓸 때 확인`, the buttons `삭제`, `다른 기기로 보내기`, `취소` and `저장`, and no other control, and no control of the first has `production` or `asked` as its value

### Requirement: A maker is given to no command

A maker is a key with which the vault makes other keys of the same service. No run, no standing address and no approval SHALL get its value: the process that holds the keys SHALL take the entry as no key, and a device that is asked for it SHALL answer as for a name that no key of its vault has.

#### Scenario: A run that names a maker

- **WHEN** a vault holds the key `records` and the maker `records-maker`, a run names `records-maker`, and `vault key stand` names it
- **THEN** each ends with 1, its message names `records-maker`, no command is started, and no address stands

#### Scenario: A key and a maker of one name

- **WHEN** a vault holds a key and a maker that are both named `records` and have no environment, and the command of a run of `records` sends a request
- **THEN** the service receives the value of the key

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

### Requirement: `vault key` does its act in the process of `vault`

On macOS and on Linux, `vault key <act>`, for the acts `add`, `list` and `remove` without `--vault` among the words after them, and for `run`, `stand`, `record`, `state`, `lock` and `enroll` with whatever words, SHALL do the act in the process that `vault` was started as, with its parent, its environment, its working folder, its terminal and its streams. The act SHALL take each word that follows it as it was given and in their order, and `vault` SHALL read none of them before it, other than a first one that asks for the help and `--vault` at the first three acts. It SHALL start no file named `vault-key`. What started `vault` SHALL get the status that the requirements of the act give, or the signal that ended the act. What the act writes SHALL not begin with `vault: `, with which the messages of the other commands begin.

#### Scenario: The words of a run

- **WHEN** a key `records` of `production` is open and `vault key run records --environment production ADDRESS TOKEN -- sh -c 'echo "a b"' '' --vault` is run
- **THEN** `sh` is started with the words `-c`, `echo "a b"`, an empty word and `--vault`, in that order, and with the variables `ADDRESS` and `TOKEN`

#### Scenario: Each act

- **WHEN** on a computer whose keys are not open, `vault key add records --scheme variable` with a value piped into it, `vault key list`, `vault key run records VALUE -- true`, `vault key record`, `vault key state`, `vault key lock`, `vault key stand records` and `vault key remove records` are run in that order, and then `vault key list`
- **THEN** the add ends with 0, the list names `records`, the run ends with 0, the record holds the line of the add and the line of the run, the state ends with 3, the lock ends with 0, the standing address ends with 2, the removal ends with 0, and the last list names no key

#### Scenario: The enrollment

- **WHEN** `vault key enroll` is run in a terminal and the master password of the vault is typed, and `vault key enroll x` is run
- **THEN** the first ends with 0 and the presence file holds the id of the vault, and the second ends with 2 and writes no presence file

#### Scenario: A word of the help that is not the first

- **WHEN** `vault key remove records --help` and `vault key remove records -h` are run while an added key `records` is there
- **THEN** each ends with 2, writes nothing on the standard output, and `vault key list` still names `records`

#### Scenario: A word of the help that is the first

- **WHEN** `vault key run --help` and `vault key run -h x` are run
- **THEN** each prints the lines of the help for the group `key` and ends with 0

#### Scenario: The status of an act

- **WHEN** a program starts `vault key state` while no process holds the keys, and `vault key run` of an open key with a command that ends with 7
- **THEN** the program gets the status 3 of the first and 7 of the second

#### Scenario: A signal that ends an act

- **WHEN** `vault key stand records` serves its address and gets the signal 15
- **THEN** what started `vault` gets a process that the signal 15 ended

#### Scenario: A value on the standard input

- **WHEN** `vault key add records --scheme bearer --url https://example.com` is run with a value piped into it
- **THEN** a run of `records` sends its requests with that value

#### Scenario: What an act has of `vault`

- **WHEN** `vault key run records VALUE -- <command>` of an added key of the scheme `variable` is run in a terminal, in a folder that is not the folder of `vault`, with a variable `MARK` that holds `1`, and with its standard output and its standard error each sent to a file
- **THEN** the command runs in that folder, has `MARK` with `1`, has that terminal as its controlling terminal, and what it writes on its standard output and on its standard error is in those two files

#### Scenario: The process and its parent

- **WHEN** a program named `claude` starts `vault key add records --scheme variable` with a value piped into it
- **THEN** the line of the add in the record file holds `claude` as its `program`

#### Scenario: Programs named `vault-key`

- **WHEN** `vault` is started through a link to a link in another folder, a program `vault-key` is in that folder, one is beside the file of `vault` and one is first on the `PATH`, and each of the nine acts is run, `vault key run` once with an added key and once with a key of the vault while no process holds the keys
- **THEN** none of the three programs was started, and each act ends as it does without them

#### Scenario: `--vault` at another act

- **WHEN** `vault key run records --vault ADDRESS TOKEN -- true`, `vault key stand records --vault`, `vault key record --vault`, `vault key state --vault`, `vault key lock --vault` and `vault key enroll --vault` are run
- **THEN** each ends with 2, writes nothing on the standard output, and opens neither the terminal nor the file of the vault

#### Scenario: The lines of a refusal

- **WHEN** `vault key lock x` is run, and `vault key run records ADDRESS TOKEN -- true` where no presence file holds the id of the vault
- **THEN** each writes its message on the standard error, and no line of it begins with `vault: `

### Requirement: `vault key` refuses a word that is no act

`vault key` with a first word that is none of the nine acts, and none of `help`, `--help` and `-h`, SHALL write the forms of the nine commands on the standard error, end with 64 and start nothing, whatever words follow, a word of the help among them.

#### Scenario: A word that is no act

- **WHEN** `vault key show`, `vault key added`, `vault key Run`, `vault key ''`, `vault key show records` and `vault key show --help` are run while no process holds the keys
- **THEN** each writes the forms of the nine commands on the standard error and nothing on the standard output, ends with 64, and no process holds the keys after it

#### Scenario: The word `help` after an act

- **WHEN** `vault key run help VALUE -- <command>` and then `vault key remove help` are run while an added key `help` of the scheme `variable` is there
- **THEN** the command gets the value of that key, the key is taken away after it, and `vault` prints no line of the help

### Requirement: `vault key` is of macOS and of Linux

On Windows, `vault key <act>` SHALL write `vault key 는 macOS 와 Linux 에서 씁니다. Windows 에서는 WSL 안에서 쓰세요.` on the standard error, end with 1 and start nothing. This does not hold for `add`, `list` and `remove` with `--vault`, which are commands on the file of the vault. The help of the group is printed on Windows as on each system.

#### Scenario: Windows

- **WHEN** each of the nine acts is run as `vault key <act> records` on Windows, where a program `vault-key-presence.exe` is beside `vault` and one named `wsl.exe` is in the folder that is first on the `PATH`
- **THEN** each writes that sentence on the standard error and nothing on the standard output, and ends with 1, and neither of the two programs was started

#### Scenario: The help on Windows

- **WHEN** `vault key`, `vault key --help` and `vault key run --help` are run on Windows
- **THEN** each prints the lines of the group and ends with 0

### Requirement: `vault key` names the install on Linux when `vault-key-presence` is not beside `vault`

On Linux, where the folder that holds the file of `vault` itself holds no file `vault-key-presence`, or a link of that name whose target is gone, `vault key <act>` SHALL end with 1 before it reads a file, the terminal or its standard input and before it asks anything. It SHALL write nothing on the standard output, and on the standard error the one line `vault: vault-key-presence 가 설치되어 있지 않습니다. vault 저장소의 scripts/install-in-wsl.sh 로 설치하세요`. This holds for each of the nine acts, also for one that starts no `vault-key-presence` and for `add`, which leaves the value on its standard input unread, and not for `add`, `list` and `remove` with `--vault`. Where the file is there and the system does not start it, an act that starts it SHALL end with 1 and write on the standard error the reason that the system gives, and an act that does not start it SHALL go on. On macOS each act SHALL begin whether such a file is there or not.

#### Scenario: No file on macOS

- **WHEN** no file `vault-key-presence` is beside `vault` on macOS, no process holds the keys and no key was added, and `vault key list`, `vault key state`, `vault key lock x`, `vault key enroll x`, `vault key add` and `vault key remove` without a name, `vault key stand` without a name, `vault key record x`, and `vault key run records ADDRESS TOKEN -- true` without a presence file are run
- **THEN** the first ends with 0, the second with 3, the last with 1 and a message that names `vault key enroll`, and each other one with 2, and no output names `vault-key-presence` or a script of the install

#### Scenario: A file on macOS

- **WHEN** a program `vault-key-presence` that leaves a mark is beside `vault` on macOS, and the nine commands of the scenario "No file on macOS" are run in the same state
- **THEN** each writes the same output and ends with the same status as without that file, and no mark is there

#### Scenario: No file on Linux

- **WHEN** each of the nine acts is run as `vault key <act> records` on Linux, once with no file `vault-key-presence` beside `vault` and once with a link of that name whose target is gone
- **THEN** each ends with 1, writes nothing on the standard output, and writes on the standard error that line and no other

#### Scenario: A link to `vault`

- **WHEN** `vault key list` is run on Linux through a link to `vault`, once where `vault-key-presence` is beside the file of `vault` and not beside the link, and once where it is beside the link and not beside the file
- **THEN** the first ends with 0, and the second ends with 1 and writes that line

#### Scenario: A file that may not be run

- **WHEN** on Linux the file `vault-key-presence` beside `vault` has the mode 644, no key was added, and `vault key list` and `vault key add records --scheme variable` with a value piped into it are run
- **THEN** the list ends with 0, and the add ends with 1, adds no key, and its message on the standard error holds the words of the system for a file that may not be run

#### Scenario: An act that asks for the master password

- **WHEN** `vault key enroll` is run on Linux in a terminal, where `VAULT_FILE` names a named pipe into which nobody writes, and no file `vault-key-presence` is beside `vault`
- **THEN** it ends with 1 at once, the terminal shows that line and no prompt, and no presence file was written

#### Scenario: Acts that ask nothing

- **WHEN** on Linux a process holds the keys open, no file `vault-key-presence` is beside `vault`, and `vault key lock`, and `vault key add records --scheme variable`, once with a standard input into which nobody writes and once with a value in a pipe, are run
- **THEN** each ends with 1 at once and writes that line, the process still holds the keys open, no key was added, and the pipe still holds the whole value

#### Scenario: An act with `--vault`

- **WHEN** `vault key list --vault` is run on Linux in a terminal, no file `vault-key-presence` is beside `vault`, and the person types the master password
- **THEN** it ends with 0 and names the keys of the file of the vault

### Requirement: The refusals of `vault key` come in one order

Where more than one refusal of `vault key` holds, it gives the first of these: the word that is no act, the system that is Windows, `vault-key-presence` that is not beside `vault` on Linux, the words that the act does not take, a word that is no UTF-8.

#### Scenario: Two refusals at once

- **WHEN** `vault key show` is run on Windows, `vault key show` on Linux without `vault-key-presence` beside `vault`, `vault key lock x` on Windows, and on Linux without that file `vault key lock x` and `vault key run records ADDRESS TOKEN -- printf` with one more word that is the one byte `0xff`
- **THEN** the first and the second end with 64, the third ends with 1 and the message of macOS and of Linux, and the fourth and the fifth end with 1 and write the line that names `scripts/install-in-wsl.sh` and no other

### Requirement: `vault key` takes no word that is no UTF-8

On macOS, and on Linux where `vault-key-presence` is beside `vault`, `vault key <act>`, other than `add`, `list` and `remove` with `--vault`, with the words that the act takes, one of which is no UTF-8, wherever it stands, a word of the command of a run among them, SHALL do nothing, write `UTF-8 이 아닌 단어는 받지 않습니다.` on the standard error and end with 2. Words that the act does not take are refused as such, whether one of them is UTF-8 or not.

#### Scenario: A word of a command that is no UTF-8

- **WHEN** on macOS, and on Linux where `vault-key-presence` is beside `vault`, `vault key run records ADDRESS TOKEN -- printf` is run with one more word that is the one byte `0xff`, and `vault key run <name> ADDRESS TOKEN -- printf` and `vault key stand <name>` with that byte as the name
- **THEN** each ends with 2, writes that sentence on the standard error and starts no command, and nothing listens at the port of the standing address

#### Scenario: Such a word where the act takes no word

- **WHEN** on macOS, and on Linux where `vault-key-presence` is beside `vault`, `vault key lock` is run with one more word that is the one byte `0xff`
- **THEN** it ends with 2 and writes the line of a misuse of `lock`, and not that sentence

#### Scenario: Such a word at a command on the file of the vault

- **WHEN** `vault key list --vault` is run with one more word that is the one byte `0xff`
- **THEN** it ends with 64, and writes on the standard error `vault: 글자로 읽을 수 없는 인자입니다: ` with that word after it, and not that sentence

### Requirement: An old option of an act ends with the new option

Where the words of `add`, `remove`, `run` or `stand`, before a word `--`, hold `--in` or `--key`, as a word of its own or with `=` and a value after it, the act SHALL do none of its work, write nothing on the standard output, and end with 2. It SHALL write on the standard error the line `--in 은 --environment 로 바뀌었습니다` where the words hold `--in`, and then the line `--key 는 --scheme 으로 바뀌었습니다` where they hold `--key`, and no other line. A word after `--` is a word of the command of the run and is not read. This does not hold for `add` and `remove` with `--vault`, whose words `vault` reads itself.

#### Scenario: The old option of the environment

- **WHEN** `vault key run records --in production ADDRESS TOKEN -- touch made`, `vault key run records --then other --in production ADDRESS TOKEN -- touch made`, `vault key remove records --in production`, `vault key stand records --in production` with a port and a token in the settings file, and `vault key add records --scheme bearer --url https://example.com --in production` with a value piped into it are run
- **THEN** each ends with 2, writes nothing on the standard output and the one line `--in 은 --environment 로 바뀌었습니다` on the standard error, the file `made` is not there, no key was added or taken out, and nothing listens at the port

#### Scenario: The old option of the scheme

- **WHEN** `vault key add records --key bearer --url https://example.com` with a value piped into it, `vault key remove records --key bearer`, `vault key run records --key bearer ADDRESS TOKEN -- touch made` and `vault key stand records --key bearer` are run
- **THEN** each ends with 2 and writes the one line `--key 는 --scheme 으로 바뀌었습니다` on the standard error, no key was added or taken out, and the file `made` is not there

#### Scenario: Both old options

- **WHEN** `vault key add records --key bearer --url https://example.com --in production` is run with a value piped into it
- **THEN** it ends with 2, and writes the line of `--in` and then the line of `--key` on the standard error

#### Scenario: An old option with its value in one word

- **WHEN** `vault key run records --in=production ADDRESS TOKEN -- touch made` and `vault key add records --key=bearer --url https://example.com` with a value piped into it are run
- **THEN** the first ends with 2 and the line of `--in`, the second with 2 and the line of `--key`, and neither does its work

#### Scenario: Old options among the words of the command

- **WHEN** an added key `signer` of the scheme `variable` is there and `vault key run signer VALUE -- sh -c 'echo "$1" "$2"' sh --in --key` is run
- **THEN** the command prints `--in --key`, and the run ends with 0

### Requirement: What a program of the vault tells a person to type for a key is a command of `vault key`

Where a message of `vault`, of the extension or of a script of the install, or `README.md` or `extension/README.md`, names a command for one of the nine acts, it SHALL name it as `vault key <act>`, with `--environment` for the environment and `--scheme` for the scheme, and with `--vault` for a key of the file of the vault. None of them SHALL hold `vault-key` followed by one of the nine acts or by `added`.

#### Scenario: The texts of the programs and of the two documents

- **WHEN** the files under `crates/vault/src`, `crates/vault-file/src`, `crates/vault-update/src`, `crates/vault-key/src` and `scripts`, `crates/vault/presence/main.swift`, the files under `src`, `account`, `content`, `options` and `popup` of `extension`, `README.md` and `extension/README.md` are read
- **THEN** none holds `vault-key add`, `vault-key added`, `vault-key list`, `vault-key remove`, `vault-key run`, `vault-key stand`, `vault-key record`, `vault-key state`, `vault-key lock` or `vault-key enroll`, none holds `--in <`, `--in ` or `--key` after `vault key`, and none holds a command `vault key add`, `vault key list` or `vault key remove` with `--asked`, `--open` or `--maker` and without `--vault`

#### Scenario: The forms of a refusal of `vault key`

- **WHEN** `vault key run records ADDRESS TOKEN -- true` is run and no key `records` is there, `vault key add records` is run without a scheme and with a value piped into it, and `vault key run records` is run without a command
- **THEN** each message that names a command names it with `vault key`, the forms that the add and the run show hold `--scheme` and `--environment`, and none holds `--key` or `--in`

#### Scenario: A message of `vault key` and one after `vault otp open`

- **WHEN** `vault key add --vault` changes the level of a key, `vault key list --vault` is run on a vault without a key, `vault otp open` opened the keys, and the edit screen of a key at Neon is opened in a vault without a maker
- **THEN** the first message names `vault key lock`, the second `vault key add <이름> --vault`, the third `vault key state`, and the sentence of the screen names `vault key add --vault --maker`

### Requirement: `--vault` makes a command of `vault key` one on the file of the vault

`vault key add`, `vault key list` and `vault key remove` with the word `--vault` among the words after the act, wherever it stands there, SHALL be commands on the file of the vault, on each system, and on Linux also where the folder of `vault` holds no `vault-key-presence`: `vault` does their work as this spec and the spec `commands-of-the-vault` say of them, and reads and writes no added key of the computer. It SHALL read their options as those of its other commands, and end with 64 for one that it does not know, `--until` and `--access-key-id` among them. Without `--vault` the three are the commands of the spec `keys-that-a-program-adds`. `--vault` between `key` and the act SHALL count as a word that is no act.

#### Scenario: Wherever the word stands

- **WHEN** a person runs `vault key add --vault records --scheme bearer --url https://api.example.com/`, `vault key add works --scheme bearer --vault --url https://api.example.com/`, `vault key list --vault` and `vault key remove records --vault` in a terminal on a computer with the added keys `records` and `drafts`, and answers what each asks
- **THEN** each asks for the master password and ends with 0, the list names `records` and `works` and no `drafts`, the vault then holds the key `works` and no key `records`, and `vault key list` still names `records` and `drafts` alone

#### Scenario: Windows, and a computer without the program of the presence

- **WHEN** a person runs `vault key add records --vault --scheme bearer --url https://api.example.com/`, `vault key list --vault` and `vault key remove records --vault` in a terminal on Windows, on macOS, and on Linux with no file `vault-key-presence` beside `vault`, and answers what each asks
- **THEN** each ends with 0, the list names `records`, and none writes a message that names WSL or a script of the install

#### Scenario: The word before the act

- **WHEN** `vault key --vault` and `vault key --vault list` are run
- **THEN** each writes the forms of the commands of `key` on the standard error and nothing on the standard output, and ends with 64

#### Scenario: An option of an added key

- **WHEN** `vault key add records --vault --scheme bearer --url https://api.example.com/ --until 2027-06-30`, `vault key list --vault --until 2027-06-30`, `vault key add records --vault --scheme sigv4 --url https://s3.example.com/ --access-key-id AKIDEXAMPLE` and `vault key remove records --vault --in staging` are run on macOS without a controlling terminal, where `VAULT_FILE` names a named pipe into which nobody writes
- **THEN** the first two say `vault: 알 수 없는 옵션: --until`, the third `vault: 알 수 없는 옵션: --access-key-id` and the last `vault: 알 수 없는 옵션: --in` on the standard error, and each ends with 64 at once

#### Scenario: An option before the group

- **WHEN** a person runs `vault --environment staging key remove records --vault` on a vault that holds the key `records` for `staging` and without an environment, and confirms
- **THEN** the question held `records` and `staging`, and the vault holds the key `records` without an environment and not that of `staging`

### Requirement: `vault key add --vault` needs `--scheme`

`vault key add --vault` without `--scheme` SHALL write its form on the standard error, end with 64, and open neither the terminal nor the file of the vault. With the old option `--key` it writes the line that the spec `commands-of-the-vault` gives, in place of the form.

#### Scenario: No scheme

- **WHEN** `vault key add records --vault --url https://api.example.com/` and `vault key add --vault` are run on macOS without a controlling terminal, where `VAULT_FILE` names a named pipe into which nobody writes
- **THEN** each writes on the standard error a form that holds `vault key add`, `--vault`, `--scheme` and `--url`, writes nothing on the standard output, and ends with 64 at once

### Requirement: `vault key remove --vault` refuses a name that a login alone has

For a name that a login has and no key, in either case, `vault key remove --vault`, with `--environment` and without it, SHALL ask for no confirmation, change nothing and end with 1, and its message SHALL name `vault login remove <name>`.

#### Scenario: A name that a login alone has

- **WHEN** a person runs `vault key remove Mail --vault`, and `vault key remove Mail --vault --environment staging`, on a vault that holds a login `Mail` and no key of that name
- **THEN** each asks for no confirmation and ends with 1, its message names `vault login remove Mail`, and the vault file is as it was

#### Scenario: The name of a login in another case

- **WHEN** a person runs `vault key remove mail --vault` on a vault that holds the login `Mail` and no key of that name
- **THEN** the command asks for no confirmation and ends with 1, its message names `vault login remove`, and the vault file is as it was

#### Scenario: A key and a login of one name

- **WHEN** a person runs `vault key remove records --vault` on a vault that holds a key `records` without an environment and a login `Records` with a passkey, and confirms
- **THEN** the command ends with 0, the vault holds the key no more, and the login is as it was

### Requirement: `vault key remove --vault` names the keys that are like a name that no entry has

`vault key remove --vault` SHALL end with 1 for a name that no entry has. Without `--environment` it SHALL name each key whose name holds that text, in either case, and no login. With `--environment` it SHALL say that no key has the name, and name no other entry. Without a name it SHALL say so and end with 1.

#### Scenario: A part of the name of a key

- **WHEN** a person runs `vault key remove REC --vault` on a vault that holds the key `records` and the login `recorder`
- **THEN** the terminal shows `비슷한 항목: records`, the command says that there is no `REC` and ends with 1, and the vault file is as it was

#### Scenario: A part of the names of two keys

- **WHEN** a person runs `vault key remove record --vault` on a vault that holds the keys `records` and `record-keeper`, listed in this order in the file
- **THEN** the terminal shows `비슷한 항목: records, record-keeper`, the command says that there is no `record` and ends with 1, and the vault file is as it was

#### Scenario: A part of a name with an environment

- **WHEN** a person runs `vault key remove rec --vault --environment staging` on a vault that holds the key `records` for `staging`
- **THEN** the command says that no key has the name `rec` and ends with 1, the terminal does not show `records`, and the vault file is as it was

#### Scenario: A name that no key holds, and none

- **WHEN** a person runs `vault key remove Bank --vault` and `vault key remove --vault` on a vault that holds the key `records`
- **THEN** the first says that there is no `Bank` and names no other entry, the second says `vault: 항목 이름을 주세요.`, and each ends with 1

### Requirement: `vault` starts its own file with words that no person types

On macOS and on Linux `vault` SHALL take, as its first words, `part agent` for the process that holds the keys, `part asking-device` with one of `status`, `keys`, `connect`, `forget` and `settings` for an act of the host on the connection of the commands, `part login ask` for the asking of a login, `part lock` to close the keys, and `part hold` with the path of a vault file to open them with the key of the vault. On macOS it SHALL also take `part presence` with one of `make`, `agree`, `make-asking-keys`, `sign` and `open` for an act of the helper, and `part code` with one of `enroll`, `open`, `forget` and `adopt` for an act of the codes, which the spec `keys-by-a-code` describes, `part install` for the last step of an install, which the spec `install-of-the-vault` describes, and `part update` for the side of the administrator of an update, which the spec `signed-updates` describes. Where it needs one of these it SHALL start its own file and no program that it finds by a name. Its own file is the one that stands, when the part is started, at the path that `vault` was started from, with each link to it followed, also when that file took the place of the one that `vault` was started as. `part` with no word after it, or with another word than `agent`, `asking-device`, `login`, `lock`, `hold` and, on macOS, `presence`, `code`, `install` and `update`, SHALL end as a command that `vault` does not know, and so SHALL each `part` on Windows. A misuse after one of these words, which a word after an act of `presence` is not, SHALL end with 2 and write one line on the standard error, which is `login 뒤에는 ask 만 적습니다.` for `login` without `ask` after it, and which names the five acts for `presence` without one of them after it. After `code` it SHALL write the forms that the spec `keys-by-a-code` gives in the place of that line. The help of `vault` and its messages SHALL hold none of these forms.

#### Scenario: The process that holds the keys

- **WHEN** the folder that is first on the `PATH` holds a link `vault` to a link in a second folder, which leads to the file of `vault` in a third, the first two folders hold other programs named `vault-key` and `vault-key-code`, no process holds the keys, `vault key run` names a key, and the person gives their presence
- **THEN** the process that holds the keys was started with the words `part agent` by the path of the file in the third folder, and none of the other programs was started

#### Scenario: The acts of the helper on macOS

- **WHEN** on a Mac without added keys `vault` is started through a link in the folder that is first on the `PATH`, that folder holds another program named `vault-key-presence`, one more stands beside the file of `vault`, and `vault key add records --scheme variable` is run with a value piped into it
- **THEN** the file of `vault` itself was started with `part presence make-asking-keys` and then with `part presence open`, and neither of the two other programs was started

#### Scenario: The acts of the host

- **WHEN** the host was started through a link in a folder that holds other programs named `vault` and `vault-key`, and gets `asking-device-status`, `asking-device-keys`, `asking-device-connect`, `asking-device-settings`, `asking-device-forget` and `login-ask`
- **THEN** it started the file that the link leads to with `part asking-device status`, `part asking-device keys`, `part asking-device connect`, `part asking-device settings`, `part asking-device forget` and `part login ask`, in that order, and none of the other programs

#### Scenario: The side of the administrator of an update

- **WHEN** on a Mac with the rule for the update `vault update install --yes` is started through a link in the folder that is first on the `PATH`, and that folder holds other programs named `vault` and `sudo`
- **THEN** `/usr/bin/sudo` got the path of the file that the link leads to with `part update`, and none of the other programs was started

#### Scenario: A file that took the place of the first one

- **WHEN** the host goes on, another file takes the place of the file of `vault` that it was started as, and in another case the link by which it was started is made to lead to another file, and the host gets `asking-device-status`
- **THEN** each time the file that stands there now was started with `part asking-device status`, and the host answers with the connection that this file wrote

#### Scenario: Each other part after the file was replaced

- **WHEN** on macOS the host, a process that holds the keys open by a presence and `vault key stand` of a key of the vault go on, a file that writes down its words and then does as `vault` does takes the place of the file of `vault` that they were started as, the host gets `login-ask`, a run of an asked key without an approval is started, and after it `vault key lock` is run
- **THEN** the file that stands there now was started with `part login ask` for the host, with `part presence agree` for the approval, and with `part agent` for the standing address, which needs a process again

#### Scenario: Each word that `part` takes

- **WHEN** on macOS `vault part agent`, `vault part asking-device` with each of `status`, `keys`, `connect`, `forget` and `settings`, `vault part login ask`, `vault part lock`, `vault part hold <vault file>` and `vault part presence` with each of its five acts are run, each with what it takes on its standard input, and an ordinary user runs `vault part code enroll <vault file>`, `vault part code open 123456`, `vault part code forget`, `vault part code adopt`, `vault part install` and `vault part update`, and in another run those before `vault part presence` are run on Linux
- **THEN** none ends with 2, as a misuse does, or with 64, as a command that `vault` does not know does

#### Scenario: A word after an act of the helper

- **WHEN** `vault part presence make x` is run on macOS
- **THEN** it ends with 0, writes the answer of `make` on the standard output, and nothing on the standard error

#### Scenario: `part` without a word that it takes

- **WHEN** `vault part`, `vault part run records ADDRESS TOKEN -- true` and `vault part Agent` are run on macOS, `vault part presence`, `vault part presence make`, `vault part code forget`, `vault part install` and `vault part update` on Linux, and `vault part`, `vault part hold`, `vault part lock`, `vault part code forget`, `vault part install`, `vault part update`, `vault part agent`, `vault part asking-device status`, `vault part login ask` and `vault part presence make` on Windows
- **THEN** each says `vault: 알 수 없는 명령 "part". vault help 를 보세요.` on the standard error, writes nothing on the standard output, ends with 64, and no process holds the keys after it

#### Scenario: A misuse after a word that it takes

- **WHEN** `vault part agent x`, `vault part asking-device`, `vault part asking-device show`, `vault part asking-device status x`, `vault part login`, `vault part login add`, `vault part login ask x`, `vault part lock x`, `vault part hold` and, on macOS, `vault part install now` and `vault part update now` are run
- **THEN** each ends with 2, writes one line on the standard error, which is `login 뒤에는 ask 만 적습니다.` for `vault part login` and `vault part login add`, and nothing on the standard output, and no process holds the keys after it

#### Scenario: A word that is no act of the helper

- **WHEN** `vault part presence`, `vault part presence show` and `vault part presence Make` are run on macOS
- **THEN** each ends with 2, writes nothing on the standard output and one line on the standard error, which names `make`, `agree`, `make-asking-keys`, `sign` and `open` and no `vault-key-presence`

#### Scenario: The help and the forms

- **WHEN** `vault help`, `vault part --help`, `vault key --help`, `vault otp --help`, `vault key show`, `vault key run`, `vault part agent x`, `vault part asking-device show`, `vault part login`, `vault part login ask x`, `vault part lock x`, `vault part hold` and, on macOS, `vault part install now`, `vault part update now`, `vault part update` of an ordinary user, `vault part presence show` and `vault part code show` are run
- **THEN** no output holds `vault part`, `part agent`, `part asking-device`, `part login`, `part lock`, `part hold`, `part install`, `part update`, `part presence` or `part code`, the standard error of those from `vault part agent x` on does not hold the word `part`, and that of `vault part code show` holds `vault otp enroll`, `vault otp open <6자리 코드>` and `vault otp forget`

### Requirement: `vault part presence` does an act of the helper

On macOS `vault part presence` with an act SHALL read what the act takes as one JSON object from its standard input, write its answer as one line of JSON on its standard output, and end with 0. It SHALL read no word after the act. Each value but `reason`, which is a text, is bytes in base64, in the alphabet with `+` and `/` and with its padding.

| Act | It takes | It answers |
| --- | --- | --- |
| `make` | nothing | `key`, the handle of a new key of the Secure Enclave that asks for the presence of a person, and `publicKey`, its public key |
| `agree` | the `key` of such a key, `publicKeyOfThePeer`, and `reason`, which the prompt shows | `secret`, which is derived from what the two keys agree on |
| `make-asking-keys` | nothing | `encryption` and `signature`, each with the `key` and the `publicKey` of a new key that asks no person |
| `sign` | the `key` of `signature`, and `text` | `signature` |
| `open` | the `key` of `encryption`, `publicKeyOfThePeer`, `salt`, `info`, `sealed` and `associatedData` | `opened` |

It SHALL end with 2 for a request that is not of this form and for a key of the peer that is no P-256 key, with 3 when the prompt was cancelled, by the person, by macOS or by a program, which macOS tells with `userCancel`, `systemCancel` or `appCancel` of LocalAuthentication or with `errSecUserCanceled`, with 4 when `sealed` does not open, with 5 where the spec `connection-of-the-commands` says so for a locked screen, and with 1 for each other failure, a prompt that failed without a cancel among them. A failure SHALL write a message on the standard error and nothing on the standard output.

#### Scenario: The acts that ask no person

- **WHEN** `make-asking-keys` is run, `sign` with a text and the handle of `signature`, and `open` with the handle of `encryption` and a text that was sealed to its public key
- **THEN** each ends with 0 and writes one line, the signature holds under the public key of `signature`, `opened` is the text, and no presence was asked

#### Scenario: The form of the values

- **WHEN** `make-asking-keys` is run, and `sign` with the handle of `signature` once with the `text` `+/8=` and once with the `text` `-_8=`
- **THEN** the first `sign` ends with 0, its `signature` is the 64 bytes of a signature in base64 and holds for the two bytes `fb ff`, and the second ends with 2

#### Scenario: Keys that are new each time

- **WHEN** `make` and `make-asking-keys` are each run twice on one Mac, and each handle that they gave is opened there as a key of the Secure Enclave
- **THEN** each handle opens and has the public key that stands beside it, and no two of the six public keys are the same

#### Scenario: A word after the act

- **WHEN** `vault part presence make-asking-keys x` is run on macOS
- **THEN** it ends with 0, writes the two keys on the standard output as without that word, and nothing on the standard error

#### Scenario: The acts for a presence

- **WHEN** `make` is run, `agree` with its handle, the public key of a peer and the reason `a reason of the test`, and the person gives their presence, and in another run cancels the prompt
- **THEN** `make` ends with 0 and asks for no presence, each `agree` asked for it once with that reason, the first ends with 0 and its `secret` is the one that the private key of the peer gives with the public key of `make`, and the second ends with 3 and writes a message on the standard error and nothing on the standard output

#### Scenario: A prompt that ends without a presence and without the person

- **WHEN** the prompt of `agree` ends with the error `systemCancel`, in another run with `appCancel`, in a third with `errSecUserCanceled` and in a fourth with `authenticationFailed`
- **THEN** the first three end with 3 and the fourth with 1, and each writes a message on the standard error and nothing on the standard output

#### Scenario: A request that is not of the form

- **WHEN** `agree`, `sign` and `open` are each run with an empty standard input, with a line that is no JSON and with an object without `key`, and `agree` with a handle of `make` and `open` with one of `encryption`, each with 65 bytes 0 as `publicKeyOfThePeer`
- **THEN** each ends with 2, writes a message on the standard error and nothing on the standard output, and no presence was asked

#### Scenario: A key and a ciphertext that do not fit

- **WHEN** the screen is not locked, `sign` is run with bytes that are no handle of this Mac, and `open` with a text that was sealed to another key
- **THEN** the first ends with 1 and the second with 4, and each writes a message on the standard error and nothing on the standard output

### Requirement: A start of `vault` with other words does no act of the helper

On macOS the helper SHALL do nothing at a start of `vault` whose first two words are not `part` and `presence`: it SHALL read no file and no input, write nothing and ask nothing, and the start SHALL end as the requirements of its words say.

#### Scenario: Other words

- **WHEN** `vault version`, `vault key state`, `vault presence make`, `vault part agent x` and `vault key run records VALUE -- echo part presence make` of an added key of the scheme `variable` are run on macOS, each with a text in a pipe as its standard input
- **THEN** the first prints the version, the second prints that the keys are closed and ends with 3 while no process holds the keys, and the last prints `part presence make`, each as the one line of its standard output with nothing on the standard error, the third ends with 64 and the fourth with 2, each with one line on the standard error and nothing on the standard output, each of the first four leaves the whole text in the pipe, and no presence was asked

#### Scenario: What the helper does before it knows the words

- **WHEN** the function of `crates/vault/presence/main.swift` that the loader of macOS runs before `main` is read
- **THEN** it returns where the first two words of the start are not `part` and `presence`, and what it does before that opens no file, reads no input, writes nothing and asks nothing

### Requirement: The build of `vault` for macOS puts the helper into it

A build of the crate `vault` for macOS SHALL compile `crates/vault/presence/main.swift` for the processor that it builds `vault` for and for the lowest macOS that the spec `install-of-the-vault` gives, whatever macOS the Mac has that builds it, with `-swift-version 6 -warnings-as-errors -strict-memory-safety`, and link the whole of it into `vault`. It SHALL fail when the Swift compiler cannot be started or refuses the code. A build for another system SHALL start no Swift compiler.

#### Scenario: Both processors

- **WHEN** the crate is built on a Mac for `aarch64-apple-darwin` and for `x86_64-apple-darwin`, each `vault` is copied into an empty folder, the folder of the build is deleted, each copy is started with `part presence` and with `part presence` and each of `agree`, `sign` and `open` with an empty standard input, and the copy for the processor of that Mac, which has a Secure Enclave, also with `part presence make` and `part presence make-asking-keys`
- **THEN** without an act each ends with 2 and writes the line that names the five acts, with `agree`, `sign` and `open` each ends with 2 and says that the request is not the JSON that the act takes, and the last two end with 0 and write the keys that they made

#### Scenario: The lowest version of the helper

- **WHEN** the crate is built for both processors on a Mac whose macOS is newer than 11, and the load commands of the objects that the Swift compiler made are read
- **THEN** each object names macOS 11.0 as its lowest version

#### Scenario: Code that the compiler refuses

- **WHEN** the crate is built on a Mac while `crates/vault/presence/main.swift` holds an error of its language, in another run a variable that nothing reads, in a third a type with a `static var`, which version 6 of the language refuses and version 5 takes, and in a fourth a use of an unsafe pointer without the word `unsafe`
- **THEN** each build ends with a status other than 0 and writes what the compiler says

#### Scenario: No Swift compiler

- **WHEN** the crate is built on a Mac where the Swift compiler cannot be started
- **THEN** the build ends with a status other than 0, and its message names the Swift compiler

#### Scenario: Another system

- **WHEN** the crate is built on Linux and on Windows with a program named `swiftc` first on the `PATH`
- **THEN** each build ends with 0, and that program was not started

### Requirement: The lines that a person reads name no program `vault-key`

No text that `vault`, the extension or a script of the install writes for a person, and no answer that the address of a run itself makes, SHALL name a program `vault-key` or a program `vault-key-code`. In its place it SHALL name `vault`, or the command of `vault` that the person types. The names of the file `vault-key.json` and of the file of the rules of `sudo`, `/etc/sudoers.d/vault-key-code`, stay in such a text, and that of `vault-key-presence` in one that Linux alone writes. The path of a program of an earlier install stays in the text that says that an install could not delete it.

#### Scenario: The texts of the programs

- **WHEN** each line is read in the files under `crates/vault/src`, `crates/vault-file/src`, `crates/vault-update/src`, `crates/vault-key/src` and `scripts`, in `crates/vault/presence/main.swift`, in the files under `src`, `account`, `content`, `options` and `popup` of `extension`, and in `extension/manifest.json`
- **THEN** no line that holds a letter of Hangul holds `vault-key` other than in `vault-key-presence`, `vault-key.json` and `/etc/sudoers.d/vault-key-code`, and each other line holds it in these alone, in the name `vault-key-code` of the file of the rules, in the name of another file that the vault keeps, such as `vault-key-record.jsonl`, in the name of a purpose of the cryptography and in the name of a program of an earlier install that `vault part install` or `scripts/install-in-wsl.sh` deletes

#### Scenario: The texts that name `vault-key-presence`

- **WHEN** the same lines are read
- **THEN** outside `scripts/install-in-wsl.sh` no line with a letter of Hangul holds `vault-key-presence` but the one of `crates/vault/src` that says on Linux that the file is not installed, and no line of the extension and none of `crates/vault/presence/main.swift` holds that name

#### Scenario: What a text names in its place

- **WHEN** the command of a run sends a request with the method `CONNECT` to its address, `vault part hold` is started with the key of the vault while a process holds the keys open, `vault otp open` is run with a right code while the enrolled vault file is gone, `scripts/install.sh` ends with 0, and the edit screen of a key at Neon is opened in a vault without a maker
- **THEN** the answer to the first holds `vault 는 프록시가 아닙니다.`, the message of the second names `vault key lock`, that of the third holds `키를 쥘 vault 프로세스가 키를 열지 못했습니다: `, the output of the script names the path of the command `vault` followed by `key` and by `otp`, and the sentence of the screen names `vault key add --vault --maker`

#### Scenario: The names of the files that stay

- **WHEN** `vault key stand first` is started with a settings file without `standing`, `vault key list` is run on Linux where no file `vault-key-presence` is beside `vault`, an ordinary user starts `vault part code open 123456` without `sudo`, and `vault part install` is run where a folder that holds a file stands at the file of the rules of `sudo`, and in another run at `vault-key-code` in the code folder
- **THEN** the message of the first names `vault-key.json`, that of the second `vault-key-presence`, that of the third holds no `vault-key`, that of the fourth names the path of the file of the rules, and that of the fifth the path of `vault-key-code` in the code folder

#### Scenario: The first line of an answer of the address

- **WHEN** the command of a run sends a request with another token than that of the run, one with a full address as its target, one with `transfer-encoding: chunked` and one whose connection the service drops without an answer, and the command of a run of a key of the scheme `sigv4` one with a `content-length` over 64 MiB
- **THEN** the first lines of the answers are `HTTP/1.1 403 vault`, `HTTP/1.1 400 vault`, `HTTP/1.1 411 vault`, `HTTP/1.1 502 vault` and `HTTP/1.1 413 vault`, in that order

### Requirement: An install takes away the other programs of an earlier install

`vault part install`, which the spec `install-of-the-vault` describes, SHALL delete a file or a link `vault-key` and a file or a link `vault-key-presence` in `/usr/local/bin`, and a file or a link `vault-key` and a file or a link `vault-key-code` in the code folder. It SHALL do so after it did what the spec `keys-by-a-code` says of an enrollment. It SHALL delete no file of these names in another folder and not what a link leads to, and end no process. When one of the four cannot be deleted, it SHALL end with 1 and name it. Nothing else of an install SHALL delete one of the four, so that they are as they were when a program cannot be built, and when `scripts/install.sh` ends before that step, such as at the connection of Chrome. `vault` SHALL start none of these files.

#### Scenario: An install over an earlier one

- **WHEN** `vault part install` is run where `/usr/local/bin` holds a file `vault-key-presence` and a file `vault-key`, from which a process that holds the keys was started, and the code folder holds another `vault-key` and a `vault-key-code`, in another run a link stands in the place of each of the four files and leads to one of three programs of these names of somebody else in another folder, and in a third a link whose target is gone stands in each of these places
- **THEN** each time it ends with 0, `/usr/local/bin` holds neither a `vault-key` nor a `vault-key-presence`, the code folder holds neither a `vault-key` nor a `vault-key-code`, the process goes on, and the three programs of the other folder are as they were

#### Scenario: An install where there is none

- **WHEN** `vault part install` is run where neither folder holds a file of these names, and in another run where there is no code folder
- **THEN** each time it ends with 0, and there is no such file and no code folder more than before

#### Scenario: A program that does not build

- **WHEN** the source of `vault`, and in another run `crates/vault/presence/main.swift` holds an error of its language, and `scripts/install.sh` is run over an earlier install with the four files
- **THEN** each time the script ends with a status other than 0, and `vault`, `vault-key-code`, `vault-key-presence` and the two files `vault-key` have the bytes that they had

#### Scenario: A program that is not put in place

- **WHEN** `scripts/install.sh` is run over an earlier install with the four files, and the program that `VAULT_SUDO` names ends with 1 when it is to install `vault`
- **THEN** the script ends with a status other than 0, and the four files have the bytes that they had

#### Scenario: The files of the signed update

- **WHEN** `scripts/install.sh` is run with `VAULT_STAGE_ONLY` where `/usr/local/bin` holds a `vault-key` and a `vault-key-presence` and the code folder a `vault-key` and a `vault-key-code`
- **THEN** the four files are as they were

#### Scenario: A run that ends at the connection of Chrome

- **WHEN** `scripts/install.sh` is run over an earlier install with the four files, the connection of Chrome fails, and the script is then run again and the connection succeeds
- **THEN** the first run ends with another status than 0, did not start `vault part install` and left the four files as they were, and the second starts it and ends with 0

#### Scenario: The program of the codes is there while its enrollment is carried over

- **WHEN** `vault part install` is run where the code folder holds a file `vault-key-code` and an enrollment
- **THEN** at the moment at which `adopt` is started, the file `vault-key-code` of the code folder exists, and when `vault part install` ended with 0 it does not

#### Scenario: Files of these names in another folder

- **WHEN** `vault part install` is run where `/usr/local/bin` holds a file `vault-key-code`, and the code folder a file `vault-key-presence`
- **THEN** it ends with 0, and both files are as they were

#### Scenario: A file that cannot be deleted

- **WHEN** `vault part install` is run where a folder that holds a file stands at `vault-key` in `/usr/local/bin`, and in other runs at `vault-key-presence` there, at `vault-key` in the code folder and at `vault-key-code` in the code folder
- **THEN** each time it ends with 1, its message names that folder, and the folder and its file are as they were

#### Scenario: An update without a script of the install

- **WHEN** an update, and in another run the installer for macOS, installs a new `vault` over an earlier install with the four files and the rule by which `vault-key-code open` runs as root
- **THEN** each time none of the four files exists, and no rule of `sudo` names `vault-key-code open`

### Requirement: An install says how the keys of an earlier install are closed when it took its helper away

When `vault part install` deleted a file or a link `vault-key-presence`, its standard output SHALL hold, once, the line `이전 설치가 연 키가 아직 열려 있으면 vault key lock 으로 닫으세요. 닫기 전에는 Touch ID 를 묻는 실행이 실패합니다.` When it deleted none, its output SHALL hold no such line.

#### Scenario: An install that took the helper away

- **WHEN** `vault part install` is run where `/usr/local/bin` holds a file `vault-key-presence`, and in another run a link of that name
- **THEN** each time it ends with 0, and its standard output holds that line once

#### Scenario: An install that took no helper away

- **WHEN** `vault part install` is run where `/usr/local/bin` holds no `vault-key-presence`, once where it holds a `vault-key` and once where it holds neither
- **THEN** each time it ends with 0, and its output is empty

### Requirement: A process that an earlier install started serves the commands until it ends

A process that holds the keys and that another file than that of `vault` started, such as the `vault-key` of an earlier install, SHALL serve each command of `vault key` as a process that `vault` started does, when it answers the same eight requests, also after its file was deleted. A run for which such a process has to ask a presence after the file `vault-key-presence` of its install was deleted SHALL end as one does whose helper cannot be started. The next process SHALL be started from the file of `vault`.

#### Scenario: Keys that are open over an install

- **WHEN** a process that was started from a file `vault-key` and answers the eight requests holds the keys open by a presence, `scripts/install.sh` deletes that file, and `vault key state`, `vault key run` of a key of the vault and `vault key stand` of another are started
- **THEN** no presence is asked, the state says that the keys are open and ends with 0, the standard error of the run and of the standing address holds no line on an update, the command is started, a request to the standing address is sent on, and the process goes on

#### Scenario: The process after it

- **WHEN** `vault key lock` is run after that install, `vault key run` names a key, and the person gives their presence
- **THEN** the lock ends with 0 and the process has ended, presence was asked once, the command is started, and the process that holds the keys was started from the file of `vault`

#### Scenario: A presence that the process cannot ask

- **WHEN** such a process holds the keys open by a presence, `scripts/install.sh` deletes `vault-key` and `vault-key-presence`, a run of an asked key without an approval is started, and another after `vault key lock`, for which the person gives their presence
- **THEN** the first run ends with 1 and asks for no presence, its message holds `인증 도우미를 시작하지 못했습니다`, its command is not started and the keys stay open, and the second asks for presence once and starts its command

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

The `type` of a key SHALL be one of these words. Which of them are important SHALL be said by this table on a computer that is not connected. On a connected Mac the spec `settings-on-a-mac` says it for the process that holds the keys and for `vault`, and in the extension the spec `settings-of-the-keys`, each by the settings of the owner of the key. The starting settings are those of the table.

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

#### Scenario: Settings that count in the extension alone

- **WHEN** a connected device follows settings of its person in which `usage-fees` is an important type and `service-management` is none, the commands of its Mac are not connected, the keys are open there by a presence, and runs are started of two keys without an environment, a `level` and a `confirmation`, one with the type `service-management` and one with `usage-fees`
- **THEN** presence is asked for the first before its command is started, and none for the second

#### Scenario: Settings of two owners in the extension

- **WHEN** a connected device follows settings of its person in which `usage-fees` is an important type and `service-management` is none, and for a company whose entries it shares the starting settings, and a person opens the edit screens of four keys without an environment, one of the person and one of the company with each of the two types
- **THEN** the first choice of `쓸 때 확인` reads `종류대로 (중요한 키)` at the key of the person with `usage-fees` and at that of the company with `service-management`, and `종류대로 (보통 키)` at the two others

#### Scenario: A type of another form

- **WHEN** the keys are open, and a run is started of each of four keys without an environment, a `level` and a `confirmation`, one with the type `Service-Management`, one with `none`, one with an empty one and one with the number 7
- **THEN** each command is started, and no presence is asked

### Requirement: The process and the extension decide by one file of cases whether a key is asked for

The file `test-vectors/asked-keys.json` SHALL hold cases. A case SHALL give what an entry that is otherwise of the form of a key holds as `environment`, `level`, `type` and `confirmation`, and say whether the entry is an asked key, a key that is not asked, or no key to a run and an approval. What it says SHALL be what the requirements "A key is an entry of the vault with a kind, an address and a scheme" and "A key is an asked key by its own choice, its level or its type" give for that entry with the important types of the starting settings of the spec `settings-of-the-keys`. The tests of the code that the process that holds the keys decides with and those of the extension SHALL each read every case from that file, and fail when their side decides one otherwise than it says.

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

The first choice of the list `쓸 때 확인` SHALL read `종류대로 (중요한 키)` when the type at which the list `종류` stands on the screen is important and the key has the environment `production` or none, and `종류대로 (보통 키)` otherwise, at `없음` too. The type is important when it is so by the settings that the device follows, without a request to the server, for the owner at which the choice `보관할 곳` stands, and for the person where the screen has no such choice. The `level` and the `confirmation` of the key SHALL not count for it. When the person changes `종류` or `보관할 곳`, the words SHALL follow at once, before a save, and the list `쓸 때 확인` SHALL stay at the choice at which it stood.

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

#### Scenario: A choice of the key against its type

- **WHEN** a person opens the edit screens of two keys of `production`, one with `type: customer-data` and `confirmation: usual`, and one with `type: usage-fees` and `confirmation: important`
- **THEN** the first choice reads `종류대로 (중요한 키)` at the first, whose list stands at `보통 키`, and `종류대로 (보통 키)` at the second, whose list stands at `중요한 키`

#### Scenario: Another type on the open screen

- **WHEN** a person opens the edit screen of a key without an environment, a `type`, a `level` and a `confirmation`, picks `서비스 관리` in `종류`, then `사용료`, and presses `취소`
- **THEN** the list `쓸 때 확인` stands at `종류대로 (보통 키)`, after the first pick at `종류대로 (중요한 키)` and after the second at `종류대로 (보통 키)`, and the entry is as it was

#### Scenario: Settings that the device follows

- **WHEN** the device follows settings of the person in which `usage-fees` is an important type and `customer-data` is none, and a person opens the edit screens of two keys of `production`, one with `type: usage-fees` and one with `type: customer-data`
- **THEN** the first choice reads `종류대로 (중요한 키)` at the first and `종류대로 (보통 키)` at the second, and no request went to the server

#### Scenario: Another owner on the open screen

- **WHEN** the device shares the entries of a company for which `usage-fees` is an important type, which it is not for the person, and a person opens the edit screen of a key of the person of `production` with `type: usage-fees`, chooses the company in `보관할 곳`, and then `개인`
- **THEN** the first choice reads `종류대로 (보통 키)`, after the first choice of a place `종류대로 (중요한 키)`, and after the second `종류대로 (보통 키)`, and the list `쓸 때 확인` stayed at the choice at which it stood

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

### Requirement: An option before `key` has the effect that it has after the act

On a command line `vault <options> key <act> <words>`, for `add`, `list` and `remove` without `--vault` among the words after them and for `run`, `stand`, `record`, `state`, `lock` and `enroll`, an option before `key` that the act takes SHALL have the effect that it has as an option of the act: `--scheme`, `--url`, `--environment`, `--until`, `--access-key-id` and `--only-here` at `add`, `--environment` at `remove`, `--environment` and `--then` at `run` and at `stand`, and `--last` at `record`. The options before `key` count in their order and before those that stand after the act, and one that stands at both places, or twice before `key`, counts as one that is given twice. Before `key`, `vault` SHALL read `--scheme`, `--url` and `--environment` in the two forms `<option> <value>` and `<option>=<value>`, `--only-here` as the one word that it is, and the others in the first form alone. Where the act needs a name and none stands after it, the act SHALL refuse the missing name as it does without the option.

#### Scenario: The environment of a run

- **WHEN** the added keys `records` of `staging` and `records` without an environment, both of the scheme `variable`, are there, and `vault --environment staging key run records VALUE -- <command>` and `vault --environment=staging key run records VALUE -- <command>` are run
- **THEN** each command gets the value of the key of `staging`, and each run ends with 0

#### Scenario: The environment of a removal

- **WHEN** the same two keys are there and `vault --environment staging key remove records` is run
- **THEN** it ends with 0, the key of `staging` is gone, and the key without an environment is there

#### Scenario: The options of an add

- **WHEN** `vault --scheme sigv4 --url https://s3.example.com/ --environment staging --until 2099-06-30 --access-key-id AKIDEXAMPLE key add store` is run with a value piped into it, and in another run `vault --scheme=bearer --url=https://api.example.com/ key add drafts`
- **THEN** each ends with 0, and the file of the added keys holds `store` with that scheme, that address, that environment, that day and that identifier, and `drafts` with that scheme and that address

#### Scenario: The word that keeps an added key on the Mac

- **WHEN** the commands are connected to an account and `vault --only-here key add records --scheme bearer --url https://api.example.com/` is run with a value piped into it
- **THEN** it ends with 0, the file of the added keys holds `records`, and the server of the account got no request

#### Scenario: The next keys of a run and of a standing address

- **WHEN** `vault --then drafts --environment staging key run records --then works ADDRESS TOKEN -- <command>` and `vault --then drafts --environment staging key stand records --then works` are run
- **THEN** each does what it does with `--then drafts --environment staging --then works` after `records`

#### Scenario: Two next keys before the group

- **WHEN** `vault --then drafts --then works key run records ADDRESS TOKEN -- <command>` is run
- **THEN** it does what it does with `--then drafts --then works` after `records`: `drafts` comes before `works`

#### Scenario: The count of a record

- **WHEN** the record holds two lines and `vault --last 1 key record` is run
- **THEN** it prints the last line alone and ends with 0

#### Scenario: An option at both places

- **WHEN** `vault --environment staging key run records --environment production VALUE -- <command>` and `vault --environment staging --environment production key run records VALUE -- <command>` are run
- **THEN** each ends with 2, says that `--environment` is written once alone, and starts no command

#### Scenario: The word that keeps an added key on the Mac twice before the group

- **WHEN** `vault --only-here --only-here key add records --scheme bearer --url https://api.example.com/` is run with a value piped into it
- **THEN** it ends with 2, says that `--only-here` is written once alone, and adds no key

#### Scenario: Each other option at both places

- **WHEN** `vault <option> key add records <option>` with a value piped into it, for each of `--scheme variable`, `--url https://api.example.com/`, `--environment staging`, `--until 2099-06-30`, `--access-key-id AKIDEXAMPLE` and `--only-here`, and `vault --environment staging key remove records --environment staging`, `vault --environment staging key stand records --environment staging` and `vault --last 1 key record --last 1` are run
- **THEN** each writes what it writes with the option twice after the act, ends with 2 and changes no added key

#### Scenario: The second form of an option that has the first alone

- **WHEN** `vault --until=2099-06-30 key add records`, `vault --access-key-id=AKIDEXAMPLE key add records`, `vault --only-here=records key add records`, `vault --then=drafts key stand records` and `vault --last=1 key record` are run
- **THEN** each says `vault: 알 수 없는 옵션: ` and that word on the standard error and ends with 64

#### Scenario: No name after the act

- **WHEN** `vault --scheme bearer key add`, `vault --only-here key add`, `vault --environment staging key remove`, `vault --environment staging key run` and `vault --environment staging key stand` are run
- **THEN** each writes what it writes without the option and ends with 2

### Requirement: An option before `key` that the act does not take is refused

On such a command line, `vault` SHALL refuse an option before `key` that the act does not take: it SHALL write `vault: 알 수 없는 옵션: <option>` on the standard error, with the first such option, write nothing on the standard output, end with 64, and start and change nothing. It SHALL do so on each system, and on Linux also where no `vault-key-presence` is beside `vault`. `list`, `state`, `lock` and `enroll` take none. `vault <options> key` without an act, with a word of the help that prints the lines of the group, and with a word that is no act SHALL do what it does without the options. `vault` SHALL refuse `--until`, `--access-key-id`, `--only-here`, `--then` and `--last` in the same way there, and before another command than those acts, `add`, `list` and `remove` with `--vault` among them.

#### Scenario: An option of another act

- **WHEN** `vault --scheme variable key run records VALUE -- <command>`, `vault --url https://api.example.com/ key stand records`, `vault --then drafts key add records`, `vault --until 2099-06-30 key remove records`, `vault --access-key-id AKIDEXAMPLE key run records VALUE -- <command>`, `vault --last 1 key run records VALUE -- <command>`, `vault --only-here key run records VALUE -- <command>` and `vault --environment staging key record` are run
- **THEN** each says `vault: 알 수 없는 옵션: ` and the name of that option without its value on the standard error, writes nothing on the standard output, ends with 64, and starts no command

#### Scenario: An act that takes no option

- **WHEN** `vault --environment staging key list`, `vault --environment staging key state`, `vault --environment staging key lock` and `vault --environment staging key enroll` are run on macOS, on Windows, and on Linux without `vault-key-presence` beside `vault`
- **THEN** each says `vault: 알 수 없는 옵션: --environment` on the standard error, writes nothing on the standard output and ends with 64

#### Scenario: The word of an add before what does not take it

- **WHEN** the added key `records` is there, and `vault --only-here key` is run with each of `remove records`, `stand records`, `record`, `list`, `state`, `lock`, `enroll`, `help`, `show`, `list --vault` and `remove records --vault` after it and with nothing after it, `vault --only-here otp enroll`, `vault --only-here file where`, and `vault --only-here --yes key remove records`, on macOS, and on Linux without `vault-key-presence` beside `vault`
- **THEN** each says `vault: 알 수 없는 옵션: --only-here` on the standard error, writes nothing on the standard output, ends with 64, and starts and changes nothing: the key `records` is still there, and no process holds the keys

#### Scenario: What a refused act leaves as it is

- **WHEN** a process holds the keys open and `vault --environment staging key lock` is run, and in other runs `vault --environment staging key enroll` in a terminal without a presence file, and `vault --scheme bearer key stand records` while no process holds the keys
- **THEN** the process still holds the keys open, the terminal shows no prompt and no presence file was written, and the third ends and no process holds the keys after it

#### Scenario: An option of another command

- **WHEN** `vault key add records` with `--type usage-fees`, `--dir D`, `--key-file F`, `--asked`, `--open`, `--maker`, `--check`, `--yes`, `--apply` and `--token`, each in a run of its own and before `key`, is run
- **THEN** each names that option as one that `vault` does not know and ends with 64, and no key was added

#### Scenario: Two options that the act does not take, after one that it takes

- **WHEN** `vault --environment staging --yes --scheme bearer key remove records` is run while the added key `records` of `staging` is there
- **THEN** it says `vault: 알 수 없는 옵션: --yes` and ends with 64, and `vault key list` still names the key

#### Scenario: The help and a word that is no act

- **WHEN** `vault --environment staging key`, `vault --scheme bearer key help`, `vault --yes key --help`, `vault --environment staging key run --help`, `vault --environment staging key run -h` and `vault --environment staging key show` are run
- **THEN** the first five print the lines of the help for the group `key` and end with 0, and the last writes the forms of the nine commands on the standard error and ends with 64

#### Scenario: An option of an act without `--vault` beside the help, a word that is no act and another command

- **WHEN** `vault --until 2099-06-30 key`, `vault --until 2099-06-30 key help`, `vault --then drafts key run --help`, `vault --last 1 key show`, `vault --until 2099-06-30 login list`, `vault --then drafts otp enroll`, `vault --last 1 file where`, `vault --only-here login list`, `vault --only-here key add records --vault --scheme bearer`, `vault --access-key-id AKIDEXAMPLE key add records --vault --scheme sigv4`, `vault --until 2099-06-30 key list --vault` and `vault --then drafts key remove records --vault` are run on macOS without a controlling terminal, where `VAULT_FILE` names a named pipe into which nobody writes
- **THEN** each says `vault: 알 수 없는 옵션: ` and the name of that option on the standard error, writes nothing on the standard output, and ends with 64 at once
