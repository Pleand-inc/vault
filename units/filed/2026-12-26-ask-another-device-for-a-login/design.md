# Design

## Context

Read on 2026-12-25, with `develop` at ce8cd71. Nothing was run. A decision with the mark (chosen here) is one that the agreed bytes and behavior of the two login units left open, and that was made to fit the code and the specs.

- `content/inline.ts` puts the icon into the fields of the top frame of a page. On a locked vault it is grey, and a press opens the popup. It takes a press only when a person made it and nothing lies over the icon.
- `callHost` of `src/host.ts` starts a host for one request. `src/share.ts` keeps a port open to one that sends events.
- The host reads and answers one request after another, and writes through a channel that other threads use for events. It starts the `vault-key` of its own folder, hands values over the standard input and reads the output when the program ended.
- `vault-key run` asks a device: it holds a lock, adds an approval, waits up to 10 minutes, opens the answer and hands the keys to the process that holds the keys. That process ends when no key is open and no run goes on.
- `fillCredentials` fills a form and compares the host name of the page alone.

This unit is the second of two. `answer-a-login-in-the-extension` gives a connected device the card and the answer. The two are written against one set of agreed bytes. That unit is merged first.

The unit touches the screen, in a box on a page of somebody else, its words, and the architecture, in what four programs hand each other: the extension, the host, `vault-key` and the process that holds the keys.

## Goals / Non-Goals

**Goals:**

- A person, or an agent that drives the browser, gets past a sign-in form of a locked extension with one press on another device.
- The asking Mac gets the login of that site and nothing else, for minutes that the card named.
- Whoever waits sees what for, and can stop.

**Non-Goals:**

- To prove which program asked. A program with the rights of the user can start `vault-key` as the host does.
- To sign in without a press of the icon.
- To ask while the screen of the Mac is locked.
- To choose the login on the asking Mac. The person picks it on the card.

## Decisions

### An approval gives a locked extension one login, and the vault stays locked

- Reason: a press gives what the card names and nothing else. A Mac that was taken over gets one login for its minutes.
- Rejected: an approval that opens the whole vault. It gives every entry for one press. A copy of the key of the file would also have to be left where the other devices of the person can open it.

### The asking exists on a Mac with connected commands alone

The asking device is the one that `vault-key` holds. The extension gets none of its own. A Mac whose screen is locked asks no device.

- Reason: the keys with which a computer asks stay in the Secure Enclave of a Mac, and none is in a file or in the memory of a process. `docs/decisions.md` holds this for the commands of a Mac. A locked extension holds nothing that signs, and a key that it could read while it is locked would be a key in a file.
- The page of the account ends an asking device that `vault-key` does not hold, so that a second one of the extension would not last.
- Cost: on a computer that is no Mac, or whose commands are not connected, the icon of a locked vault opens the popup as today.

### The behavior has a spec of its own

(chosen here) `logins-that-ask-another-device` holds it from the icon to the held login. `runs-that-ask-another-device` stays the spec of a run, and the new spec names the parts of it that hold for an asking too.

- Reason: a behavior that a person sees as one runs through four programs. Spread over their specs, no place would say what a press does.
- Rejected: to put it into `approvals-in-the-extension`. That spec is about the device that answers.
- `account-of-a-device` stays: the extension sends no new request to the server. `connection-of-the-commands` stays: `asking-device-status` says already what the icon needs. "A key of an approval serves runs alone" stays: a login is no key.

### The icon asks the host whether the Mac is connected

(chosen here) When the vault is locked, the background script asks for `asking-device-status` with the state of the icon, which a page asks for at most every 5 seconds.

- Reason: what `vault-key` holds decides whether a press can ask. The extension knows of its own connection to the account only, and cannot read its state while it is locked.
- The title is `vault: 눌러서 다른 기기의 계정으로 채우기`. It holds for a press that asks and for one that fills from a held login. The icon does not tell the two apart. That would take one more request for each state of the icon, and the box says it right after the press.
- Cost: one more start of a host and of `vault-key` for each state of the icon on a locked connected Mac.

### Each asking has a native port and a host of its own

(chosen here) A press opens a port with `chrome.runtime.connectNative` and sends `login-ask`. To disconnect the port withdraws the asking.

- Reason: a port tells the other side when nobody waits any more, also when Chrome or the extension ends. It keeps the service worker of the extension from being stopped while the asking waits. `docs/platform-facts.md` holds that as seen for 200 seconds. An asking waits up to 600.
- Rejected: `sendNativeMessage`, as for the other requests. Nothing would say that the person gave up, and no event would come.
- Rejected: the port that receives from other devices. It is open while the vault is open, and this one is needed while it is locked.

### The host carries the asking beside its other requests

(chosen here) `login-ask` runs on a thread of its own. Two events tell what the asking waits for, and the answer comes when it ended. The other requests are answered in their order meanwhile.

- Reason: the spec `host-of-the-extension` promised the order of the requests for each answer, and the answer to this one may take more than 10 minutes. The promise stays for every other request.
- The host does not wait for `vault-key` when its input ends. Chrome may end the host soon after a port was disconnected, and `vault-key` sends the `DELETE` by itself.
- A `vault-key` that ends with 2 and wrote no line to its standard output is answered with `bad-request`, for which the box names an earlier version. Reason: a `vault-key` from before this unit ends so at the word `login`, and the person learns what to install. One of this unit ends so only for a page that is no origin, and the extension sends none.

### `vault-key login ask` is the command that asks

(chosen here) It reads one line with `page` from its standard input, writes what it waits for and one last line in JSON, and stops when its standard input ends. It stands beside `asking-device` and is not in the words that `vault-key` prints on how it is used, because a program starts it and not a person.

- Reason: the values go over pipes, as for the connection of the commands. Other programs read the arguments of a process.
- Reason for the standard input that stays open: it ends when the host ends in any way, by SIGKILL too. A signal would have to be sent by a host that is still there.
- The last line has the form of an answer of the host, so that the host hands it on and decides nothing.
- `vault-key` writes the sentence for each end of an asking, in the voice of the extension, since the icon shows it. One table in the spec holds the words, and no second list in the host or in the extension can drift from it. The extension has words of its own only for what `vault-key` cannot say: that it is too old, and that the host ended.
- Rejected: a request of the process that holds the keys to ask by itself. That process would then hold the lock, the network and the keys of the connection, which it does not touch today.

### A login on the pipe of the host is no print and no log

Nothing that `vault-key` or the host prints or logs holds a user name or a password. The last line of `vault-key login ask` goes to the host that started it, and the answer of the host to Chrome, each over a pipe that no other program reads. The spec names these two ways out, and the answer of the process on its socket, and forbids every other.

- Until now the host saw ciphertexts alone. That ends with this unit, and `README.md` and `docs/decisions.md` say so.
- Rejected: to seal the login for the extension. A key for it would have to come from the extension over the same pipes.

### The page is what Chrome says of the tab

The background script takes the origin from the address of the sender that Chrome gives, and ignores what a message holds. `vault-key` takes an origin in the form of a browser and nothing else (chosen here), so that no path and no second spelling of one origin gets into a question, a held login or the record.

- An `http` origin that is not of the own computer is refused, because nothing is filled into such a page today.

### `vault-key` checks that the login fits, by the rule that fills

The same scheme and port, and the host of the page is that of the login or under it. An answer without a password, or with an empty one, is not given.

- Reason: the approving device checked already, and the Mac does not rest on it. A device of an earlier or a changed version could send another login.
- The rule then exists in TypeScript and in Rust. One table of addresses in a file is read by the tests of both (chosen here).
- The held login is found by the asked origin alone. One rule of fitting on the Mac is enough.

### The process that holds the keys holds the login

- Reason: that process holds what an approval gave already, for minutes, with a lock and a record. A storage of the extension would outlive the browser window that asked.
- It gets two requests: to take a login for an origin with its minutes and its asking device, and to give the one that it holds. A program that sends the first gets no login by it, and what it hands over is checked as an answer is.
- A held login counts as no open key (chosen here). A run asks for its keys as before, `vault-key state` says that they are closed, and `vault-key stand` uses nothing of it.
- For the end of that process a held login counts as a key that another device gave (chosen here): a run that asks at the Mac and `vault-key stand` leave it, and `vault-key hold` ends it. Reason: the spec `keys-for-commands` has settled each of these cases for such a key, and a second set of rules would have to be learned beside it.
- Three things end a held login before its minutes: `vault-key lock`, a `vault-key hold` that opens the keys, and the end of the connection through which it came.
- The process keeps with a held login the asking device that asked for it, and gives the login only while the Mac holds the connection of that asking device. It drops one of another at its next request. Reason: an asking looks at the connection by itself, but a program that speaks to the process does not, and a Mac that another person connected would fill the login of the one before.

### An asking closes no key that somebody uses

A process of an earlier `vault-key` does not know the two requests, so that a login would be approved and could not be held. An asking ends such a process before it asks a device, but only when the process holds no open key and serves no run. Otherwise the asking ends with `older-process`, and the box names `vault-key lock`.

- Reason: a press on a page would otherwise close open keys and cut a run, and nothing would say so. A run that ends an earlier process says it in the terminal of the person who started it.
- An earlier process says whether a key is open, and does not say whether it serves a run. It ends by itself once it holds no open key and serves no run, as its loop in `vault-key/src/agent.rs` was read. An asking therefore sends it no request to close: it looks whether a key is open, and when none is, waits up to 10 seconds for the process to end. One that goes on serves a run (chosen here).
- Cost: after an update of `vault-key` a person with open keys cannot ask for a login until the keys end or they run `vault-key lock`.

### A login is held for 15 minutes, and `loginMinutes` changes it

(chosen here) From 1 to 480, as `askedMinutes`. The range lies within the 1 to 1440 that the approving side takes.

- Reason for 15: a key never leaves `vault-key`, while the password of a login stands in a page after each fill. It takes the shorter of the two times that a Mac has. 15 minutes cover a sign-in of several pages and one that has to be done again.
- Reason for a setting of its own: a person who raises the time for an asked key would not expect to raise that of a password with it.
- The minutes that hold are those of the question, because the card named them.

### An asking belongs to its tab and its origin

(chosen here)

- A page of the same origin that is loaded again, or another one with a sign-in form, goes on with the asking and is filled. Reason: a site often loads its sign-in page again by itself, and the person would otherwise approve for nothing.
- A tab that is closed, that shows another origin, or that has loaded a page of the origin without a sign-in form ends it, and the approval is withdrawn. Reason: a card for a page that nobody looks at, or on which no box with `취소` stands, would wait for up to 10 minutes and keep the runs of the Mac waiting.
- Chrome can show a page again as it stood when the person goes back. Such a page shows a box only for an asking that still goes on. Reason: a box that says that it waits would be untrue after the asking ended. A box with the reason of an end goes away with its page too.
- At the fill the injected code compares the whole origin, and not the name of the host alone as today. A tab may leave between the answer and the fill. The login then stays held for its minutes, and a press on a page of that origin fills it.
- A tab has one asking. Two tabs of one origin need one approval, because an asking looks for a held login again after it got its turn.
- An asking ends when the vault of the extension on that Mac opens. The person has the login then, and an approval that comes later would write over what they filled.
- The extension does not reload itself for an update while an asking goes on, as it does not during a change of a password or under the question of a passkey.

### `취소` ends an asking

(chosen here) Reason: an asking keeps the runs of the Mac waiting, and a person who pressed by mistake would hold them for 10 minutes.

### The box says what happens, and the popup opens where a run would ask at the Mac

- Where the server cannot be reached, and where the Mac turns out to be no longer connected, a run asks for a presence. The asking of a login ends there, and the popup opens as at a press of today. The box says why.
- Every other end has a sentence of its own and opens nothing. After a refusal a popup that asks for the master password would ask for the same thing in another way.
- When an asking ends while the focus is on `취소`, the focus is on the `닫기` that takes its place. Reason: the focus would otherwise fall to the body of the page with the button that went away, and a person at the keyboard would have to look for the box.

### Each asking leaves one line in the record file

(chosen here) `act` is `login`, `page` the origin, `by` `device` or `held`, and `refused` the word of the end. Where a run ends for the same reason, the word is that of a run. `server-not-reached`, `not-connected`, `minutes-out-of-range`, `older-process` and `failed` are new.

- Reason for `held`: a fill from a held login asks nobody, and the record is the only place where the person can see how often it happened.
- The process writes the line of a held login that it gives, whichever program asked, as it does for a key. Reason: a program can ask the process without `vault-key login ask`, and the login would leave it without a trace.
- A login whose line cannot be written is not given, as a run that cannot be recorded is not let through.
- The line of an asking is written before the login is held. When the process then cannot be reached, the record says `device` although nothing was filled. It is true that a device gave it.

### What becomes of the sentences that spoke of runs alone

| Spec | The sentence | Now |
| --- | --- | --- |
| `host-of-the-extension` | The host answers each request "in the order of the requests" | All but the answer to `login-ask` |
| `runs-that-ask-another-device` | The two messages of a run that waits for `이 Mac의 다른 실행` | `이 Mac의 다른 요청`, because it may wait for a login |
| `runs-that-ask-another-device` | No answer of the process holds "an answer" of a device | One does: the user name and the password of a login that was asked for |
| `keys-for-commands` | The process "answers six requests alone" | Eight |
| `keys-for-commands` | "Nothing that `vault-key` prints or answers holds a secret" | The sentences on keys stay, and point to the new spec for a login |

The message `이 Mac의 다른 실행과 차례를 나누지 못했습니다` of `vault-key/src/asking.rs`, which no spec holds, changes in the same way.

### The words

- `계정` is the word of the popup and of the card for a login that is kept. `로그인` stays the word for signing in, as in `로그인 화면`.
- `승인`, `거절`, `취소` and `닫기` are words of the extension.
- The sentences of `vault-key run` in the terminal keep their voice in `합니다`. What the box shows is in the voice of the extension.
- The time and the place stand in the sentence of the box that waits, because a person at that Mac has to go to another device: `승인을 기다리고 있어요. 금고가 열린 기기의 Chrome 확장에서 10분 안에 승인해 주세요`.
- Each sentence of an end says what happened and then what to do. `승인이 거절됐어요` and `답한 기기의 금고에 이 사이트의 계정이 없어요` have no second part, because what follows is the decision of the person.
- The sentence of `older-process` names `vault-key lock` and does not say to wait, because open keys can stay open for hours.

## What the unit raises of the cost of an attack, and how each is checked

| Attack | What it needs after this unit | The check |
| --- | --- | --- |
| A program on the asking Mac, with the rights of the user, wants a login | An approval of the person for that site by its name. It gets one login for its minutes and no other entry | "A login of another site", "Another origin", "Logins that the process does not take" |
| A page that imitates a site asks through the icon | A login in the vault of the approving device whose address fits the imitating origin. The question holds the origin that Chrome gave, so that the device finds none | "A message that names another origin", and the row `device-cannot-give` of "Each reason". That a page of another host gets `no-login` is a test of `answer-a-login-in-the-extension` |
| A page presses the icon by itself | A press of a person on an icon that nothing covers | "A press that a script made" |
| The tab goes to another site before the login comes | A page of the asked origin at the moment of the fill | "A page that changed at the fill", "A tab that left" |
| A held login is asked for after the connection through which it came ended, by a program or by another person who connected the Mac | The file of that connection, put back before the process got a request | "A Mac that was connected again", "A program that asks the process itself after the end" |
| The same program asks again and again | The limits of the asking device, which the runs share | The tests of the server that exist, and the row of the answer 429 of "Each reason" |
| The server, or one who holds it, gives a login of its own | The key of the account, as for a run | "An answer that the server took from elsewhere" |
| A program reads the login on its way | The memory of the extension, the host or `vault-key`, or the page after the fill | "The output, the files and the arguments", "What is left after a fill" |

## What is accepted

- A program with the rights of the user on the asking Mac can start `vault-key` as the host does and ask for any site. The person reads the site on the card, and can be led to approve what they did not mean.
- For the minutes of a held login such a program gets that login without a question, from `vault-key` or from the process. The record file holds a line for it.
- A page that draws its sign-in form after it loaded counts as one without a form. An asking that went on to such a page is withdrawn, and the person presses the icon once more when the form is there.
- A login whose address is a domain fits each host under it, as it does for a fill today.
- An end of the connection on another device reaches the Mac at its next request to the server. Until then a held login is given for the rest of its minutes.
- An approval that a killed `vault-key` left waits until its end, or until the next run or asking of the Mac withdraws it, as one of a run does.
- Where the home folder is so long that the path of the socket has 104 bytes or more, an asking ends with `failed` after the approval, as a run ends today.
- A filled password can be read by the page, as after each fill.
- An agent that presses the icon learns nothing of the login from `vault-key`, but can read it from the page that was filled, as the person can.

## What was not tried on a real Mac

- That the port keeps the service worker of the extension for 10 minutes. It was seen for 200 seconds. "A person who answers late" waits 9.
- How soon Chrome ends the host after a port was disconnected, and that `vault-key` goes on to its `DELETE` then.
- That `chrome.action.openPopup` opens the popup up to a minute after the press, and in a window that is not in front.
- That an extension in the Chrome that a person uses has `vault-key` use the keys of the Secure Enclave without a prompt. It was seen with a host that Chrome for Testing started.
- The whole way with two computers and a deployed server.

## The questions of the design levels

| Level | Question | Where it is answered |
| --- | --- | --- |
| Code | Are external values kept apart from internal assumptions? | The page is checked where `vault-key` reads it, the answer where it is opened, and a login once more where the process takes it: "Lines that hold no origin", "Answers of another form", "Logins that the process does not take" |
| Code | Are responsibilities with different reasons to change mixed? | How a Mac asks the server stays one module for runs and logins. What a question holds and which answer is taken is apart for each |
| Code | Does each function's success also hold on the combined path? | "`승인`" and "A form of two pages" run from the icon to the filled form |
| Architecture | Who owns each piece of data and each rule? | The process owns the held login, `vault-key` the words of an end, Chrome the origin, the question the minutes. The rule of fitting stands in two languages and is held together by one table of addresses |
| Architecture | Do dependencies point in the intended direction? | The extension knows the host, the host `vault-key`, and `vault-key` the server. None knows the one that called it |
| Architecture | What is compatible and what changed? | "Programs from before this requirement", "A `vault-key` from before this spec", "A process that nothing uses", "A process that is in use". The lines of the record file from before stay as they are |
| Architecture | How far does a partial failure reach? | "An asking does not outlive the host that asked", "An asking that nobody waits for is withdrawn", "A host that ended", "A record file that can no longer be written" |
| Architecture | Is something put right in silence? | A clock that is off, a lost first request and an approval that was left, as for a run. A held login fills without a question, and the record file has a line for it |
| Screen | Do the current state and the available actions match? | An asking that waits has `취소`, one that ended `닫기`, and the icon says before the press which of its two acts it does |
| Screen | Does a change of state move only what the user asked to move? | The box lies over the page and moves nothing of it. Its text may take one line or two, and its button stands below the text |
| Screen | Do screen transitions hand over input correctly? | "The box is worked with the keyboard", "A second press" |
| Screen | Does the information shown help the action? | The box names where to approve and within what time, and after an end what to do next |
| Web | Is a change told to a person who does not see it? | "A screen reader" |
| Web | Can mouse and keyboard complete the task, and are the targets large enough? | "The keyboard", "A pointer". The button is at least 24 CSS pixels high, and its text has a contrast of 4.5:1 on a page of any color, since the box has a ground of its own |
| Layout | What is read as one group? | The text and its one button, in the form of the menu of the icon. The box is no wider than the page at 320 CSS pixels. A person checks this by looking |
| Content | Are the words those of the person? | The section on the words |

## Risks / Trade-offs

- [A run that an agent started waits for its approval, and the person presses the icon] → The box says that another request waits and that this one follows. It has `취소`.
- [An asking of a login keeps a run waiting, whose agent does not know why] → The line of the run says that another request waits.
- [A refusal of a login keeps the runs of the Mac from asking for 10 minutes] → The run says so in its message, as after the refusal of a run. The limit is that of the asking device, and the server does not know what was asked.
- [A press fills with a login that was picked for another account] → For the minutes of the held login the icon fills the same one. `vault-key lock` ends them.
- [The password changed on the other device within the minutes] → The Mac fills the earlier one until the held login ends.
- [The two units differ in a byte of the question or of the answer] → One fixture of a question and one of each answer belong to both units. This unit is built second and brings them in, and a difference fails its tests.
- [A person updates the vault and not `vault-key`] → The box says that `vault-key` is of an earlier version, and the popup opens.

## How it is tested

- `vault-key login ask` runs as a process of its own against the server of the tests that the runs have, with the clock and the program of the presence replaced as there. The answers come from the fixtures and from a stand-in of the approving device.
- The process that holds the keys is started from this unit and as one that answers six requests, with the stand-in of an earlier process that the tests have.
- The host is started with a `vault-key` of the tests that waits, answers, and is killed.
- The icon and the box run in the built extension in a browser, with a page of the tests on two origins, against the installed host and the server of the tests.
- The table of addresses is read by a test of `site.ts` and by one of `vault-key`.
- Once by hand at the end, on a connected Mac with another device: `승인`, `거절`, a site without a login, an approval after 9 minutes, `취소`, and a press while the screen is locked by a program that drives the browser.

## Scenario review

Searched: 47 requirements with 113 scenarios. The run returned 142 clauses, 25 of them not shown or shown in part, and 9 behaviors.

Ended: 2026-12-25T12:56:35Z

Cut:

- Split: "A press of the icon asks for the login of its page", "The box says what an asking waits for", "`취소` withdraws an asking" and "The box says why an asking ended", from one requirement on the press, because the four break apart from each other.
- Split: "The popup opens where a run would ask at the Mac" from "The box says why an asking ended", because the popup depends on the reason of the end, and the text on the answer.
- Split: "An asking goes on over the pages of its origin", "An asking ends with the page that it is for" and "A login fills a page of the asked origin alone", from one requirement on the tab, because a page that is loaded again, one that left, and one that left at the moment of the fill are treated in three ways.
- Split: "`vault-key login ask` takes an origin alone" from "`vault-key login ask` asks for the login of one page", because what is refused and what is written are two behaviors.
- Split: "An asking whose asking device ended takes the connection away" and "A Mac whose screen is locked asks no device for a login" from the table of the ends, because the state of the connection and the requests are behaviors beside the words.
- Split: "A held login opens no key" and "A held login does not stand in the way of the keys" from "The process holds a given login for its minutes", because what is given, and which process ends, are two behaviors.
- Split: "A held login serves the origin that was asked alone" from the same, because the origin and the minutes break apart from each other.
- Split: "A login that cannot be recorded is not given" from "Each asking of a login leaves a line in the record file": the one says what follows when there is no line.
- One scenario for what a clause treats alike: "Lines that hold no origin" for ten inputs, "A tab that left" for three ways to leave, "Each reason" for the rows of the table.
- Written: "Another fault", because the last row of the table also writes to the standard error.
- One requirement that names the parts, without a copy of the scenarios of a run: "An asking of a login speaks to the server as a run does". The main spec holds them, and the ends that differ for a login have scenarios here.
- Kept with two requests: "A press beside a run", because the asking changes with the run that holds the lock, and the name says so.
- One for the fill and one for the line: "A login without a user name" and "The line of a login without a user name", each under the requirement whose behavior it shows.
- Moved: an empty `password`, from the fill into "Answers of another form", because an answer with one is not taken.
- Written under modified requirements: "Requests beside an asking" of `host-of-the-extension`; "The asking of a login before it" and "The answer with a login" of `runs-that-ask-another-device`; two scenarios of the requests on a login and "What the line of a login leaves out" of `keys-for-commands`. Each shows a clause that had none.
- Reworded: the messages of "The runs of a Mac ask one after another" and "A run waits for the other runs of its Mac for 10 minutes at the most", because a run can now wait for a login.
- Reworded: "The process that holds the keys answers eight requests alone", which was one of six, with its scenario "A request that the process does not know", because there are two requests more.
- Reworded: "Nothing that `vault-key` prints or answers holds a secret" got one sentence that points to the new spec and no scenario, because the behavior is a requirement of that spec.
- Each other scenario that the main specs hold under the modified requirements stays under its name.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| The label of the icon that offers a login | – | "A connected Mac" names it |
| The label of the icon that opens the popup | – | "A computer without connected commands" names it |
| A port of its own for each asking | – | "A port for each asking" |
| Another page of the origin that is opened | – | "Another page of the origin" |
| The box stays until a press | – | "A reason that nobody has read yet" |
| The popup at `not-connected`, `unknown-type` and `bad-request` | – | "The other ends that open it" |
| No popup at every other end | – | "Every other end", which was "A person who refuses" |
| `닫기` when the page has nothing to fill | – | "A form that went away" names it |
| The extension holds a login no longer than until the code that fills ended | – | "What is left after a fill" names what the background script still holds |
| The host sends `login-waits-for-its-turn` | – | "An asking that waits for its turn" |
| The host answers with the `error` and the `message` of the last line | – | "An asking that is refused" |
| `vault-key` writes the event of an asking that waits for its turn | – | "The lines of an asking that waits for its turn" |
| `http` with `127.0.0.1` and with `[::1]` | – | "A page of the own computer" names them |
| A word after `ask`: no output, no request and no line | – | "A page as an argument" names them |
| `loginMinutes` as it stands when the approval is added | – | "Minutes that change while an asking waits for its turn" |
| How long the state is asked for | – | "An approval that waits for as long as it is asked for" |
| A held login is looked for before the wait for the lock | – | "A held login beside a run that waits" |
| The fields of a login and their kinds | – | "Answers of another form" names them |
| An asking that is cut while it waits for the answer to its `POST` | – | "An asking whose approval is not known yet" |
| `vault-key stand` uses nothing of a held login | – | "A run and the state beside a held login" names it |
| No user name and no password in the other answers of the process and in the lines before the last | – | "The output, the files and the arguments" names them |
| No user name and no password in the events and the other answers of the host | – | "The output, the files and the arguments" names them |
| No answer of `vault-key` holds the recovery key | – | "The answers on a Mac that a recovery key enrolled" of `keys-for-commands` |
| The focus falls to the body of the page when an asking ends | "When `닫기` takes the place of `취소` while the focus is on `취소`, the focus SHALL be on `닫기`" | "An asking that ends while the focus is on `취소`" |
| An asking goes on behind a page without a sign-in form, without a box | "or has loaded a page of the asked origin that holds no sign-in form, the extension SHALL disconnect the port of the asking". The sentences on where the box stands and on when an asking goes on were rewritten to agree | "A page of the origin without a sign-in form" |
| A page that is shown again says that an ended asking waits | "A page that the tab shows again as it stood SHALL show a box only for an asking that still goes on". The box with a reason now stands until "the tab leaves the page" too | "A page that is shown again" |
| A `vault-key` from before this unit is answered with `failed` | "It SHALL answer `bad-request` … when `vault-key` ends with the status 2 and wrote no line to its standard output" | "A `vault-key` from before this spec" |
| A held login is filled after the Mac was connected again | "SHALL give the login, whichever program asks for it, only while the connection that the Mac holds is that of this asking device" | "A Mac that was connected again" |
| The process gives a held login to a program after the connection ended | The same, and "At the next request that it gets, the process SHALL drop a held login whose asking device the Mac no longer holds" | "A program that asks the process itself after the end" |
| A press closes open keys and cuts a run without a word | "SHALL end that process only when it holds no open key and serves no run", with new words for `older-process`. The requirement was "An asking ends a process that takes no login" | "A process that is in use", and "A process that nothing uses", which was "A process that ends, and one that goes on" |
| A login that the process gives to another program leaves no line | "The process SHALL write the line of each held login that it gives, whichever program asked for it", and a sentence of `keys-for-commands` on the requests of the process | "A program that asks the process itself", and "The requests to take and to give a login" of `keys-for-commands` |

Asked:

No team member was asked: each of the nine behaviors is a detail that the design rules.

- The focus at the end of an asking: "The box says what happens, and the popup opens where a run would ask at the Mac".
- A page of the origin without a sign-in form, and a page that is shown again: "An asking belongs to its tab and its origin", and what is left of the first in "What is accepted".
- A `vault-key` from before this unit: "The host carries the asking beside its other requests".
- A held login after its connection ended, for an asking on a Mac that was connected again and for a program that asks the process: "The process that holds the keys holds the login".
- A `vault-key hold` that ends a held login within its minutes: the same decision. The scenario "`vault-key hold`" stays, and the proposal and the requirement "The process holds a given login for its minutes" now name what ends a login before its minutes.
- A press that closes the keys of an earlier process: "An asking closes no key that somebody uses".
- A login that another program takes: "Each asking leaves one line in the record file".

Dropped:

- `minutes` is 15 without `loginMinutes`: "The plaintext of a question".
- An asking holds the lock until its approval waits no longer and its login is held: "Two tabs of one site".

Not searched: the sentences and the scenarios that the rows of Added name, the sentence of "The process holds a given login for its minutes" on what ends a login before its minutes, and the sentences of the proposal that changed with them.
