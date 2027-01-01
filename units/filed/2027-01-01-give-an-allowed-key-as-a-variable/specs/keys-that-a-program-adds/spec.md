## MODIFIED Requirements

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
