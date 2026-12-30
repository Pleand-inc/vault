# Design

## Context

Read in the code at `f51c4d0`, and not run.

- An asked key is an entry with `level: asked`. `crates/vault-key/src/keys.rs` reads the level when the keys are opened, and the run, the standing address, the state and the record use what was read then. `extension/src/keys-for-an-approval.ts` and `ios/VaultCore/Sources/VaultCore/Entry.swift` read it for a card and for an answer.
- All three take an entry whose `level` is another text than `asked` as no key. A new word in `level` would take the key away from each program that is installed today.
- The commands keep the fields of an entry that they do not know: `Entry` of `crates/vault-file/src/entry.rs` is a map of every field. The extension copies the entry that it changes (`editedEntry` of `extension/src/entry-screens.ts`).
- Sending to a paired device lists its fields by name in `extension/src/share.ts`, on the side that sends and on the side that receives. A field that is not in the list is dropped.
- A match with the account counts each field that `extension/src/agreements.ts` does not name to the part `others` of an entry, also in an extension of an earlier version.
- An asked key is open for `askedMinutes` after its approval, and another one for `keyMinutes`. A device that answers a Mac says which of the two holds, by the level of the key in its own vault.

The unit touches the architecture, in what an entry holds and who decides by it, the code of the rule, the edit screen of a key, and words on that screen and at the terminal.

## Goals / Non-Goals

Goals:

- A key says what it can do, and that says whether a person is asked.
- A person changes both in the extension without the value of the key.
- The commands and the extension decide the same on whether a key is asked for.
- A later unit can say from outside which types are important, without a change of the code that asks the rule.

Non-Goals:

- A setting of the important types or of a length of time.
- The rule in the app for iPhone.
- A defence against a program that can write an open vault. It can take away a type as it can take away a level today.

## Answers to the questions of the design levels

### Architecture

- **Who owns each piece of data and each rule.** The entry of the key owns its type and its choice. They stand in the ciphertext of the entry, so a server learns neither. Which types are important is owned by one part of each program, named below under "The importance of a type is asked of one place".
- **Which side wins when two places differ.** The vault of the device that answers says whether a key is asked for on its card and in its answer, and the Mac follows the `level` of that answer. When two devices changed the type or the choice of one key before a match, the match treats them as it treats a title that was changed on both.
- **Dependencies.** The crates `vault-key` and `vault` ask the rule of `vault-file`. The extension has the rule in its own language. `test-vectors/asked-keys.json` joins the two, and no program reads that file outside its tests.
- **What is compatible.** The format and the version of the file stay. The answer to an approval keeps its eight fields, so a Mac from before this unit takes the answer of a new device, and a new Mac that of an older one. What an older program does with a key of this unit is in the table under "What is accepted".
- **Partial failure.** Both fields are written in the one write of the file that a save or a command makes. There is no state between them.
- **A silent repair.** A `type` or a `confirmation` that is no word of theirs counts as none. This is kept for what comes from outside this version: a program of a later version, or another program that writes the file. No list and no option of this unit offers such a word.

### Code

- **Responsibilities.** Three parts, in the crates and in the extension. The reading turns the texts of an entry into a type, a choice and a level, or into none. The importance answers whether the type of an entry is important. The rule takes the two and says asked or not asked. The rule reads no file, no clock and no setting.
- **External values.** `type` and `confirmation` come from a file that other programs write. Each is read into the fixed set of its words, and every other value, one that is no text among them, is read as none and never as an error, since an error would hide the key. `--type` is a word of a person and is refused when it is neither one of the six nor `none`.
- **The combined path.** The scenarios of the rule go through a file of the vault, the process and a run. Those of the card and of the answer go through the popup and an answer that is opened. The cases of the shared file check the rule alone.

### Screen

- **What the person decides.** Two things for one key: what it can do, and whether the vault asks as that says. The second starts at `종류대로`, so a person who chose a type has nothing more to decide. What that choice gives the key stands beside it, as `종류대로 (중요한 키)` or `종류대로 (보통 키)`.
- **States.** Each list stands at what the entry holds. A key that was made an asked key before this unit stands at `중요한 키`. A list whose choice is not touched writes nothing.
- **What moves.** Another choice in `종류` changes the words in brackets after `종류대로` and nothing else on the screen: `쓸 때 확인` stays at its choice. A choice in `쓸 때 확인` changes nothing else. The two lists are on the screen from its opening on or not at all.
- **Where they stand.** Below `아이디` and above the fields for a new value, in the order of the approved drawing, which leaves `아이디` out. They are fields of the form like the others: a label above a list of the browser, with the styles that `보관할 곳` and `키 자동 변경` have. No style is added.
- **How it is checked.** The scenarios of the edit screen open it for a key of each kind, choose, save and read the entry. The look at the width of the popup is compared with the drawing by eye.

### Content

- The names of the types are those of the approved drawing, and are the same in the edit screen, in the list of the command and in its message. `종류`, `쓸 때 확인`, `종류대로`, `중요한 키` and `보통 키` are words of a person, and no word of a field is on a screen.
- The messages of the commands keep the ending that `vault` has at the terminal.

## Decisions

### The type and the choice are two new fields

- Decision: `type` holds one of the six words, and `confirmation` holds `important` or `usual`. A key holds neither when nothing was chosen.
- Reason: every installed program takes a key with an unknown `level` as no key, while it leaves an unknown field as it is.
- Rejected: a new word in `level`. The key would be gone for each program that was not updated.
- Rejected: one field for both. A key can have a type and differ from it, and a person who goes back to `종류대로` keeps the type.

### The choice for one key comes first, then the level, then the type

- Decision: the first that holds of `confirmation`, `level: asked` and an important type decides.
- Reason: the choice is the one thing that a person says of this key with the type in sight. A level of today was also said of this key alone, so a type that is added later does not take the question away: the key stays an asked key until a person chooses otherwise.
- Cost: a key of `production` that `vault key add --vault` made before gets `팀 내부` and is still asked for. The edit screen shows `중요한 키` at it, and `종류대로` takes the level away.

### A type counts for `production` and for a key without an environment

- Decision: a key of another environment is not asked for because of its type.
- Reason: the questions that make a type important are whether a key changes the servers and the rights that are in use, reaches a customer, or opens the data of customers and of production. A key of an environment for trial or development does none of that. A key without an environment counts as one of `production`, since nothing says that it is for a trial.

### `중요한 키` writes the level too

- Decision: `중요한 키` writes `confirmation: important` and `level: asked`. `보통 키` and `종류대로` take `level: asked` out.
- Reason: a program from before this unit reads the level alone, and then asks for the key as well.
- Rejected: `종류대로` that writes `level: asked` for an important type. The level would stand before the type, and would hold the key when the type or its importance changes.

### `--asked` and `--open` write the choice, and a type alone writes none

- Decision: the two options write what `중요한 키` and `보통 키` write. A new key that gets a type and neither of the two gets no level and no choice, also for `production`. A new key without a type and without the two gets what it gets today.
- Reason: the word on the type is the word on how the key is asked for. A level that was written beside it would hide the type at once.
- `--maker` takes a `confirmation` and a `type` out: a maker is given to no command, so nothing about its use is confirmed and a type would be a value without an effect, and each would come back unseen when the entry becomes a key again.

### The last message follows the rule and not the level

- Decision: `vault key add --vault` calls the key `중요한 키` when the rule says that it is asked for, and names `vault key lock` when the command changed that.
- Reason: a key without a level can be an asked key now, and a change of the type alone can make it one.

### The choice `쓸 때 확인` holds `종류대로`, `중요한 키` and `보통 키`

- Decision: these are the words of the list, in this order. The first gets an addition, which the next decision gives.
- Reason: the approved drawing of the screen shows them, and the web of the vault names the two kinds of key `중요한 키` and `보통 키`.

### `종류대로` says what the type gives the key

- Decision: the choice reads `종류대로 (중요한 키)` or `종류대로 (보통 키)`, by the type at which `종류` stands on the screen and by the environment of the key, and `종류대로 (보통 키)` for `없음`. It follows a change of `종류` before a save. The level and the choice that the key holds do not count for it, since `종류대로` takes both out.
- Reason: the unit sets out to end that the extension does not show whether a key is asked for. At `종류대로` the answer rests on the type and on the environment, for which the screen has no control.
- The approved drawing shows `종류대로` without the addition.

### One save writes both lists

- Decision: when a person changed `종류` and `쓸 때 확인` before one save, each is written as if it had been changed alone. A list that was not changed leaves its fields as they were.
- Reason: were each list to leave the fields of the other as they stood, also when both were changed, the two could not both hold in one save.

### A key that is asked for is called `중요한 키` by the commands and in the extension

- Decision: the card of the extension, the mark in `vault key list --vault`, the last message of `vault key add --vault`, `vault key state`, the refusal of `vault key stand`, the help and `README.md` say `중요한 키` in the place of `쓸 때마다 묻는 키`, `쓸 때마다 물음` and `쓸 때마다 인증을 묻는 키`. A key that is not asked for is `보통 키` where a text names it.
- Reason: one thing has one name in everything that a person meets. A later unit lets a person set a period for these keys, and "each use" is not true of them after that.
- The specs keep "asked key" for the thing. Only the Korean words that a person reads change.
- The last message of `key add --vault` reads ` 중요한 키입니다. 인증을 따로 묻습니다.`, which stays true with a period.

### A type for a maker is refused

- Decision: `--type` beside `--maker` is refused as two of `--asked`, `--open` and `--maker` are, before anything is asked for. `--type` for a key that is a maker is refused after the master password and before the confirmation and the value. Both hold for `--type none` too, and the second also beside `--asked` or `--open`: a person makes the maker a key first and gives it a type after that.
- Reason: a type on a maker would be a value without an effect. The second refusal waits for the master password because the level of an entry can be read only in the opened vault.

### The edit screen has no line on which types are important

- Decision: `README.md` says which types are important. The edit screen says only what the type at which `종류` stands gives this key.
- Reason: not recorded beyond that the approved drawing holds no such line.

### `--type none` takes the type away

- Decision: `none` leaves a key without a type, as `없음` of the edit screen does. It is no type and is written into no entry, and the level and the choice become what they become without `--type`. A new key of `production` with `--type none` so gets `level: asked`.
- Reason: what the extension can do to a key the command can do too, and with the same meaning.
- An entry that holds `none` as its `type`, written by another program, counts as one without a type, as with every word that is none of the six.

### The importance of a type is asked of one place

- Decision: the process that holds the keys, `vault` and the extension each have one value, the importance of types, which is asked with an entry and answers whether its type is important. This unit makes that value from the table of the six types, and it gives every key of one type the same answer. The value is made where the entries are read, and is handed to the rule from there:

  | Program | Where the value is made | Who asks the rule |
  | --- | --- | --- |
  | the process that holds the keys | the opening by a presence and the one by a code (`opening.rs`, `hold.rs`), before `keys_of` | `keys_of`, which writes the answer into the `level` of a key in memory |
  | `vault` | the unlocking of a command of the vault | the list, and the last message of `key add --vault` |
  | the extension | `vaultBehindTheCards` of `approvals.ts`, before `keysNamedIn` | the card and the answer, through `isAskedEachTime` |
  | the extension, on the edit screen | the opening of the screen (`openEdit` of `popup.ts`) | the words after `종류대로`, for the key with the type of the list and without its level and its choice |

- Reason: the later unit gives the value another source, a setting of the person or of a company, at the lines where it is made. The rule, the places that ask it and the cases of the shared file stay as they are. The value is asked with the entry, and not with the type alone, because the company of a key stands in its entry and will say whose setting counts.
- Rejected: a constant that the rule reads by itself. The later unit would have to change the rule and each of its callers to hand a setting in.
- Rejected: a value that is asked with the type alone. Each caller would have to find the owner of the key first.

### A word that a program does not know counts as none

- Decision: the entry stays a key, and the next line of the rule decides.
- Reason: an error would take the key away, as an unknown level does today. A program from before this unit reads every type in this way.
- Cost: a type that a later version adds as an important one is not asked for by a program of this unit. A choice of `중요한 키` is, because of the level beside it.
- The edit screen shows `없음` for such a type and leaves the word in the entry when the person does not touch the list. A device that receives a key from a paired one leaves such a word out, as it does with a level that it does not know.

### The app for iPhone is left out

- Decision: the app goes on deciding by the `level` alone and saying `쓸 때마다 묻는 키`, and no source of the app changes. Tests of the app hold it to what it does with a key that has a type or a choice. A later unit brings it to the rule and to the words `중요한 키`.
- Reason: the app is built later, and it is not given out to anyone yet.
- The spec `approvals-on-a-phone` holds the app to requirements of `approvals-in-the-extension` that this unit changes, so it says at each what an asked key is for the app, and at the card how the app calls it.
- The cost stands under "What is accepted".

### One file of cases for two languages

- Decision: `test-vectors/asked-keys.json` holds an entry and the answer for each case, and the tests of the crates and of the extension read it.
- Reason: two pieces of code that say the same thing agree until one of them changes, and a test in one language does not see it. The bytes of the account are kept alike in the same way.
- Rejected: a file that is generated into code of the two. The rule is four lines, and each program would get a step of its build for it.
- The cases stand beside `account.json` and not in it. That file is written by two programs and holds bytes, and this one is written by hand.

### The answer to an approval does not name the type

- Decision: the answer holds `asked` or `open` as before.
- Reason: the Mac needs nothing else to know for how long the key is open, and the form of the answer is one that an older Mac reads.

### The list and the message show the name and the command takes the word

- Decision: `vault key list --vault` prints `서비스 관리` and not `service-management`. The refusal of a wrong word after `--type` names each word with its name, and `none` with `없음`.
- Reason: one thing has one name in the edit screen and in the list. A word of small letters and hyphens is typed at a terminal without quotes, as the words after `--scheme` and `--environment` are.
- The name stands after the address and before the marks, as one more part of the line.
- The help names the six words and `none` at `--type`, as it names the words of `--scheme`.

## What is accepted

- A program from before this unit reads the level alone:

  | Key | What an older program does |
  | --- | --- |
  | `중요한 키` | asks |
  | `보통 키` | does not ask |
  | `종류대로` with an important type | does not ask, also on the device that answers a Mac |
  | sent by an older extension to a paired device | arrives without its type and its choice |
  | given `--asked` or `--open` by an older `vault` while it has a choice | keeps the choice, which comes before the new level in each updated program |

- An older program that opens the vault gives a key of an important type without asking, where the same key, had it been added with `--environment production` alone, would have `level: asked`. The person gave the type in the place of the level.
- Until the later unit the app for iPhone marks and answers by the `level` alone. `--asked` and the choice `중요한 키` of the extension write `level: asked` beside `confirmation: important`, so a key with either is an asked key in the app too. The app shows and answers as an open key one that is an asked key by its type alone, and one that holds `confirmation: important` without the level, which only an older `vault` with `--open` or a write by hand leaves. The cost: a Mac that the app answers gives such a key for `keyMinutes`, the period of the usual keys, and not for `askedMinutes`. The other way round, a key with `confirmation: usual` and `level: asked` is an asked key in the app alone.
- A person who opens the edit screen alone learns there what the chosen type gives this key, and finds no list of the important types.
- The edit screen does not say that a save counts on a Mac from the next opening of its keys on. The extension does not know whether the keys of a Mac are open, and `README.md` says when a change counts. The cost: a key that a person makes a `중요한 키` in the extension is given without a question on a Mac until its keys are opened again or `vault key lock` is run.
- `vault key add` without `--vault` takes no type and asks nobody, so a program can still add a key there that would be of an important type.

## Risks / Trade-offs

- [A person takes a type for a protection on every device while one device is not updated] → The release notes and `README.md` say to update each device, and `중요한 키` holds on an older one too.
- [The rule stands in two languages] → The shared cases fail a test on the side that changes.

## Migration Plan

None. No entry is changed until a person saves it. Going back to an earlier version leaves both fields in the entries, and `중요한 키` goes on through its level.

## Scenario review

One run searched 28 requirements with their scenarios, by a reading and no run. It counted 146 clauses, returned 21 that no scenario showed or that the scenarios showed in part, and 4 behaviors that every scenario of a requirement passed.

A second run searched the four requirements that changed when the app for iPhone was left out: "The process and the extension decide by one file of cases whether a key is asked for", "The app shows a card as the extension does", "`승인` on the app gives what the extension would give" and "A press rests on the account as it stands at the press". It counted 22 clauses, returned 11 that no scenario showed or that the scenarios showed in part, and 2 behaviors.

Ended: 2026-12-29T08:58:05Z

Ended: 2026-12-29T09:34:00Z

Cut:

- Taken out: the scenario "Both lists are changed" of "The edit screen of a key writes how a person wants its use confirmed". It joined that requirement with "The edit screen of a key writes the type that a person chose", and each of its conditions has a scenario under its own requirement. The search then showed that the two sentences did affect each other, and the scenario "One save writes both lists" stands in its place.
- Reworded: the sentence of "`vault key add --vault` gives a key its level" on `--maker`, which takes the `type` out with the `confirmation`, and its scenario "A key with a choice and a type that becomes a maker". A type on a maker would be a value without an effect.
- Reworded: the first sentence of "A change of a key keeps what the command gives no word on", which keeps the type when the command has neither `--type` nor `--maker`.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| A `confirmation` that is no text makes no key an entry that is none | | "A key with a type or a choice of another form" |
| A key keeps its `kind` and its `scheme` at a change of no entry, and a `type` and a `confirmation` of another form at each write | | "The Go code writes another entry", "The extension writes another entry", "The vault file is written for a change of no entry" |
| The list shows the name of each of the six types, and an entry with a scheme of another form | | "A list with types", "A key with a scheme of another form" |
| A login that becomes a key of `production` with `--type` gets no `level` | | "A login that becomes a key of production with a type" |
| A key without a `type` has none after a change without `--type` | | "A change without a word on the type and the level" |
| The edit screen has no button and no empty field for the environment | | "The edit screen of a key with both" |
| The tests of each side read every case of the file | | "A case that no side decides so" |
| `--type` beside `--asked` on a maker is refused, and the message of `--type` with `--maker` says that a maker has no type | | "A key that is a maker", "Both options on one command line" |
| The last message of an add and the mark of the list do not hold `쓸 때마다` | | "The last message of an add and the mark of the list" |
| The list `종류` stands at each of the six names, and each writes its word | | "Where the list stands", "Each of the six names" |
| A key keeps its `confirmation` when its type alone is changed | | "A type is chosen for a key with a choice of its own" |
| `보통 키` and `종류대로` leave the `type` | | "`보통 키` is chosen", "`종류대로` is chosen" |
| The screen that adds an entry writes no `type` and no `confirmation`, and a maker keeps its `confirmation` at a save | | "A new entry is saved after a key", "A maker is saved" |
| `--dir` and `--key-file` are read in the first form | | "The first form at a folder and at a file" |
| The card shows `중요한 키` for `confirmation: important`, and not for an important type of another environment | | "A key whose own choice is `important`", "An important type of another environment" |
| One save that changes both lists drops one of them | Each of the two requirements leaves the field of the other "unless the person changed the other list in the same save" | "One save writes both lists" |
| The help names `--type` and none of its words | "`vault` prints its help" names the six words and `none` at `--type` | "The words of a type in the help" |
| A case says of its entry that it is a key that is not asked, or no key, and a side that decides such a case otherwise fails | | "What the cases cover", "One side that decides otherwise" |
| A case says of a maker that it is a key that is not asked, and both sides decide so | The requirement of the shared file has a case say what the two requirements on a key and on an asked key give for its entry | "What the cases cover" |
| An entry with an `environment` that is not of its form is no key to the process and a key to the extension, and no case tells | The same sentence, and the file holds the case | "What the cases cover" |
| For the app a key of `production` with an important type and no `level` is not an asked key, and an entry with a `type` or a `confirmation` of another form is taken as one without | | "Keys with a type or a choice on the card", "Keys with a type or a choice in the answer", "A key that gets a type or a choice while the card stood" |
| A changed entry whose ciphertext cannot be read sends no answer | | "A changed entry whose ciphertext cannot be read" |

The sentence that the app calls an asked key `쓸 때마다 묻는 키` was taken out of two of the three requirements of the app: "The app shows a card as the extension does" holds it.

The sentence "A screen and a list SHALL show the name for the word" was taken out of "The type of a key is one of six, of which four are important": the requirements of the list and of the edit screen say where a name is shown.

Asked:

- At `종류대로` nothing on the screen said whether the key is asked for. Not asked of a person: the decision "The choice `종류대로` says what the type gives the key" answers it, and the requirement of that name shows it.
- A save in the extension says nothing of keys that are open on a Mac. Not asked of a person: "What is accepted" holds it with its cost.

Dropped:

- none

Not searched: the scenarios and the sentences that the two sortings added, and the requirement "The choice `종류대로` says what the type gives the key".
