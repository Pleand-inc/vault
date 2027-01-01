# Design

## Context

Read in the code at `5106017`, and run where a line says so.

- The host does an act on a connection by starting its own file with `part asking-device <word>`, one JSON on the standard input and one on the standard output (`crates/vault/src/host/commands_of_the_mac.rs`). On Windows `OwnFile::as_the_part` refuses.
- `vault` on Linux takes the same words when `vault-key-presence` is beside it, and its helper keeps the two keys in the TPM of Windows (`crates/vault/presence/main.ps1`).
- The extension offers the connection wherever the host answers `installed` true. It asks for no system.
- Run on a computer with Windows 11 on 2027-01-01, from a service without a window: `wsl.exe -d <distribution> --exec <vault> part asking-device status` ended with 0 after 130 to 144 ms in three runs, with the answer alone on its standard output. The distribution was running.

The unit touches the architecture, in which program holds a connection, and the code. No screen changes.

## Goals / Non-Goals

Goals:

- The commands in WSL are connected by the button that connects those of a Mac.
- One program knows the keys and the connection of that Linux: its own `vault`.

Non-Goals:

- A way between two Linuxes of one user of Windows.
- The word `Mac` on the page.

## Answers to the questions of the design levels

### Architecture

- **Who owns each piece of data.** The `vault` in the Linux owns the connection, its keys and its settings. Windows holds one file, which says how that `vault` is started.
- **Partial failure.** Each fault on the way, such as a distribution that is gone, gives `installed` false for the status, so that the page offers nothing. For the other acts it gives the error that a fault on a Mac gives.
- **Compatibility.** A host of an earlier version does not read the file. A Linux of an earlier install has no such file, and the page offers nothing until the next install.
- **Cost.** A status starts the Linux when it does not run. The extension asks for it where a connected device opens its popup or the page of the account.

### Code

- **Responsibilities.** `vault_in_wsl.rs` reads the file and makes the command. `vault_of_the_commands.rs` chooses between that command and the own file, for the acts on a connection and for the asking of a login.
- **External values.** The file is read into a type with one list of words. An empty list gives no command.

## Decisions

### The host on Windows starts the `vault` in WSL

- Decision: the words of the part go to the `vault` in the Linux through `wsl.exe`, with the same input and output.
- Reason: the connection has to stand where the commands run, and there is one code for it. Nothing new is said between two programs.
- Rejected: to keep the connection on Windows and let the Linux read it. The commands would read a file through the border of the two systems, and the host on Windows would need the code of the keys, which does not build there.
- Rejected: a host of its own in the Linux that Chrome starts through `wsl.exe`. Chrome starts one host for the extension, and the file of the vault stands on Windows.

### The install writes the words, and the host searches for nothing

- Decision: `vault-in-wsl.json` holds the whole start: the path of `wsl.exe`, the distribution, the user and the path of `vault`.
- Reason: the script runs in the Linux and knows each of them. A host that searched would have to start each distribution.
- Rejected: `wsl.exe` by its name. The host would start the first one of the `PATH`.
- Cost: a distribution that was given another name, or a `vault` that was moved, is found again after the next install.
- Cost: a program of the user of Windows can write another program into the file. Such a program can also replace the helper, whose file stands in the same folder.

### A locked extension on Windows asks for a login through the same `vault`

- Decision: `login-ask` starts the `vault` in WSL too.
- Reason: the extension offers a login of another device wherever the host tells a connection, and a press on its icon then no longer opens the popup. With the connection alone, that press would end in `계정을 받지 못했어요` each time on a connected computer.
- Run on that computer on 2027-01-01 with a shell in the place of `vault`: when the input of `wsl.exe` was closed, the program in the Linux ended within 8 ms, and when `wsl.exe` was killed it was gone 500 ms later. An asking ends by the end of its input, as on a Mac.
- Rejected: to have the extension offer no login on Windows. It would have to learn the system, and the asking works in the Linux.

### The host sets no time limit

- Decision: the host waits for the program as it waits for its own file on a Mac.
- Reason: a Linux that does not run takes its time to start, and a limit would tell a computer that is starting from one without a `vault`. The extension starts a host of its own for each request, so that a request that waits holds back no other one.
- Cost: on a computer whose WSL hangs, the page of the account waits with it.

## Risks / Trade-offs

- The tests of the host on Windows run in the CI alone, with a program of the test in the place of `wsl.exe`. The way through the real `wsl.exe` is looked at on a computer with WSL.

## Scenario review

The run searched 3 requirements with 13 scenarios and returned 26 clauses, 11 that are not shown or shown in part, and 3 behaviors.

Ended: 2027-01-01T02:40:06Z

Cut:

- none

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| A word of `start` with a space | | The five acts |
| The file is read anew after it was replaced and after it was deleted, also for another act | | An install while the host goes on |
| A `%LOCALAPPDATA%` of another folder | | The five acts |
| The input of a status for a further account | | The five acts |
| A program that ends with 0 and writes no JSON, for the keys | | A refusal and a fault |
| The host keeps nothing on Windows | | The five acts |
| A `%SystemRoot%` and a `%LOCALAPPDATA%` of another folder in the install | | The words of an install |
| WHEN the Linux is connected and the extension is locked THEN a press on the icon asks for a login that the host on Windows cannot ask for | "On Windows it SHALL start the `vault` in WSL with these words in the place of its own file" | An asking on Windows |

Asked:

- none

Dropped:

- "What this spec says of a connected Mac then holds for the Linux of that `vault`", for an end on the page, a further account and a locked screen: the requirements that hold them have their scenarios, and the code in the Linux is that of a Mac.
- `installed` for a program that does not end, and `installed` with a connection on Linux: the first is the behavior below, and the second is no change of this unit.
- WHEN the program does not end THEN the host waits without a limit: settled by the decision "The host sets no time limit". The requirement has the host answer as on a Mac, which sets none.
- WHEN a start of the Linux takes longer than the host waits THEN `installed` is false: the host waits without a limit.

Not searched: the scenarios of the table, and the requirement "The host hands on what an asking says", which the review added to the unit.
