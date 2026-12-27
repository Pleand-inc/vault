## MODIFIED Requirements

### Requirement: The host writes over no change that the extension did not read

For a `baseRevision` that is not that of the file, the host SHALL answer `conflict` with the revision of the file, and for a `baseRevision` where there is no file any more, `conflict` without one. It SHALL write nothing then. A `write` without `baseRevision` SHALL count as one with `null`.

#### Scenario: A change of another program

- **WHEN** `vault login add` adds an entry after the extension read V, and the host gets `write` with R, and in another run with `null`
- **THEN** both answers are `conflict` with the revision that the file has now, and the file stays as `vault login add` wrote it

#### Scenario: A file that went

- **WHEN** V is deleted, and the host gets `write` with R
- **THEN** the answer is `conflict` without a revision, and there is no file

#### Scenario: No revision in the request

- **WHEN** the host gets `write` with a vault and without `baseRevision` where V is, and in another run where there is no file
- **THEN** the first answer is `conflict` with R and V stays, and the second has `ok` true and the file holds the vault

#### Scenario: Two writes at once

- **WHEN** two hosts get `write` with R at the same time
- **THEN** one answers `ok` true and the other `conflict`
