## MODIFIED Requirements

### Requirement: The root of the repository holds the folders of one list

The folders at the root of the repository that git tracks, a submodule among them, SHALL be `.cargo`, `.github`, `code-checks`, `crates`, `docs`, `extension`, `ios`, `scripts`, `specs`, `test-vectors` and `units`, and no other. git SHALL track no symbolic link at the root.

#### Scenario: The folders at the root

- **WHEN** the paths that git tracks in the repository are read
- **THEN** the folders at its root are those eleven, and none of them is missing

#### Scenario: A link at the root

- **WHEN** the paths that git tracks at the root are read with their kinds
- **THEN** none is a symbolic link
