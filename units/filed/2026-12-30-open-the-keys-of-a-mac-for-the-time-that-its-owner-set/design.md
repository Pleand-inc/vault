# Design

## Context

Read in the code of the branch `feat/open-a-key-for-the-time-that-its-owner-set` at `50e0dd5`, and not run.

- A presence opens every key of the vault with one end for all, `keyMinutes` after it (`opened_by_a_presence` of `crates/vault-key/src/opening.rs`). A code does the same (`opened_by` of `hold.rs`). An asked key has an approval of its own, which ends with the window at the latest (`close_those_that_ended` of `desk.rs` drops the approvals with the keys). A code gives one approval for all asked keys (`Approvals::OfACode`).
- Which types are important comes from `Importance::of_the_six_types()` of `crates/vault-file/src/asked_keys.rs`, in three places: the opening by a presence, the opening by a code, and the session of a command on the file of the vault (`unlock` of `crates/vault/src/commands/session.rs`). Each of the three holds the key of the vault at that moment.
- An entry as the process reads it has neither `company` nor `change` (`Entry` of `crates/vault-key/src/vault_file.rs`).
- A presence for an asked key while the keys are open opens the file of the vault again and uses nothing of it (`until_when_the_key_is_approved` of `opening.rs`).
- The process knows a key that lives as long as one run already: one that a device gave for each use (`given_for_the_run` and `is_of_a_device_without_an_end` of `desk.rs`).
- The process keeps no key of the vault after an opening.
- The connection of the commands stands in `vault-key-connection.json` beside the settings file (`places.rs`, `connection.rs`). The host writes it by starting `vault part asking-device connect`, and reads and forgets it in the same way (`crates/vault/src/host/commands_of_the_mac.rs`). A request with a name that the host does not know is answered `unknown-type`, and `answerTo` of `extension/src/commands-of-the-mac.ts` turns a refusal and no answer into none.
- The extension keeps what it follows and what waits in one ciphertext (`extension/src/kept-settings-of-the-keys.ts`), and reads the settings only while a card of a run waits and at `승인` (`readTheSettings` of `extension/src/approvals.ts`).
- A code opens the keys through `vault part hold`, which runs as the enrolled user and reads the settings file of that user.

The unit touches the architecture, in what the extension hands to the Mac and who says for how long a key is open there, the code, and the lines of two commands.

## Goals / Non-Goals

Goals:

- A touch, a code and an approval of another device open a key of a connected Mac for the same period, with one exception for each use and a code.
- A program of the Mac cannot open keys for longer by writing a file.
- One confirmation of a looser setting for one Mac.
- A Mac and its extension can be updated one before the other.

Non-Goals:

- A computer whose commands are not connected.
- A Mac that learns of a change while its extension is not used.
- A defence against a program that runs as the user on a Mac where a key is open.

## Answers to the questions of the design levels

### Architecture

- **Who owns each piece of data and each rule.** The server owns the settings. The extension owns what its Mac follows, with the comparison and the confirmation. The Mac holds a copy that it changes in nothing. The process owns the ends of the keys that it holds.
- **Which side wins when two places differ.** Between the copy and `vault-key.json` of a connected Mac, the copy, and the starting settings where there is none. Between two copies, the one that was handed over last.
- **Dependencies.** The extension does not wait for the Mac. The commands read no settings from the server. The form of the settings is known to the server, to the extension and now to `crates/vault-file`.
- **What is compatible.** The table is under [What the programs exchange](#what-the-programs-exchange).
- **Partial failure.** The copy is written to a file beside it and moved into its place, as the connection is, so that a half of one is never read. A Mac whose host refused a copy goes on with the one that it has. A copy that does not open is as none.
- **A silent repair.** A copy that does not open gives the starting settings without a word. An owner who has each use then gets 15 minutes, until the popup is opened once. A message would come at each run, and the person could do nothing about it at the Mac.

### Code

- **Responsibilities.** In the extension: the copy with its seal, and the hand-over with its four moments. In `crates/vault-file`: the reader of the form, the settings of an owner, the importance of the types, and the period of a key in minutes, none of which reads a file or a clock. In `crates/vault-key`: the file of the copy, and the ends of the keys.
- **External values.** `asking-device-settings` passes one reader in the host's act, which checks the asking device and the form of the ciphertext. The opened copy passes the reader of `crates/vault-file`, which gives settings or none, as a whole.
- **The combined path.** One scenario goes from a setting on the server through the popup, the copy and a code to `vault key state` ("The popup is opened" of `settings-on-a-mac`).
- **Two languages.** The seal, the form and the length of a month and of a year stand in TypeScript and in Rust. One file of examples is read by the tests of both.

### Screen

No screen changes. The popup shows its list without waiting for the reading, and nothing tells of the hand-over.

### Content

- `키가 <end> 까지 열려 있습니다.` and the two lines on the asked keys stay as they are. The new line `<names> 키가 <end> 까지 열려 있습니다.` has the form of the line of a key that another device gave.
- The commands speak in 합니다체.

## What the programs exchange

| Between | Message | Name and values | An earlier program |
| --- | --- | --- | --- |
| extension → host | `asking-device-settings` | `device`, the id of the asking device, and `settings`, `{iv, ct}` in base64 | an earlier host answers `unknown-type`, and the extension goes on. An earlier extension does not send it, and the Mac follows the starting settings |
| host → `vault part asking-device settings` | the same as JSON on the standard input | the same | the host starts the file that stands beside it, which is of its version |
| extension → Mac, in the file | `vault-key-settings-of-the-owners.json`, `{iv, ct}` | opens to `person` and `companies`, as the answer of the server | an earlier `vault` does not read it |
| process → `vault key state` and `vault key stand` | `state-of-each-key` | each open key of the vault with its end, beside the fields that are there. The end of the window stays, as the last end of a usual key | an earlier process gives no ends of its own, and the command prints what it prints today. An earlier command reads the end of the window |

## The lines that a person reads

| Place | Korean | Was |
| --- | --- | --- |
| `vault key state`, one end | `키가 17:00 까지 열려 있습니다.` | unchanged |
| `vault key state`, several ends | `ledger 키가 10:00 까지 열려 있습니다.`, `first, meter 키가 17:00 까지 열려 있습니다.` | new |
| `vault key state`, an asked key after a touch | `panel 키가 2026-12-02 09:00 까지 열려 있습니다.` | nothing |
| `vault key state`, asked keys after a code | `중요한 키는 09:15 까지 열려 있습니다.` | unchanged |

## Decisions

### The extension hands over what it follows, and the commands read nothing from the server

- Decision: the copy holds what the extension of that Mac follows, after the stricter parts counted and the looser ones were confirmed. The commands take it as it is.
- Reason: a looser setting has to be confirmed by a person on the device. The extension does that already.
- Rejected: commands that read `GET /api/key-confirmation` themselves and ask with a window of their own. One Mac would ask twice for one change. A code cannot confirm, since it says nothing of what it is given for, so that a person who is away from the Mac would never get the longer period.
- Cost: a change on the web reaches the Mac when its popup is opened, and not by itself.

### The copy is sealed with the key of the vault, and bound to the vault and the asking device

- Decision: AES-256-GCM under the key of the vault, with both identifiers in the associated data and new random bytes as `iv` for each copy. The host checks the form and the asking device, and cannot open it.
- Reason: a program of the user can write each file in that folder. Without the key of the vault it can write no copy that opens. The asking device keeps a copy of an earlier connection, perhaps of another person, from counting after a new one.
- Rejected: the settings in clear in `vault-key.json`. A program could write 10 years there.

### The settings are read at an opening of the popup on a connected Mac

- Decision: once for each opening with an open vault, with or without a card.
- Reason: a person who uses codes and touches alone sees no card, and would never get a change.
- Rejected: an alarm in the background script. The vault is locked most of the time, and without its key nothing can be compared or sealed.
- Cost: one more request to the server for each opening of the popup on such a Mac.

### The starting settings, and not `vault-key.json`, hold on a connected Mac without a copy

- Decision: 8 hours, 15 minutes and the four types.
- Reason: a program that takes the copy away must not bring back a number that it can write itself.
- Cost: a person who wrote `keyMinutes: 1440` there and connects the Mac is asked after 8 hours until the web says otherwise.
- A number outside its range goes on ending a run, so that a fault in the file is told as before.

### Each key has an end of its own

- Decision: at an opening the process gives each key its end from the settings of its owner. A usual key whose end passed is as one that is not open, while the others stay.
- Reason: the person and a company can have two periods, and a key with an automatic change has at most 7 days.
- Rejected: one end for all, the shortest of the owners. A company with one hour would close the keys of the person after an hour.

### A touch for a usual key that ended opens all usual keys anew

- Decision: the presence reads the file of the vault, gives each usual key its end from that moment, and leaves the approvals of the asked keys as they are.
- Which keys are usual follows the copy that the Mac holds at that touch, so that a type that became important meanwhile is asked for from then on.
- The reason of the touch names the first key of the run that is not open. When that is an asked key, the one touch approves it too, as the touch that opens the keys does today.
- Reason: the touch gives the key of the vault, and the person is asked once for all usual keys at an opening today. To open the one key alone would ask once for each owner.

### The approval of an asked key does not end with the usual keys

- Decision: it ends at its own time.
- Reason: `중요한 키` can have a longer period than the usual ones on the web, and a card of the extension gives it whole.
- An unconnected Mac keeps today's rule, by which an approval ends with the window.

### The copy is opened again at the touch for an asked key

- Decision: the period of an approval comes from the copy as it is at that touch. Which keys are asked, and the owner and the automatic change of a key, stay as they were read at the opening.
- Reason: the touch gives the key of the vault, so that a stricter period counts at the next question. The keys that are open are those of the opening, as today.

### Each use holds the key for the run that asked

- Decision: the process holds the key for that run alone, as it does with a key that a device gave for each use, and says so to `vault key stand` and `vault part hold`.
- Reason: one meaning of `쓸 때마다` on every way.

### With a code, each use means 15 minutes

- Decision: an asked key whose owner has each use opens for 15 minutes after a code.
- Reason: a code is typed before the run, and no run can ask for one. With no time at all a person who is away from the Mac could use no such key.
- Rejected: to refuse such keys to a code. It works today for every asked key.
- It is the starting period, and the README says so.
- A run of an asked key whose time ended says to give a new code while a usual key of the code is open. Once none is, a run asks for a touch, as it does today when the window of a code ended.

### The end of the connection closes no open key

- Decision: the copy goes with the connection, and a key that is open then keeps its end.
- Reason: an open key keeps its end at every other change of the settings too, and the key of an approval outlives the connection today. A Mac that is out of the hands of its person learns of the end only when it reaches the server, so that closing the keys would guard little, and it would stop the commands of a person who connects the Mac anew.
- Rejected: to close the keys. `vault key lock` does it when a person wants it.

### `vault key state` groups the keys by their ends

- Decision: one line where all end at one time, and otherwise a line for each end with its keys.
- Reason: a vault may hold many keys, and most people have one period. The lines of today then stay.
- Rejected: a line for each key, as for the keys of a device.

### `vault key list --vault` and `vault key add --vault` follow the copy

- Decision: the session of a command opens the copy with the key that it has.
- Reason: the mark `[중요한 키]` says whether a run asks, and has to agree with what a run does on that Mac.

## What is accepted

- **A change on the web counts at a touch and at a code after the popup of that Mac was opened once.** `README.md` says so.
- **Two extensions on one Mac**, such as those of two browsers, each hand over what they follow. The one that was opened last counts. Both belong to one person, and each has confirmed what it follows.
- **An earlier copy of the same connection** that a program puts back opens and counts, as in the extension. It can hold only what the person confirmed there or what was the rule. A program that takes the copy away brings back the starting settings, which are looser than each use.
- **A program that takes `vault-key-connection.json` away** makes a Mac whose commands are not connected. There `vault-key.json` counts, with 24 hours for a usual key and 8 hours for an asked one at the most.
- **An open key keeps its end** when a setting becomes stricter. `vault key lock` closes it.
- **A changed key** goes on with its earlier value until its end, which can now be years ahead, or `vault key lock`.
- **A restart of the Mac** closes all keys.
- **A connection that ended** leaves the open keys open until their end, which can be years ahead, or `vault key lock`.
- **`keyMinutes` and `askedMinutes`** no longer count at a touch and at a code on a connected Mac. They go on counting for a key that an extension of an earlier version gives without a time of its own, as the spec `runs-that-ask-another-device` says. The release notes say so.
- **An automatic change** can stop a command in the cases that the design of `open-a-key-for-the-time-that-its-owner-set` names, now also after a touch and a code.

## Risks / Trade-offs

- [The form of the settings stands in three programs] → The file of examples holds the extension and the commands together. A server that adds a field or a type changes nothing, since both readers pass over it.
- [The process of an earlier version goes on after an update] → It keeps one end for all until it ends. Nothing opens for longer than before.

## Migration Plan

None. A Mac gets its first copy when its popup is opened after both were updated. A `vault` that goes back to an earlier version leaves the file of the copy unread and goes on with `vault-key.json`.

## Scenario review

29 requirements with 85 scenarios were searched. The run returned 95 clauses, 20 of them not shown or shown in part, and 9 behaviors that every scenario of their requirement passed. The search was a reading by one run.

Ended: 2026-12-30T04:04:41Z

Cut:

- Split: "The list of the popup does not wait for the settings" went out of "An opening of the popup on a connected Mac reads the settings", with the scenario "A server that does not answer". What is read and what a person waits for are two behaviors.
- Split: "The copy holds what the extension follows and nothing that waits" went out of "The extension hands the settings that it follows to the commands of its Mac", with the scenario "A looser setting before and after its confirmation". When a copy is sent and what it holds are two behaviors.
- Written: the scenarios "An opening that brings no settings" and "A confirmation" of the hand-over, for two of its four moments that had none.
- Written: the scenario "A stricter part beside a looser one", for a copy in which one part counts and another waits.
- Split: "The host keeps a copy for the asking device of its Mac alone" into "The host keeps the copy that the extension gives" and "A copy that could not be used is not kept", as the spec of the connection does.
- Split: "A presence and a code follow the copy that the Mac holds then" went out of "A Mac without a copy that opens follows the starting settings", with the new scenarios "Two presences for asked keys" and "Two codes". Which copy counts and what holds without one are two behaviors.
- Split: "Minutes outside their range open no key on a connected Mac either" went out of the requirement on the minutes of the settings file.
- Split: "The presence for a usual key that ended opens each usual key anew" went out of "A usual key whose period ended is asked for while other keys are open". That a run asks and what the presence opens are two behaviors.
- Written: the scenarios "Beside keys that are open" and "A key that changed meanwhile" of those two.
- Reworded in a requirement of a main spec, under its name: the scenario "Nothing that needs the settings" of "A device reads the settings for a card with keys and for `승인`", on a computer without a connection of the commands.
- Reworded in a requirement of a main spec, under its name: the scenario "Settings that count in the extension alone" of "The type of a key is one of six, of which four are important", on a Mac whose commands are not connected.
- Reworded in a requirement of a main spec, under their names: the scenarios "The acts of the host" and "Each word that `part` takes" of "`vault` starts its own file with words that no person types", with `settings`.
- Left whole: the other scenarios of the three requirements that the unit modifies.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| A reading beside an approval that brings none of its own | – | "A popup with a card" |
| The copy for a company, and its types | – | "The parts of two owners" |
| The options page and the page of the account while the host refuses the copy or gives no answer | – | "A host of an earlier version", "A host that gives no answer" |
| `important` and `importantTypes` in the opened copy | – | "A copy that is opened outside the programs" |
| The same `iv` for two copies | "12 random bytes as `iv`, which are new for each copy". A second text under one `iv` breaks AES-256-GCM, and the seal of the file of the vault has new bytes too | "Two copies of the same settings" |
| Each unit of the file of examples | – | "One side that differs" |
| An `iv` that is no base64, and a longer one | – | "Each fault" of a copy that could not be used |
| The presence that opens the keys follows the copy, for a company too | – | "Two openings", which takes the place of "Two codes" |
| The types of the starting settings | – | "The types of the starting settings" |
| A presence for a usual key that ended keeps the types of the first opening | "The presence for a usual key whose period ended is such an opening" | "A copy that comes before a presence for a usual key that ended" |
| The recovery key; the types of the person for the key of a company in the list | "the types that are important for each key from what the copy holds for its owner" | "The list" |
| A later copy with a longer period | – | "A longer period that comes while the keys are open" |
| Keys that are open again after a restart | "A restart of the Mac SHALL close each key, however long its period is" | "A Mac that was restarted" |
| Two touches for a run that names an asked key before a usual key that ended | "Where that first key is an asked key, the presence SHALL approve it too" | "Beside an asked key of the same run" |
| An asked key of a company after a presence, for each use and after a code | – | "Asked keys of two owners", "Each use for one owner", "Two owners" of the keys of a code |
| A key for each use beside a standing address, at a lock and beside a key that ends | – | "A standing address and a lock", "Another key of the run" |
| A run that says to give a new code when no usual key of the code is open any more | "Once no usual key is open, it SHALL ask for a presence as a run whose keys are not open" | "No usual key is open any more" |
| A key of a run that is opened anew while its command goes on | – | "A key that is opened anew while the command goes on" |
| The environment in the lines of the state | – | "A key with an environment" |
| A standing address that waits for the last end of its keys | – | "Two keys whose periods end at different times" of the standing address |

Asked:

- none. Two behaviors were settled in the design in the place of a question: an earlier copy that is put back counts, as in the extension ("What is accepted", with the scenario "An earlier copy that is put back"), and the end of the connection closes no open key ("The end of the connection closes no open key", with the scenario "Keys that are open at the end of a connection").

Dropped:

- `keyMinutes` for a key that a device of an earlier version gives without `opensFor`: the requirement "A key of an approval is open for its own minutes" of `runs-that-ask-another-device` allows it.
- "On a connected Mac the spec `settings-on-a-mac` says it" of the requirement on the six types: "Two owners" of "The types that the owner made important count on a connected Mac" shows it.
- "The starting settings are those of the table" of the same requirement: "The types of the starting settings" shows it for the Mac, and "Settings of two owners in the extension" for the extension.

Not searched: what this section names as added.
