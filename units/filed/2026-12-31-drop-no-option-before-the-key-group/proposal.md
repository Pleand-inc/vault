# Proposal

## Why

An option stands before or after its command: `vault --dir D chrome connect` and `vault chrome connect --dir D` do the same. At the acts of `vault key` without `--vault` it does not. `vault` reads the options before `key`, and hands the act the words after it alone:

```zsh
vault --environment staging key run records VALUE -- node send.js
```

starts the command with the key `records` that has no environment, and says nothing of `staging`. A person or a script that wrote the environment gets another key than the one that was asked for. `vault --environment staging key remove records` takes that other key out.

## What Changes

- **An option before `key` reaches the act.** Where the act takes the option among its words, the option has the same effect before `key`: `--scheme`, `--url`, `--environment`, `--until` and `--access-key-id` at `vault key add`, `--environment` at `vault key remove`, `--environment` and `--then` at `vault key run` and `vault key stand`, `--last` at `vault key record`.
- **An option that the act does not take is refused.** `vault --scheme bearer key run …` and `vault --environment staging key list` name the option, end with 64 and do nothing.
- `--until`, `--access-key-id`, `--then` and `--last` before `key`, which `vault` refused until now as options that it does not know, are read there at an act without `--vault`. Everywhere else `vault` goes on refusing them.

What stays as it is:

- The three acts with `--vault`, which read an option at each place, and for which one that only another command uses counts for nothing.
- `vault <options> key` without an act, with a word of the help, and with a word that is no act.
- `--vault` before `key`, which `vault` refuses, and `--key`, which ends with the line of the new option.
- The words after an act, which the act alone reads.
- The options before `otp`. They are left out of this unit: `vault otp` takes no option, and `vault` drops one before `otp` as it did.

## Capabilities

### New Capabilities

none

### Modified Capabilities

- `keys-for-commands`: what an option before `key` does at an act without `--vault`.

## Impact

- `crates/vault/src/command_line.rs` and its tests, and one file of scenarios under `crates/vault/tests/keys`.
- A command line that wrote an option before `key` and went on without it now takes the option, ends with 64 where the act does not take it, or ends with 2 where the act refuses it, as it does an option that also stands after it.
