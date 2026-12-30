# Proposal

## Why

A person sets on the web of the vault how often the vault asks before a key is used, and which types of keys are important. The extension follows these settings for each key that it approves for a connected Mac.

The Mac itself does not. When it asks its own fingerprint, because the server is not reached, and when a person opens its keys with a code of an authenticator app, the keys open for `keyMinutes` and `askedMinutes` of a file on that Mac, a day at the most, and which types are important is fixed in the program. A person who set 30 days gives a code every day, and one who made `사용료` important is not asked for such a key.

After this unit a touch and a code on a connected Mac open each key for the time that its owner set.

## What Changes

- **The extension hands its Mac the settings that it follows**, sealed with the key of the vault: when its popup shows the open vault, after a reading that changed them, after a person confirmed a looser one, and after it connected the commands. What waits for a confirmation is not handed over, so that one confirmation in the extension is enough for its Mac.
- **The popup reads the settings when it opens** on a connected Mac, also without a card, so that a person who uses codes alone gets a change.
- **The Mac keeps the sealed copy beside its connection** and opens it with the key that a touch or a code gives. A copy of another vault or of another connection opens nothing.
- **A usual key opens for the period of its owner**, by a touch and by a code. Two owners can have two ends.
- **An important key that a touch approved opens for the period of its owner**, and no longer closes when the usual ones do. With each use it is open to the run that asked alone.
- **An important key that a code opened opens for the period of its owner.** With each use it opens for 15 minutes, because a run cannot ask for a code by itself.
- **A key that the vault changes by itself** opens for 7 days at the most, as in the extension.
- **The types that the owner made important count** for the runs, and for `vault key list --vault` and `vault key add --vault`.
- **A Mac without a copy that opens** follows the starting settings: 8 hours, 15 minutes and the four types.
- **`vault key state` tells each end** when the keys end at different times.
- **`vault key stand`** asks again when the first of its keys ends, and leaves the others open.

What this unit does not build:

- Anything for a computer whose commands are not connected, WSL among them. It goes on with `vault-key.json` and the four fixed types.
- A reading of the settings by the commands themselves.
- A closing of keys that are open when a setting becomes stricter.
- A change of the settings with a command.
- The minutes of a login, and the keys that a program adds.

## Capabilities

### New Capabilities

- `settings-on-a-mac`: how the settings reach the commands of a connected Mac, what the Mac keeps, for how long a touch and a code open each key there, and what the commands say of it.

### Modified Capabilities

- `settings-of-the-keys`: the settings are read at an opening of the popup on a connected Mac too.
- `keys-for-commands`: the Purpose points to the new spec for a connected Mac, the table of the types holds for the other computers, and `part asking-device` takes `settings`.

## Impact

- `extension/`: the reading at an opening of the popup in `popup/popup.ts` and `src/approvals.ts`, the copy in a module of its own beside `src/kept-settings-of-the-keys.ts`, the request in `src/host.ts` and `src/commands-of-the-mac.ts`, and the hand-over after a confirmation and after `src/connected-macs.ts` connected the commands.
- `crates/vault-file`: the form of the settings, the opening of a copy, and the importance of the types from the settings of an owner.
- `crates/vault-key`: the file of the copy in `places.rs` and `connection.rs`, the fifth act of `part asking-device` in `acts.rs`, the ends of the keys in `opening.rs`, `hold.rs`, `keys.rs`, `vault_file.rs`, `choosing.rs` and `desk.rs`, and the lines of `state.rs` with their fields in `protocol.rs`.
- `crates/vault`: the word in `host/commands_of_the_mac.rs`, and the importance of the types in `commands/session.rs`.
- `test-vectors/settings-on-a-mac.json`, read by the tests of both sides.
- `README.md` and `extension/README.md`: which time counts where, that a change on the web counts on a Mac after its extension was opened once, that a restart asks again, and that `keyMinutes` and `askedMinutes` no longer count on a connected Mac. `docs/decisions.md` gets the decisions.
- No format of the file of the vault, no request to the server, no permission of the extension and no dependency changes.
