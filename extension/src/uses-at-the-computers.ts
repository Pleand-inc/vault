import {
  nameUnderASeal,
  sealsOfAskingDevices,
} from "chrome-vault/src/account-keys";
import { macThatIsNotConfirmed } from "chrome-vault/src/account-words";
import { AsksOfAMatch } from "chrome-vault/src/asks-of-a-match";
import type { AsksOfADevice } from "chrome-vault/src/asks-of-a-match";
import { connectedDeviceOf } from "chrome-vault/src/connection";
import type { OpenVault } from "chrome-vault/src/connection";
import type { Bytes } from "chrome-vault/src/crypto";
import {
  computersWereNotRead,
  noComputers,
} from "chrome-vault/src/messages-of-the-uses";
import type {
  UseAtAComputer,
  UsesAtTheComputers,
} from "chrome-vault/src/messages-of-the-uses";
import { WayWithALimit } from "chrome-vault/src/server";
import { usesOfTheAllowedKeys } from "chrome-vault/src/server-of-allowed-keys";
import { askingDevicesOf } from "chrome-vault/src/server-of-asking-devices";
import { Stopped } from "chrome-vault/src/stopped";

const timeZoneOfThisDevice = () =>
  Intl.DateTimeFormat().resolvedOptions().timeZone;

async function namesOfTheComputers(asks: AsksOfAMatch, keyOfTheAccount: Bytes) {
  const answer = await asks.asked((device) =>
    askingDevicesOf(asks.server, device),
  );
  if (answer.kind !== "taken") return null;
  const names = new Map<string, string | null>();
  for (const computer of answer.body.devices)
    names.set(
      computer.id,
      await nameUnderASeal(keyOfTheAccount, computer, sealsOfAskingDevices),
    );
  return names;
}

async function readBy(asks: AsksOfAMatch, keyOfTheAccount: Bytes) {
  const uses = await asks.asked((device) =>
    usesOfTheAllowedKeys(asks.server, device, timeZoneOfThisDevice()),
  );
  if (uses.kind === "refused" && uses.status === 404) return noComputers;
  if (uses.kind !== "taken") return computersWereNotRead;
  const days = uses.body.value;
  const names =
    days.length === 0
      ? new Map<string, string | null>()
      : await namesOfTheComputers(asks, keyOfTheAccount);
  if (names === null) return computersWereNotRead;
  return {
    kind: "read",
    lines: days.map(
      ({ entry, askingDevice, firstAt, lastAt, times }) =>
        ({
          entry,
          from: names.get(askingDevice) ?? macThatIsNotConfirmed,
          first: firstAt.toISOString(),
          last: lastAt.toISOString(),
          times,
        }) satisfies UseAtAComputer,
    ),
  } satisfies UsesAtTheComputers;
}

export async function usesAtTheComputersOf(
  device: AsksOfADevice,
  holder: OpenVault,
) {
  const connected = await connectedDeviceOf(holder);
  if (connected === null) return noComputers;
  const way = new WayWithALimit(device.way);
  try {
    return await readBy(
      new AsksOfAMatch({ ...device, way }, connected),
      connected.keyOfTheAccount,
    );
  } catch (error) {
    if (error instanceof Stopped) return computersWereNotRead;
    throw error;
  } finally {
    way.close();
  }
}
