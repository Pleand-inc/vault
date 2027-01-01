# keys-that-a-program-adds

## Purpose

A program adds a key on a Mac and uses it there with no person: how `vault key add` takes a key, what the file of the added keys holds, how a run gets an added key, how a key of the scheme `variable` is given to a command, when an added key ends, and what names, removes and records the added keys. An added key is a key that `vault key add` wrote on that Mac. It is no entry of the vault.

## Requirements

### Requirement: `vault key add` takes a key from its standard input

`vault key add <name> --scheme <scheme>` SHALL take the value of the key from its standard input and write the key into the file of the added keys, `added-keys.json` in the folder of the settings file, which its owner alone reads and writes. It SHALL take `--scheme <scheme>`, `--url <address>`, `--environment <environment>`, `--until <day>`, `--access-key-id <id>` and the word `--only-here` in any order after the name. The spec `added-keys-for-the-vault` says which keys it also offers to the vault of the person, and what `--only-here` keeps from it. It SHALL ask nothing, need no terminal, ask for no presence, no code and no other device, and read no file of a vault. It SHALL take one line feed off the end of the value, and no second one. After the write its output SHALL be one line that holds the name, and the environment when the key has one, and it SHALL end with 0. Commands that write the file at one time SHALL each leave their change.

#### Scenario: A key that is added

- **WHEN** no process holds keys, the user may not read the file of the vault of the Mac, and `vault key add records --scheme bearer --url https://api.example.com --environment staging` is started without a terminal, with `the-value` and a line feed as its standard input
- **THEN** it ends with 0 without a prompt of macOS, its output is one line that holds `records` and `staging` and not `the-value`, and the file of the added keys holds one key, which a run opens as `the-value`

#### Scenario: Options in another order

- **WHEN** `vault key add store --access-key-id AKIDEXAMPLE --until 2027-06-30 --url https://s3.example.com --scheme sigv4` is started with a value
- **THEN** the file holds the key with that identifier and that day, and a request of a run of `store` is signed with the identifier and the value

#### Scenario: Two line feeds at the end

- **WHEN** `vault key add signer --scheme variable` is started with `the-value` and two line feeds
- **THEN** a run gives its command `the-value` and one line feed

#### Scenario: An add beside a removal

- **WHEN** one command adds `first` and another removes `third` at one time, from a file that holds `second` and `third`
- **THEN** the file holds `first` and `second`

#### Scenario: Two first adds

- **WHEN** a Mac has no file of the added keys, and two commands add `first` and `second` at one time
- **THEN** the file holds both keys, and a run opens each

#### Scenario: The file of another user

- **WHEN** a key was added
- **THEN** the file of the added keys gives no other user a right to read or to write it

#### Scenario: The word that keeps a key on the Mac

- **WHEN** `vault key add records --only-here --scheme bearer --url https://api.example.com` is started with a value, `vault key add other --scheme bearer --url https://api.example.com --only-here` too, and in another run with `--only-here` twice
- **THEN** the first two add their keys, and the last ends with 2, names `--only-here` and adds nothing

### Requirement: The command refuses an addition that is not of the form of an added key

The command SHALL end with 2, write nothing and read nothing from its standard input when: the name is not 1 to 64 of the lower-case letters a to z, the digits and the hyphen; `--scheme` is missing or names no scheme of `x-api-key`, `apikey-and-bearer`, `sigv4`, `bearer` and `variable`; the scheme is not `variable` and `--url` is missing or is no `https` address with a host; the scheme is `variable` and `--url` is given; `--environment` is no word of 1 to 32 lower-case letters, digits and hyphens; `--until` is no day of the calendar in the form `2027-06-30` or is a day before today in UTC; `--access-key-id` is given without `sigv4`, is missing with it or is empty; an option is given twice or is none of these; or its standard input is a terminal. The message SHALL name the word that does not fit.

#### Scenario: Words that are refused

- **WHEN** the command is started, each time with a value piped into it, with the name `Records`, with an empty name, with a name of 65 letters, without `--scheme`, with `--scheme basic`, with `--scheme bearer` and no `--url`, with `--scheme bearer` and each of `--url ftp://example.com`, `--url http://example.com` and `--url https:///v1`, with `--scheme variable --url https://example.com`, with `--environment Staging`, with `--environment` and a word of 33 letters, with `--until 30-06-2027`, with `--until 2027-02-30`, with `--scheme bearer --access-key-id A`, with `--scheme sigv4` and no `--access-key-id`, with `--scheme sigv4 --access-key-id ''`, with `--environment` twice, and with `--level asked`
- **THEN** each ends with 2 and names that word, the value is still unread in its pipe, and the file of the added keys is as before

#### Scenario: The first day

- **WHEN** the day in UTC is 2026-12-27, and a key is added with `--until 2026-12-27`, and another with `--until 2026-12-26`
- **THEN** the first is added and the second ends with 2

#### Scenario: A terminal as the standard input

- **WHEN** the command is started at a terminal with nothing piped into it
- **THEN** it ends with 2 without waiting for a line, and its message says to pipe the value

### Requirement: The command refuses a value that it cannot take

The command SHALL end with 1 and write nothing when the value, after one line feed was taken off, is empty, is longer than 8192 bytes, is no UTF-8, or holds a NUL, and for a scheme other than `variable` when it holds a line feed, a carriage return or another control character. The message SHALL say which of these it is, and SHALL hold no part of the value.

#### Scenario: Values that are refused

- **WHEN** the standard input is empty, is one line feed, is 8193 bytes, holds a byte that is no UTF-8, holds a NUL, and for each of `x-api-key`, `apikey-and-bearer`, `sigv4` and `bearer` holds two lines, a carriage return or an escape character
- **THEN** each command ends with 1, its message says that the value is empty, too long, no UTF-8, or holds a character that the scheme does not take, and holds no byte of the input, and the file is as before

#### Scenario: The longest value

- **WHEN** the standard input is 8192 bytes and a line feed
- **THEN** the key is added with the 8192 bytes

#### Scenario: A value of several lines

- **WHEN** `vault key add signer --scheme variable` is started with three lines
- **THEN** the key is added, and a run gives its command the three lines with the line feeds between them

### Requirement: An added key is sealed to a key of the Mac that asks no person

The command SHALL seal the value to an enclave key of the Mac that is used without a prompt. It SHALL have the helper that the spec `keys-for-commands` describes make that key when the file of the added keys holds none, and SHALL seal each later key to the one that the file holds. The file SHALL hold no value in the clear. The name, the environment, the scheme, the address, the identifier of the access key and the day of the end of a key SHALL be bound to its sealed value: a key of which one of them was changed in the file opens for no run. A key SHALL open on the Mac that added it, also after a later install, and on no other Mac.

#### Scenario: The first add makes the key

- **WHEN** a Mac has no file of the added keys, and `first` and then `second` are added
- **THEN** the helper of `vault` was asked once to make a key, of the kind that asks no person, and a run opens `first` and a run opens `second`

#### Scenario: What the file holds

- **WHEN** `records` was added with the value `the-value`, and the file is read
- **THEN** it holds the name, the environment, the scheme, the address and the day on which the key was added, and no `the-value` in any encoding of base64 or of hexadecimal digits

#### Scenario: A field that was changed

- **WHEN** the address of `records` is changed in the file to `https://other.example.com`, and in other runs its name, its environment, its scheme, the identifier of its access key and the day of its end
- **THEN** each time a run of that key ends with 1 without starting its command, says that the added key does not open, and sends no request

#### Scenario: A file on another Mac

- **WHEN** the file of the added keys of one Mac is put on a Mac with another enclave key
- **THEN** a run of its key ends with 1 and starts no command

#### Scenario: A key that an earlier install added

- **WHEN** the `vault-key` of an earlier install added `records` with the scheme `variable` and the value `the-value`, `vault` is then installed on the same Mac, and `vault key run records VALUE -- <command>` is run
- **THEN** the command sees `the-value` as `VALUE`, no presence was asked, and the file of the added keys has the bytes that it had

### Requirement: An add ends with 0 only for a key that the Mac opens

Before the command writes, it SHALL have the Mac open what it sealed. When the Mac does not open it, or makes no enclave key, the command SHALL end with 1 and write nothing: it SHALL say that the screen is locked when it is, and else that this Mac does not open the added keys of the file, with the path of the file.

#### Scenario: A file that came from another Mac

- **WHEN** the file of the added keys came from another Mac, and a key is added
- **THEN** the add ends with 1, says that this Mac does not open the added keys of the file, names the path of the file, and the file is as before

#### Scenario: A Mac that makes no key

- **WHEN** the helper of `vault` ends with 1 when it is asked to make the key
- **THEN** the add ends with 1, says that this Mac does not open the added keys of the file, names the path that the file would have, and writes no file

#### Scenario: An add while the screen is locked

- **WHEN** the screen of the Mac is locked, and a key is added
- **THEN** the add ends with 1, says that the screen is locked, and the file is as before

### Requirement: The file of the added keys is replaced whole

The command SHALL write the file into a new file of the same folder and put that one in the place of the first. After a write that fails the old file SHALL stay, with each key that it held, and the command SHALL end with 1.

#### Scenario: A write that fails

- **WHEN** the file holds `third`, the file is kept from being replaced, and `first` is added, and in another run `third` is removed
- **THEN** each command ends with 1, the file has the bytes that it had, and a run of `third` starts its command

### Requirement: A file or a key that is not of the form is no added key

A file of the added keys that is not of the form, and a key of it that is not, SHALL count as no added key for a run, a standing address and `vault key list`, and SHALL stop no run of another key. An add and a removal SHALL leave a key that is not of the form in the file as it is. For a file that as a whole is not of the form they SHALL end with 1, name the path of the file, and write nothing.

#### Scenario: A file that is not of the form

- **WHEN** the file of the added keys is `{`, and a run of a key of the vault is started, and `vault key list`, and an add, and a removal
- **THEN** the run goes on as without the file, `vault key list` says that there is no added key, and the add and the removal end with 1, name the path of the file and leave it as it is

#### Scenario: A key that is not of the form

- **WHEN** the file holds `first`, which is of the form, a key whose name is a number, a key `second` whose scheme is `basic` and a key `third` whose address starts with `http://`, and runs and standing addresses of `first`, `second` and `third` are started, and `vault key list`, and then `fourth` is added and `first` removed
- **THEN** `first` is served, `second` and `third` are named and asked for as keys of the vault are, `vault key list` prints `first` alone, and the file then holds `fourth` and the three keys that are not of the form, as they were

### Requirement: An add of a name and an environment that an added key has takes its place

An add SHALL take the place of the added key that has its name and its environment, a key without an environment being one of its own, and SHALL say in its line that it did.

#### Scenario: The same name again

- **WHEN** `records` of `staging` holds `first`, and `vault key add records --scheme bearer --url https://api.example.com --environment staging` is started with `second`
- **THEN** the file holds one `records` of `staging`, a run sends `second`, and the line of the command says that it replaced the key

#### Scenario: The same name in another environment

- **WHEN** the file holds `records` of `staging`, and `records` is added for `development`, and once more without `--environment`
- **THEN** the file holds three keys, and a run with `--environment staging`, with `--environment development` and without `--environment` each gets its own

### Requirement: The file holds 256 added keys at the most

An add of a name and an environment that no added key has, to a file that holds 256 keys after the keys that ended 30 days ago or more were taken out, SHALL end with 1, name `vault key list` and `vault key remove`, and write nothing.

#### Scenario: A full file

- **WHEN** the file holds 256 keys, and a key of a new name is added, and in another run a key of a name and an environment that the file holds
- **THEN** the first ends with 1, names both commands and leaves the file as it was, and the second replaces

#### Scenario: A full file with a key that ended long ago

- **WHEN** the file holds 256 keys, one of which ended 40 days ago, and a key of a new name is added
- **THEN** the key is added, and the file holds 256 keys without the one that ended

### Requirement: A key leaves the file 30 days after its end

Before an add counts the keys of the file, and before an add or a removal writes, it SHALL take out each key whose day of the end is 30 days ago or more. Nothing else SHALL take an ended key out, and its taking out SHALL leave no line of its own in the record.

#### Scenario: A key that ended long ago

- **WHEN** the file holds a key that ended 30 days ago and one that ended 29 days ago, and another key is added, and in another run a key is removed
- **THEN** each time the file holds the key of 29 days ago and not the one of 30, and the record holds the line of the add or of the removal alone

#### Scenario: A year without an add

- **WHEN** a key ended a year ago, no add and no removal came since, and `vault key list` is started and a run of another added key
- **THEN** the file is as before, and `vault key list` prints the key with the word for a key that ended

### Requirement: A run takes an added key without a person

A run SHALL look for each of its names, with its environment, among the added keys of the Mac before any other key, and SHALL take the added key when there is one, also while a key of the vault with that name is open. For an added key it SHALL ask for no presence, no code and no other device, whatever the environment of the key, and SHALL read no file of a vault, whether or not a process holds keys open. A run SHALL find a key that was added or replaced before its start, with no `vault key lock` between them, and `vault key lock` SHALL take no added key away. The keys of the vault that are open, their window and their approvals SHALL stay as they were. A name of a run that is no added key SHALL be named, opened and asked for as the spec `keys-for-commands` says. A run whose names are each an added key SHALL ask the process that holds keys nothing, and SHALL start its command while that process shows the prompt for a key of another run.

#### Scenario: A run with a closed vault

- **WHEN** `records` was added, no process holds keys, the Mac has no presence file, its file of the vault is `{`, and `vault key run records ADDRESS TOKEN -- <command>` is started
- **THEN** the command starts without a prompt of macOS and without a request to a server of an account, and its request to the address arrives at the host of the key with the value

#### Scenario: A key of `production`

- **WHEN** `records` was added with `--environment production` and with `--environment staging`, and `vault key run records --environment production ADDRESS TOKEN -- <command>` is started while no process holds keys
- **THEN** the command starts without a prompt, and its request carries the value of the key of `production`

#### Scenario: A run right after the add

- **WHEN** a process holds the keys of the vault open since an hour, an asked key of the vault was approved 5 minutes ago, the file of the vault was taken away since, `fresh` is added and then added again with a second value, and a run of `fresh` is started
- **THEN** the command starts, its request carries the second value, and the keys of the vault are open, and the asked key approved, until the same times as before

#### Scenario: A name that the vault holds too

- **WHEN** the open keys of the vault hold `records` with one value, an added key `records` holds another, and a run of `records` is started
- **THEN** the request of the command carries the value of the added key

#### Scenario: A run of an added key and a key of the vault

- **WHEN** `first` is an added key, `second` is a key of the vault, no process holds keys, and `vault key run first --then second ADDRESS TOKEN -- <command>` is started
- **THEN** presence is asked once with a reason that holds `second` and not `first`, the command starts after it, the line of the run names `second` as a key of the window, and the keys of the vault are open after the run

#### Scenario: After a lock

- **WHEN** `vault key lock` ended, and a run of an added key is started
- **THEN** the command starts without a prompt

#### Scenario: Added keys before and after `--then`

- **WHEN** `first` and `second` are added keys of one address, no process holds keys, and `vault key run first --then second ADDRESS TOKEN -- <command>` is started
- **THEN** the command starts without a prompt, and the line of the run names both keys as added

#### Scenario: A key of another environment

- **WHEN** `records` was added with `--environment staging` alone and `plain` without an environment, the keys of the vault are open and hold neither name, and a run of `records` without `--environment` and a run of `plain --environment staging` are started
- **THEN** neither command starts, and each run ends as the spec `keys-for-commands` says of a name that no open key has

#### Scenario: A file of the vault that is a pipe

- **WHEN** `records` was added, no process holds keys, the file of the vault is a named pipe that no program writes to, and a run of `records` is started
- **THEN** the command starts and the run ends, which a run that opens that file does not

#### Scenario: The prompt of another run

- **WHEN** the keys of the vault are open, the prompt for an asked key of another run is shown, and a run of an added key is started
- **THEN** its command starts and the run ends while the prompt is shown

### Requirement: The requests of a run of an added key are judged as those of an open key

Each requirement of the spec `keys-for-commands` on the requests of a run, on its address, on its token and on its end SHALL hold for the run of an added key of a scheme other than `variable` as for that of an open key without a level.

#### Scenario: The requests of a run of an added key

- **WHEN** the command of a run of the added key `records` for `https://api.example.com/v1` sends a request with the token of the run, one with another token, and one with the path `/v2/a`, and ends with 3, and a request is sent to the address after that
- **THEN** the first arrives at `api.example.com` with the value and without the token, the second and the third are answered with 403 and nothing is sent to the host, the run ends with 3, and nothing listens at the address after it

### Requirement: An added key is judged before a person is asked

A run SHALL open each of its added keys, and judge its end and the form of the run, before it asks a person or a device for another key of the run. A run that it refuses for an added key SHALL ask nobody.

#### Scenario: An added key that ended beside a key of the vault

- **WHEN** `first` is an added key that ended, or one that does not open, `second` is a key of the vault, no process holds keys, and `vault key run first --then second ADDRESS TOKEN -- <command>` and `vault key run second --then first ADDRESS TOKEN -- <command>` are started
- **THEN** each run ends with 1 for `first`, and no presence is asked

### Requirement: A run uses the added key as it was at its start

A run and a standing address SHALL use the added key as it was when they started. An add that takes its place, a removal, `vault key lock`, the end of the window of the keys of the vault and a lock of the screen SHALL change nothing for a run or a standing address that goes on and whose names are each an added key. A run that also names a key of the vault SHALL end as the spec `keys-for-commands` says of that key.

#### Scenario: A key that is replaced and removed while it is used

- **WHEN** a standing address of `records` serves a request with the value `first`, `records` is added again with `second`, and the address gets a request, and `records` is then removed, and it gets another
- **THEN** each request arrives at the host of the key with `first`

#### Scenario: A lock, the end of the window and a locked screen while a run goes on

- **WHEN** a run of an added key goes on while a process holds the keys of the vault, and `vault key lock` is run, and in other runs the window ends and the screen is locked, and the command then sends a request
- **THEN** each request arrives at the host of the key, and the run ends with the status of its command

#### Scenario: A run that also names a key of the vault

- **WHEN** a run of the added key `first` and of the key `second` of the vault goes on, and `vault key lock` is run
- **THEN** the run is ended as a run of `second` alone is

### Requirement: A standing address takes an added key as a run does

`vault key stand` SHALL take an added key of a scheme other than `variable` as a run does: before any other key, and with no person.

#### Scenario: A standing address

- **WHEN** `vault key stand records` is started for an added key of the scheme `bearer` while no process holds keys, and in another run while the open keys of the vault hold `records` with another value
- **THEN** each time it serves requests at its address without a prompt, with the value of the added key

### Requirement: An added key is not opened while the screen is locked

While the screen of the Mac is locked, a run and a standing address that name an added key SHALL end with 1 without starting a command or serving a request, and SHALL say that the screen is locked.

#### Scenario: A locked screen

- **WHEN** the screen of the Mac is locked, and a run of an added key is started, and in another run a standing address for one
- **THEN** each ends with 1 and says that the screen is locked, no command is started and no request is served

### Requirement: A run gives a key of the scheme `variable` to its command as the value of one variable

`vault key run <name> <variable> -- <command>` SHALL start the command with the environment of the run and one more variable, which holds the value of the added key of that name whose scheme is `variable`. It SHALL take `--environment <environment>` after the name. It SHALL give no address and no token, and SHALL listen at no port. It SHALL end with the status of its command. The command keeps the value that it got. The value SHALL be in no output of `vault` but the answer of its helper, which the run alone reads, and in no line of the record.

#### Scenario: The variable

- **WHEN** `database` was added with `--scheme variable --environment production` and the value `the-address`, and `vault key run database --environment production DATABASE_URL -- <command>` is started with `OTHER=kept` in its environment and a command that ends with 7
- **THEN** the command sees `the-address` as `DATABASE_URL`, `kept` as `OTHER`, and no further variable of the run, `vault` listens at no port while it goes on, the run ends with 7, and neither its output nor the record holds `the-address`

#### Scenario: A key that is replaced while the command goes on

- **WHEN** the command of a run of `database` goes on with `the-address` as `DATABASE_URL`, `database` is removed and added again with the value `another-address`, and the command then writes its `DATABASE_URL`
- **THEN** it writes `the-address`

### Requirement: The form of a run fits the scheme of its key

A run SHALL end with 2, start no command and ask nobody when: it names a key of the scheme `variable` with two variables; it gives one variable and the key of that name has another scheme; it gives one variable and the name, with its environment, is no added key and the run finds no allowed key of it, as the spec `keys-allowed-to-a-computer` says; or a key of the scheme `variable` stands before or after `--then`. `vault key stand` SHALL end with 2 for an added key of the scheme `variable`. The message SHALL name the scheme of the key, or say that the name is neither an added key nor an allowed one, and SHALL give the form that fits. Where the name is an added key under another environment, the message SHALL name each of those environments. It SHALL say nothing of the other environments under which a key of that name is allowed.

#### Scenario: The forms that do not fit

- **WHEN** `database` is an added key of the scheme `variable` and `records` one of `bearer`, `mail` is a key of the vault, no process holds keys, and the runs `vault key run records VALUE -- <command>`, `vault key run database ADDRESS TOKEN -- <command>`, `vault key run database --then records VALUE -- <command>`, `vault key run records --then database ADDRESS TOKEN -- <command>` and `vault key run mail --then database ADDRESS TOKEN -- <command>`, and `vault key stand database` and `vault key stand records --then database` are started
- **THEN** each ends with 2 without a prompt, names the scheme of its key and the form that fits it, starts no command and serves no request

#### Scenario: One variable for a name that is no added key

- **WHEN** `mail` is a key of the vault and no added key, no process holds keys, and `vault key run mail VALUE -- <command>` and `vault key run mistyped VALUE -- <command>` are started
- **THEN** each ends with 2 without a prompt, starts no command, says that the name is neither an added key nor an allowed one, gives the form of a run with an address and a token, and names `vault key list`

#### Scenario: One variable for a key of another environment

- **WHEN** `database` was added with `--scheme variable --environment production` alone, and `vault key run database DATABASE_URL -- <command>` is started without `--environment`
- **THEN** it ends with 2 and starts no command, and its message says that `database` is neither an added key nor an allowed one, and names `production`

#### Scenario: One variable for a key of two other environments

- **WHEN** `database` was added with the scheme `variable` for `production` and for `staging` alone, and `vault key run database DATABASE_URL -- <command>` is started without `--environment`
- **THEN** it ends with 2, and its message names `production` and `staging`

#### Scenario: One variable for a key that is allowed for another environment

- **WHEN** `database` of the scheme `variable` is allowed to the Mac for `production` alone, and a run of it with one variable is started without `--environment`
- **THEN** it ends with 2 and starts no command, and its message does not name `production`

### Requirement: An added key is not used after the day of its end

After the day of `--until` in UTC, a run and a standing address that name the key SHALL end with 1 without starting a command; the message SHALL name the key, its day and `vault key add`. A run and a standing address that go on past the end of that day SHALL send no further request on with the key, and SHALL finish an answer that began. A key without `--until` SHALL have no end.

#### Scenario: The day of the end and the day after

- **WHEN** `records` was added with `--until 2026-12-27`, and a run is started at 23:59 of that day in UTC, and a run and a standing address at 00:00 of the next
- **THEN** the first starts its command, and the two others end with 1 and name `records`, `2026-12-27` and `vault key add`

#### Scenario: A run that goes on past the end

- **WHEN** a run of `records` started before the end of the day, and its command sends a request after it, and in another run a standing address gets one
- **THEN** each request is refused and nothing is sent to the host of the key

#### Scenario: An answer that began before the end

- **WHEN** the host of the key began its answer to a request of a run before the end of the day, and sends the rest after it
- **THEN** the command gets the whole answer

#### Scenario: A key without an end

- **WHEN** `records` was added without `--until` 400 days ago
- **THEN** a run of it starts its command

### Requirement: `vault key list` names the added keys

`vault key list` SHALL print one line for each added key, in the order of the names and then of the environments: its name, its environment, its scheme, the host of its address, the day on which it was added and the day of its end, with a word that says so when that day has passed, and words that say so when the key waits for the vault as the spec `added-keys-for-the-vault` says. It SHALL send no request but the one for the allowed keys, which the spec `keys-allowed-to-a-computer` gives. It SHALL print no value, ask no person and open no added key, and SHALL say that the Mac has no added key when it has none and names no allowed one.

#### Scenario: A list

- **WHEN** the file holds `records` of `staging` for `https://api.example.com/v1` with the scheme `bearer`, added on 2026-12-01, that ended yesterday, `database` of the scheme `variable`, whose day of the end is tomorrow, and `records` of `development`, and `vault key list` is started while the helper of `vault` ends with 1 for each act
- **THEN** it prints `database` with `variable` and the day of its end without the word for a key that ended, then `records` of `development`, then `records` of `staging` with `bearer`, `api.example.com`, `2026-12-01`, the day of its end and the word for a key that ended, and no value, and the helper was not started

#### Scenario: No added key

- **WHEN** `vault key list` is run on a Mac that has no file of the added keys, and in another run on one from whose file the only key was removed
- **THEN** each time it ends with 0 and says that there is none

#### Scenario: A key that waits for the vault

- **WHEN** `records` was added on a Mac whose commands are connected, `plain` with `--only-here`, and `vault key list` is started while the server of the account gives no answer
- **THEN** the line of `records` says that it waits for the vault, and that of `plain` does not

### Requirement: `vault key remove` takes an added key out

`vault key remove <name>` with `--environment <environment>` SHALL take the added key of that name and that environment out of the file and name it in its line, and without `--environment` the one that has no environment. It SHALL end with 1 and name the environments that the added keys of that name have when none fits.

#### Scenario: A key that is taken out

- **WHEN** the file holds `records` of `staging` and of `development`, and `vault key remove records --environment staging` is started
- **THEN** its line names `records` and `staging`, the file holds the key of `development` alone, and a run of `records` with `--environment staging` is named and asked for as a key of the vault is

#### Scenario: A key without an environment

- **WHEN** the file holds `records` without an environment and `records` of `staging`, and `vault key remove records` is started
- **THEN** the file holds the key of `staging` alone

#### Scenario: A name that no added key has

- **WHEN** `vault key remove records` is started and the added keys of that name are of `staging` and `development`
- **THEN** it ends with 1, names both environments, and the file is as before

### Requirement: An add and a removal leave a line in the record

An add and a removal SHALL each append one line to the record file of the spec `keys-for-commands` before they write the file of the added keys: a JSON object with an `id` of 16 hexadecimal digits, the `time`, the `act` `add` or `remove`, the `name`, the `environment` or null, the `scheme`, and the `program` that started the command or null. The `program` SHALL be the file name of the first word of the command line of the process that started the command, in its whole length, on macOS and on Linux, and null where the system gives no such word. The line SHALL hold no value. A command whose line cannot be written SHALL end with 1 and change nothing. The line says that the command was to write: it stays when the write of the file fails after it.

#### Scenario: The lines of an add and a removal

- **WHEN** `records` of `staging` is added at 09:00:00 UTC on 2026-12-27 by a program named `claude` and then removed, and `plain` is added without an environment by a process that was told no program
- **THEN** the record holds three lines, each with an `id` of 16 hexadecimal digits: two with `add` and `remove`, the time `2026-12-27T09:00:00Z` at the first, `records`, `staging`, `bearer` and `claude`, and one with `plain` and null for the `environment` and for the `program`; none holds a value

#### Scenario: A record that cannot be written

- **WHEN** the record file cannot be written, and a key is added, and in another run one is removed
- **THEN** each command ends with 1 and the file of the added keys is as before

#### Scenario: A write that fails after the line

- **WHEN** the file of the added keys is kept from being replaced, and a key is added
- **THEN** the command ends with 1, and the record holds the line of the add

#### Scenario: A program with a long name

- **WHEN** a key is added and removed by a program whose file name has more than 15 characters, on macOS and on Linux
- **THEN** each of the two lines names the program by that whole file name

#### Scenario: A starter under a name of its own

- **WHEN** a key is added by a process whose command line starts with a name that is not the name of its file, on macOS and on Linux
- **THEN** the line names the program by that first word

### Requirement: A refused run of an added key leaves a line with the word of its refusal

A run and a standing address that are refused for an added key SHALL append the line of a refused run to the record file, as the spec `keys-for-commands` gives it, with one of these words:

| The run was refused because | The word |
| --- | --- |
| the day of the end of the added key has passed | `added-key-ended` |
| the Mac does not open the added key | `added-key-not-open` |
| the screen of the Mac was locked | `screen-locked` |
| the form of the run does not fit the scheme of the key | `form-not-of-the-scheme` |
| the run gave one variable for a name that is neither an added key nor an allowed one | `no-added-key` |

#### Scenario: The word of each refusal

- **WHEN** runs that are to start `/usr/bin/curl` are refused, one after another, because the added key ended, a field of it was changed in the file, the screen is locked, a key of the scheme `bearer` was named with one variable, and one variable was given for a name that is no added key
- **THEN** their lines hold in that order `added-key-ended`, `added-key-not-open`, `screen-locked`, `form-not-of-the-scheme` and `no-added-key`, each with the name of the key, null for its `level` and its `by`, and the program `curl`
