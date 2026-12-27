## RENAMED Requirements

- FROM: `### Requirement: `vault-key add` takes a key from its standard input`
- TO: `### Requirement: `vault key add` takes a key from its standard input`

- FROM: `### Requirement: `vault-key added` names the added keys`
- TO: `### Requirement: `vault key list` names the added keys`

- FROM: `### Requirement: `vault-key remove` takes an added key out`
- TO: `### Requirement: `vault key remove` takes an added key out`

## MODIFIED Requirements

### Requirement: `vault key add` takes a key from its standard input

`vault key add <name> --scheme <scheme>` SHALL take the value of the key from its standard input and write the key into the file of the added keys, `added-keys.json` in the folder of the settings file, which its owner alone reads and writes. It SHALL take `--scheme <scheme>`, `--url <address>`, `--environment <environment>`, `--until <day>` and `--access-key-id <id>` in any order after the name. It SHALL ask nothing, need no terminal, ask for no presence, no code and no other device, and read no file of a vault. It SHALL take one line feed off the end of the value, and no second one. After the write its output SHALL be one line that holds the name, and the environment when the key has one, and it SHALL end with 0. Commands that write the file at one time SHALL each leave their change.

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

### Requirement: A run gives a key of the scheme `variable` to its command as the value of one variable

`vault key run <name> <variable> -- <command>` SHALL start the command with the environment of the run and one more variable, which holds the value of the added key of that name whose scheme is `variable`. It SHALL take `--environment <environment>` after the name. It SHALL give no address and no token, and SHALL listen at no port. It SHALL end with the status of its command. The command keeps the value that it got. The value SHALL be in no output of `vault-key` and in no line of the record.

#### Scenario: The variable

- **WHEN** `database` was added with `--scheme variable --environment production` and the value `the-address`, and `vault key run database --environment production DATABASE_URL -- <command>` is started with `OTHER=kept` in its environment and a command that ends with 7
- **THEN** the command sees `the-address` as `DATABASE_URL`, `kept` as `OTHER`, and no further variable of the run, `vault-key` listens at no port while it goes on, the run ends with 7, and neither its output nor the record holds `the-address`

### Requirement: The form of a run fits the scheme of its key

A run SHALL end with 2, start no command and ask nobody when: it names a key of the scheme `variable` with two variables; it gives one variable and the key of that name has another scheme; it gives one variable and the name, with its environment, is no added key; or a key of the scheme `variable` stands before or after `--then`. `vault key stand` SHALL end with 2 for a key of the scheme `variable`. The message SHALL name the scheme of the key, or say that the name is no added key, and SHALL give the form that fits. Where the name is an added key under another environment, the message SHALL name each of those environments.

#### Scenario: The forms that do not fit

- **WHEN** `database` is an added key of the scheme `variable` and `records` one of `bearer`, `mail` is a key of the vault, no process holds keys, and the runs `vault key run records VALUE -- <command>`, `vault key run database ADDRESS TOKEN -- <command>`, `vault key run database --then records VALUE -- <command>`, `vault key run records --then database ADDRESS TOKEN -- <command>` and `vault key run mail --then database ADDRESS TOKEN -- <command>`, and `vault key stand database` and `vault key stand records --then database` are started
- **THEN** each ends with 2 without a prompt, names the scheme of its key and the form that fits it, starts no command and serves no request

#### Scenario: One variable for a name that is no added key

- **WHEN** `mail` is a key of the vault and no added key, no process holds keys, and `vault key run mail VALUE -- <command>` and `vault key run mistyped VALUE -- <command>` are started
- **THEN** each ends with 2 without a prompt, starts no command, says that the name is no added key, gives the form of a run with an address and a token, and names `vault key list`

#### Scenario: One variable for a key of another environment

- **WHEN** `database` was added with `--scheme variable --environment production` alone, and `vault key run database DATABASE_URL -- <command>` is started without `--environment`
- **THEN** it ends with 2 and starts no command, and its message says that `database` is no added key and names `production`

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

`vault key list` SHALL print one line for each added key, in the order of the names and then of the environments: its name, its environment, its scheme, the host of its address, the day on which it was added and the day of its end, with a word that says so when that day has passed. It SHALL print no value, ask no person and open no key, and SHALL say that the Mac has no added key when it has none.

#### Scenario: A list

- **WHEN** the file holds `records` of `staging` for `https://api.example.com/v1` with the scheme `bearer`, added on 2026-12-01, that ended yesterday, `database` of the scheme `variable`, and `records` of `development`, and `vault key list` is started while the program beside `vault-key` is not there
- **THEN** it prints `database` with `variable`, then `records` of `development`, then `records` of `staging` with `bearer`, `api.example.com`, `2026-12-01`, the day of its end and the word for a key that ended, and no value

#### Scenario: No added key

- **WHEN** the Mac has no file of the added keys
- **THEN** `vault key list` ends with 0 and says that there is none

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
