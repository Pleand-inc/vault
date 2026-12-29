# Proposal

## Why

The repository holds `spec-units`, the tool that keeps its specs, as a git submodule and builds it with cargo: once in each checkout, and once in each run of `ci.yml`. The tool now has releases with the built program for macOS and Linux (`v0.1.0` on 2026-12-29), and `code-checks` holds the scripts that take the program of a named release once for a computer.

## What Changes

- **`released-tools.json` at the root names the version of `spec-units`**, with the checksums of its four archives. The repository holds no submodule `spec-units`, and the list of the folders at its root holds eleven.
- **The specs are checked with `node code-checks/scripts/run-a-released-tool.ts spec-units check`**, in the job `vault-key` of `ci.yml` and on a computer. The step that builds the tool goes.
- A checkout that kept the folder `spec-units/` from the time of the submodule goes on working: git leaves the folder out.
- The submodule `code-checks` moves from `a27edfc` to `a87386f`, which holds the scripts.

What this does not do:

- It changes nothing of `vault`, of the extension or of the app, and no file that is installed.
- It changes no command of `spec-units`.
- It does not take `code-checks` as a release: that stays a submodule.
- It opens no pull request for a newer version of the tool.

## Capabilities

### New Capabilities

- `checks-of-the-specs`: which version of `spec-units` the repository uses, that git holds nothing of the tool, and which step of `ci.yml` checks the specs.

### Modified Capabilities

- `checks-of-the-extension`: the list of the folders at the root of the repository.

## Impact

- `.gitmodules` and the entry of the submodule `spec-units`; `released-tools.json`, new; `.gitignore`, which gets the folder of the root as `/spec-units/`; the submodule `code-checks`.
- `.github/workflows/ci.yml` and `Cargo.toml`.
- `extension/test/checks/`: the list of `folders-of-the-repository.test.ts`, and the tests of the new requirements.
- The first check of the specs on a computer, and each run of the job on GitHub, downloads about 300 KB from GitHub.
