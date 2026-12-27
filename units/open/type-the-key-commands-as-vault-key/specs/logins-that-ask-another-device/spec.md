## RENAMED Requirements

- FROM: `### Requirement: `vault-key lock` takes the held logins away`
- TO: `### Requirement: `vault key lock` takes the held logins away`

## MODIFIED Requirements

### Requirement: The process holds a given login for its minutes

When an asking took a login, it SHALL hand it to the process that holds the keys, and start that process when there is none. The process SHALL hold it by the asked origin from that moment for the `minutes` of the question, counted on the clock of the day, so that those in which the Mac sleeps count. An asking for that origin SHALL give the held login without an approval, and SHALL not lengthen its minutes. Before the end of its minutes the login is taken away by `vault key lock`, by a `vault-key hold` that opens the keys, and by the end of the connection through which it came, as the requirements on these say.

#### Scenario: Presses within and after the minutes

- **WHEN** a login was given, and the person presses the icon on a page of the same origin 5, 14 and 16 minutes after it
- **THEN** the first two fill the form and no device was asked, and the third adds an approval

#### Scenario: Minutes that change while an asking waits

- **WHEN** the settings file holds `loginMinutes: 5` when an asking adds its approval and is given `loginMinutes: 60` before `승인`, and the person presses the icon 6 minutes after it
- **THEN** the press adds an approval

#### Scenario: A Mac that slept

- **WHEN** a login was given, M sleeps for 20 minutes, and the person presses the icon when it woke
- **THEN** the press adds an approval

#### Scenario: A process that holds keys

- **WHEN** a process holds the keys of M open by a presence, a run that it serves goes on, and an asking gets its login
- **THEN** the form is filled, the run goes on, and the window of the keys ends when it did before

#### Scenario: A screen that was locked after the approval

- **WHEN** a login was given, the screen of M is locked, and an asking for the same origin is started within the minutes
- **THEN** it gives the held login

### Requirement: `vault key lock` takes the held logins away

`vault key lock` SHALL end the holding of each login. It SHALL withdraw no asking: a login that is given after the lock is held from then on.

#### Scenario: A lock

- **WHEN** a login was given, `vault key lock` is run, and the person presses the icon
- **THEN** the press adds an approval

#### Scenario: A lock while an asking waits

- **WHEN** an asking waits for its approval, `vault key lock` is run, the person presses `승인`, and presses the icon again 10 minutes later
- **THEN** both presses filled the form, and the server got one `POST /api/approvals`

### Requirement: A held login opens no key

A held login SHALL count as no open key: a run, `vault key stand` and `vault key state` SHALL give, use and say nothing of it. The process SHALL go on while it holds a login, also when no key is open and no run goes on.

#### Scenario: A run and the state beside a held login

- **WHEN** a login is held and no key is open, and `vault key state`, a run of a key and `vault key stand` with a key are started, each in a case of its own
- **THEN** the first says that the keys are closed and ends with 3, the second adds an approval, the third asks for a presence, and the output of none names the origin or the user name of the login

#### Scenario: A key whose minutes end before those of a login

- **WHEN** the settings file holds `keyMinutes: 5`, a run got its approval and ended, a login was given, and the person presses the icon 10 minutes after both
- **THEN** the form is filled, and no device was asked

### Requirement: A held login does not stand in the way of the keys

A run that asks at the Mac, `vault key stand` and `vault-key hold` SHALL treat a process that holds a login and no key as one that holds a key which another device gave and no other.

#### Scenario: A run that asks at the Mac

- **WHEN** a login is held and no key is open, M loses its network, a run is started, the person gives their presence, and then presses the icon
- **THEN** the command of the run is started, and the form is filled without a device

#### Scenario: A standing address

- **WHEN** a login is held and no key is open, `vault key stand` is started with a key, the person gives their presence, and then presses the icon
- **THEN** the address serves, and the form is filled without a device

#### Scenario: `vault-key hold`

- **WHEN** a login is held and no key is open, and `vault-key hold` is started with the key of the vault
- **THEN** the keys are open, and a press of the icon adds an approval
