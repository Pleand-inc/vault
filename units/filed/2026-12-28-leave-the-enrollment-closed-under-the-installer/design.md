# Design

## Context

Three programs write under `/Library/Application Support/vault` on a Mac.

| Program | What it writes there | What it does with owners and modes |
| --- | --- | --- |
| `scripts/install.sh` | `extension`, `code` | `install -d` on the folder itself and on `code`, and `chown -R` and `chmod -R` on `extension` alone (lines 83 to 97) |
| The update (`vault-update/src/replacing.rs`) | `extension` | Sets the mode and the owner of each file and folder that it writes (lines 134 to 175). Its places are the folder of the program and the extension (`vault-update/src/administrator.rs`, lines 31 to 34) |
| `scripts/macos/postinstall` of the installer | `extension` | `chown -R root:wheel` and `chmod -R go-w,a+rX` on the whole folder (lines 29 and 30) |

`vault-key-code` keeps the enrollment in `code/enrollment`, a folder of the mode 0700 with a file of the mode 0600 (`vault-key-code/src/enrollment.rs`, lines 12 and 13). The file holds the key of the vault and the secret of the code (lines 62 to 70). `vault-key-code` sets both modes again each time it writes the file (lines 123 to 137), which an `open` does too (`vault-key-code/src/program.rs`, line 327).

`chmod -R go-w,a+rX` gives a folder of the mode 0700 the mode 0755 and a file of the mode 0600 the mode 0644. Run on a folder of a test on macOS 27.2, line 30 did that to a folder `code/enrollment` and to its file.

The job `bundle-macos` of `.github/workflows/ci.yml` installs the installer twice on a runner (lines 356 to 387). The runner has no folder `code`, and the step reads the owner of each file under the folder and no mode of a file that the installer did not write.

The requirement "The installer for macOS installs for each user of the Mac" says that the installer installs the program and the extension as the install script does. No sentence of the spec says what an installer does with a file that it did not write.

## Goals / Non-Goals

Goals:

- The installer leaves the owner and the mode of a file or a folder that it did not write.
- A check fails when it does not.

Non-Goals:

- A change of what the installer installs or of the rights that those files get.
- A repair of an enrollment that an earlier installer opened.
- A change of `scripts/install.sh`, of the update or of `vault-key-code`.

## Answers to the questions of the design levels

### Architecture

- Who owns each piece of data and each rule: the owner and the mode of a file under the folder belong to the program that writes the file. The installer owns those of the extension and of the folder itself, and `vault-key-code` owns those of the enrollment. When the two would differ, the program that wrote the file wins: the installer does not reach it. The scenario "A closed folder beside the extension" shows it.
- Dependencies: the installer knows the folder and the extension, and no name of another folder. It leaves each other folder alone because it does not reach it, and not because it knows `code`.
- What is compatible and what changed: the installed files, their places, their owners and their modes are the same as before. A folder beside the extension that was not root's, or that others could write, was put right by the installer before, and is left now. `scripts/install.sh` makes `code` as root's with the mode 0755, and no program of the repository makes another folder there.
- How far a partial failure reaches: the order of the steps of the installer is unchanged, so an installer that stops leaves what it left before.
- A repair in silence: none is added. `vault-key-code` closes the enrollment again when it next writes the file, which it did before.

## Decisions

### The installer sets the rights of the folder itself, and reaches below it into the extension alone

`scripts/macos/postinstall` sets the owner and the mode 0755 of `/Library/Application Support/vault` without going below it, and runs its two lines over the extension, as `scripts/install.sh` does.

Rejected: a list of folders that the lines skip, such as `code`. The next folder that a program puts there would be opened again until someone adds it to the list.

Rejected: `vault-key-code` refusing or closing an enrollment that others can read. It acts after the file could be read, and leaves the installer changing files that are not its own.

### The check puts a closed folder of a user beside the extension

The step of `bundle-macos` makes, before the installs, a file of root with the mode 0600 beside the extension, and `code` and `code/enrollment` with the mode 0700 and a file of the mode 0600 in it as the user of the runner, and reads the owner and the mode of the four after the installs. The folders of a user show the owner and the mode in one run, since the lines of the installer changed both, and the file of root shows the mode of a file that the change of the owner would not have touched. The line that asked for root as the owner of each file under the folder asks it of the folder itself and of the extension, and one more line asks that each user reads each file and enters each folder of the extension.

The same step gives the folder itself to the user of the runner with the mode 0777 before the first install, and reads root and 0755 after it.

### The requirement names the rights of the extension

The installer keeps giving the extension the rights that `go-w,a+rX` gives it. The requirement says them as what a user can do: each user reads each file and enters each folder, and root alone writes. Chrome runs as the user and loads the extension from that folder, so an installer that closed the extension would install a vault that no browser can load.

## Risks / Trade-offs

- The scenarios run on a runner of GitHub alone, where the installer can run as root. On another Mac the two lines were run on a folder of a test, and the installer was not.
- A Mac on which an earlier installer opened an enrollment keeps it open until `vault-key-code` next writes the file. No such Mac is known.

## Migration Plan

The fix reaches a Mac with the next release, in the installer alone. A Mac that takes the update is not touched by the fault, since the update does not run the installer.

## Scenario review

One requirement with two scenarios was searched. The run returned three clauses, two of them shown in part, and one behavior.

Ended: 2026-12-28T00:27:04Z

Cut:

- none

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| "it SHALL change the owner and the mode of the extension and of the files that it writes": no scenario named the files that it writes, or the mode of the extension beyond the right to write | | The sentence was reworded: the requirement says the rights of the extension, and forbids a change of any other file or folder. The scenario "The rights of the extension" shows the first |
| "and of no other file or folder": no scenario named the folder `code` in its THEN, a file or folder of root, or one directly beside the extension | | The scenario "A closed file and a closed folder beside the extension" has a file of root directly beside the extension, and names `code`, `enrollment` and its file in its THEN |
| The installer gives the extension folders of the mode 0700 and files of the mode 0600, so that Chrome cannot read it | "SHALL leave each file and each folder of the extension owned by root, read by each user and written by no other user", added to the requirement. The proposal keeps "the owner and the mode that … the extension … get" | The scenario "The rights of the extension" |

Asked:

- none

Dropped:

- none

Not searched: the reworded sentence of the requirement, the scenario "The rights of the extension", and the reworded scenario "A closed file and a closed folder beside the extension".
