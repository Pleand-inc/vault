# Proposal

## Why

`spec-units find` writes a thing that a unit met into `findings/<spec>/<requirement>.md` at the root of the repository. The list of the folders at the root does not name `findings`, so the first finding of the repository fails the check of that list.

A finding is removed when it is settled, and git tracks no empty folder. So `findings` is at the root while a finding is open, and gone after the last one.

## What Changes

- `findings` may be a folder at the root. It may also be missing.
- Each other folder of the list has to be there, and a folder that the list does not name is refused, as before.

## Capabilities

### New Capabilities

none

### Modified Capabilities

- `checks-of-the-extension`: the list of the folders at the root.

## Impact

- `extension/test/checks/folders-of-the-repository.test.ts`.
