# Design

## Context

- The submodule `spec-units` stands at `6ce6a5b`. The last two steps of the job `vault-key` of `.github/workflows/ci.yml` build it with cargo and run `spec-units/target/release/spec-units check`. The repository holds no `package.json` at its root, so the command stands in the workflow itself. No spec of the repository says how its specs are checked.
- The release `v0.1.0` of `Pleand-inc/spec-units` holds one archive for each of four systems and `SHA256SUMS`. At `a87386f`, `code-checks` holds `scripts/released-tool.ts`, `scripts/run-a-released-tool.ts` and `scripts/write-a-released-tool.ts`, which state and test how a file `released-tools.json` is read, where a program is kept, and what a refused download does. This unit states none of that again.
- The requirement "The root of the repository holds the folders of one list" names `spec-units` among twelve folders, and `extension/test/checks/folders-of-the-repository.test.ts` compares its list with what git tracks. `Cargo.toml` leaves `spec-units` out of the workspace. No setting of a lint or of a format names the folder: the lint and the format check run in `extension/`, and the check of comments is given a folder at each start.
- The submodule `code-checks` stands at `a27edfc`. Between it and `a87386f` its settings of the lint and of the format, `values/` and its `package.json`, which `extension/package-lock.json` describes, are the same, read from the difference of the two commits. The lint of Rust passes one form more, a closure of four parameters that is an argument of a call.
- The change touches the levels Code and Architecture of design.

## Decisions

### The repository names a release, and holds no submodule of the tool

- `released-tools.json` holds the entry `spec-units` at `0.1.0`, written by `write-a-released-tool.ts`. Its version and its four checksums are the pin, in place of the commit of the submodule.
- Reason: the built program then comes once for a computer, and a checkout and a run of `ci.yml` build nothing for the specs.
- Rejected: keeping the submodule beside the entry. The commit of the one and the version of the other would be two answers to which tool the repository uses.
- `code-checks` moves to `a87386f` and stays a submodule. Reason: that commit holds the scripts, and the extension is built from modules of `code-checks` in the checkout.

### The step that checks the specs keeps its place

- The last step of the job `vault-key` becomes `node code-checks/scripts/run-a-released-tool.ts spec-units check`. The step before it, which builds the tool, goes, and so does the line `exclude` of `Cargo.toml`, which held `spec-units` alone.
- Reason: the line kept a package that this repository built out of its workspace. Nothing builds it now, `members` names `crates/*` alone, and the folder that a checkout kept is a workspace of its own. The requirement on the workspace, whose `exclude` names no path under `crates/`, holds without the line.
- Rust stays on the runner, because the job checks the format and the lint of the crates.
- Rejected: a `package.json` at the root for a script of that name. It would hold nothing else.

### The job gets no step for the tool

- The step that runs the command takes the program.
- Reason: a step that only downloads would be a second place that names the tool.
- The job runs on `macos-latest`, for which the release holds a program for each of the two processors. The program for Linux needs the C library of Ubuntu 24.04 or a newer one, and no job on Linux starts the tool. Node of the version in `extension/.node-version` and the packages of `code-checks` are there before the step, for the other checks.
- The download needs no token, so the job names no secret, as the requirement "The jobs of `ci.yml` need no secret" asks.
- Cost: each run of the job downloads about 300 KB from GitHub, and a run fails when GitHub serves no release. The same run already fetches the repository and packages from the network.

### A folder that a checkout kept is left out, and not removed

- When a pull takes a submodule out, git leaves its folder in the checkout as files that it does not track. `.gitignore` gets `/spec-units/`.
- Reason: a checkout or a worktree in which somebody works now holds that folder, and goes on working after it takes this change in. The test of the folders at the root reads what git tracks, and the lint of Rust reads no file that git ignores.
- Rejected: a script that removes the folder, which would delete in a worktree in which somebody else works.
- Cost: the line names a folder that the repository no longer holds. A checkout may remove its folder at any time.

## How it is shown

- Tests in `extension/test/checks/` hold "The entry of the tool", the two scenarios on what git holds, the two on the step of the job, and the two on the folders at the root.
- "The checksums of the release" and "The specs of the branch" need the release from GitHub. The first is run once by hand when the entry is written, and the second is the step of the job.

## Design levels

| Question | Decision | Scenario |
| --- | --- | --- |
| Is the responsibility of a function or module clear? | `code-checks` takes and starts the program. The repository names it and starts the script | "The step of the job" |
| Are external values kept apart from internal assumptions? | The program is compared with the checksum of the entry before it runs, by the script of `code-checks` | "The entry of the tool", "The checksums of the release" |
| Does each function's success also hold on the combined path? | The job runs the command itself, on a computer that has no program yet | "The specs of the branch" |
| Who owns each piece of data and each rule? | `released-tools.json` owns the version of the tool, and the repository of the tool its specs and its code | "The entry of the tool", "No submodule of the tool" |
| Do dependencies point in the intended direction? | The repository depends on a release of the tool and on `code-checks`. Nothing of it reads a file of the repository of the tool | "No submodule of the tool", "The folders at the root" |
| What is compatible and what changed? | The specs are checked by the same command `check`. A checkout needs the network once for a computer in place of a build. A checkout that kept the folder works on | "A folder that a checkout kept" |
| How far does a partial failure reach? | A release that cannot be downloaded fails the one step that checks the specs, and neither a step before it nor another job | "The step of the job", "What the step may not hold" |
| Does a later step put right, in silence, what the product itself sent unfinished? | No. A file without the entry and a failed download end the command with a status other than 0, and nothing hides it | "What the step may not hold" |

## Scenario review

One run searched 4 requirements with 9 scenarios. It returned 15 clauses, 2 of them not shown (both in part), and 2 behaviors.

Ended: 2026-12-29T10:21:12Z

Cut:

- `checks-of-the-specs`: a new spec of three requirements, one behavior each: the entry of `released-tools.json`, what git holds of the tool, and the step of the job `vault-key` of `ci.yml`.
- `checks-of-the-extension`, "The root of the repository holds the folders of one list": nothing was cut. The list loses `spec-units`, and the scenario says eleven folders in place of twelve.
- Nothing was taken out.

Added:

| The clause that no scenario showed, or the behavior that every scenario passed | The sentence that forbids the behavior | What shows or rejects it now |
| --- | --- | --- |
| Behavior: a file under a folder `spec-units` below the root, such as `specs/spec-units/spec.md`, is ignored and left out of a commit, because the proposal wrote the pattern without a slash | "`.gitignore` gets `/spec-units/`", of this design. The proposal now writes the same pattern, and the requirement gets the sentence on the root alone | "A folder of that name below the root" |
| The job `vault-key` runs the command; an `if` of the job passed | | "What the step may not hold" reads the job |
| The command runs at the root; a `defaults` of the job or of the workflow passed | | "What the step may not hold" reads the job and the workflow |
| Behavior: with `continue-on-error` on the job, a failed check of the specs leaves the run of `ci.yml` passed | "SHALL fail when the command ends with a status other than 0", of the requirement, which gets the sentence on what neither the step, its job nor the workflow holds | "What the step may not hold" |

Asked:

- none

Dropped:

- none

Not searched: the scenario and the two sentences that this section names as added.
