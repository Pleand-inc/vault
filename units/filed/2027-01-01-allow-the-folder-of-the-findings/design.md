# Design

## Decisions

### `findings` may be missing

The check takes `findings` when it is there and does not ask for it.

Left out: `findings` as a twelfth folder that has to be there. The check would then fail in the branch that settles the last finding, and that branch would have to change the list again.

## Design levels

The unit touches the code level alone: one check of the repository.

## Scenario review

1 requirement with 4 scenarios was searched. The run returned 6 clauses, 1 of them not shown, and no behavior.

Ended: 2026-12-31T16:31:11Z

Cut:

- none

Added:

- none

Asked:

- none

Dropped:

- `findings` is at the root only while git tracks a finding. The sentence said more than the proposal, which says that the folder may be there and may be missing. It was reworded to that, and "The folder of the findings" shows both.

Not searched: the reworded sentence.
