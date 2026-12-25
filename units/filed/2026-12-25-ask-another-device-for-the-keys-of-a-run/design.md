# Design

## Context

Read on 2026-12-25, with `develop` at 47ac52f. Nothing was run. A decision with the mark (chosen here) is one that the agreed requests and bytes between the server and the vault left open, and that was made to fit the specs.

- `vault-key run` is a client of a process that holds the keys, over a socket in the folder of the vault. It starts that process when there is none. The process knows five requests, answers another one with a word of its own, and asks for the presence itself (`vault-key/src/protocol.rs`, `client.rs`, `agent.rs`).
- A presence or a code gives the process the key of the file of the vault. It reads each key from the file once and holds all of them until the window ends. An asked key gets an approval of its own.
- While the keys are closed, the file of the vault is ciphertext. `vault-key` then knows neither which names it holds nor the level of a key.
- `vault-key` reaches the services through its own TLS, with the roots that are built into it, and reads no proxy and no certificate from its environment.

This unit is the last of three. The connection of a Mac, its keys and the key of the questions are those of `connect-the-commands-of-a-mac`, and the card, the press and the bytes of an answer those of `answer-an-approval-in-the-extension`.

The unit touches the architecture, in who owns a key that is open, how runs of one Mac share the right to ask and how two programs of different versions meet, and the words in the terminal.

## Goals / Non-Goals

**Goals:**

- An agent that needs a key gets it after one press of a person, wherever the person has a connected device whose vault is open.
- A press opens the keys that were asked for, on the Mac that asked, for the minutes that the person read.
- A person who sits at a Mac without a network still opens its keys there.
- A Mac whose commands are not connected behaves as today.

**Non-Goals:**

- To protect against a program with the rights of the user on the asking Mac beyond what the section on the cost of an attack says.
- To reach a person who looks at no device.
- The side of the server, and a locked vault of Chrome that asks.

## Decisions

### An approval holds for the minutes of its keys, and not for one run

A key is open for `keyMinutes`, or `askedMinutes` for an asked key, as after a presence at the Mac, and each for itself.

- Reason: an agent starts many commands. A question for each would teach the person to press `승인` without reading.
- The minutes are those of the question, also when the settings file changed since (chosen here): they are what the person read when they pressed.
- Which of the two holds for a key follows the level in the answer, because the asking Mac may not know the level.
- They are counted on the clock of the day, as the window of today is (chosen here). A Mac that slept through them would otherwise wake with a key that is open for longer than the person read.
- A key stays what the device gave until its minutes end, also when it is changed or taken out on that device (chosen here), as a key of a presence stays what the vault held then. Who wants it gone from the Mac runs `vault-key lock` there.
- An answer of a service that is on its way when the minutes end is given to its end (chosen here), as after an approval at the Mac today. The request was sent on while the key was open, and a cut answer protects nothing.
- `vault-key lock` ends no approval that waits (chosen here). It closes what is open, and `승인` after it is a new press of the person.
- Cost: whoever runs on that Mac as the user uses the key until its minutes end. The same holds after a presence today, for every key at once.

### A run whose approval was added shows no prompt at the Mac

- Reason: two prompts for one run need one of them cancelled when the other is answered, which was not tried. A person who sits at the Mac answers in the extension there.
- `vault-key stand` goes on asking for a presence (chosen here). It asks again each time that the keys close, for as long as it stands. On another device that would be a question that comes back by itself all day. The keys that a device gave do not serve it, so that an approval for a command does not feed an address that every program of the user reaches.
- Other programs that speak to the process get a presence as today (chosen here). The process leaves the presence out only when `vault-key run` tells it so.

### A run that cannot ask goes on at the Mac, and one that asked does not

A question that got no answer twice, or a 401, sends the run to the presence, after a line that says which of the two happened. After a 401 the connection is taken away first.

- Reason: the run knows of no approval that a person could answer. A person at a Mac without a network has their finger there, and an agent far from anybody waits for a prompt that nobody answers, as today.
- After a first `POST` without an answer the run sends one more, with a new question (chosen here). The server may have added the approval and only its answer was lost. The second is then answered 409 with the id of that approval, which the run withdraws, as it does with one that a dead run left. Without the second try the person would see an approval on a device and a prompt at the Mac for one run.
- Any answer to a `POST` that the requests of the server do not give, an answer 500 or above and a redirect among them, counts as a server that was not reached (chosen here). A second answer 409 does too, and so does no answer to the `DELETE` that withdraws an approval.
- Each request waits 10 seconds for its answer, so that no request holds a run and its lock without an end (chosen here; no measurement). The `DELETE` after an answer that was read and the one after a signal wait 5 seconds: nothing that the run does next needs their answer, and the command or the person waits for the run.
- A limit, 429, ends the run. The server was reached and said no: a prompt right after a refusal would ask the same person for the same thing on another screen.
- A server that is away while the run waits changes nothing until the 10 minutes ended, because the approval may be on a screen already.
- The run ends its wait by a state that the server gives. When its own 10 minutes are over it asks once more before it takes the approval as ended (chosen here), because a Mac that slept, or whose network was away, may not have read an answer that is there.
- A 401 while the run waits ends it (chosen here): the person ended the connection of this Mac while its question was open, most likely from the card, and a prompt for the same key would answer that with a new question.

### Every key that a presence would be needed for is asked for, also one that the Mac does not know

A question names each key of the run that is not open: all of them while the keys are closed, an asked key without an approval, an asked key whose minutes after a code ended, and a name that is not among the open keys (chosen here for the last two).

- Reason: one rule covers them, and the run cannot tell a name that is missing everywhere from one that was added elsewhere. The approving device can.
- A mistyped name comes back in an answer `{ notGiven: [ … ] }`, with the reason `no-key`, and a name that the approving vault holds more than once with `two-keys`. The run ends without a refusal and names each key under its reason, because what to do differs: to correct the name, or to clear the vault. The next run may ask at once.
- What the Mac can refuse by itself is refused first: minutes outside their range, a name given twice, two open keys of one name, open keys of the run that differ in their address or their scheme, and a record file that cannot be written. Nobody is asked to press for a run that will not start.
- After an answer the run looks at each of its keys again, and asks for those that are not open as at its start (chosen here). A key that was open when the run asked may have closed while it waited, and a command that starts then would get 403 for each request.

### Runs of one Mac ask one after another, by a lock on the connection

A run holds the lock from before its request until its approval waits no longer. It keeps it until the keys of the answer were handed over (chosen here), because a run that gets the lock before that would find the key closed and ask for it again.

- Reason: an agent starts commands side by side, and the server takes one waiting approval of a Mac. With one key they need one press.
- A run that got the lock reads the connection and the open keys again. The keys may have been opened, and the connection may have been taken away or replaced meanwhile. The lock therefore stands on a file that neither act replaces.
- The system frees the lock when a run dies, so that no lock is left behind.
- A run that holds the lock and gets 409 with an id knows that no run waits for that approval: the run was killed, or its answer to the request was lost. It withdraws it and asks once more, with a question of its own, because the server takes the same bytes of a question once.
- A run that waits for the lock says so once, and waits for 10 minutes at the most. After them it ends with 1. It asked no device, so that nothing is withdrawn and no refusal is counted. With the 10 minutes of its own approval, a run that nobody answers ends after about 20 minutes, however many runs were before it.
- Rejected: one question that gathers the keys of several runs. The first question is sealed and may be on a screen already when the second run starts.

### A run takes an answer that fits its question, or none of it

- An answer with other keys than the question, or one that names a key as not given which the question does not name, is refused as a whole. A device that sends less or more is either wrong or not the one that was asked.
- The run sends `DELETE` once it read the answer, also when it did not open, so that no value of a key stays on the server for longer than needed. What becomes of that request changes nothing for the command: the server gives no answer after its 10 minutes in any case.

### Keys of a device stand beside those of the vault, and behind them

The process gets a sixth request, with which `vault-key run` hands it the keys of an answer. They are held each with its own end. A key that is open from the file of the vault goes first (chosen here).

- Reason: a program that hands the process a key of its own under a name of the vault does not change what a run with that name uses while the vault is open.
- While the vault is closed such a program can do so: a run would then send its requests with a key of that program. The same program can already put another `vault-key` in front of the real one.
- The sixth request may be longer than the others, whose limit is 64 KiB, so that an answer of the greatest length fits.
- A process from before this unit takes no keys. A run on a connected Mac ends it and says so, as a run does with an older process today. On another Mac it goes on, because nothing that such a run needs is missing. `vault-key state` tells it before, on a connected Mac alone. A process that has not ended after 10 seconds ends the run with 1, as an older one does today, so that no run waits without an end.
- The process takes a key only when it fits as a key of the vault file does and its minutes are within the ranges of the settings file (chosen here). `vault-key run` checks an answer too, but every program of the user can speak to the process, and none of them is to put a key there that no vault could hold.

### Keys of a device do not make the keys open

(chosen here) The keys are open when a presence or a code opened them. A process that holds keys of a device alone is, for whatever opens the keys, as a process that was just started, and keeps what it holds.

- Reason: a run that asks at the Mac needs the prompt there. A process that took one given key for open keys would refuse each other name without asking.
- The same holds for a process that `vault-key hold` started and whose window ended: it goes on for the given key, and asks for a presence from then on.
- `vault-key stand`, which closes a process that holds the keys closed before it asks again, does not close one that holds a given key. The process opens the keys in place, as it does for a run.
- `vault-key hold` ends a process that holds keys of a device alone and takes its place. One approved key would otherwise keep a person from opening the keys with a code. The given keys close with it, and the next run asks for them again. `vault-key-code` closes the keys before it starts `vault-key hold` today, so that a code there meets nothing new.

### `vault-key run` writes the line of a run that got no key from a device

(chosen here) Seven new words say why: `device-refused`, `device-did-not-answer`, `device-cannot-give`, `answer-not-opened`, `device-not-asked`, `connection-ended` and `withdrawn`.

- `device-cannot-give` stands for both reasons of an answer without keys, because a line has one word and one answer can hold both.
- `device-not-asked` covers a run that waited for the lock for 10 minutes too: like the others under that word, it ended before a person saw its question.
- Reason: the process never learns of such an end. A refusal and a run of refused questions are the sign that something asks which should not, and the record is where a person looks.
- A run that went on at the Mac gets the line of the process, with the words of today.
- Two programs write the record file from now on, and taking out the oldest lines writes it anew. Each holds a lock of the file for its write, so that neither loses a line of the other. `vault-key/src/record.rs` takes such a lock today, on the folder of the file.
- A line that cannot be written is told in one more line, and changes neither the message nor the status of the run (chosen here), as with the line of an end today. The run ended for another reason, which the person needs first.
- Rejected: to start the process for the line alone.

### The words

- The terminal goes on in the style of `vault-key`, which ends its sentences in 합니다. Each message says what happened and what to do.

## What the unit raises of the cost of an attack, and how each is checked

Before this unit, an agent uses keys on a Mac without a person at it only after a person opened all of them there, by a presence or by a code. A code keeps the key of the file of the vault in a file that root reads, and travels through a chat.

| Attack | What it needs after this unit, on a connected Mac | The check |
| --- | --- | --- |
| A program with the rights of the user on the asking Mac wants a key | An approval of the person for that key by its name. It then has the named keys for their minutes and no other | "An approval opens no other key", "A run takes no answer but one to its question" |
| The same program asks again and again until the person presses `승인` | The server takes one waiting approval, 30 in an hour, and none for 10 minutes after a refusal | "A run that may not ask yet ends". The limits themselves are tests of the server |
| The server, or one who holds it, wants to read a question or have a wrong key used | The key of the account. Without it, it can hold back and delay | "A question is sealed for the devices of the account", "A run takes no answer but one to its question" |
| The server is made to look away, so that the run asks at the Mac | The finger of the person at that Mac, as today | "A run that cannot ask its server asks at the Mac" |
| A code that somebody else sees in the chat | Nothing to see: no code is typed | A reading of the flow. A Mac that is also enrolled for codes keeps that way until its person takes the enrollment away |

## What is accepted

- A program with the rights of the user on the asking Mac can use the keys of the connection to ask, can ask for a key that the person has no reason to refuse, and can point the connection at a server of its own. A run would then use a key that this server chose, and no key of the person reaches it.
- Such a program can also use each key that is open, for as long as it is, as today, and can hold the lock, so that no run asks and each ends after 10 minutes.
- Every program of the user can speak to the process, as today, and so can hand it a key of its own that fits.
- An approval can wait on the devices while no run waits for it: the answers to both questions of a run were lost, or the run was cut between its `POST` and the answer. It waits until its end, or until the next run of the Mac withdraws it. The keys that a person gives to it are read by nobody, and the server gives them to nobody after the 10 minutes.
- An answer that the Mac did not read before the 10 minutes ended, because it slept or had no network, is lost. The run says that it got no approval within 10 minutes, and the person presses once more for the next run.
- `vault-key` trusts its built-in roots alone. Chrome reaches a server whose certificate comes from a root that only the Mac trusts, and `vault-key` does not: the page connects the commands, and each run says that it could not reach the server and asks for Touch ID. Reading the roots of the Mac would let a program that adds one read the services too.

## The questions of the design levels

| Level | Question | Where it is answered |
| --- | --- | --- |
| Architecture | Who owns a key that is open? | The process that holds the keys. The run opens the answer, hands the keys over and keeps none |
| Architecture | Which side wins when two places hold one key? | "A key of the vault that is open goes before one of an approval" |
| Architecture | What happens when two do it at once? | "The runs of a Mac ask one after another", "A run withdraws an approval that a run before it left", and the scenario "Two programs that write at one time" of `keys-for-commands` |
| Architecture | What of the earlier versions fits? | "A run on a connected Mac ends a process that takes no key of an approval", and the scenario "A process that takes no key of another device" of `keys-for-commands` |
| Architecture | How far does a partial failure reach? | "A run that cannot ask its server asks at the Mac", "A run withdraws an approval that a run before it left", "A request of an asking device waits 10 seconds for its answer", "A run waits until its approval waits no longer", "A run removes its approval once it read the answer", "A run that is cut while it waits withdraws its approval" |
| Architecture | Is something put right in silence? | A clock that is off, as for a device today, and an approval that no run waits for: one that a killed run left, and one whose answer the network lost. An ended connection is told |
| Content | Are the words those of the person? | The section on the words, and the texts in the spec |

## Risks / Trade-offs

- [Runs of different keys queue, and the person answers late] → A run may end after 10 minutes without its question having reached the person. Its message says that another run waits, and it can be started again. A run that names several keys asks for them in one question.
- [A refusal of one question keeps every run of that Mac from asking for 10 minutes, one for another key among them] → The run says so in its message. A person who refused by mistake waits, or gives a code.
- [An asked key is open for 15 minutes, so that one in steady use is asked for four times an hour] → 30 approvals an hour carry six such keys and some more. The person can raise `askedMinutes`, up to 480.
- [An agent far from its person meets a server that is away] → The run stands at a prompt that nobody answers, as a run on a Mac that is not connected does today. Its line in the terminal says why.
- [The `DELETE` after an answer is lost] → The sealed answer stays on the server until the next request for approvals of that person after the 10 minutes. It opens on that Mac alone.

## How it is tested

- A question of `vault-key` is opened by the extension, and an answer of the extension by `vault-key`, from one fixture that both languages read, as the file of the vault is today.
- The runs go against a server of the tests that answers the requests and holds the limits as `docs/requests-of-the-server.md` gives them, with the clock and the program of the presence replaced as in the tests of today.
- Runs side by side are started as processes of their own, and one of them is ended by SIGKILL while it holds the lock.
- Once by hand at the end, against the server of the unit that builds the requests: an agent starts a run on a connected Mac, and the person approves on another computer, refuses, answers that a key cannot be given, and lets one end. One run is started while the network of the Mac is off.

## Scenario review

Searched: 46 requirements with 108 scenarios. The run returned 211 clauses, 57 of them not shown or shown in part, and 17 behaviors.

Cut:

- "A run waits behind another run of its Mac that waits" was taken out. "The runs of a Mac ask one after another" and "A run withdraws an approval that a run before it left" are in its place, because the lock replaces the wait for the server, and an approval that a dead run left is a behavior of its own.
- "A connection that ended meanwhile" and "A signal while another run asks" were written, because a run that waits for the lock can meet both.
- "A refusal of the run before" was taken out, because it joined the lock with the limit after a refusal, which "A run right after a refusal" shows.
- "A run that cannot reach the server ends" was taken out. "A run that cannot ask its server asks at the Mac", with three scenarios, is in its place, because the first request that fails leads to the presence.
- "A run whose asking device ended asks at the Mac" was split, and "A run whose asking device ends while it waits ends" made of the other part, because the same answer has another treatment once an approval was added.
- "A run asks for no presence" was reworded, because it holds only once an approval was added.
- "A level that the Mac knows" was taken out, because a question holds no level.
- "A question names the program, the keys and their minutes" was reworded, because the minutes are new, and the level is gone.
- "A run whose keys the approving device does not hold ends and names them" was written with "A mistyped name", because an answer got a new form. It was then reworded as "A run whose keys the approving device cannot give ends and names them", with "Both reasons", because an answer names a reason for each key, and each reason has a sentence of its own.
- "Keys that were not asked for" was reworded, because a missing key that the question does not name and an empty list do not fit either, and again, because a reason that the bytes do not give is a further answer that does not fit.
- "A run removes its approval once it read the answer" was written with two scenarios, because the behavior is new.
- "A server that stays away" was written, because the clause on the 10 minutes that the run counts itself had no scenario.
- "Minutes that change while the run waits" was written, because the minutes of the question and those of the settings file can differ.
- "A run that got no key from a device leaves a line with the reason" was reworded, with two more words for two more reasons, and "A run that asked at the Mac after all" was written, because the process writes the line there. It was reworded again, with `device-cannot-give` in the place of `device-has-no-key`, and with `device-not-asked` for the end of the wait for the lock too.
- "A run waits for the other runs of its Mac for 10 minutes at the most" was written with "Three runs that nobody answers", because the behavior is new and stands apart from the order in which runs ask.
- `keys-for-commands`: the condition "on a Mac that is not connected" became "a run that asks at the Mac" in five requirements, because a run on a connected Mac can be one too. Each scenario of the main spec stays under its name.

Added, in `runs-that-ask-another-device`:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior, or that allows it | What shows or rejects it now |
| --- | --- | --- |
| "an asked key only while its approval holds" | – | An asked key whose approval holds |
| No presence for an approval that was refused, ended, or gave no key | – | Each end of an approval without a key |
| The message and the word of the record of a run that is refused before a question | – | Each fault of a run |
| A run whose open keys differ in their address asks a device first | "two of its keys that are open differ in their host, their path or their scheme" | Open keys that differ |
| `environment` is null for a key without one | – | A key without an environment |
| `askedAt` in ISO 8601 | – | The fields of a question |
| "more than 4096", at the bound | – | The longest question and one byte more |
| The lock ends when a run asks at the Mac | – | A run before it that asks at the Mac |
| "SHALL write once" of the line of a run that waits for the lock | – | Three runs of one key |
| No command and no presence after 10 minutes of waiting for the lock | – | Three runs that nobody answers |
| A `DELETE` after a 409 gets no answer, and the run waits without an end | "Without an answer to that `DELETE` the run SHALL ask at the Mac", and "A request of a run SHALL count as one without an answer when none came within 10 seconds" | A server that goes away at the withdrawal; A request for the state that is not answered |
| "no answer within 10 seconds", with a server that takes the request | – | A server that takes the requests and does not answer; A server that answers late |
| The server added the approval, its answer was lost, and the run asks at the Mac | "When the first `POST /api/approvals` of a run gets no answer, the run SHALL send one more, with a new question"; and what is left is allowed: "An approval that the server added for such a run waits until its end, or until the next run of the Mac withdraws it" | A first request or its answer that was lost; An approval that no run knows of |
| No command after 429 | – | A run right after a refusal |
| 401 to the request that was sent once more with the time of the server | – | An ended asking device on a Mac whose clock is off |
| No command after the end of the asking device | – | An end from the card of the approval |
| The line names the keys of the question alone | – | A run of which one key is open |
| "every 2 seconds" | – | How often a run asks |
| 429 and an answer that does not fit count as one that still waits | – | A server that is away for a while |
| A Mac that slept takes an approval that was given as ended | "the run SHALL send one more `GET /api/approvals/<id>`, and take the approval as ended when that one says or counts as one that it still waits" | A Mac that sleeps while a run waits; An answer that the last request brings; A server that stays away |
| The process goes on while a run waits for the lock | – | Commands beside a run that waits |
| A key of the run closes while it waits, and the command starts without it | "It SHALL then look at each of its keys again, and ask for those that cannot be used without a person as at its start" | A key that closed while the run waited |
| No command after an answer that does not fit | – | An answer that the server took from elsewhere; Keys that were not asked for |
| An answer with one of two keys | – | A part of the keys |
| A key that is named twice as not given | – | Keys that were not asked for |
| No command after keys that were not given | – | A mistyped name |
| The words and the order of the two reasons, and `two-keys` alone | – | Both reasons; Two keys of one reason |
| Two keys of one reason, and a key with its environment | – | Two keys of one reason |
| "within 5 seconds" for the `DELETE` after an answer | – | A server that is away after the answer |
| An answer to that `DELETE` that refuses | – | A removal that the server refuses |
| No command after a refusal, after an end and after a signal | – | `거절`; Nobody answers; Each signal |
| SIGTERM and SIGHUP while a run waits for the lock | – | A signal while another run asks |
| A run that is cut before it knows its approval leaves it waiting | It is allowed: "an approval that the server added for it waits until its end or until the next run of the Mac withdraws it" | A signal before the approval is known |
| "to the address of the server of the connection and to no other" | – | The server of the connection |
| No redirect for `GET` and `DELETE` | – | Answers that redirect |
| Other variables that name a proxy or a certificate | – | Variables of the environment |
| `vault-person`, `vault-device` and the signature of `DELETE` | – | A request with a body and one without |
| `askedMinutes` of the question | – | Minutes of an asked key that change while the run waits |
| The minutes in which the Mac sleeps are not counted | "The minutes SHALL be counted on the clock of the day, so that those in which the Mac sleeps count" | A Mac that slept within the minutes |
| An opening by a presence after the approval | – | An opening after the approval |
| `승인` after `vault-key lock` opens the key | It is allowed: "the keys of one that is given after the lock are open from then on" | A lock while a run waits |
| "until the first of the minutes of its keys ends" | – | Two keys whose minutes end at different times |
| "as they stood when the run was given its address" | – | A new approval while the run goes on |
| The body that says that the keys are closed | – | A request after the minutes |
| An answer that is on its way when the minutes end is cut | "The answer to a request that was sent on before that SHALL be given to the command to its end" | An answer that goes on when the minutes end |
| A run waits without an end for a process from before the approvals | "When that process has not ended within 10 seconds after it was told to close, the run SHALL end with 1" | A process from before the approvals that ends late, and one that goes on |
| The form of the line of a run that got no key | – | The fields of the line |
| Its mode, and the number of lines kept | – | A full record file that others can read |
| A run says nothing of a line that it cannot write | "it SHALL write one more line to its standard error, which says that the run was not recorded and names the record file" | A record file that can no longer be written |

Added, in `keys-for-commands`:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior, or that allows it | What shows or rejects it now |
| --- | --- | --- |
| A process that holds a key of a device alone gives a run of another key no prompt | "A process that holds keys which another device gave, and none that a presence or a code opened, opens the keys for such a run as a process that was just started does"; and for a standing address: "A process that holds a key which another device gave is not closed for it" | A process that holds keys of another device alone; A process that holds a key of another device |
| Keys that a code opened stay what they were | – | Keys that change after a code |
| A key that changed on the device that gave it stays in use on the Mac | It is allowed: "A key that another device gave is what that device gave until its minutes end" | A key that changes on the device that gave it |
| The end of the asked keys in the answer on the state | – | The state of keys that a code opened |
| The end of a run on the connection of its address alone | – | An end that another connection tells |
| An answer that the end was not recorded | – | An end that cannot be recorded |
| A program hands the process a key that does not fit, or minutes outside their range | "It takes keys that another device gave only when each is of the form in which an entry of the vault is a key, and its minutes are a whole number within the range" | Keys that the process does not take |
| Keys of a device beside those that a presence or a code opened | – | Keys that a device gave beside those of the vault |
| Minutes of such a key that end on another day | – | A key of a device whose minutes end on another day |
| `vault-key state` does not say that the next run ends a process from before the approvals | "On a connected Mac it does the same when that process was started by a `vault-key` that takes no key of another device" | A process that takes no key of another device |
| No request with the value of another environment, on a connected Mac | – | Another environment on a connected Mac |
| The process asks for nothing when the run asks another device | – | A run that asks another device while the keys are open |
| `vault-key hold` ends with 1 because a process holds a key of a device alone | "`vault-key hold` ends it as `vault-key lock` does and goes on" | A process that holds keys of another device alone holds the socket; A process that holds keys of another device and does not end |
| `vault-key run` writes the line before it ends | – | A run that another device refused |
| Two programs write the record file at one time, and a line is lost | "Each program that writes to the record file holds a lock of it for its write" | Two programs that write at one time |
| An `id` that no other run has, and that is no part of the token | – | The identifiers of two runs |
| `device` for a key with the level `open`, and in a process that a code opened | – | A key that a device gave beside one that a code opened |

Asked:

- none: each behavior was a detail of the design, settled in Decisions

Dropped:

- "12 random bytes" of "A question is sealed for the devices of the account": "Two questions of one command" shows that the 12 bytes after the first differ between two questions.

Not searched: what the two tables add, among it the requirement "A request of an asking device waits 10 seconds for its answer", and the sentences and scenarios that were added to "`vault-key hold` opens the keys with the key of the vault from its standard input" and "A standing address goes on until it is ended, and asks for the keys again when they close", two requirements of the main spec that the delta did not modify when it was searched. Nor was the last clause of "A run on a Mac whose clock is off signs once more with the time of the server" with its scenario "A request that the Mac signed before it slept", which the building changed: as first written, the clock was moved by what the time of the server differs from the time of the request, and a Mac that slept between the signing and the sending of a request moved a right clock and lost its connection.

Ended: 2026-12-25T03:37:46Z
