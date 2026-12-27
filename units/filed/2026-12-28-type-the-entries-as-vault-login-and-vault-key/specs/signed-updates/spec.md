## MODIFIED Requirements

### Requirement: An installed vault of an earlier release becomes one of this repository

A `vault` of the release `1.0.45`, which was written in Go, SHALL update itself by `vault update install` to a release of this repository when its source holds one that is signed with the key that it knows. The file of the vault, the configuration and the registration of the host SHALL stay, and the extension SHALL go on without a step of the person.

#### Scenario: macOS

- **WHEN** the installed `1.0.45` on macOS, whose person named a file with `vault file use` and set a source and a token, applies a bundle of this repository with the version `1.1.9`
- **THEN** `vault version` prints `1.1.9`, `vault file where` names the file that it named before, `vault login list` opens it, the configuration file and the registration of the host have the bytes that they had, and the extension reads the file

#### Scenario: Windows

- **WHEN** the installed `1.0.45` on Windows, with the same settings, applies an installer of this repository with the version `1.1.9`
- **THEN** `vault version`, `vault file where`, `vault login list` and the extension give what they give on macOS, the configuration file has the bytes that it had, and the registry names the registration that it named, with the same program and the same origin
