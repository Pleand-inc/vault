# Ask the server by the guide

## Why

The calls of the server of the vault follow one guide, the [Microsoft Azure REST API Guidelines](https://github.com/microsoft/api-guidelines/blob/vNext/azure/Guidelines.md). The server answers at four addresses of that guide beside four of before, and its refusals hold `error` with a code and a message beside `reason`. The extension still asks at the addresses of before, and two readers take the reason of a refusal from `reason` alone. As long as they do, the server can close neither.

## What Changes

- The extension asks at four other addresses:

  | Before | After this unit |
  | --- | --- |
  | `POST /api/companies/<company>/root` with `grant.id` in the body | `PUT /api/companies/<company>/roots/<grant>` without it |
  | `POST /api/companies/<company>/devices/<device>/end` | `POST /api/companies/<company>/devices/<device>:end` |
  | `POST /api/devices/<id>/end` | `POST /api/devices/<id>:end` |
  | `POST /api/asking-devices/<id>/end` | `POST /api/asking-devices/<id>:end` |

- The extension takes the answer 200 to a root as it takes 201. The server gives 200 to a root that it took before from the same device with the same grant.
- The extension and `vault key` read a refusal that holds `error` with a code, `reason`, or both.
- `docs/requests-of-the-server.md` gives the new addresses and both forms of a refusal, and says who still asks at the addresses of before.

What a person sees stays as it is.

What is not in this unit:

- `PUT /api/keys/recovery`, `PUT /api/keys/admission` and `DELETE /api/keys/admission`, for which the server has no other address.
- The app for iPhone. It ends itself at `POST /api/devices/<id>/end`.
- The closing of an address of before, which the server decides. The programs that people have installed ask there until they are updated.

What this unit accepts:

- **A server without the four addresses.** At such a server the extension ends no device and makes no root. The extension does not ask at the address of before when the new one is refused.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `account-of-a-device`: the address of the end of a device, the signature over an address with `:end`, and the two forms of a refusal.
- `connection-of-the-commands`, `approvals-in-the-extension`: the address of the end of an asking device.
- `entries-of-a-company`: the address and the body of a root, its answer 200, and the address of the end of an enrollment.
- `runs-that-ask-another-device`: the two forms of a refusal.

## Impact

- `extension/src/server.ts`, `extension/src/server-of-companies.ts`, `extension/src/server-of-asking-devices.ts` and `crates/vault-key/src/approvals.rs`, with their tests and the server of the tests.
- `docs/requests-of-the-server.md`.
- No format of a file and nothing that is kept on a device changes.
