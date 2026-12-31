## ADDED Requirements

### Requirement: The extension tells in its own words that it finds no host

When Chrome answers that the host is not registered, the popup and the settings page SHALL say that they are not connected and which command connects them, and SHALL show nothing of the sentence of Chrome. Another reason that Chrome gives SHALL stand below the command. They need not say how to get the program, because the extension is installed with it.

#### Scenario: A computer without a registration

- **WHEN** the popup and the settings page are opened where no host is registered
- **THEN** both say `vault 앱과 연결되지 않았어요` with `vault chrome connect`, and neither shows `Specified native messaging host not found.`

#### Scenario: A host that ends

- **WHEN** the popup and the settings page are opened, and Chrome answers `Native host has exited.`
- **THEN** both say `vault 앱과 연결되지 않았어요` with `Native host has exited.` below the command
