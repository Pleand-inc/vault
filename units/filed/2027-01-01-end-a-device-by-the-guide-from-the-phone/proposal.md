# End a device by the guide from the phone

## Why

The server of the vault ends a device at `POST /api/devices/<id>:end`, an address of the [Microsoft Azure REST API Guidelines](https://github.com/microsoft/api-guidelines/blob/vNext/azure/Guidelines.md), and still answers at `POST /api/devices/<id>/end`, the address of before. The extension asks at the new one. The app for iPhone still ends itself at the address of before, so the server cannot close that address.

## What Changes

- An app for iPhone whose key is gone ends itself at `POST /api/devices/<id>:end`.
- `docs/requests-of-the-server.md` names the app for iPhone no longer as one that asks at an address of before, but for an app that was installed earlier.

What a person sees stays as it is.

What is not in this unit: the closing of the address of before, which the server decides.

What this unit accepts: at a server without the new address, an app whose key is gone is connected again, and the list of the devices keeps the iPhone until the person ends it there. The app does not regard the answer, before this unit as after it.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `connection-of-a-phone`: the address at which the app ends itself.

## Impact

- `ios/VaultCore/Sources/VaultCore/Listings.swift`, with its test and the server of the tests.
- `docs/requests-of-the-server.md`.
- Nothing that is kept on a device changes.
