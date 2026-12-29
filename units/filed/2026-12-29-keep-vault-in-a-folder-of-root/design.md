# Design

## Context

`vault` checks a code itself, by a rule of `sudo` that names the path of its file. It refuses to enroll and to open where another user than root can replace that file. On macOS the file lies in `/usr/local/bin`, which belongs to the user where Homebrew for Intel made it.

### Facts of the code

Read at `af15e10`:

- `scripts/install.sh` gives `/usr/local/bin` to root. `scripts/macos/postinstall` makes that folder where there is none and leaves the owner of one that is there. An update writes into it and looks at no owner of it (`crates/vault-update/src/replacing.rs`).
- `scripts/install.sh` alone starts `vault part code adopt` and deletes `vault-key`, `vault-key-code` and `vault-key-presence`. It decides by the file `vault-key-code` in the code folder whether there is an enrollment to carry over.
- `vault part code adopt` writes the rules for the user and the vault file that the enrollment file names (`crates/vault/src/otp/part_code/program.rs`). After an enrollment that file belongs to `_vaultotp`, so a second `adopt` would write what that account put there.
- An update puts `vault` in its place by a rename. A link at that place is replaced by the file.
- `vault update install` hands the path of its own file to the question for an administrator (`crates/vault-update/src/asking/of_macos.rs`). It looked at the file and at the one folder that holds it.
- The side of the administrator is the program that is installed, and not the one that comes with the update.

### What was seen on a Mac

On a Mac with Homebrew for Intel, `vault` 1.1.40 was put at `/Library/Application Support/vault/bin/vault`, with a link of root at `/usr/local/bin/vault`, which stayed a folder of the user. The enrollment of an earlier install was carried over there, and the commands of the keys answered. No code was typed there, and no update was run.

## Goals / Non-Goals

Goals:

- `vault otp enroll`, `vault otp open` and `vault update install` work on a Mac whose `/usr/local/bin` belongs to the user, whichever way `vault` was installed.
- The script, the installer and an update leave a Mac in the same state: one program, a link, an enrollment that works, and no rule of `sudo` that runs a program as root without a password.
- An enrolled person types nothing and scans nothing because of an install.

Non-Goals:

- Windows, Linux and WSL.
- The place of the extension and of the enrollment.
- The first update from a version before this unit. The version that is replaced applies it.
- A file `vault` that another program put into `/usr/local/bin` in the place of the link. Who owns that folder decides what `vault` starts in a shell, before and after this unit.

## Who does each step of an install

| Step | `scripts/install.sh` | The installer | An update |
| --- | --- | --- | --- |
| Gives `/Library/Application Support/vault` and `bin` to root and writes `vault` | the script, by `sudo` | `postinstall`, as root | the installed `vault`, as root |
| `vault part install` | after the host was registered | before the extension | before the extension |
| The extension, `manifest.json` last | the script | `postinstall` | the installed `vault` |

`vault part install` does three things in this order, as root:

1. It writes the link `/usr/local/bin/vault`.
2. Where there is an enrollment it starts `vault part code adopt`. It deletes the rules where `adopt` failed and where there is no enrollment.
3. It deletes the programs of an earlier install.

## The files

| File | Owner | Mode | Before |
| --- | --- | --- | --- |
| `/Library/Application Support/vault/bin` | root | 0755 | not there |
| `/Library/Application Support/vault/bin/vault` | root | 0755 | not there |
| `/usr/local/bin/vault` | root | a link to the file above | the program |
| `/usr/local/bin` | as it was, and root where an install made it | as it was, and 0755 | root after the script |
| `/etc/sudoers.d/vault-key-code` | root | 0440 | the same, with the old path in it |

## Answers to the questions of the design levels

### Architecture

- **Who owns each piece of data and each rule?** The folder `/Library/Application Support/vault` holds all that an install writes, but for the link, the rules and the registration of the host. The new `vault` alone knows what an install has to put right after an earlier one, and the three that install start it. The rules are written by the module of the codes alone, as before.
- **Do the dependencies point in the intended direction?** `vault-update` knows two words to start, `part install`, and nothing of an enrollment. The scripts know the same two words.
- **What is compatible and what changed?** `/usr/local/bin/vault` answers as before for a shell, a script and a registration of the host that names it. The path in the rules changes, and `adopt` writes it. The scenarios are "A `vault` that moved" and "A code folder without `vault-key-code`".
- **How far does a partial failure reach?** The link comes first. When it cannot be written, nothing else is done, and what stood at its place still answers. An `adopt` that fails costs the enrollment and not the install. Each step can be run again. The scenarios are "A link that cannot be written", "An enrollment that cannot be carried over" and "A file that cannot be deleted".
- **Does a later step put right, in silence, what the product itself sent unfinished?** No. A lost enrollment is told with what to type.

### Content

- **The words.** A person meets two lines, both as they were: the one on a lost enrollment and the one on keys that an earlier install opened. No line names `part`, but for the one that refuses a person who typed `vault part install`, which says that an install does this step.
- **The message of an error.** A refusal for the place of `vault` says to install it again, by the installer or by the script, because either puts it right now.

## Decisions

### `vault` lies in `/Library/Application Support/vault/bin`, and `/usr/local/bin/vault` is a link to it

- Reason: root owns each folder above that place on a Mac, so the look at the owners holds there. The extension and the codes lie beside it already. The rules name the file and not the link, because `vault` follows each link of its own path before it writes them.
- Rejected: to give `/usr/local/bin` to root in each of the three ways. It takes the folder away from Homebrew.
- Rejected: to look at `/usr/local/bin` at each install and to choose the place by its owner. A Mac could then hold `vault` in one of two places, and Homebrew can be installed later.
- Rejected: `/usr/local/libexec`. `/usr/local` belongs to the user on some Macs too.
- Rejected: `/opt/vault`. It is one more folder for one program, where a folder of `vault` is there.
- Cost: a person whose `/usr/local/bin` is their own can replace the link. They could replace the program before. What `sudo` and an update start does not go through the link.

### A link that already names the installed `vault` is left as it is

- Reason: on macOS 26.7.3 a program that opens a link while another link is renamed into its place gets `Invalid argument` now and then. In 12 seconds with 1,280 such replacements two readers met it 542 times in 854,209 openings. With a link in the place of a file, and with a file in the place of a file, neither met it, and on macOS 27.2 it did not show at all. Each install after the first one would replace a link by the same link, and a `vault` that is started at that moment would not start.
- Rejected: to delete the link and to write it again. There would be a moment without a command.
- Cost: where the link leads to another file, one link still replaces another, and the opening at that moment can fail on macOS 26. The next one does not.

### One step of the new `vault` finishes each install

- Reason: an update is applied by the version that is replaced. What has to be put right after it is known by the new version alone, so the old one starts a step whose words do not change, and whose work can.
- Rejected: the same lines in the shell script, in `postinstall` and in Rust. They would be three texts of one behavior, and the update would run the text of the old version.
- Rejected: `vault` puts these right at its next start by the person. It does not run as root then.
- Cost: `vault` runs as root once more at each install. The new `vault` was proven by its signature before an update starts it.

### `vault part install` runs only from the installed place

- Reason: it writes a link that names one fixed path and rules that name its own file. Run from another place, the two would differ.
- Rejected: to link to whatever file it runs from. A build in the folder of a user would then become the `vault` of each user of the Mac.

### `adopt` stays an act of its own, and `vault part install` starts it as a program

- Reason: whether an enrollment was carried over is told by one status, whatever stopped it. The act looks at the owners, reads the enrollment and writes the rules as before.
- Rejected: to put its work into `vault part install`. It would change ten requirements that speak of `adopt` and hold as they are.

### An enrollment that is not root's is taken only when the rules already name its user and its vault file

`adopt` reads the file of the rules, which root alone writes, and compares it with the text that an enrollment writes for the user and the vault file of the enrollment and for one of two paths: its own file, or `/usr/local/bin/vault`.

- Reason: `_vaultotp` can write the enrollment file. Whoever runs code as that account could name another user there, and an `adopt` that believes the file would let the account act as that user through `sudo`. With the comparison an install gives the account nothing that it did not have.
- Rejected: to keep the user and the vault file in a second file of root. The rules hold both already.
- Rejected: to replace the path in the text of the rules. The comparison of a whole text needs no reading of the form of a rule.
- Cost: an enrollment whose rules were changed by hand ends at the next install, and the person enrolls once more.

### Who owns the folder of the enrollment decides, and no longer the file `vault-key-code`

Before, a link in the place of `vault-key-code` ended the enrollment. No reason for that was recorded.

- Reason: root owns the folder of an enrollment that `vault-key-code` wrote, and `_vaultotp` that of one that `vault` wrote. `adopt` gives the folder away as its last act before the rules, so that one that ended in the middle starts again.
- Reason for deleting the rules where there is no enrollment: a rule of an earlier install runs a program as root without a password, and after the step that program is gone.

### `scripts/install.sh` makes no code folder, and the variable `VAULT_CODE_DIR` goes

- Reason: `vault otp enroll` makes the folder where there is none, and nothing else puts a file into it. The variable told the script where to delete and what not to carry over, which the script does no more.

### `vault part install` is not started for folders that a person names

- Reason: with `VAULT_BIN_DIR`, with an empty `VAULT_SUDO` and at an update into folders of the environment, `vault` lies in another place than the one that the link names.

### The refusals name the installer beside the script

- Reason: the installer puts `vault` into a folder of root now, so it is an answer to a refusal, and the only one for a person without a clone.
- For the code folder and for the folders above `vault` the line names neither, because neither changes them.

### An update looks at one folder more before it asks for an administrator

It looks at the file, at `bin` and at the folder `/Library/Application Support/vault` above it.

- Reason: who can write the upper folder can put another `bin` into the place of the one that was looked at.

### After a step that failed, an update says to install `vault` again

- Reason: the new `vault` is in its place by then, so that a second update finds no newer version and repairs nothing.

### A link or a file in the place of `bin` gives way to a folder, in each of the three ways

- Reason: a link there would lead what root writes into a folder of somebody else, and a file would end the install. What the link led to is not touched.

### What the last step says goes to `/var/log/install.log` at an install by the installer

- Reason: the installer of macOS shows no output of a step on its screens. An enrollment that was lost is told again by `vault otp open`, which says to enroll.
- Rejected: a window of the step. It would need a program of the session of the person, started by root.

## Scenario review

21 requirements of the five deltas were searched, with their scenarios. The run returned 122 clauses, 27 of them not shown in full or in part, and 7 behaviors that every scenario passed.

A second run searched the requirement "The lines that a person reads name no program `vault-key`" of `keys-for-commands`, which came into the delta after the first, because its check refused the names of the programs that `vault part install` deletes. It returned 5 clauses, 3 of them shown in part, and no behavior.

Ended: 2026-12-29T00:17:06Z

Ended: 2026-12-29T03:00:13Z

Cut:

- `signed-updates`, "An update on macOS replaces the program and the extension": the start of `vault part install` was split off into a requirement of its own, "An update on macOS has the new `vault` finish the install", because it is another behavior than the replacing of files.
- `keys-by-a-code`, "`vault part code adopt` gives the enrollment of an earlier install to the account of the codes": what `adopt` does with an enrollment of the account of the codes was split off into a requirement of its own, because it decides by the rules and gives nothing away.
- `keys-by-a-code`, "What the message says to do": the runs from another place than the installed one were split off into "A `vault` of another folder", because the clause on that place treats the folders above it in another way.
- `keys-for-commands`, "The code folder" of the requirement on what `scripts/install.sh` installs: reworded, because the variable `VAULT_CODE_DIR` that it set goes. It shows now that an install for the user alone makes no code folder.
- `keys-for-commands`, "An install takes away the other programs of an earlier install": each scenario on the deletion was reworded from the script to `vault part install`, which deletes now. "A file that cannot be deleted" was written.
- `keys-for-commands`, "The lines that a person reads name no program `vault-key`" (before the second run): "The texts of the programs" was reworded, because `vault part install` deletes the programs of an earlier install now and holds their names, and no longer a script on macOS.
- `keys-by-a-code`, "An install carries the enrollment of an earlier install over": each scenario on the carry-over was reworded from the script to `vault part install`. "Rules that cannot be deleted" was written.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| The link is written in one step | "in one step" of the requirement on the link | "The command while the link is written" |
| The step runs again by the link that it wrote | "with each link of its path followed" | "The link that an earlier step wrote", and the third run of "A program of an earlier install" |
| The own file is looked at with its links followed, also at the installed place | the same | the second run of "A `vault` of another place" |
| The message on the link names the cause | "name the place and the cause" | "A link that cannot be written" |
| A link at `bin` could lead the program into a folder of somebody else | "a link or a file that stands in the place of the folder `bin` SHALL give way to a folder" | "A link in the place of the folder of the program", of the script and of the installer |
| `bin`, each folder of the extension and the registration of the installer have the rights that the requirement names | the requirements on the script and on the installer | "macOS", "An install from a download" and "A folder of the vault that others can write" |
| The registration is written after `manifest.json` | "It SHALL then register the host" | "The order of the files" |
| A step that fails says what it wrote on both outputs | "the script SHALL write what the step wrote" | "A last step that fails" |
| What the step says at an install by the installer is seen nowhere | "What that step writes SHALL stand in `/var/log/install.log`" | "A line of the last step" |
| The installer that fails keeps the programs and the rules of an earlier install | the order of the steps of the requirement on the installer | "A step that fails" |
| An update whose step failed tells a person to update again | "Its message SHALL then say to install `vault` again" | "A step that fails" of `signed-updates` |
| Each line of the step is told, in its order | "each line that this step writes" | "The step of the new program", with two lines |
| The folder above `bin`, and a program of the user in a folder of root, are refused before the question | "the folder that holds this one" | "A program of root that a user can exchange" |
| `vault` can be read while an update replaces it | "each file in one step" | "A file that is read while it is replaced" |
| A link in the place of the program gives way to the file | "A link in the place of the folder of the program, of the program" | "A link in the place of the program" |
| `/Library/Application Support` keeps its owner and its mode | "A folder further above keeps its owner and its mode" | "The code folder of an install" |
| The four files are kept when the script ends at the connection of Chrome | "when `scripts/install.sh` ends before that step" | "A run that ends at the connection of Chrome" |
| Each of the four files is named when it cannot be deleted | "When one of the four cannot be deleted" | "A file that cannot be deleted" |
| A word after `install` is a misuse as after the other parts | "A misuse after one of these words" | "A misuse after a word that it takes" and "The help and the forms" |
| `adopt` changes nothing in the enrollment of the account of the codes, its count of wrong codes included | "It SHALL leave the enrollment file, with its count of wrong codes and its last code, as it is" | "A `vault` that moved" and "Rules that name the file already" |
| Rules that cannot be deleted end the step, with and without an enrollment | "it SHALL end with 1" of the requirement on the carry-over | "Rules that cannot be deleted" |
| The refusal names the file itself, and one place when two can be replaced | the requirement on what the message says to do | "A `vault` of another folder" and "Two that can be replaced at once" |
| The tests of the step stand with those of the codes, and start none of the three programs of the system, in the modules of `crates/vault-update/src` too | the requirements of `checks-of-the-extension` | "The folder of the tests of the codes", "A test of another command in that folder" and "The programs that a test names" |
| A text may not name an earlier program, and the message on a file that cannot be deleted has to | "The path of a program of an earlier install stays in the text that says that an install could not delete it" | the fifth run of "The names of the files that stay" |
| The path of the file of the rules stays in a text | "The names of the file `vault-key.json` and of the file of the rules of `sudo`" | the fourth run of "The names of the files that stay" |
| A text of the script and one of the extension name `vault` or its command | "In its place it SHALL name `vault`" | "What a text names in its place", with the script and the edit screen |

Asked:

- none

Dropped:

- The step of the script comes after the extension and the registration: the sentence of the requirement on the script sets the order.
- `vault` starts none of the files of an earlier install: the scenarios of the requirement on the words of `part` show it.
- `vault part install` does nothing else after it wrote the link and before the enrollment: "A link that cannot be written" shows that the link comes first.
- An `adopt` that is started without an enrollment: it ends with 0 and changes nothing, so that nobody can tell the two apart. The sentence that forbade it was taken out.
- Other starts of `adopt`, and other changes of the rules, at an install: "A step that fails" of the installer, "An install for the user alone" and "A staged install" reject them.
- A `vault` without the feature takes a place from a variable of another name: the scenarios that find no text `VAULT_OTP_` and no text `VAULT_SUDO` in the bytes reject the names that exist.

Not searched: the sentences and the scenarios that the table above added.

## What is accepted

- The first update from a version before this unit writes `/usr/local/bin/vault` and starts no step. On a Mac where that path is a link into a folder of root, the update replaces the link by the file, and where `/usr/local/bin` belongs to the user, `vault otp open` and the next update refuse. The installer or the script puts it right, and says nothing of it before.
- A person who typed the path of the old `vault-key-code` in a script of their own finds it gone after an update, as after the script before.

## Risks / Trade-offs

- `/Library/Application Support/vault/bin/vault` holds a space. The rules escape it with a backslash, and a test shows the text. Whether the real `sudo` takes such a rule is shown on a runner only.
- `vault part install` deletes a file of root that names a rule of `sudo`. It deletes that one name alone.
- A registration of the host that names `/usr/local/bin/vault` stays valid, because the link leads to the program. Chrome starts the program through a link, which is shown on a runner only.

## Verification

- Each scenario of `vault part install` and of `adopt` is a test of Rust in `crates/vault/tests/codes`, with programs of the test in the place of `sudo`, `visudo` and `dscl`.
- The scenarios of an update are tests in `crates/vault/tests/scenarios` and `crates/vault-update`.
- The scenarios of the script are tests in `extension/test/checks`, and its steps with the real `sudo` are steps of `ci.yml`.
- The scenarios of the installer are steps of `ci.yml`, on a runner whose `/usr/local/bin` belongs to a user.
- A rule with a space in the path of its program is tried with the real `sudo` on a runner: an enrollment, the move, a code, the lock, and `forget`.

## Migration Plan

1. The installer or the script on a Mac moves `vault`, carries the enrollment over and deletes the old programs at once.
2. An update from a version before this unit leaves `vault` in `/usr/local/bin`. The next update does what the first line says.
3. Going back to an earlier version by its installer writes `vault` into `/usr/local/bin` in the place of the link. The rules then name a path whose file stays, so `vault otp open` starts the later version until `vault otp enroll` is run again.
