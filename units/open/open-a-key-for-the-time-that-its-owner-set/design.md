# Design

## Context

Read in the code at `6a419f2`, and not run.

- A run on a connected Mac whose keys are not open asks the devices of the person. Its question holds `keyMinutes` and `askedMinutes` from the settings file of the Mac (`minutes_of_the_keys` of `crates/vault-key/src/asking.rs`). The card shows one of the two at each key (`keyOnACard` of `extension/src/contents-of-a-card.ts`), and the Mac holds the key for one of the two, by the `level` of the answer (`handed_for` of `asking.rs`).
- The process that holds the keys refuses a key of a device for more than 1440 minutes, and an asked one for more than 480 (`HandedKey::time` of `keys_of_a_device.rs`).
- A key that a device gave is held by its name for every run of the Mac (`KeysOfDevices`). The run hands its keys over on one connection (`hand_over` of `client.rs`), and asks for its address on another one (`run_without_a_person`). The process knows a run by that second connection alone: the end of the run is taken on it, and its closing ends the run. So nothing tells the process, at the hand-over, for which run a key came.
- With the request for an address a program can already hand over the keys that `vault key add` keeps (`Ask::WithAddedKeys` of `protocol.rs`). The process holds them for that request alone (`added_for_the_ask` of `desk.rs`), and the run keeps its own copy until it ends (`serving.rs`).
- The process ends on `Close`, and by itself when it holds no key and no login and serves no run (`agent.rs`, `holds_nothing` of `desk.rs`).
- The question of a run may have fields that the extension does not know, and must have the two minutes (`questionOfARun` of `extension/src/question-of-an-approval.ts`). A Mac passes over a field of a given key that it does not know (`KeyOfADevice` of `keys_of_a_device.rs` refuses none).
- The importance of a type is a value that is made where the entries are read, and is asked with the entry (`ImportanceOfTheTypes` of `extension/src/asked-keys.ts`). `vaultBehindTheCards` of `extension/src/approvals.ts` and `openEdit` of `extension/popup/popup.ts` make it from a fixed table.
- The connection of a device stands in `chrome.storage.local`, sealed with the key of the file (`extension/src/connection.ts`). Some items are removed with it by their names (`namesThatGoWithTheConnectionOf`).
- The popup asks for no passkey. It opens the options page at a word such as `#passkey`, which asks.

The server answers `GET /api/key-confirmation`, signed by a device, with the settings of the person and of each company of the person. Their form is in the purpose of the spec `settings-of-the-keys`.

The unit touches the architecture, in who says for how long a key opens and what the extension and the Mac exchange, the code, the popup and the options page, and the words of both.

## Goals / Non-Goals

Goals:

- The card says what a press gives, the press gives it, and the Mac keeps to it, also one of an earlier version.
- A web session that somebody else signed in, or a server that was taken over, cannot open keys for longer on a device.
- A device that does not reach the server goes on with what its person set.
- A Mac and an extension can be updated one before the other.

Non-Goals:

- A Mac that asks its own fingerprint or takes a code. It goes on with its settings file and with the four fixed types.
- The app for iPhone, the minutes of a login, the keys that a program adds, and a Mac without a server.
- A change of the settings in the extension.
- A defence against a program that runs as the user on a Mac where a key is open.

## Answers to the questions of the design levels

### Architecture

- **Who owns each piece of data and each rule.** The server owns the settings, and the web alone changes them. The device owns what it follows, which differs from the settings while a looser part waits. The entry owns its owner, its type and its choice. The device that answers says for how long a key opens, and the process on the Mac holds the key for that time.
- **Which side wins when two places differ.** Between the settings of the server and those that a device follows, the stricter, part by part, until the person confirmed. Between the time in an answer and the settings file of the Mac, the answer. Between the settings of a person and those of a company, that of the owner of the key: the two are never combined.
- **Dependencies.** The extension reads the settings; the Mac reads none and learns a time from an answer. The crates do not depend on the new form of the settings.
- **What is compatible.** The question of a run keeps its fields and gets one more, which each earlier reader passes over, and a question without it is one of an earlier Mac. The answer gets one more field, which an earlier Mac passes over, and an answer without it is one of an earlier device. The table is under [What the programs exchange](#what-the-programs-exchange).
- **Partial failure.** A reading that fails, takes longer than 3 seconds or has another form changes nothing. What a device follows and what waits stand in one ciphertext and are written in one write, so that there is no state between them. A Mac whose process does not take a time ends that process and gives the keys to a new one, with the approval that it has.
- **A silent repair.** The starting settings fill the place of settings that a device does not have. They stand for an owner who set nothing, for a server of an earlier version and for a device without a connection. A word of a type that the extension does not know is passed over, for a server of a later version. Neither is met by an answer of the server of this version for an owner whose settings are known.

### Code

- **Responsibilities.** In the extension: the form of the settings, the comparison of two settings into what is followed and what waits, the kept copy, the reading, and the confirmation. The comparison reads no storage, no clock and no server. On the Mac: the reading of `opensFor`, the hand-over of the keys with minutes, and the keys that go with one request for an address.
- **External values.** The answer of the server, the opened copy, `opensFor` in an answer and the minutes in a request to the process each pass one reader, which gives a value of the form or none. The most minutes, 5,256,000, are one constant in each language.
- **The combined path.** One scenario goes from a setting on the server through the card and the answer to a run after 29 and after 31 days ("A time that the settings gave" of `runs-that-ask-another-device`).
- **Two readings at once.** The popup, a press and the options page can change the copy at one time. Each change reads the copy, computes and writes under the lock of the connection, so that a reading that began before a confirmation is compared with what was confirmed.

### Screen

- **What the person decides.** On the card, whether the key opens for the time that stands there. On the options page, whether this device follows a setting with which it asks less often. The card can be answered without the second.
- **States.** The sentence on a waiting setting is there or not. The card on the options page has one part for each owner with a waiting part, and is there with the passkey alone, with the field for the master password, or with both after a passkey that was not given or opened nothing.
- **What moves.** The sentence stands below the cards and above the list, so that no button of a card moves when it comes or goes. The list moves by its height, as it does by a card.
- **How it is checked.** The scenarios read the place of `승인` before and after the sentence. The look at the width of the popup and of the options page is compared by eye.

### Content

- `중요한 키`, `보통 키`, `종류`, `쓸 때마다` and the names of the types are those of the edit screen and of the web. `키 확인` is the name that the web gives these settings.
- The extension speaks in 해요체, the commands in 합니다체. No new sentence of a command is added: the lines for a process of an earlier version are those that exist.

## What the programs exchange

| Between | Message | Name and values | Bounds | An earlier program |
| --- | --- | --- | --- | --- |
| server → extension | the answer of `GET /api/key-confirmation` | `person` and `companies`, each with `usual`, `important`, `importantTypes`, a company also with `company` | a whole `count` from 1, a period of at most 3650 days | an earlier server answers 404, and the device follows what it keeps or the starting settings. An earlier extension does not ask |
| Mac → extension | the question of a run | `keyMinutes`, `askedMinutes`, unchanged | 1 to 1440, 1 to 480 | an earlier extension, and the app for iPhone, show and give these minutes. An extension of this unit does so for a question without `takesOpensFor` alone |
| Mac → extension | the question of a run | `takesOpensFor`: `true` | every other value counts as none | an earlier extension and the app for iPhone pass over it. The server holds the question sealed. A Mac of an earlier version does not send it |
| extension → Mac | each key of the answer | `opensFor`: `{"minutes": <n>}` or `{"each": "use"}`, beside the eight fields | a whole number from 1 to 5,256,000 | an earlier Mac passes over it and keeps its own minutes by `level`. A Mac of this unit that gets no `opensFor` does the same |
| run → process | `take-keys`, with `key` and `minutes` of each key, unchanged in its form | `minutes` | 1 to 5,256,000, also for an asked key | an earlier process refuses more than 1440 and 480, and is then ended |
| run → process | the request for the address of a run, wrapped as `with-added-keys` wraps it, under the name `with-keys-of-the-run` | the keys for each use, without minutes | 256 KiB, as the other requests that hold keys | an earlier process answers a request of up to 64 KiB that it does not know it, and is then ended. By a reading of its code it gives a longer one no answer, and the run fails |
| process → `vault key state`, `vault key stand`, `vault part hold` | `state-of-each-key` | a further field `serves_a_run_with_its_own_keys`, true or false | | a program that gets no such field takes it as false |
| background → popup | the reply to `approvals-list` | whether a part waits. At a key of a card `opensFor` holds the period with its count and its unit, or each use | | both are of one version |

## The words that a person reads

| Place | Korean | Was |
| --- | --- | --- |
| card, a period | `8시간 동안 열려요`, `90분 동안 열려요`, `30일 동안 열려요`, `3개월 동안 열려요`, `1년 동안 열려요` | hours and minutes alone |
| card, a period that an automatic change shortens | `7일 동안 열려요` | new |
| card, for a Mac of an earlier version | `1시간 30분 동안 열려요`, from the minutes of the question | unchanged |
| card, each use | `이번 명령에만 열려요. 쓸 때마다 물어요` | new |
| card, after a press that sent nothing, for keys | `금고나 키 확인 설정이 바뀌어서 아무것도 보내지 않았어요. 키를 확인하고 다시 눌러 주세요` | `금고가 바뀌어서 …` |
| popup, below the cards | `키 확인 설정이 바뀌었어요`, button `바뀐 설정 보기` | new |
| options page, heading and text | `키 확인 설정이 바뀌었어요`, `웹에서 키를 덜 자주 묻도록 바꿨어요. 확인하면 이 기기가 바뀐 설정을 따라요. 그때까지는 더 자주 묻는 쪽을 따라요` | new |
| options page, each owner | `내 개인 키` or the name of the company | new |
| options page, each part | `보통 키: 8시간 → 30일`, `중요한 키: 쓸 때마다 → 15분`, `보통 키가 되는 종류: 고객 데이터, 서버 비밀값` | new |
| options page, field and button | `마스터 비밀번호`, `바뀐 설정 따르기` | new |
| options page, afterwards | `이제 바뀐 설정을 따라요` | new |
| options page, no passkey | `패스키를 확인하지 못해서 설정을 그대로 두었어요` | new |
| options page, wrong password | `비밀번호가 맞지 않아요. 다시 입력해 주세요` | as elsewhere on the page |
| options page, changed meanwhile | `설정이 다시 바뀌어서 그대로 두었어요. 바뀐 내용을 확인하고 다시 눌러 주세요` | new |

## Decisions

### The settings are read for a card with keys and at `승인`

- Decision: the background script reads the settings each time that the popup asks for the approvals while one of a run waits, and again on a press of `승인`. It has no alarm for them, and does not read them for the number on the icon.
- Reason: the card has to say what the press gives. The settings change rarely, so that a reading of its own would mostly bring nothing.
- Cost: while a card with keys stands in an open popup, one more request goes to the server every 5 seconds, beside the two of the approvals.

### A reading waits 3 seconds at the most

- Decision: after 3 seconds the device goes on with what it follows.
- Reason: the kept settings give an answer, and the card and the press must not wait for a server that does not give one. The other requests of a card have 10 seconds because nothing stands in for them.

### What a device follows is kept sealed beside the connection

- Decision: one ciphertext under the key of the file, with the identifier of the vault and of the device in the associated data, in `chrome.storage.local`. It holds for each owner what is followed and what waits. It goes with the connection.
- Reason: a device that does not reach the server follows it, so that a person who set 30 days is not asked every 8 hours for want of a network. A program without the key of the file cannot write one. The identifier of the device keeps the settings of an earlier connection, perhaps of another person, from counting after a new one.
- Rejected: the settings in the file of the vault. They would be copied to each device, and a confirmation on one would count on all.
- Cost: a program that takes the copy away brings back the starting settings until the next reading.

### The starting settings hold where nothing is known

- Decision: 8 hours, 15 minutes and the four types, for an owner of whom the device follows nothing, whatever minutes the question of a Mac that takes the time of the answer gives.
- Reason: they are the rule for an owner who set nothing, and no owner can loosen what the device does not know.
- Rejected: the minutes of the question, also as the shorter of the two until a first reading. On a connected Mac every program of the person can write the settings file that they come from, and the place of the setting is the server.

### A key that the vault changes by itself opens for 7 days at the most

- Decision: a key whose entry holds `change` opens for the shorter of its period and 7 days, on the card and in the answer. The card gives no reason, and `extension/README.md` does in its section on the automatic change.
- Reason: a change must not stop a command that uses an open key. The replaced key ends at its service seven days after the change, so that a key which was given before the change ends no later than that.
- The Mac needs nothing for it, since the answer gives the time.
- A key for each use has no period to shorten.

### The question says whether the Mac takes the time of the answer

- Decision: the question of a run holds `takesOpensFor`: `true`. For a question without it, the card shows and the answer gives the minutes that the question names for the kind of key. Which key is a `중요한 키` still comes from the settings of its owner.
- Reason: the card has to say what the press gives. A Mac of an earlier version holds a key by the `level` of the answer for its own minutes, whatever the answer says beside it.
- The name is that of the field of the answer, with what the Mac does with it. The field stands beside the two minutes, which are the other thing that a Mac says of the time.
- Every other value than `true` counts as none. The Mac then gets the shorter promise, and the card stays answerable.
- Read in three readers: the extension of the version before reads a question of a run with `z.object`, which passes over a further field (`questionOfARun` of `extension/src/question-of-an-approval.ts`). The app for iPhone decodes the fields that it names, and compares the set of names for a login alone (`FieldsOfAQuestion` of `ios/VaultCore/Sources/VaultCore/Question.swift`). The server holds the question sealed and checks its length (`docs/requests-of-the-server.md`).
- Rejected: a new `kind`, or a field in the question of a login. Both readers take a question of a run without a `kind`, and one of a login with its five fields alone.
- Cost: the question grows by some bytes of its 4096, so that a run can name slightly fewer keys at one time.

### A looser part waits for a confirmation, and a stricter one does not

- Decision: at each reading the device takes, of each of the three parts, the stricter of what it follows and what it read. What is looser waits until the person confirmed it on that device.
- Reason: the web tells the person that each device asks once more for a longer period or a type that becomes usual. A signed-in web session alone, or a server that was taken over, then cannot open keys for longer. Nobody is harmed by being asked more often.
- The first reading is compared with the starting settings, because a device that was just connected has followed nothing else.
- A setting that became stricter and goes back is a looser one again, and waits.
- Two periods of one length in different units are neither looser nor stricter, and the new one is shown.

### The types are compared by themselves

- Decision: a type that becomes important counts at once, and one that is taken out waits, whatever the two periods are, also where the important keys are asked less often than the usual ones.
- Reason: neither period that the device follows is longer than one that the person confirmed there or the starting one, so that no key opens for longer than such a period.
- Rejected: a comparison by the period that each type gets. For a setting in which the important keys are asked less often than the usual ones, it would turn round what the options page says of a type.

### A company that the server names no longer gets the stricter of two

- Decision: for such a company the device follows, part by part, the stricter of what it followed and the starting settings, and asks for no confirmation.
- Reason: the answer names each company of the person. Were the starting settings to hold at once, a server could loosen a company that has each use by leaving it out.
- Rejected: to keep what was followed. A company that is gone could then hold a period of years.

### An answer of another form counts as no answer, as a whole

- Decision: one fault in the settings of one owner leaves the settings of every owner as they are. A further field and an unknown word of a type are no fault.
- Reason: a part that is guessed could be looser than what the person set. A later server can add a type without stopping the devices of this version.

### The popup says that a setting waits, and the options page confirms it

- Decision: a sentence with a button stands in the popup below the cards and above the list, also when no card stands there. The button opens the options page at `#key-settings`, where a card shows what would change and asks for the passkey or the password.
- Reason: a person who opens the popup for a card sees it, and can answer the card without it. The popup asks for no passkey, and closes when a window takes its focus.
- Rejected: the sentence above the cards. It would move `승인` under the pointer when it comes or goes.
- Rejected: a confirmation as a part of the card. The card could then not be answered without it.

### Each owner is confirmed by a button of its own

- Decision: a press lets the device follow the waiting parts of one owner.
- Reason: a person who loosened the own keys can leave a company as it is, whose settings somebody else changed.

### A passkey confirms, and the master password where there is none

- Decision: a vault with a usable passkey asks for the passkey. One without asks for the master password. When the passkey was not given or does not open the key of the file, and the vault has a master password, the field for it appears.
- Reason: the device cannot know whether a passkey of the file is on it and opens it. A person whose passkey is on another device, or whose passkey opens nothing, would otherwise have no way to confirm. The master password opens the whole vault, so that it proves no less.

### A confirmation counts for the values that the page showed

- Decision: when what waits changed after the page drew it, nothing is confirmed and the page draws it anew.
- Reason: a server could otherwise put 10 years in the place of the 30 days that the person read.

### The card tells a period as it was set

- Decision: the count and the unit of the setting, without a conversion.
- Reason: a person finds on the card what they chose on the web. A month of 30 days that is told as `30일` would look like another setting.
- The card of a login, and that of a run on a Mac of an earlier version, go on telling hours and minutes, since their minutes come from the question.

### One sentence for a vault and for settings that changed under a card

- Decision: `금고나 키 확인 설정이 바뀌어서 …` for an approval of a run, whichever of the two changed. That of a login stays.
- Reason: what the card shows at a key rests on both, and `금고가 바뀌어서` is not true when a setting changed.
- Rejected: a sentence for each. The device compares what the card shows, and would have to keep what each part came from.

### `opensFor` says the time, and `level` stays

- Decision: a ninth field at each key of the answer. A Mac that knows it uses it alone for the time.
- Reason: a Mac holds a key by its own two numbers today, and only the answering device knows the settings. An earlier Mac goes on by the `level`.
- Rejected: other values in `level`. An earlier Mac takes no answer with a level that it does not know.
- A field of another form makes the run take no key of the answer. A Mac that kept its own minutes for such a field would hold a key for a time that the card did not say.

### A key for each use goes with the request for the address of its run

- Decision: the run hands such a key over with its request for the address, and not with `take-keys`. The process holds it for that request, and the run that it serves keeps it until its command ends. The program that asked keeps the key in its memory until it got its address, starts a process when there is none, and asks for no such key twice.
- Reason: `쓸 때마다` means the run, and not a minute. A key that `take-keys` gives is open to every run of the Mac, and the process cannot tell for which one it came. The keys that `vault key add` keeps travel in this way already.
- Rejected: a key held for a minute. Another run could take it in that minute, and a run that waits for another key could lose it.
- Rejected: a key held under a word that the run made up. The process would have to end such a key by itself when the run never comes back for it.

### A run with a key for each use counts for the other commands as one with a key of a device

- Decision: the state of the process says that it serves such a run. `vault key stand` then opens the keys beside it, and `vault part hold` ends the process.
- Reason: a process without an open key counts as closed, and `vault key stand` ends one that is closed before it asks. A command with a key for each use would be cut by a standing address that asks for its keys again.

### `take-keys` keeps its form

- Decision: the process takes up to 5,256,000 minutes for each key, and the request stays as it is. An earlier process that refuses a time, or does not know the request with keys for each use, is ended and replaced, as one from before the approvals is.
- Reason: with the starting settings an earlier process takes each time, so that an update cuts no run and closes no key until a time comes that it does not take.
- Rejected: a new name for the request. Each earlier process would be ended at the first approval after an update.
- Cost: when it is ended, its open keys close and its runs are cut, and the run that caused it says so in the line that exists.

### An opened key keeps its end

- Decision: a setting that becomes stricter changes no key that a Mac holds. `vault key lock` closes it.
- Reason: a change of `keyMinutes` and of `askedMinutes` counts from the next opening on today. The server cannot reach the process on a Mac.

### The words `종류대로 (…)` follow the owner that stands on the screen

- Decision: the edit screen asks the settings that the device follows, without a request, for the owner at which `보관할 곳` stands.
- Reason: a save puts the key there. The words already follow `종류` before a save.

### Where the importance and the time are made

- Decision:

  | Place | What it makes |
  | --- | --- |
  | `vaultBehindTheCards` of `extension/src/approvals.ts` | the importance of the types and the time of a key, both from what the device follows for the owner of the entry |
  | `openEdit` of `extension/popup/popup.ts` | the importance of the types, from the kept copy |
  | `keyOnACard` of `extension/src/contents-of-a-card.ts` | the time at a key: that of the owner, at most 7 days where the entry holds `change`, or the minutes of a question without `takesOpensFor` |
  | `handed_for` of `crates/vault-key/src/asking.rs` | the minutes of a key from `opensFor`, or from the question where the answer gives none |

- Reason: the rule on which key is an asked key, and its callers, stay as they are. The value was asked with the entry for this.

## What is accepted

- **A Mac of an earlier version** does not follow the periods and each use that a person set. It keeps its own minutes for every run, 15 minutes for an asked key and 8 hours for another one where its settings file says nothing else, and the card says so. Which types are important counts there too. Nothing on the card says that the Mac is to be updated. `README.md` says to do so before a person relies on a setting.
- **`keyMinutes` and `askedMinutes` of a connected Mac of this version** count no longer when an extension of this unit answers. A person who wrote 60 there gets 8 hours after the update until the web says otherwise, without a confirmation. `README.md` and the release notes say so.
- **A Mac that is started again** asks again, whatever the period is, since the process that holds the keys has ended. So does one after `vault key lock`. The card says the period, and `README.md` this limit.
- **A key that changed or was taken out** in the vault goes on with its old value on a Mac until its time ends or `vault key lock` is run, as today, and that time can now be years. When a person changed the value by hand and the service takes the old one no longer, the command is refused until `vault key lock` and a new approval.
- **An automatic change** can still stop a command in three cases. A command for each use that runs for more than seven days after a change holds the replaced key. A key that was opened for longer before a person chose the automatic change keeps its end. And a device that did not match since a change gives the old value, which can then stand on the Mac beyond the seven days. `vault key lock` and a new approval, in the third case after a match, bring the new value.
- **Important keys that are asked less often than the usual ones.** For a person who sets the periods so, a type that becomes important opens its keys for the longer period at once, and one that is taken out goes on with it until the confirmation.
- **A connection of a Mac that a person ends** leaves the keys that the Mac holds open until their time ends, as today, and that time can now be years.
- **The commands decide by the four fixed types** until a later unit. `vault key list --vault` and a presence at the Mac can call a key `중요한 키` that the card calls none, and the other way round. A `production` key whose `level` is `asked` stays an asked key in both, whatever the types are.
- **The app for iPhone** shows and gives the minutes of the question. A person who set each use and approves on the phone opens an asked key for 15 minutes.
- **Each use and the server's limit.** The server takes 30 approvals of a Mac in an hour, and none for 10 minutes after a refusal. A program that starts a key for each use more often is refused after that.
- **A command that does not end** keeps a key for each use as long as it runs. `vault key lock` ends that, and so does `vault part hold`, which ends the process that holds the keys, as for a key of a device today.
- **A device that is offline** learns of a stricter setting at its next reading, and goes on with the looser one until then.
- **A copy from before** that another program puts back opens, as one of the connection does. It can hold only what the person confirmed on this device or what was the rule there.
- **A program that takes the copy away** while the server does not answer brings back the starting settings, which are looser than each use.

## Risks / Trade-offs

- [A person confirms a period that somebody else set, by habit] → The page shows what is followed now and what would be, and asks for each owner apart.
- [The bounds stand in two languages] → The scenario of the longest time goes through both.
- [An end 3650 days ahead is computed on the clock of the day] → A clock that is put back holds a key for longer, as today, and `vault key lock` closes it.

## Migration Plan

None. No entry and no setting is changed. An extension that goes back to an earlier version leaves the kept copy unread, and a Mac that goes back passes over `opensFor`. A server without the settings leaves each device at the starting settings.

## Scenario review

44 requirements were searched. The run returned 189 clauses, 37 of them not shown or shown in part, and 5 behaviors that every scenario of their requirement passed. The search was a reading by one run.

Ended: 2026-12-30T02:43:47Z

Cut:

- Split: the answer 401 went out of "A device that gets no settings follows those that it keeps" into "A device that the server refuses the settings is no longer connected", with the scenario "A device that was ended". Going on with the kept settings and ending the connection are two behaviors.
- Split: the button went out of "The popup says that a looser setting waits" into "`바뀐 설정 보기` opens the options page", with the scenario "The press of the button". Where the sentence stands and what its button does are two behaviors.
- Split: the lock went out of "A confirmation that does not hold leaves the settings as they are" into "A lock ends a confirmation", with the scenario "A lock while the page waits". The page says a sentence in the first and none in the second.
- Moved: the sentence on a device that is not connected went from "The kept settings go with the connection" to "The starting settings hold for an owner that the device knows no settings of", which is the behavior that it states.
- Written: the scenario "A device that is not connected" for that sentence, which had none.
- Written: the scenario "The other presses" of "A device reads the settings for a card with keys and for `승인`", for the ban on a reading at `거절` and `이유 보내기`.
- Reworded: the scenario "A key with minutes beside it" of "A key for each use is given to the run that asked alone", without a condition that the purpose of the spec gives already.
- Reworded in a requirement of a main spec, under its name: the scenario "Hours and minutes" of "The card says for how long each key opens", which took its minutes from the question, and now from the settings. The app for iPhone keeps the old case in its scenario "The minutes of the question".
- Reworded in a requirement of a main spec, under their names: the scenarios "Minutes that change while the run waits" and "Minutes of an asked key that change while the run waits" of "A key of an approval is open for its own minutes", which hold for an answer without `opensFor` alone.
- Reworded in a requirement of a main spec, under its name: the scenario "Keys that the process does not take" of "The process that holds the keys answers eight requests alone", with the new bound.
- Written: the requirement "A key that the vault changes by itself opens for 7 days at the most" of `settings-of-the-keys`, apart from "The card says for how long each key opens", because it holds for the card and for the answer. Its scenarios show a longer period, one of an asked key, one that is not longer, and each use.
- Written: the requirement "A card for a Mac that does not take the time of an answer gives the minutes of the question" of `approvals-in-the-extension`, apart from the same one, because the question and not the settings gives the time there. Its scenarios show the minutes in the place of a period and of each use, other minutes, the importance that still comes from the settings, and a field of another form.
- Reworded in a requirement of a main spec, under its name: the scenario "The fields of a question" of "A question names the program, the keys and their minutes", with `takesOpensFor`.
- Reworded: the scenario "The minutes of the question" of the app, which now runs with and without `takesOpensFor`. No scenario of its own was written, since the app treats both alike.
- Taken out: no scenario on the 7 days for a Mac of an earlier version. Its minutes are at most a day, so that the two requirements do not affect each other.
- Left whole: the requirements that the unit modifies, with the sentences that the main specs give them.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| No reading at `승인` of a login; the request of a press with a clock that is off | – | "The other presses", "A press with a clock ten minutes ahead" |
| `importantTypes` that is no list or holds a number; an answer without `person`, `usual` or `important` | – | "Each fault" of the form of an answer |
| The settings of a second company | – | "Keys of two companies" |
| No reason at the 7 days; the answer for each use | – | "A longer period" and "Each use of a key that the vault changes" of that requirement |
| Other minutes of the question on a device that has read nothing; a company on a device that is not connected | – | "A question with other minutes", "Keys of a company on a device that is not connected" |
| A stricter part of a company | – | "A shorter period of a company" |
| The first reading of a company and of the types | – | "A company and the types on a device that was just connected" |
| A company that is named no longer: its types, and a part that waited | – | "The types", "A part that waited before" |
| The seal: what waits, a company, the cipher with its key and its associated data, another form | – | "The storages", "The kept bytes opened outside the extension", "Settings that another program writes" |
| What waits stays when no settings come | – | "A part that waits" |
| No later request after a refusal | – | "A device that was ended" |
| The going of the sentence moves no button | – | "A sentence that goes" |
| No password at `바뀐 설정 보기` | – | "The press of the button" |
| The heading and the text of the card on the options page | – | "Each part of the person" |
| One press takes each part of an owner | – | "Several parts of one owner" |
| A change while the passkey is asked | – | "A setting that changes while the passkey is asked" |
| The importance of a type, and the time, by the settings of a company; a key that is held twice | – | "A type that the settings of a company make important", "A key of a company" and "A key that is not held once" of `approvals-in-the-extension` |
| Settings that changed at a press of `이유 보내기` | – | "Settings that changed at a press of `이유 보내기`" |
| A login for a whole hour | – | "Hours and minutes of a login" |
| A Mac of an earlier version: a company, a key that is held twice and one that is not held | – | "Keys of a company for such a Mac", "A key that is not held once, for such a Mac" |
| An answer without `opensFor` is taken | – | "A key without a time" |
| No request is served after the command ended | – | "A request after the command" |
| The extension goes by the settings of the owner for the types | – | "Settings of two owners in the extension" |
| The `confirmation` does not count for `종류대로` | – | "A choice of the key against its type" |
| The app passes over a setting that changed on the web while its card stood | – | "A setting that changed on the web while the card stood" |
| A passkey that is given and opens nothing shows no field for the password | "When the passkey is not given at a confirmation or does not open the key of the file". The requirement was "The master password takes the place of a passkey that was not given" and got the name "The master password takes the place of a passkey that was not given or opens nothing" | "A passkey that does not open the key of the file" |

Asked:

- A type that becomes important opens its keys for longer at once, where the asked keys open for longer than the usual ones: allowed, by "The types are compared by themselves". The Purpose of `settings-of-the-keys` says so, and "A type that becomes important where asked keys open for longer" shows it.
- A type that is taken out goes on with the longer period until the confirmation there: allowed, by the same decision. "A type that is no longer important where asked keys open for longer" shows it.
- An earlier ciphertext of the same device that is put back counts: allowed, by "A copy from before" under what is accepted. The requirement on the seal says so, and "An earlier copy that is put back" shows it.

Dropped:

- The column "Name" of the table of the six types: "Where the list stands" of "The edit screen of a key shows its type" and "A list with types", both of `keys-for-commands`, show each of the six names. The unit does not change them.
- `vault part hold` ends the process and with it a run with a key for each use: allowed. "A run with a key for each use goes on until its command ends" names it now, and "`vault part hold`" of "A process that serves a run with a key for each use counts as one that holds a key of a device" shows it.

Not searched: the sentences and the scenarios that this review added.
