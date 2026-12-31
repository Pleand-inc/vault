# Design

## Context

An update on macOS has two sides. The side of the user downloads and proves the files. The side of the administrator is the installed `vault` as root, which `osascript` starts with `update --apply <file> <latest.json>` after its window. It copies the two into a folder of root, proves the copies and replaces the installed files.

Read at `7894f6d`:

- The side of the user refuses to ask when the program, its folder or the folder above it can be changed by another user than root (`crates/vault-update/src/asking/of_macos.rs`).
- The side of the administrator compares the signed version with that of the program that runs, not with that of the file that is installed at that moment (`crates/vault-update/src/applying.rs`).
- `vault part install` runs as root at the end of each install, whichever way it came, and writes the rules of the codes with `visudo` before them (`crates/vault/src/otp/part_install.rs`, `part_code/rule.rs`).
- `/etc/sudoers` of macOS lets each user of the group `admin` run everything with their password, and reads `/etc/sudoers.d`.

## Goals / Non-Goals

Goals:

- An administrator updates with one command or one press, and no window comes.
- A program of the user gains nothing by the rule but the install of a signed version that is not older.
- Where the rule does not help, the update works as before.

Non-Goals:

- Windows. A service that runs all the time or a task of the system would take the place of its question.
- Updates that start by themselves.

## What passes between the two sides

| | By the window, as before | By the rule |
| --- | --- | --- |
| Started by | `/usr/bin/osascript` | `/usr/bin/sudo -n` |
| Words | `update --apply <file> <latest.json>` | `part update` |
| The two files | read by root at the two paths | on the standard input: the count of the bytes of `latest.json` and a line feed, `latest.json`, the file |
| Says that it began | no | the line `관리자 권한으로 설치를 시작했습니다.` |
| What follows | copy, proof, lock, look at the installed version, replacing, `vault part install` | the same |

The standard input is a file in the folder of the download that holds the three parts one after another.

## Who can do what

| Who | Before | Now |
| --- | --- | --- |
| A program of an administrator | shows a window that the person answers | installs a version that the key of the releases signed and that is not older than the installed one |
| A program of another user | shows a window that an administrator answers | the same as before |
| A program of the user, on the files of the installed `vault` | changes none | changes none |

## Decisions

### A rule of `sudo` with fixed words, and no process of root that runs all the time

- Reason: root does something only while an update goes on, and what it may do is one line that a person can read.
- Dropped: a daemon of launchd that takes updates. It runs all the time, and it takes its socket by a call of C, which the lints of the repository forbid.
- Dropped: to put `vault` and the extension into a folder of the user. Each program of the user could then exchange them, and the extension is what fills passwords.
- Cost: `sudo` starts all of `vault` as root by this rule. The two words lead to `part update` before anything else is read.

### The files come on the standard input

- Reason: a rule can fix the words only when none of them is a path that changes. Root then opens no file that a user names, so that a link, a pipe or an exchanged file in a folder of the user leads it nowhere.
- Dropped: a pattern for the paths in the rule. A `*` in the words of a rule takes spaces and `..` too.
- Dropped: a fixed path in the folder of the user. The path differs for each user, and root would open it.
- The standard input is a file and not a pipe, so that the side of the user has nothing left to write when Chrome ends the host.

### The rule names the group `admin`

- Reason: these users can run everything as root with their password already, and the rule takes the password from one act alone. No install has to find out who the person is, which the installer for macOS and `osascript` do not say, and each administrator of the Mac is served.
- Dropped: a rule for the user who installed. An installer runs as root and does not know that user for certain.

### `vault part install` writes the rule at each install

- Reason: it runs as root after each way to install, so that the window of the next update is the last one.
- A rule that is not written does not end the install. The update of the next time works through the window, and the line says so.
- It writes a line when the rule is new, because a rule that lets something run without a password is nothing to add in silence.
- Dropped: a question before it writes the rule. The person who installs gives the rights of an administrator for it at that moment, and the installer for macOS has no place for a question.

### The start is known by a line of `vault part update`, and not by what `sudo` says

- Reason: `sudo` has many reasons not to start a program, and its status 1 is that of a failed update too. Without the line nothing was done yet, so that the window can follow safely.
- Dropped: to ask with `sudo -n -l` before. It says yes for a command that would need a password.
- The line is waited for 10 seconds, and in the host for the 3 seconds that a press waits at most. A `sudo` that asks a directory of a company, or a module of its own, may never answer, and the person would get neither an update nor a window.
- A `vault part update` that begins after that time goes on beside the window. Both install the same version, one after the other, and the second one finds that version installed.

### The installed version is looked at again, under a lock

- Reason: without a window a program of the user can start `vault part update` of an old version, give it nothing, wait until a newer version is installed, and then give it a signed version in between, with a fault that the newest one mended. The program that waits compares with its own version and would take it.
- The lock is held from before the look until the end, because the same can be done between a look and the first file. `update.lock` in the folder of `vault` belongs to root and has the mode 0600, so that no other user can hold it. The system gives it free when its process ends.
- The lock is taken after the proof. A program that starts an update and sends nothing would else keep each later one out.
- What stands in the place of the lock and is no file of root alone is taken away, a folder with what it holds included. The folder of `vault` was given to root before.
- A second update is refused at once and does not wait. A person who sees the sentence starts it again.
- The version is what the installed program says when it is started with `version`. It is started only when it is a file of root that no other user can write, in such a folder, and is waited for 10 seconds. A broken installed version can be updated.
- `scripts/install.sh` and the installer take no lock. An administrator starts them, and they may install an older version on purpose.

### What a user of the rule can send is counted

- Reason: the input comes from a program of the user, and root reads it. A count of the bytes of `latest.json` has at most five digits, the file is not read before the signature held, and one byte more than the signed size ends the reading.

### The rule is written only for a `vault` that root alone can exchange

- Reason: the rule names a path. Whoever can put another file there would start it as root. `vault part install` looks at the owner and the mode of the file and of each folder above it, as `vault otp enroll` does for the rules of the codes.
- An earlier rule is deleted then. When it cannot be deleted, the install fails, because a rule that lets a file of a user run as root is worse than a failed install.

### `vault part install` gets an empty environment

- Reason: `sudo` hands on `HOME` and sets variables of its own, and `osascript` does not. The step works the same whichever way the update was started.

### The sentence on the window comes right before the window

- Reason: a person who gets no window would wait for it.
- In the extension the sentence says `관리자 확인 창이 열리면`, which is right in both cases. The page of the settings says before the press that a window opens where an administrator has to agree, and the README who gets one.

## Risks / Trade-offs

- A program of an administrator can bring about an update that the person did not ask for. It installs a signed release, and the loaded extension locks the vault when it reads the new version.
- The folders `/private/tmp/vault-update-…` with their records stay until the system clears them, as before. A program can make more of them now.
- A program of an administrator can end a `vault part update` that `sudo` started for it, also while files are replaced. The next update or the installer then puts the whole version there. This was read and not run.
- On a Mac where a user who is no administrator updates, `sudo` keeps a line in the log of the system each time.
- The rule names the path of `vault`. When an administrator gives that folder to a user by hand, a program of that user is started as root by the rule. The rules of the codes have the same cost.

## Design levels

- Content: the sentence on the window is said where a window comes, and the line of the install says what the person will see next time and where the rule stands.
- Screen: one hint on the page of the settings changes. No part and no button does.
- API: none. The message `update-apply` of the host and its answer keep their form.

## Scenario review

10 requirements were searched: the 7 of the delta `signed-updates`, the one of `install-of-the-vault`, and what this unit changes in one requirement each of `keys-for-commands` and `keys-by-a-code`. The run returned 72 clauses, 19 of them not shown or shown in part, and 8 behaviors.

A second run searched "A signed manifest of another form is refused", which this unit changed after the first run: the two new files beside a download took names that no file of a release may have. It returned 7 clauses, 3 of them shown in part, and no behavior.

Ended: 2026-12-31T11:31:14Z

Ended: 2026-12-31T11:39:48Z

Cut:

- "An update on macOS puts no older version in the place of a newer one" was split: that one update at a time replaces files became the requirement "One update at a time replaces files on macOS", because either can be kept without the other.
- The scenarios "The version that is installed" and "No version to compare with" were written for the two answers of the installed program that the sentence on an older version does not refuse.
- The scenario "A terminal that is interrupted" was written for the clause on the terminal.
- The scenario "The file by which updates wait for each other" was written for the clause on a user who is no administrator.
- In `keys-by-a-code` two scenarios said that the output of `vault part install` is empty. They say now that it holds no line on an enrollment, because the output can hold a line on the rule of the update.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| Each link by which `vault` was started is followed | | "A link in a folder of the user" has two links |
| The host waits at most 3 seconds after it started `sudo` | | "A press on a Mac with the rule" names the time of the second answer |
| The side that the window started goes on when Chrome ends the host | | "A press while `sudo` does not answer" ends the host before the yes |
| `sudo` answers after the 3 seconds of the host, and no window comes | The window stays where the rule does not let the update start (proposal), now with the 3 seconds in the requirement | "A press while `sudo` does not answer" |
| The last step gets none of the variables of the update | | "The environment of the step" names four variables and `PATH` |
| `sudo` is started after the proof | | "A download that is not the signed one" |
| It is `/usr/bin/sudo` that is started | | "A Mac with the rule" has another `sudo` first on the `PATH` |
| The process goes on when Chrome ends the host | | "A press on a Mac with the rule" of the requirement on the extension |
| The sentence on the window comes right before it, on Windows too | | "A Mac without the rule" looks at the output when the question appears; the requirement names Windows |
| `sudo` neither ends nor starts the update, and no window comes | The same sentence of the proposal, now with the 10 seconds in the requirement | "A `sudo` that does not answer" |
| The line of the beginning comes before the reading | | "The two files" gives nothing until the line came |
| No file or folder that a variable of the environment names is opened | | "Folders of the environment" |
| A program sends an input without an end, and copies of refused files stay | What a program can bring about is the install of a signed version (proposal), now with the counts in the requirement | "An input that does not end", and the folder of the administrator in "Files that are not the signed ones" |
| No program is asked for its version that a user could have put there | | "A program that a user put there" names the group, each user, the folder `bin` and a link |
| An installed program that gives no version | | "No version to compare with" names `dev` and a status of 1 |
| An installer puts a newer version there after the look | None. The proposal said more than the unit builds, and is narrowed | The requirement says that it does not look for an installer |
| The installed program never answers | An update goes on where it gets no version, now with the 10 seconds in the requirement | "No version to compare with" |
| The turn is held from before the look at the version | | "Two updates at once" says that the installed program was not asked |
| A user who is no administrator puts something in the place of the lock | | "The file by which updates wait for each other" names a file, a link and a folder |
| An update without its files keeps the others out | An update that has not proved its files yet holds no other one back | "An update that waits for its files" |
| The rule is written last | | "A step that fails before" names the rules of an enrollment |
| The rule has the owner root and the mode 0440, also when its text is there | | "A Mac with the rule" changes the mode |
| The folder of `vault` belongs to a user, and the rule is written | No program of the user can put another `vault` there (proposal), now a sentence of its own | "A `vault` that a user can exchange" and "A rule that cannot be taken back" |
| A text of a rule stays under another name | It leaves no other new file beside it | "A Mac without the rule" and "A rule that is not written" |
| `vault` starts its own file for `part update` | | "The side of the administrator of an update" |
| No message holds the form `part update` | | "The help and the forms" names `vault part update now` and that of an ordinary user |
| The line on an enrollment that is not carried over goes to the standard output | | "An enrollment that cannot be carried over" |
| A manifest of another form: a text that is no object, a field that is not there, a version of another count of numbers or of more digits | | "A signed manifest of another form" names them, and "A signed text that is no manifest" |
| A further field of `latest.json` itself counts for nothing | | "A manifest of a later release" names one |
| A file for a further platform that is itself faulty: one sentence of the requirement refused it, another ignored it | Each file of the manifest is held to the form, that for a further platform too, which is what `vault` does already | "A faulty file for a further platform" |

Asked:

- none

Dropped:

- A link on Windows in "each link that it was started by followed": the sentence is one of the main spec, and this unit does not change what Windows does.
- "Its own file is the one that stands, when the part is started" for `part update`: "A file that took the place of the first one" shows it for each part.

Not searched: the scenarios and sentences that the table names.
