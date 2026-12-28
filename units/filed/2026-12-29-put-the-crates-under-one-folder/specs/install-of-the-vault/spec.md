## MODIFIED Requirements

### Requirement: The program for macOS is built for macOS 11 and later

`vault` for macOS SHALL be built for macOS 11 as the lowest version, for both processors, the part that is written in Swift and the part that is written in Rust alike.

#### Scenario: The lowest version of both processors

- **WHEN** `scripts/bundle-macos.sh build` ran, and the load commands of the `vault` of each bundle, and of each processor of the `vault` that the installer holds, are read
- **THEN** each names macOS 11.0 as the lowest version

#### Scenario: The lowest version of the part in Swift

- **WHEN** `scripts/bundle-macos.sh build` ran, and the load commands of each object file that the Swift compiler made of `crates/vault/presence/main.swift`, for the one processor and for the other, are read
- **THEN** each names macOS 11.0 as the lowest version
