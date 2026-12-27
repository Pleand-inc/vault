## MODIFIED Requirements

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
