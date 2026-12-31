# settings-on-a-mac

## Purpose

States how the settings that a person or a company chose for their keys reach the commands of a connected Mac, what the Mac keeps of them, for how long a presence at the Mac and a code open each key there, and what `vault key state` says of it.

The settings, their three parts, an owner, a period and its length, the starting settings and what a device follows are those of the spec `settings-of-the-keys`. A connected Mac, its asking device and the connection of the commands are those of the spec `connection-of-the-commands`. The host is that of the spec `host-of-the-extension`. The process that holds the keys, a key, an asked key, a presence, a run, a standing address and the settings file are those of the spec `keys-for-commands`, and a key for each use is that of the spec `runs-that-ask-another-device`.

The copy is what a Mac keeps of the settings: for each owner the three parts that the extension on that Mac follows, sealed under the key of the vault. A Mac follows the copy when it opens. A code opens the keys when `vault part hold`, which a right code starts, takes the key of the vault.

This spec is of connected Macs alone. On every other computer `keyMinutes` and `askedMinutes` of the settings file and the table of the six types hold, as the spec `keys-for-commands` says.

In the scenarios M is a connected Mac, A its asking device, and D1 the extension on M, which is a connected device of the person of A. The file of the vault of D1 is the one in use on M, and a presence file on M holds its id. The person is in the company `보기 회사`. The vault holds, each without an environment, a `level` and a `confirmation`, the key `first` without a type, `panel` and `board` with `type: service-management` and `meter` with `type: usage-fees`, which are of the person, and the keys `ledger` without a type and `site` with `type: service-management`, which are of `보기 회사`. Two of them have the same address and scheme where a run names both. The settings file of M holds neither `keyMinutes` nor `askedMinutes`. No process holds the keys, and the commands of M do not reach the server, so that a run which needs a person asks at the Mac. "M follows" means that the copy on M holds those settings, and the starting settings beside them. "The person sets" means a change on the web of the settings of the person. All of this holds unless a scenario says otherwise.

## Requirements

### Requirement: An opening of the popup on a connected Mac reads the settings

A connected device whose computer holds a connection of the commands to the server and the person of the device SHALL read the settings once when its popup shows the open vault, whether the vault was open at the opening of the popup or was opened in it, and whether or not an approval waits.

#### Scenario: A popup without a card

- **WHEN** the popup of D1 is opened with the open vault while no approval waits, stays open for 15 seconds, and in a second run is opened with the locked vault, which the person then opens in it
- **THEN** each time D1 sent `GET /api/key-confirmation` once, and in the second run after the vault was open

#### Scenario: A popup with a card

- **WHEN** another Mac of the person asks for `first`, in a second run for a login, and the popup of D1 is opened with the open vault and closed when the card appeared
- **THEN** each time D1 sent `GET /api/key-confirmation` once

#### Scenario: A computer without a connection of the commands to the account

- **WHEN** the computer of D1 holds no connection of the commands, in a second run one to another person and in a third one to another server, and the popup is opened with the open vault while no approval waits
- **THEN** D1 sent no `GET /api/key-confirmation`

### Requirement: The list of the popup does not wait for the settings

The popup SHALL show the list of the vault without waiting for the reading that its opening brings.

#### Scenario: A server that does not answer

- **WHEN** the server gives no answer to `GET /api/key-confirmation`, and the popup of D1 is opened with the open vault while no approval waits
- **THEN** the popup shows the list within a second

### Requirement: The extension hands the settings that it follows to the commands of its Mac

A connected device SHALL send its host `asking-device-settings`, with the asking device of the connection of the commands as `device` and the copy as `settings`, when its computer holds such a connection to the server and the person of the device, at each of these moments:

- after the reading that an opening of the popup brings, whether or not it brought settings;
- after another reading that changed what the device follows;
- after a person confirmed a looser setting;
- after the device connected the commands of the Mac.

It SHALL send it at no other time.

#### Scenario: The popup is opened

- **WHEN** the person sets 1 hour as `usual`, the popup of D1 is opened with the open vault, and a code then opens the keys
- **THEN** `vault key state` says that `first` is open until an hour after the code

#### Scenario: An opening that brings no settings

- **WHEN** M lost the file of the copy, the server does not answer, and the popup of D1, which follows 1 hour as `usual`, is opened with the open vault
- **THEN** the host got `asking-device-settings` once, and that copy holds 1 hour as `usual`

#### Scenario: A confirmation

- **WHEN** 30 days as `usual` wait on D1, and the person confirms them on the options page while the popup stays closed
- **THEN** the host got `asking-device-settings` once after the confirmation, and that copy holds 30 days as `usual`

#### Scenario: Readings while a card stands

- **WHEN** the popup of D1 is open with a card for a run on another Mac, the person sets 1 hour as `usual`, and the popup asks for the approvals three times after it
- **THEN** the host got `asking-device-settings` once after the change, and that copy holds 1 hour as `usual`

#### Scenario: Commands that are connected

- **WHEN** D1 follows 1 hour as `usual` on a Mac without a connection of the commands, and the person connects them on the page of the account
- **THEN** the host got `asking-device-settings` with the new asking device after `asking-device-connect`, and that copy holds 1 hour as `usual`

#### Scenario: A computer without such a connection

- **WHEN** the computer of D1 holds no connection of the commands, in a second run one to another person and in a third one to another server, and each time the popup is opened and the person confirms a looser setting
- **THEN** the host got no `asking-device-settings`

### Requirement: The copy holds what the extension follows and nothing that waits

The copy SHALL hold, for the person and for each company that the device knows settings of, the three parts that the device follows. It SHALL hold nothing that waits for a confirmation.

#### Scenario: A looser setting before and after its confirmation

- **WHEN** the person sets 30 days as `usual`, the popup of D1 is opened, a code opens the keys, the person confirms the setting on D1, `vault key lock` is run, and a second code opens the keys
- **THEN** `vault key state` says after the first code that the keys are open for 8 hours from it, and after the second that `first` is open for 30 days from it

#### Scenario: A stricter part beside a looser one

- **WHEN** the person sets 30 days as `usual` and each use as `important`, the popup of D1 is opened, and a presence for a run of `panel` opens the keys
- **THEN** a second run of `panel` asks for a presence, and `vault key state` says that the usual keys are open for 8 hours from the first

#### Scenario: The parts of two owners

- **WHEN** the person sets 1 hour as `usual`, 2 hours as `important` and `usage-fees` alone as important, `보기 회사` sets 2 days, each use and no important type, the popup of D1 is opened, and the person confirms on D1 what is looser
- **THEN** the last copy that the host got opens to the three parts of the person and the three of `보기 회사` as they were set

### Requirement: No screen waits for the Mac to take the settings

The popup, the options page and the page of the account SHALL show what they show without waiting for the answer to `asking-device-settings`, and SHALL tell the person nothing when the host refuses it or gives no answer.

#### Scenario: A host of an earlier version

- **WHEN** the host answers `asking-device-settings` with `unknown-type`, the popup of D1 is opened while an approval for `first` waits, the person confirms a looser setting on the options page, and in a second run on a Mac without a connection of the commands the person connects them on the page of the account
- **THEN** the popup shows the card, the options page shows `이제 바뀐 설정을 따라요`, the page of the account shows the commands as connected, and none of the three shows a message on the settings of the Mac

#### Scenario: A host that gives no answer

- **WHEN** the host gives no answer to `asking-device-settings`, the popup of D1 is opened while an approval for `first` waits, the person presses `승인` and confirms a looser setting on the options page, and in a second run on a Mac without a connection of the commands the person connects them on the page of the account
- **THEN** within 5 seconds the card appeared, the options page shows `이제 바뀐 설정을 따라요` and the page of the account the commands as connected, the card shows `승인했어요`, and none of the three shows a message on the settings of the Mac

### Requirement: A copy opens for one vault and one asking device alone

The copy SHALL be an object with `iv` and `ct` in base64, a ciphertext of AES-256-GCM under the key of the vault, with `vault-key/settings-of-the-keys/v1/<id of the vault>/<asking device>` as the associated data and 12 random bytes as `iv`, which are new for each copy. It SHALL open to a JSON object of the form that the requirement "An answer with the settings has one form" of the spec `settings-of-the-keys` gives an answer. An earlier copy for the same vault and the same asking device that is put back SHALL count as the one that the Mac keeps.

#### Scenario: A copy that is opened outside the programs

- **WHEN** D1 follows 1 hour as `usual` for the person and 2 hours for `보기 회사`, each use as `important` and `usage-fees` alone as important for both, 30 days as `usual` wait for the person, and a program of the test opens the copy that the host got with the key of the vault, the id of the vault and A, in a second run with the id of another vault and in a third with another asking device
- **THEN** in the first run it opens to an object whose `person` holds 1 hour as `usual`, whose `companies` holds 2 hours for `보기 회사`, which holds `{"each": "use"}` as `important` and `["usage-fees"]` as `importantTypes` for both, and which holds no 30 days, and in the two others it does not open

#### Scenario: Two copies of the same settings

- **WHEN** the popup of D1 is opened twice with the open vault, and the settings are the same both times
- **THEN** the two copies that the host got have another `iv` each

#### Scenario: An earlier copy that is put back

- **WHEN** the host on M got a copy with 30 days as `usual` and then one with 1 hour, another program writes the bytes of the first into the file, and a code opens the keys
- **THEN** `first` is open for 30 days

### Requirement: The extension and the commands read one file of copies

The file `test-vectors/settings-on-a-mac.json` SHALL hold a key of a vault, the id of a vault, an asking device, a copy that opens with them, the settings that it opens to, and, for each unit, periods with their minutes. The tests of the extension and those of the process that holds the keys SHALL each read it, and fail when their side opens the copy to other settings or gives a period other minutes.

#### Scenario: One side that differs

- **WHEN** the text of the associated data, the name of a part, the name of a unit or the length of a minute, an hour, a day, a month or a year is changed in the process, each by itself, and in a second run in the extension
- **THEN** a test of that side fails each time

### Requirement: The host keeps the copy that the extension gives

For `asking-device-settings` `vault` SHALL keep the copy in the file `vault-key-settings-of-the-owners.json` in the folder of the settings file, with the mode 0600, in the place of the one that it kept before, and the host SHALL answer `ok` true.

#### Scenario: Two copies

- **WHEN** the host on M gets `asking-device-settings` with A and a copy, and then with A and another one
- **THEN** both answers have `ok` true, and the file holds the second copy and has the mode 0600 and the owner who runs Chrome

### Requirement: A copy that could not be used is not kept

When the Mac holds no connection of the commands, when `device` is not its asking device, and when `settings` is no object with 12 bytes as `iv` and 16 bytes or more as `ct`, each in base64, the host SHALL answer `bad-request`, and the file SHALL stay as it was.

#### Scenario: Each fault

- **WHEN** M holds a copy, and the host gets `asking-device-settings` with the id of another asking device, without `device`, without `settings`, with a text as `settings`, with an `iv` of 11 bytes, of 13 bytes and one that is no base64, with a `ct` of 15 bytes and with one that is no base64, and in another run the host on a Mac without a connection gets it with A and a copy
- **THEN** each answer is `bad-request`, the file on M has the bytes that it had, and the other Mac holds no such file

### Requirement: The copy goes with the connection of the commands

When the connection of the commands leaves the Mac, and when another one takes its place, the copy SHALL leave it too. A key that is open then SHALL keep its end.

#### Scenario: Each end of a connection

- **WHEN** M holds a copy, and the host gets `asking-device-forget` with A, in a second run a run learns from the server that A ended, and in a third the host gets `asking-device-keys` and `asking-device-connect` with another asking device
- **THEN** each time the file of the copy is gone

#### Scenario: The end of another asking device

- **WHEN** M holds a copy, and the host gets `asking-device-forget` with the id of another asking device
- **THEN** the file of the copy has the bytes that it had

#### Scenario: Keys that are open at the end of a connection

- **WHEN** M follows 30 days as `usual`, a code opens the keys, the host gets `asking-device-forget` with A, and runs of `first` are started 29 and 31 days after the code
- **THEN** the first of the two asks nobody, and the second asks for a presence

### Requirement: A presence and a code follow the copy that the Mac holds then

At each presence that `vault` asks for a key of the vault, one for an asked key while others are open among them, and at each code, `vault` SHALL open the copy with the key of the vault that the presence or the code gave, and take the period of each key that it opens from what the copy holds for the owner of the key.

#### Scenario: Two presences for asked keys

- **WHEN** M follows 1 hour as `important`, a presence for a run of `first` opened the keys, the person gives a presence for a run of `panel`, the host gets a copy with 5 minutes, the person gives a presence for a run of `board` right after it, and runs of `panel` and of `board` are started 6 minutes later
- **THEN** the run of `panel` asks nobody, and that of `board` asks for a presence

#### Scenario: Two openings

- **WHEN** a code opens the keys, in a second run a presence for a run of `first`, the host gets a copy with 1 hour as `usual` for the person and 2 hours for `보기 회사`, `vault key lock` is run, the keys are opened again in the same way, and `vault key state` is run
- **THEN** each time it says that `first` is open until an hour after the second opening, and `ledger` until two hours after it

### Requirement: A Mac without a copy that opens follows the starting settings

`vault` SHALL follow the starting settings for an owner that the copy does not name, and for each owner when there is no copy, when the copy does not open, and when it opens to another form. It SHALL write nothing of that to an output.

#### Scenario: No copy

- **WHEN** M holds no copy, a code opens the keys, and runs of `first` and of `panel` are started 14 minutes and 479 minutes after it
- **THEN** the runs of `first` ask nobody, that of `panel` after 14 minutes too, and the one after 479 minutes ends with 1

#### Scenario: Copies that do not count

- **WHEN** M followed 30 days as `usual`, one byte of the copy is changed, in a second run the copy is one that was sealed for another asking device, in a third one for another vault, in a fourth the settings in clear, and in a fifth a copy that opens to a `count` of 0 as `usual` of `보기 회사`, and each time a code opens the keys and `vault key state` is run
- **THEN** each time it says that the keys are open for 8 hours from the code, and neither command wrote anything of the copy

#### Scenario: A company that the copy does not name

- **WHEN** M follows 30 days as `usual` for the person, the copy names no company, and a code opens the keys
- **THEN** `first` is open for 30 days and `ledger` for 8 hours

#### Scenario: Another file of the vault

- **WHEN** M follows 30 days as `usual`, and `vault part hold` is started with the path and the key of another file of the vault
- **THEN** the keys of that file are open for 8 hours

#### Scenario: The types of the starting settings

- **WHEN** M holds no copy, the vault holds also the keys `mail` with `type: sending-and-malls`, `people` with `customer-data`, `server` with `server-secrets` and `wiki` with `team-internal`, each without an environment, a presence for a run of `first` opens the keys, and runs of `panel`, of `meter` and of these four are started after it
- **THEN** those of `panel`, `mail`, `people` and `server` ask for a presence, and those of `meter` and `wiki` ask nobody

### Requirement: The minutes of the settings file open no key for longer or shorter on a connected Mac

On a connected Mac `keyMinutes` and `askedMinutes` SHALL change the time of no key that a presence or a code opens.

#### Scenario: Other minutes

- **WHEN** the settings file of M holds `keyMinutes: 1440` and `askedMinutes: 480`, in a second run 5 and 1, M holds no copy, and a code opens the keys, in a third and a fourth run a presence for a run of `panel`
- **THEN** each time `first` is open for 8 hours and `panel` for 15 minutes

### Requirement: Minutes outside their range open no key on a connected Mac either

A `keyMinutes` or an `askedMinutes` outside its range SHALL end a run and `vault part hold` on a connected Mac as the spec `keys-for-commands` says.

#### Scenario: Minutes outside their range

- **WHEN** the settings file of M holds `keyMinutes: 0`, in a second run `askedMinutes: 481`, and a run of `first` is started and `vault part hold` with the key of the vault
- **THEN** each ends with 1, no presence was asked, and its message names the number with its range

### Requirement: The types that the owner made important count on a connected Mac

On a connected Mac a type SHALL be important for a key when the copy that the opening of the keys followed holds it in the `importantTypes` of the owner of the key. It SHALL count so until the keys are opened again, also when another copy came meanwhile. The presence for a usual key whose period ended is such an opening.

#### Scenario: Two owners

- **WHEN** M follows `usage-fees` alone as important for the person and the starting settings for `보기 회사`, a presence for a run of `first` opens the keys, and runs of `meter`, of `panel` and of `site` are started after it
- **THEN** those of `meter` and of `site` ask for a presence that names the key, and that of `panel` asks nobody

#### Scenario: A copy that comes while the keys are open

- **WHEN** a code opened the keys, the host gets a copy in which `usage-fees` is important for the person too, runs of `meter` are started 20 minutes after the code, and after `vault key lock` and a presence for a run of `first`
- **THEN** the first run asks nobody, and the second asks for a presence that names `meter`

#### Scenario: A copy that comes before a presence for a usual key that ended

- **WHEN** M follows 1 hour as `usual` for `보기 회사`, a presence for a run of `first` opened the keys, the host gets a copy in which `usage-fees` is important for the person too, the person gives a presence for a run of `ledger` 2 hours later, and a run of `meter` is started after it
- **THEN** the run asks for a presence that names `meter`

### Requirement: The commands on the file of the vault call a key `중요한 키` by the settings of its owner

On a connected Mac `vault key list --vault` and `vault key add --vault` SHALL take the types that are important for each key from what the copy holds for its owner. They SHALL open the copy with the key of the vault that the master password or the recovery key gives.

#### Scenario: The list

- **WHEN** M follows `usage-fees` alone as important for the person and the starting settings for `보기 회사`, and `vault key list --vault` is run with the master password, in a second run with the recovery key
- **THEN** each time the lines of `meter` and `site` hold the mark `[중요한 키]`, and those of `panel` and `board` do not

#### Scenario: A key that is put in

- **WHEN** M follows `usage-fees` alone as important for the person, and the type of `meter` is changed to `team-internal` with `vault key add --vault`
- **THEN** the last message says that this counts from the next opening of the keys, and names `vault key lock`

#### Scenario: Another computer

- **WHEN** a Mac without a connection of the commands holds the file of a copy in which `usage-fees` alone is important, and `vault key list --vault` is run
- **THEN** the lines of `panel` and `board` hold the mark `[중요한 키]`, and that of `meter` does not

### Requirement: A usual key opens for the period of its owner

A presence that opens the keys, and a code, SHALL open each key of the vault that is no asked key for `usual` of its owner, counted from that moment on the clock of the day. A copy that comes later SHALL not move the end of an open key. A restart of the Mac SHALL close each key, however long its period is.

#### Scenario: A period of days after a code and after a presence

- **WHEN** M follows 30 days as `usual`, a code opens the keys, in a second run a presence for a run of `first`, and runs of `first` are started 29 and 31 days after it
- **THEN** each time the first of the two asks nobody, and the second asks for a presence

#### Scenario: Two owners

- **WHEN** M follows 1 hour as `usual` for `보기 회사`, a presence for a run of `first` opens the keys, and runs of `ledger` and of `first` are started 59 and 61 minutes after it, with the presence that they ask for refused
- **THEN** the run of `ledger` after 61 minutes asks for a presence, and the three others ask nobody

#### Scenario: A copy that comes while the keys are open

- **WHEN** M follows 8 hours as `usual`, a code opens the keys, the host gets a copy with 1 hour, a run of `first` is started 2 hours after the code, `vault key lock` is run, a further code opens the keys, and a run of `first` is started 61 minutes after that one
- **THEN** the first run asks nobody, and the second asks for a presence

#### Scenario: A longer period that comes while the keys are open

- **WHEN** M follows 1 hour as `usual`, a code opens the keys, the host gets a copy with 30 days, and a run of `first` is started 61 minutes after the code
- **THEN** the run asks for a presence

#### Scenario: A Mac that slept

- **WHEN** M follows 1 hour as `usual`, a code opens the keys, M sleeps for 2 hours, and a run of `first` is started when it wakes
- **THEN** the run asks for a presence

#### Scenario: A Mac that was restarted

- **WHEN** M follows 30 days as `usual`, a code opens the keys, M is restarted on the second day, and a run of `first` is started after it
- **THEN** the run asks for a presence

### Requirement: A usual key whose period ended is asked for while other keys are open

When a run asks at the Mac for a usual key whose period ended, `vault` SHALL ask for a presence as for a run whose keys are not open, with a reason that names the first key of the run that is not open, also when other keys are open, and also when a code opened them. Where that first key is an asked key, the presence SHALL approve it too, as the requirement "The presence that opens the keys approves the asked key that it named" of the spec `keys-for-commands` says. Where a run asks another device in the place of the Mac, it SHALL ask it for that key.

#### Scenario: Beside keys that are open

- **WHEN** M follows 1 hour as `usual` for `보기 회사`, a presence for a run of `first` opens the keys, in a second run a code, a run of `ledger` is started 2 hours after it, and the person gives their presence
- **THEN** each time presence is asked once, with a reason that holds `ledger`, and the command is started after it

#### Scenario: Beside an asked key of the same run

- **WHEN** M follows 1 hour as `usual` for `보기 회사` and 1 day as `important`, a presence for a run of `first` opens the keys, 2 hours later the person gives a presence for a run of `panel --then ledger`, and one for a further run of it 2 hours after that
- **THEN** each of the two runs asks for a presence once, the first with a reason that holds `panel` and the second with one that holds `ledger` and not `panel`, and their commands are started

#### Scenario: A server that is reached

- **WHEN** the commands of M reach the server, M follows 1 hour as `usual` for `보기 회사`, a code opens the keys, a run of `ledger` is started 61 minutes after it, and the person approves it on another device
- **THEN** the question of the approval names `ledger` alone, no presence was asked, and a run of `first` that is started after it asks nobody

### Requirement: The presence for a usual key that ended opens each usual key anew

That presence SHALL open each usual key of the vault anew from that moment on, as the file of the vault holds it then, and SHALL move the end of no asked key that is open.

#### Scenario: The other usual keys

- **WHEN** M follows 1 hour as `usual` for `보기 회사`, a presence for a run of `first` opens the keys, the person gives a presence for a run of `ledger` 2 hours later, and runs of `first` are started 9 hours and 11 hours after the first presence
- **THEN** the first of the two asks nobody, and the second asks for a presence

#### Scenario: Asked keys that are open

- **WHEN** M follows 1 hour as `usual` and 1 day as `important`, a presence for a run of `panel` opens the keys, in a second run a code, the person gives a presence for a run of `first` 2 hours later, and runs of `panel` are started 23 and 25 hours after the opening
- **THEN** each time the first of the two asks nobody, and the second asks for a presence

#### Scenario: A key that changed meanwhile

- **WHEN** M follows 1 hour as `usual` for `보기 회사`, a presence for a run of `first` opened the keys, the value of `first` is changed in the vault, the person gives a presence for a run of `ledger` 2 hours later, and the command of a run of `first` that is started after it sends a request
- **THEN** the service receives the new value

### Requirement: An asked key that a presence approved is open for the period of its owner

The presence for an asked key, and the one that opens the keys and names an asked key, SHALL open that key for `important` of its owner from that moment on. It SHALL open no other asked key. The end of another key SHALL not close it.

#### Scenario: A period and its end

- **WHEN** M follows 1 hour as `important`, a presence for a run of `first` opened the keys, the person gives a presence for a run of `panel` 10 minutes later, and runs of `panel` are started 59 and 61 minutes after that one, and one of `board` 5 minutes after it
- **THEN** the run of `panel` after 59 minutes asks nobody, and that after 61 minutes and that of `board` ask for a presence

#### Scenario: Asked keys of two owners

- **WHEN** M follows 1 hour as `important` for the person and 5 minutes for `보기 회사`, a presence for a run of `first` opened the keys, the person gives a presence for a run of `panel` and one for a run of `site` right after it, and runs of `panel` and of `site` are started 6 minutes later
- **THEN** the run of `panel` asks nobody, and that of `site` asks for a presence

#### Scenario: A period that is longer than that of the usual keys

- **WHEN** M follows 1 hour as `usual` and 1 day as `important`, a presence for a run of `panel` opens the keys, and runs of `panel` are started 23 and 25 hours after it
- **THEN** the first of the two asks nobody, and the second asks for a presence

#### Scenario: The end of the usual keys

- **WHEN** M follows 1 hour as `usual`, a presence for a run of `first` opened the keys, the person gives a presence for a run of `panel` 30 minutes later, and a run of `first` is started 61 minutes after the first presence
- **THEN** the run asks for a presence

### Requirement: An asked key for each use is open to the run that asked for it alone

Where M follows each use as `important` for the owner of an asked key, the presence for that key, and the one that opens the keys and names it, SHALL open it for the run that asked, and for no other run, one that goes on at the same time among them. The requirements "A run with a key for each use goes on until its command ends", "`vault key state` names no key for each use" and "A process that serves a run with a key for each use counts as one that holds a key of a device" of the spec `runs-that-ask-another-device` SHALL hold for it.

#### Scenario: A run after it, and one beside it

- **WHEN** M follows each use as `important`, a presence for a run of `first` opened the keys, the person gives a presence for a run of `panel`, and further runs of `panel` are started while the command of that run goes on and after it ended
- **THEN** each of the two asks for a presence with a reason that holds `panel`

#### Scenario: The presence that opens the keys

- **WHEN** M follows each use as `important`, the person gives one presence for a run of `panel`, and runs of `first` and of `panel` are started after it
- **THEN** the command of the first run was started after that one presence, the run of `first` asks nobody, and that of `panel` asks for a presence

#### Scenario: A long command

- **WHEN** M follows each use as `important`, the person gives a presence for a run of `panel`, and its command sends a request 9 hours later, when each usual key has ended, and leaves a program behind that sends one with its token after the command ended
- **THEN** the first request is sent on, and the second is not

#### Scenario: The state and a code

- **WHEN** M follows each use as `important`, the command of a run of `panel` goes on 9 hours after the presence that opened the keys and named it, `vault key state` is run, and `vault part hold` is started with the key of the vault
- **THEN** the state ends with 3 and does not name `panel`, and after `vault part hold` the keys are open and a request of that command is not sent on

#### Scenario: A standing address and a lock

- **WHEN** M follows each use as `important`, the command of a run of `panel` goes on 9 hours after the presence that opened the keys and named it, `vault key stand first` is started, the person gives their presence, the command sends a request, `vault key lock` is run, and the command sends another one
- **THEN** the address serves after the presence, the first request is sent on, and the second is not

#### Scenario: Another key of the run

- **WHEN** M follows 1 hour as `usual` for `보기 회사` and each use as `important` for the person, the person gives the two presences that a run of `ledger --then panel` asks for, and its command sends a request 61 minutes after the first of them
- **THEN** the command receives 403, and the service receives no request

#### Scenario: Each use for one owner

- **WHEN** M follows each use as `important` for `보기 회사` and 1 hour for the person, a presence for a run of `first` opened the keys, the person gives a presence for a run of `site` and one for a run of `panel`, and a further run of each is started after it
- **THEN** that of `site` asks for a presence, and that of `panel` asks nobody

### Requirement: An asked key that a code opened is open for the period of its owner, or for 15 minutes

A code SHALL open each asked key of the vault for `important` of its owner, and for 15 minutes where that is each use, counted from the code. After that a run of the key that asks at the Mac SHALL end with 1, with the message that says to give a new code, while a usual key that the code opened is open and no presence opened the keys since. Once no usual key is open, it SHALL ask for a presence as a run whose keys are not open.

#### Scenario: A period and its end

- **WHEN** M follows 1 hour as `important`, a code opens the keys, and runs of `panel` and of `board` are started 59 and 61 minutes after it
- **THEN** the two runs after 59 minutes ask nobody, and the two others end with 1 and say to give a new code

#### Scenario: Two owners

- **WHEN** M follows 1 hour as `important` for the person and 2 hours for `보기 회사`, a code opens the keys, and runs of `panel` and of `site` are started 61 minutes after it
- **THEN** that of `panel` ends with 1 and says to give a new code, and that of `site` asks nobody

#### Scenario: No usual key is open any more

- **WHEN** M follows 1 hour as `usual` for the person and for `보기 회사`, a code opens the keys, the command of a run of `first` goes on, and a run of `panel` is started 2 hours after the code
- **THEN** the run asks for a presence with a reason that holds `panel`

#### Scenario: Each use

- **WHEN** M follows each use as `important`, a code opens the keys, and runs of `panel` are started 5, 14 and 16 minutes after it
- **THEN** the first two ask nobody, and the third ends with 1 and says to give a new code

#### Scenario: A presence after the code

- **WHEN** M follows 1 hour as `usual` for `보기 회사`, a code opens the keys, the person gives a presence for a run of `ledger` 2 hours later, and a run of `panel` is started after it
- **THEN** the run of `panel` asks for a presence

### Requirement: A key that the vault changes by itself opens for 7 days at the most on a Mac

A key whose entry holds `change`, as the spec `keys-that-the-vault-changes` gives the field, SHALL open by a presence and by a code for the shorter of its period and 7 days.

#### Scenario: Longer periods

- **WHEN** M follows 30 days as `usual` and as `important`, the entries of `first` and of `panel` hold `change`, a code opens the keys, and `vault key state` is run
- **THEN** it says that `first` and `panel` are open until 7 days after the code, and `meter` and `board` until 30 days after it

#### Scenario: A longer period after a presence

- **WHEN** M follows 30 days as `important`, the entry of `panel` holds `change`, a presence for a run of `panel` opens the keys, and runs of `panel` are started 6 and 8 days after it
- **THEN** the first of the two asks nobody, and the second asks for a presence

#### Scenario: Shorter periods

- **WHEN** M follows 24 hours as `usual` and each use as `important`, the entries of `first` and of `panel` hold `change`, and a code opens the keys
- **THEN** `first` is open for 24 hours and `panel` for 15 minutes

### Requirement: A run on a connected Mac is served until the first end of its keys

A run that a presence or a code gave its keys SHALL be served until the first of the periods of its keys ends, as they stood when the run got its address. What the requirement "The end of the minutes closes a run of the key that is going on" of the spec `runs-that-ask-another-device` says of a request after the end and of an answer that goes on SHALL hold for it.

#### Scenario: Two keys whose periods end at different times

- **WHEN** M follows 1 hour as `usual` for `보기 회사`, a presence for a run of `first --then ledger` opened the keys, and its command sends a request after 59 minutes and one after 61 minutes
- **THEN** the first is sent on, and the command receives 403 for the second, with a body that says that the keys are closed

#### Scenario: A key that is opened anew while the command goes on

- **WHEN** M follows 1 hour as `usual` for `보기 회사`, a presence for a run of `first` opened the keys, its command goes on, the person gives a presence for a run of `ledger` 2 hours later, the command of the first run sends a request 9 hours after the first presence, and another run of `first` is started then
- **THEN** the command receives 403, and the other run asks nobody

#### Scenario: An answer that goes on

- **WHEN** M follows 1 hour as `usual`, and the period of `first` ends while the service sends the answer to a request of a run of it
- **THEN** the command receives the answer whole

### Requirement: `vault key state` tells each end on a connected Mac

On a connected Mac `vault key state` SHALL tell the open keys that a presence or a code opened in two groups, the usual keys and the asked ones. When each key of a group is open and all of them end at one time, it SHALL write one line, `키가 <end> 까지 열려 있습니다.` for the usual keys and `중요한 키는 <end> 까지 열려 있습니다.` for the asked ones. Otherwise it SHALL write a line for each end, the earliest first, `<keys> 키가 <end> 까지 열려 있습니다.`, with the keys that end then, parted by `, ` and each with its environment as in the line of a key that another device gave. When a code opened the keys and none of the asked keys is open any more, it SHALL write in the place of the lines on the asked keys that they are closed and that a new code opens them, as on every other Mac. It SHALL write no other line for a key that is not open, and end with 0 when a key is open and with 3 when none is.

#### Scenario: One end

- **WHEN** M follows 30 days as `usual` for the person and for `보기 회사`, a code opens the keys at 09:00 on 2026-12-01, and `vault key state` is run at 09:10 and at 09:20
- **THEN** each time its first line is `키가 2026-12-31 09:00 까지 열려 있습니다.`, and its second and last one is `중요한 키는 09:15 까지 열려 있습니다.` at 09:10 and says at 09:20 that the asked keys are closed and that a new code opens them

#### Scenario: Several ends

- **WHEN** M follows 1 hour as `usual` for `보기 회사`, a presence for a run of `first` opens the keys at 09:00, and `vault key state` is run at 09:30 and at 10:30
- **THEN** at 09:30 it writes `ledger 키가 10:00 까지 열려 있습니다.` and then `first, meter 키가 17:00 까지 열려 있습니다.`, and at 10:30 the second line alone

#### Scenario: A key with an environment

- **WHEN** M follows 1 hour as `usual` for `보기 회사`, the entry of `ledger` has the environment `production`, a presence for a run of `first` opens the keys at 09:00, and `vault key state` is run at 09:30
- **THEN** its first line is `ledger (production) 키가 10:00 까지 열려 있습니다.`

#### Scenario: An asked key that a presence approved

- **WHEN** M follows 1 hour as `usual` for the person and for `보기 회사` and 1 day as `important`, a presence for a run of `panel` opens the keys at 09:00 on 2026-12-01, and `vault key state` is run at 09:30 and at 10:30
- **THEN** each time it ends with 0 and writes `panel 키가 2026-12-02 09:00 까지 열려 있습니다.`, at 09:30 after the line `키가 10:00 까지 열려 있습니다.` and at 10:30 alone, and it does not name `board`

#### Scenario: No key is open any more

- **WHEN** M follows 1 hour as `usual` for the person and for `보기 회사`, a presence for a run of `first` opened the keys, and `vault key state` is run 61 minutes after it while the command of that run goes on
- **THEN** it ends with 3 and says that the keys are closed

### Requirement: A standing address on a connected Mac asks again at the first end of its keys

When the period of a key that `vault key stand` names ends while it stands on a connected Mac, it SHALL do what the spec `keys-for-commands` says of the end of the window, and SHALL close no other key for it.

#### Scenario: Another key that is open

- **WHEN** M follows 1 hour as `usual` for `보기 회사` and 1 day as `important`, a presence for a run of `panel` opened the keys, `vault key stand ledger` stands, 61 minutes pass after that presence, a program sends a request while the prompt is shown, the person gives a presence, and a run of `panel` is started
- **THEN** presence was asked once, with a reason that holds `ledger`, the request received 503 with `retry-after` within 5 seconds, a request that is sent after the presence is sent on, and the run of `panel` asks nobody

#### Scenario: Two keys whose periods end at different times

- **WHEN** M follows 1 hour as `usual` for `보기 회사`, a presence opened the keys, `vault key stand first --then ledger` stands, and 61 minutes pass after that presence
- **THEN** the address asks for a presence

#### Scenario: Keys that a code opened

- **WHEN** M follows 1 hour as `usual` for `보기 회사`, a code opened the keys, `vault key stand ledger` stands, 61 minutes pass after the code, and the person gives a presence at the prompt
- **THEN** a request that is sent after it is sent on, and a run of `first` asks nobody

### Requirement: The keys of the first file follow the first account alone

For the keys of the file of the vault in use `vault` SHALL do what this spec says of a connected Mac when the commands are connected to the first account, and what the spec `keys-for-commands` says of a Mac without a connection when they are not, whether or not they are connected to a further account.

#### Scenario: A further account alone

- **WHEN** the commands of M are connected to a further account alone, whose copy holds 1 hour as `usual`, the settings file holds `keyMinutes: 120`, and a code opens the keys
- **THEN** `vault key state` says that the keys are open for 2 hours from the code

#### Scenario: Both accounts

- **WHEN** the commands of M are connected to both accounts, the copy of the first one holds 30 days as `usual` and that of the further one 1 hour, and a code opens the keys
- **THEN** `vault key state` says that `first` is open for 30 days from the code
