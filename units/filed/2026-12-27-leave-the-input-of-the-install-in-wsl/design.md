# Design

## Context

`scripts/install-in-wsl.sh` reads the folders that `%LOCALAPPDATA%` and `%SystemRoot%` name with `cmd.exe /d /c "echo %NAME%"`. A program that the script starts gets the standard input of the script, and `cmd.exe` reads that input to its end before it ends. The script itself reads no input.

## Goals / Non-Goals

Goals:

- A shell that reads its commands from its standard input runs the commands that follow the install.

Non-Goals:

- A change of what the script builds, installs or says.

## Answers to the questions of the design levels

### Code

The fault is one of the script as a whole and not of the call of `cmd.exe`: each program that the script starts gets its input. The script therefore sets its own standard input to an empty one once, at its start, and no call of a program carries a redirection of its own.

## Decisions

### The script sets its standard input to an empty one at its start

The script takes its standard input from `/dev/null` right after `set -eu`, before it starts a program. Each program that it starts, `cmd.exe`, `wslpath`, `cargo` and the others, gets that empty input.

The other way, an empty input for the two calls of `cmd.exe` alone, mends the fault that was met and leaves the next program that reads its input, such as a build script that `cargo` runs, to take the commands of the caller again. It was not taken.

The installed `vault-key-presence` is another program, which the script writes and does not start. It keeps giving PowerShell the request on its standard input.

## Risks / Trade-offs

- A later step of the script that asks the person a question cannot read the answer from the standard input. The script asks nothing, and an install that needs an answer takes it as an argument or a variable, as `VAULT_KEY_BIN_DIR` is taken.

## Migration Plan

None. A computer that has the programs installed keeps them, and the next install runs the changed script.

## Scenario review

One requirement with seven scenarios was searched. The run returned 17 clauses, three of them shown in part, and one behavior.

Ended: 2026-12-27T09:14:45Z

Cut:

- none

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| "which starts `System32\WindowsPowerShell\v1.0\powershell.exe` of the folder that `%SystemRoot%` names": an installed program that starts a `powershell.exe` of the `PATH` passed | | The scenario "The installed helper" puts another `powershell.exe` on the `PATH`, which is not started |
| "when it may not write to a folder, it ends with a status other than 0": no scenario named the folder of Windows, or a folder that is there and cannot be written | | The scenario "A folder of Windows that cannot be written" |
| "The script and the programs that it starts SHALL read nothing of the standard input of the script": no scenario named a program other than `cmd.exe` | | The scenario "A shell that reads its commands from its standard input" has `cmd.exe`, `wslpath` and `cargo` each read their input to the end |
| The script gives an empty input to `cmd.exe` alone and hands `cargo` its own | "gives the programs that it starts an empty one", of the proposal | The same scenario. A script with an empty input for `cmd.exe` alone was run against its test, which failed |

Asked:

- none

Dropped:

- none

Not searched: the scenario "A folder of Windows that cannot be written", and the words that were added to the scenarios "The installed helper" and "A shell that reads its commands from its standard input".

