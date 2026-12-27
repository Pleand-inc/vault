## Purpose

States what a key of the vault holds, how a person puts one in, what the extension does with one, how a person enrolls a Mac, when the presence of a person is asked and for how long the keys stay open, what a command that `vault key run` starts receives, which requests are sent on and how the value of a key is attached to them, and what is refused.

A run asks at the Mac when it needs a presence for its keys, or a code. Every run does so on a Mac that is not connected, which the spec `connection-of-the-commands` describes. On a connected Mac a run asks another device in that place, and at the Mac only where the spec `runs-that-ask-another-device` says so. That spec also says how the process holds the keys that a device gave. The Mac of each scenario is not connected unless the scenario says so.

The keys are open while the window of a presence or of a code goes on. A key that another device gave is an open key too, for its own minutes, and does not make the keys open.

The process may also hold logins that another device gave. The spec `logins-that-ask-another-device` says how, and what a run, `vault key stand` and `vault-key hold` do with a process that holds one.

## MODIFIED Requirements

### Requirement: A key keeps its kind, its scheme, its environment and its level when the vault file is written

When `vault` or the extension writes the vault file for a change of another entry or of no entry, and when the extension saves the key itself from its edit screen, each key of the vault has the `kind`, the `scheme`, the `environment` and the `level` that it had, and no `environment` and no `level` when it had none.

#### Scenario: The Go code writes another entry

- **WHEN** a person adds a login with `vault add` to a vault that holds a key with an environment and a level, and one with neither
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
