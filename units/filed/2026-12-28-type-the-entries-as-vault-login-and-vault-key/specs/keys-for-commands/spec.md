## RENAMED Requirements

- FROM: `### Requirement: `vault add` writes a key when it is given a scheme`
- TO: `### Requirement: `vault key add --vault` writes a key of the scheme that it is given`
- FROM: `### Requirement: `vault add` without a scheme does not change a key`
- TO: `### Requirement: `vault login add` does not change a key`
- FROM: `### Requirement: `vault list` marks a key`
- TO: `### Requirement: `vault key list --vault` lists the keys of the file of the vault`
- FROM: `### Requirement: `vault add` writes the environment of a key`
- TO: `### Requirement: `vault key add --vault` writes the environment of a key`
- FROM: `### Requirement: `vault add` gives a key its level`
- TO: `### Requirement: `vault key add --vault` gives a key its level`
- FROM: `### Requirement: `vault add` says how a changed level counts at once`
- TO: `### Requirement: `vault key add --vault` says how a changed level counts at once`
- FROM: `### Requirement: `vault rm` takes out the key of one environment`
- TO: `### Requirement: `vault key remove --vault` takes out the key of one environment`
- FROM: `### Requirement: `vault add` and `vault rm` change no key when two keys have the name and the environment`
- TO: `### Requirement: `vault key add --vault` and `vault key remove --vault` change no key when two keys have the name and the environment`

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

- **WHEN** a person adds a login with `vault login add`, and saves another in the extension
- **THEN** neither entry has an `environment` or a `level`

#### Scenario: A maker beside a key

- **WHEN** `vault-key` reads a vault that holds two entries of the form of a key, `records` without a level and `records-maker` with `level: maker`
- **THEN** a run finds a key by the title `records` and none by the title `records-maker`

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

### Requirement: A key keeps its kind, its scheme, its environment and its level when the vault file is written

When `vault` or the extension writes the vault file for a change of another entry or of no entry, and when the extension saves the key itself from its edit screen, each key of the vault has the `kind`, the `scheme`, the `environment` and the `level` that it had, and no `environment` and no `level` when it had none.

#### Scenario: The Go code writes another entry

- **WHEN** a person adds a login with `vault login add` to a vault that holds a key with an environment and a level, and one with neither
- **THEN** each key has its `kind` and its `scheme`, the first has its `environment` and its `level`, and the second has neither

#### Scenario: The extension writes another entry

- **WHEN** a person saves a login in the extension, in a vault that holds a key with an environment and a level, and one with neither
- **THEN** each key has its `kind` and its `scheme`, the first has its `environment` and its `level`, and the second has neither

#### Scenario: The extension saves the key

- **WHEN** a person saves the edit screen of a key with an environment and a level after typing another title and another note
- **THEN** the saved entry has the new title, the new note, and the `kind`, the `scheme`, the `environment` and the `level` that it had

#### Scenario: The extension saves a key with neither

- **WHEN** a person saves the edit screen of a key without an environment and without a level after typing another title
- **THEN** the saved entry has the new title, the `kind` and the `scheme` that it had, no `environment` and no `level`

#### Scenario: The vault file is written for a change of no entry

- **WHEN** a person sets another master password with `vault master change` and in the extension, makes a new recovery key with `vault master recovery-key` and in the extension, and adds a passkey and takes one out in the extension, on a vault that holds a key with an environment and a level, and one with neither
- **THEN** after each of these the first key has the `environment` and the `level` that it had, and the second has neither

### Requirement: `vault key list --vault` lists the keys of the file of the vault

`vault key list --vault` prints each key of the file of the vault on a line of its own, in the order of the names without regard to case, with its name, its environment when it has one, its address and the mark of a key, and an asked key and a maker each with a second mark of its own, and then the count of the keys. It prints no login, no access key id, no value and no note. `vault login list` prints no mark. A key is here each entry with `kind: key`, whatever its address and its scheme. For a vault without a key `vault key list --vault` says `금고 파일에 저장된 키가 없습니다. vault key add <이름> --vault --scheme <방식> --url <주소> 로 추가하세요.`, prints no count and ends with 0.

#### Scenario: A list with a key and a login

- **WHEN** a person runs `vault login list` and `vault key list --vault` on a vault that holds one login and one key
- **THEN** the first shows the line of the login without a mark and no line of the key, and the second the line of the key with its name, its address and the mark and no line of the login, and each shows `1개` after an empty line

#### Scenario: A list with two environments of one name

- **WHEN** a person runs `vault key list --vault` on a vault that holds the key `records` for `production` with `level: asked`, and for `staging` without a level
- **THEN** each of the two has a line with `records`, its environment, its address and the mark of a key, and the line of `production` alone holds the mark of an asked key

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

`vault key add <name> --vault --scheme <scheme> --url <address>` writes `level: asked` when it is given `--asked`, `level: maker` when it is given `--maker`, and no `level` when it is given `--open`. Given none of the three, it writes a key that it adds, or that a login becomes, with `level: asked` when the environment is `production`, and without a `level` for another environment and for none. The last message of the command says that each use of the key is asked for when it wrote or left `level: asked`, and that the vault makes other keys with it and gives it to no command when it wrote or left `level: maker`. The command refuses two of `--asked`, `--open` and `--maker` together, and `vault login add` refuses each of them, before they ask for the master password, and they write nothing then.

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

- **WHEN** a person runs `vault key add records --vault --scheme bearer --url https://api.example.com/ --environment production` on a vault that holds a login `records` and no key of that name, confirms, and types a value
- **THEN** the vault holds one entry `records`, with `kind: key`, the environment `production` and `level: asked`

#### Scenario: A login that becomes a key of another environment

- **WHEN** a person makes a key of one login with `vault key add records --vault --scheme bearer --url https://api.example.com/ --environment staging`, and of another with `vault key add works --vault --scheme bearer --url https://api.example.com/`, confirms, and types a value
- **THEN** neither key has a `level`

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
- **THEN** it has `level: asked`, and the last message of the command says that each use of the key is asked for

### Requirement: A change of a key without a word on its level keeps the level

When `vault key add --vault` changes a key and is given neither `--asked` nor `--open`, the key has the level that it had, also when its environment is `production`.

#### Scenario: A change without a word on the level

- **WHEN** a person changes a key of the environment `production` that has no `level`, and one of the environment `staging` that has `level: asked`, each with its name and environment and with neither `--asked` nor `--open`
- **THEN** the first has no `level`, the second has `level: asked`, and the last message of the second command alone says that each use of the key is asked for

### Requirement: `vault key add --vault` says how a changed level counts at once

When `vault key add --vault` changes a key and gives it another level than it had, its last message says that the new level counts from the next opening of the keys, and that `vault key lock` makes it count at once.

#### Scenario: A change of the level

- **WHEN** a person changes a key that has `level: asked` with `--open`, and one that has no `level` with `--asked`
- **THEN** the last message of each command says so and names `vault key lock`

#### Scenario: A change that keeps the level

- **WHEN** a person changes a key that has `level: asked` with `--asked`, and one that has no `level` with neither `--asked` nor `--open`
- **THEN** no message of the two commands names `vault key lock`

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

### Requirement: `vault key` hands its words to `vault-key` and takes its place

On macOS and on Linux, `vault key <act>`, for the acts `add`, `list` and `remove` without `--vault` among the words after them, and for `run`, `stand`, `record`, `state`, `lock` and `enroll` with whatever words, SHALL replace itself by the file `vault-key` of the folder that holds the file of the program `vault`, after each link to that file was followed. It SHALL give it the words `part`, the act, and each word that follows the act as it was given, byte for byte and in their order. It SHALL read none of the words that follow the act, other than a first one that asks for the help and `--vault` at the first three acts, and SHALL write nothing and read nothing of its streams. `vault-key` then is the process that `vault` was, with its parent, its environment, its working folder, its terminal and its streams, and what started `vault` gets the status or the signal that `vault-key` ends with.

#### Scenario: The words of a run

- **WHEN** `vault key run records --environment production ADDRESS TOKEN -- sh -c 'echo "a b"' ''` is run
- **THEN** the file `vault-key` beside `vault` is started with the words `part`, `run`, `records`, `--environment`, `production`, `ADDRESS`, `TOKEN`, `--`, `sh`, `-c`, `echo "a b"` and an empty word, in that order

#### Scenario: A word that is no UTF-8

- **WHEN** `vault key run records ADDRESS TOKEN -- printf` is run with one more word that is the one byte `0xff`
- **THEN** the last word that `vault-key` gets is that byte

#### Scenario: Each act

- **WHEN** `vault key add`, `vault key list`, `vault key remove`, `vault key run`, `vault key stand`, `vault key record`, `vault key state`, `vault key lock` and `vault key enroll` are run, each with the word `x` after it
- **THEN** `vault-key` is started each time with `part`, that act and `x`

#### Scenario: A word of the help that is not the first

- **WHEN** `vault key remove records --help` and `vault key remove records -h` are run
- **THEN** `vault-key` is started with `part`, `remove`, `records` and that last word, and `vault` prints nothing

#### Scenario: A word of the help that is the first

- **WHEN** `vault key run --help` and `vault key run -h x` are run
- **THEN** `vault-key` is not started

#### Scenario: The status of `vault-key`

- **WHEN** `vault key state` is run and the `vault-key` beside `vault` ends with 3
- **THEN** what started `vault` gets the status 3

#### Scenario: A signal that ends `vault-key`

- **WHEN** `vault key stand records` is run and the `vault-key` beside `vault` is ended by the signal 15
- **THEN** what started `vault` gets a process that the signal 15 ended

#### Scenario: A value on the standard input

- **WHEN** `vault key add records --scheme bearer --url https://example.com` is run with a value piped into it
- **THEN** `vault-key` reads that value from its standard input, and `vault` wrote nothing on the standard output and on the standard error

#### Scenario: What `vault-key` has of `vault`

- **WHEN** `vault key record` is run in a terminal, in a folder that is not the folder of `vault`, with a variable `MARK` that holds `1`, and with its standard output and its standard error each sent to a file
- **THEN** `vault-key` runs in that folder, has `MARK` with `1`, has that terminal as its controlling terminal, and what it writes on its standard output and on its standard error is in those two files

#### Scenario: The process and its parent

- **WHEN** a program starts `vault key list`
- **THEN** `vault-key` runs with the process id that `vault` was started with, and its parent is that program

#### Scenario: Another `vault-key` on the `PATH`

- **WHEN** `vault` is started through a link to a link in another folder, and a program `vault-key` is in that folder and first on the `PATH`
- **THEN** the `vault-key` of the folder that holds the file of `vault` is started, and the other one is not

#### Scenario: `--vault` at another act

- **WHEN** `vault key run records --vault ADDRESS TOKEN -- true`, `vault key stand records --vault`, `vault key record --vault`, `vault key state --vault`, `vault key lock --vault` and `vault key enroll --vault` are run
- **THEN** `vault-key` is started each time with `part`, the act and each word after it as it was given, `--vault` among them, in that order

### Requirement: `vault key` is of macOS and of Linux

On Windows, `vault key <act>` SHALL write `vault key 는 macOS 와 Linux 에서 씁니다. Windows 에서는 WSL 안에서 쓰세요.` on the standard error, end with 1 and start nothing. This does not hold for `add`, `list` and `remove` with `--vault`, which are commands of `vault` itself. The help of the group is printed on Windows as on each system.

#### Scenario: Windows

- **WHEN** each of the nine acts is run as `vault key <act> records` on Windows, with a file `vault-key.exe` beside `vault`
- **THEN** each writes on the standard error that the command is of macOS and of Linux and names WSL, writes nothing on the standard output, ends with 1, and that file is not started

#### Scenario: The help on Windows

- **WHEN** `vault key`, `vault key --help` and `vault key run --help` are run on Windows
- **THEN** each prints the lines of the group and ends with 0

### Requirement: `vault key` names the install when the file of `vault-key` cannot be started

Where the folder of `vault` holds no file `vault-key`, or a link of that name whose target is gone, `vault key <act>` SHALL end with 1 and write on the standard error `vault-key 가 설치되어 있지 않습니다.` and the script that installs it: `scripts/install.sh` on macOS and `scripts/install-in-wsl.sh` on Linux. Where the file is there and the system does not start it, it SHALL end with 1 and write on the standard error the path of the file and the reason that the system gives. It SHALL write nothing on the standard output then. This does not hold for `add`, `list` and `remove` with `--vault`, which start no `vault-key`.

#### Scenario: No file on macOS

- **WHEN** each of the nine acts is run as `vault key <act> records` on macOS and no file `vault-key` is beside `vault`
- **THEN** each ends with 1, writes nothing on the standard output, and its message on the standard error says `vault-key 가 설치되어 있지 않습니다.` and names `scripts/install.sh`

#### Scenario: No file on Linux

- **WHEN** `vault key list` is run on Linux, once with no file `vault-key` beside `vault` and once with a link of that name whose target is gone
- **THEN** each ends with 1, and its message on the standard error says `vault-key 가 설치되어 있지 않습니다.` and names `scripts/install-in-wsl.sh`

#### Scenario: A file that may not be run

- **WHEN** the file `vault-key` beside `vault` has the mode 644
- **THEN** `vault key list` ends with 1, writes nothing on the standard output, and its message on the standard error holds the path of that file and the words of the system for a file that may not be run

### Requirement: `vault-key part` does the act that `vault key` names

`vault-key part <act>` with the words that follow SHALL do, for each of the nine acts, what the requirements say of `vault key <act>` with those words, other than of `add`, `list` and `remove` with `--vault`, which `vault` does itself and never hands on. `vault-key part` with no word after it, or with a word that is none of the nine acts, SHALL do nothing, write the forms of `vault key` on the standard error and end with 2.

#### Scenario: Each act behind `part`

- **WHEN** on a computer whose keys are not open, `vault-key part add records --scheme variable` with a value piped into it, `vault-key part list`, `vault-key part run records VALUE -- true`, `vault-key part record`, `vault-key part state`, `vault-key part lock`, `vault-key part stand records` and `vault-key part remove records` are run in that order, and then `vault-key part list`
- **THEN** the add ends with 0, the list names `records`, the run ends with 0, the record holds the line of the add and the line of the run, the state ends with 3, the lock ends with 0, the standing address ends with 2 as `vault key stand` does for a key of the scheme `variable`, the removal ends with 0, and the last list names no key

#### Scenario: A word that is no act behind `part`

- **WHEN** `vault-key part`, `vault-key part hold`, `vault-key part agent` and `vault-key part added` are run
- **THEN** each ends with 2, writes the forms of `vault key` on the standard error, and starts and opens nothing

#### Scenario: The enrollment behind `part`

- **WHEN** `vault-key part enroll` is run in a terminal and the master password of the vault is typed, and `vault-key part enroll x` is run
- **THEN** the first ends with 0 and the presence file holds the id of the vault, and the second ends with 2 and writes no presence file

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

Where a message of `vault`, of `vault-key`, of `vault-key-code`, of the extension or of a script of the install, or `README.md` or `extension/README.md`, names a command for one of the nine acts, it SHALL name it as `vault key <act>`, with `--environment` for the environment and `--scheme` for the scheme, and with `--vault` for a key of the file of the vault. None of them SHALL hold `vault-key` followed by one of the nine old words, other than the line of an old word.

#### Scenario: The texts of the programs and of the two documents

- **WHEN** the files under `vault/src`, `vault-key/src`, `vault-key-code/src`, `extension/src` and `scripts`, `README.md` and `extension/README.md` are read
- **THEN** none holds `vault-key add`, `vault-key added`, `vault-key remove`, `vault-key run`, `vault-key stand`, `vault-key record`, `vault-key state` or `vault-key lock`, other than the line that `vault-key` writes for an old word, and none holds `--in <` or `--in ` after `vault key`

#### Scenario: The forms of a refusal of `vault-key`

- **WHEN** `vault key run records ADDRESS TOKEN -- true` is run and no key `records` is there, `vault key add records` is run without a scheme and with a value piped into it, and `vault key run records` is run without a command
- **THEN** each message that names a command names it with `vault key`, the forms that the add and the run show hold `--scheme` and `--environment`, and none holds `--key` or `--in`

#### Scenario: A message of `vault` and one of `vault-key-code`

- **WHEN** `vault key add --vault` changes the level of a key, `vault-key-code open` opened the keys, and the edit screen of a key at Neon is opened in a vault without a maker
- **THEN** the first message names `vault key lock`, the second names `vault key state`, and the sentence of the screen names `vault key add --vault --maker`

## ADDED Requirements

### Requirement: `--vault` makes a command of `vault key` one on the file of the vault

`vault key add`, `vault key list` and `vault key remove` with the word `--vault` among the words after the act, wherever it stands there, SHALL be commands of `vault` itself, on each system and also where the folder of `vault` holds no file `vault-key`: `vault` does their work on the file of the vault, as this spec and the spec `commands-of-the-vault` say of them, and starts no `vault-key`. It SHALL read their options as those of its other commands, and end with 64 for one that it does not know, `--until` and `--access-key-id` among them. Without `--vault` the three are the commands of the spec `keys-that-a-program-adds`. `--vault` between `key` and the act SHALL count as a word that is no act.

#### Scenario: Wherever the word stands

- **WHEN** a person runs `vault key add --vault records --scheme bearer --url https://api.example.com/`, `vault key add works --scheme bearer --vault --url https://api.example.com/`, `vault key list --vault` and `vault key remove records --vault` in a terminal, with a file `vault-key` beside `vault`, and answers what each asks
- **THEN** each asks for the master password and ends with 0, the list names `records` and `works`, the vault then holds the key `works` and no key `records`, and `vault-key` is not started

#### Scenario: Windows, and a computer without the file of `vault-key`

- **WHEN** a person runs `vault key add records --vault --scheme bearer --url https://api.example.com/`, `vault key list --vault` and `vault key remove records --vault` in a terminal on Windows, and on macOS and on Linux with no file `vault-key` beside `vault`, and answers what each asks
- **THEN** each ends with 0, the list names `records`, and none writes a message that names WSL or a script of the install

#### Scenario: The word before the act

- **WHEN** `vault key --vault` and `vault key --vault list` are run
- **THEN** each writes the forms of the commands of `key` on the standard error and nothing on the standard output, ends with 64, and `vault-key` is not started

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
