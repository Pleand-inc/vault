## MODIFIED Requirements

### Requirement: The root of the repository holds the folders of one list

The folders at the root of the repository that git tracks, a submodule among them, SHALL be `.cargo`, `.github`, `code-checks`, `crates`, `docs`, `extension`, `ios`, `scripts`, `specs`, `test-vectors` and `units`, and no other but `findings`, which holds the findings of `spec-units` and may be missing. git SHALL track no symbolic link at the root.

#### Scenario: The folders at the root

- **WHEN** the paths that git tracks in the repository are read
- **THEN** the folders at its root are those eleven, with or without `findings`, and none of the eleven is missing

#### Scenario: The folder of the findings

- **WHEN** the check of the list is given the eleven folders, and in another run the eleven and `findings`
- **THEN** it finds no fault in either

#### Scenario: A folder that is missing or that the list does not name

- **WHEN** the check of the list is given `findings` and the eleven without `docs`, and in another run the eleven and `tools`
- **THEN** it names `docs` as missing in the first, and `tools` as a folder that the list does not name in the second

#### Scenario: A link at the root

- **WHEN** the paths that git tracks at the root are read with their kinds
- **THEN** none is a symbolic link
