## REMOVED Requirements

### Requirement: The commands of the Mac get no settings of a further account

## ADDED Requirements

### Requirement: The commands of the Mac get the settings of each account in its connection

What the spec `settings-on-a-mac` says of the moments at which the extension hands the settings over SHALL hold for each connected account of the device by itself, with the connection of the commands of that account. The copy of a further account SHALL be sealed with the key of its file and bound to the identifier of that file, and SHALL go to the host with that identifier as `furtherVault`.

#### Scenario: A looser setting of a further account

- **WHEN** the commands are connected to both accounts, and the person confirms 30 days for the usual keys of the further account on the options page
- **THEN** the host got one `asking-device-settings` after the confirmation, with the `furtherVault` and the asking device of the further account, and its copy opens with the key of the further file, the identifier of that file and that asking device, and holds 30 days as `usual`

#### Scenario: An opening of the popup

- **WHEN** the commands are connected to the further account alone, and the popup is opened with the open vault while no approval waits, and in another run they are connected to both accounts
- **THEN** in the first run the host got one `asking-device-settings`, for the further account, and in the other one for each account

#### Scenario: A setting that changed on the server of a further account

- **WHEN** the commands are connected to both accounts, the popup stands open with a card of the further account, the person sets 1 hour for the usual keys of that account elsewhere, and the popup asks for the approvals three times after it
- **THEN** the host got one `asking-device-settings` after the change, with the `furtherVault` of the further account, and its copy holds 1 hour as `usual`

#### Scenario: Commands that are connected from the page of a further account

- **WHEN** the person connects the commands on the page of the further account
- **THEN** the host got one `asking-device-settings` after `asking-device-connect`, for the further account and with the new asking device
