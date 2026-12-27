## Purpose

States how `vault key run` on a connected Mac asks the devices of the person for the keys that are not open, what bytes a question has, how the run waits, what it does with each answer, when it asks for a presence at the Mac after all, and how the keys of an answer are held.

A connected Mac, its asking device, the connection of the commands and the key of the questions are those of the spec `connection-of-the-commands`. An approval, the bytes and the two forms of an answer, and how a person gives or refuses one are those of the spec `approvals-in-the-extension`. The server is the one that `docs/requests-of-the-server.md` describes. A key, an asked key, an open key, the presence of a person, the process that holds the keys, the settings file and the record file are those of the spec `keys-for-commands`. The asking of a login, which uses the same asking device and the same lock, is that of the spec `logins-that-ask-another-device`, and an approval that one left counts here as one that a run left.

A run asks at the Mac when it does what the spec `keys-for-commands` says of a run whose keys are not open: it asks for a presence, or ends where none can be asked. A key of an approval is one that the process holds because a device gave it.

In the scenarios M is a connected Mac, A its asking device, and D2 a connected device of the same person, whose vault is open. The vault of D2 holds the keys `first`, `second` and `third`, which are not asked keys and have one address and one scheme, and the asked key `records` of `production`. No process holds the keys of M open, a presence file on M holds the id of the vault in use, and the settings file of M holds neither `keyMinutes` nor `askedMinutes`. All of this holds unless a scenario says otherwise.
