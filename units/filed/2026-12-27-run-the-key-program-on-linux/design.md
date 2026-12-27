# Design

## Context

`vault-key` and `vault-key-code` are Rust programs that build on macOS and on Linux. Their scenario tests ran on macOS alone, and started tools and rested on properties that Linux does not have.

A run of the tests of `vault-key` in a Debian container, as a user that is not root, failed nine tests. Eight were faults of tests, and one was a fault of the program: the line of an add and of a removal names the program that started the command by what `ps -o comm=` gives, which is the first argument of that process on macOS and the name that the kernel keeps on Linux, cut at 15 characters.

The same run showed what the list of failures did not: a test that searched an empty text for a secret and passed, a test that wrote its certificate to the file that `SSL_CERT_FILE` names, which cargo sets on Linux to the certificates of the system, a start of a file that the test process had just written, which Linux refuses now and then with "text file busy", free ports of the tests among the ports that Linux gives to connections, and the tests of `vault-key-code`, of which 53 of 70 failed because their folder was under `/tmp`, which others can write and the program refuses.

## Goals / Non-Goals

Goals:

- The tests of `vault-key` and of `vault-key-code` pass on Linux and on macOS, and run on both at each push.
- The line of an add and of a removal names the starting program in its whole length on Linux.

Non-Goals:

- A helper for a Linux without Windows, the words that name a Mac, a build for Windows, and the place of the files of `vault-key` on Linux.
- Tests of the other crates on Linux.

## Answers to the questions of the design levels

### Code

- Responsibilities: `vault-key` reads the name of the starting program in one function, which asks `/proc` and then `ps`. In the tests, one module writes a program that a test starts, one function of the support starts a command at a terminal, and one module locks and removes the folder of a test; each is used by the tests of both crates where both need it.
- External values: `/proc/<pid>/cmdline` may be missing, as on macOS, or empty, as for a process that ended; either sends the question to `ps`.
- The combined path: the tests start the built programs with stand-ins of the helper and of the server, on macOS and in a Linux container, and the job of the CI runs them on a Linux runner.

## Decisions

### The starting program is the first word of the command line

`vault-key` reads the first word of `/proc/<pid>/cmdline` of the process that started it, and asks `ps -o comm=` where that file gives nothing.

That word is what `ps` gives on macOS, so a line names the same thing on both systems. `/proc/<pid>/exe` was the other source: it gives the interpreter for a script, another name for a link, and a name that ends with ` (deleted)` for a file that was removed. It was not taken.

The test of the lines of an add and a removal is started by the test program, whose file name has more than 15 characters, and expects that whole name. It shows the scenario "A program with a long name" on both systems.

### A test does a thing in the way that both systems have

A test has no branch for a system where one way serves both:

- A file that must not be replaced is kept by the mode of its folder. `chflags` is a tool of macOS.
- A command at a terminal is started with `script -q /dev/null` without a command and with `SHELL` set to a script of the test, and its status is read from a file. The two systems take a command in different arguments, and both start the shell of `SHELL`.
- `lsof` is started by its name.
- A program that a test wrote is written by a child process, so that no thread of the test process holds it open for writing when another one starts a program. The other way, a start that is made again while it fails, leaves the cause in place.
- The free ports of the tests end below 32768.

One test keeps a branch: the arguments and the variables of a process are read from `/proc` on Linux and with `ps -E` on macOS, because neither exists on both. The test asserts that the text is that of the program before it searches it, and its messages do not print the text.

### The test of the roots of the web writes to a file of its own

The test starts itself again with the file of its certificate in a variable that the tests alone use and in `SSL_CERT_FILE`, and writes the certificate only to the file of the first. The file that `SSL_CERT_FILE` names when cargo set it is never written.

### The scenario of the questions of an asking counts the 60 seconds

The scenario "Requests of one asking" of `logins-that-ask-another-device` said 28 to 31 `GET` for an asking that waits 60 seconds and is then given. The asking sends one more `GET` after those seconds, the one that reads the answer, and a run under load counted 32. The scenario now counts the `GET` of the 60 seconds, as the scenario of a run in `runs-that-ask-another-device` does, and its test takes the count before it gives the answer.

### The job on Linux runs the two crates apart

The job runs `cargo test --locked -p vault-key`, and then `cargo test --locked -p vault-key-code` with `TMPDIR` set to a folder of the home of the runner with the mode 700. `vault-key-code` refuses a folder that others can write, and the folder of temporary files of a Linux runner is one. The tests of `vault-key` were run in the container with the folder of temporary files of the system, so the job runs them that way.

## What is accepted

- Three more races of tests showed under load and were mended in the tests: stand-ins of the helper that ended without reading their input, a log that a test read before the process wrote it, and the count above. Under a load of 50 to 70 one further test, of a held login that is given for no other origin, counted five `POST` in place of four in one of four runs in the container. It was not mended.
- The scripts that a test writes have the mode 755.
- The test of a folder that keeps its file does not hold for root, to whom a mode refuses nothing. The container and the runners run the tests as another user.

## Risks / Trade-offs

- The job adds a run of about ten minutes to each push.
- A tool of Linux that the tests start, such as `script` and `lsof`, has to be on the runner.

## Migration Plan

None.

## Scenario review

Three requirements with ten scenarios were searched. The run returned 11 clauses, five of them shown in part, and three behaviors.

Ended: 2026-12-27T09:38:49Z

Cut:

- none

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| "The `program` SHALL be the file name of the first word of the command line": a program that reads the file of the starter passed | | The scenario "A starter under a name of its own", whose test starts a shell under another name |
| The line holds null where the command line cannot be read, and the requirement did not say when | "the `program` that started the command or null", of the requirement | The sentence says that it is null where the system gives no such word; the scenario "The lines of an add and a removal" shows null for a process that was told no program |
| A test that starts a tool of macOS is compiled for macOS alone or ignored on Linux, and the job passes without it | "does so in a way that macOS and Linux both have", of the proposal | The sentence on a test that is left out, and the scenario "A test that one system leaves out" |
| The job is skipped by a condition that names another branch | "tested at each push", of the proposal | The sentence says that the job has no condition, and the scenario "The job on Linux" names it |

Asked:

- none

Dropped:

- These clauses belong to sentences that this unit does not change, and the scenarios that the main specs hold show them in part. They stay as they were: the `time` of the line of a removal and the `scheme` of the line of `plain` (the scenario "The lines of an add and a removal" names the other fields); "A command whose line cannot be written SHALL end with 1 and change nothing" for the key that a first add makes (the scenario "A record that cannot be written" names the file); "it stays when the write of the file fails after it" for a removal (the scenario "A write that fails after the line" names an add).
- "What the spec `runs-that-ask-another-device` says of these SHALL hold for an asking of a login as for a run": the things that no scenario of this requirement names are shown for a run by the scenarios of that spec, to which the sentence points. This unit rewords the count of one scenario of the requirement.

Not searched: the scenarios "A starter under a name of its own" and "A test that one system leaves out", and the words that this review added.

