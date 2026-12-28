# logins-that-ask-another-device

## MODIFIED Requirements

### Requirement: The process holds a given login for its minutes

When an asking took a login, it SHALL hand it to the process that holds the keys, and start that process when there is none. The process SHALL hold it by the asked origin from that moment for the `minutes` of the question, counted on the clock of the day, so that those in which the Mac sleeps count. An asking for that origin SHALL give the held login without an approval, and SHALL not lengthen its minutes. Before the end of its minutes the login is taken away by `vault key lock`, by a `vault part hold` that opens the keys, and by the end of the connection through which it came, as the requirements on these say.

#### Scenario: Presses within and after the minutes

- **WHEN** a login was given, and the person presses the icon on a page of the same origin 5, 14 and 16 minutes after it, and in another run on a page of `https://www.shop.example.com` 5 minutes after it
- **THEN** the first two fill the form and no device was asked, and the third and the one of the other run each add an approval

#### Scenario: Minutes that change while an asking waits

- **WHEN** the settings file holds `loginMinutes: 5` when an asking adds its approval and is given `loginMinutes: 60` before `승인`, and the person presses the icon 6 minutes after it
- **THEN** the press adds an approval

#### Scenario: A Mac that slept

- **WHEN** a login was given, M sleeps for 20 minutes, and the person presses the icon when it woke
- **THEN** the press adds an approval

#### Scenario: A process that holds keys

- **WHEN** a process holds the keys of M open by a presence, a run that it serves goes on, an asking gets its login, and the person presses the icon once more within the minutes
- **THEN** the form is filled each time, no device was asked at the second press, the run goes on, and the window of the keys ends when it did before

#### Scenario: `vault key lock`

- **WHEN** a login was given, `vault key lock` is run, and the person presses the icon 5 minutes after the login was given
- **THEN** the press adds an approval

#### Scenario: A screen that was locked after the approval

- **WHEN** a login was given, the screen of M is locked, and an asking for the same origin is started within the minutes
- **THEN** it gives the held login

### Requirement: A held login does not stand in the way of the keys

A run that asks at the Mac, `vault key stand` and `vault part hold` SHALL treat a process that holds a login and no key as one that holds a key which another device gave and no other.

#### Scenario: A run that asks at the Mac

- **WHEN** a login is held and no key is open, M loses its network, a run is started, the person gives their presence, and then presses the icon
- **THEN** the command of the run is started, and the form is filled without a device

#### Scenario: A standing address

- **WHEN** a login is held and no key is open, `vault key stand` is started with a key, the person gives their presence, and then presses the icon
- **THEN** the address serves, and the form is filled without a device

#### Scenario: `vault-key-code part hold`

- **WHEN** a login is held and no key is open, and `vault part hold` is started with the path of the vault file and the key of the vault
- **THEN** the keys are open, and a press of the icon adds an approval
