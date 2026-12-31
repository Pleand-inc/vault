import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import type { OpenVault } from "chrome-vault/src/connection";
import type { HostRequest } from "chrome-vault/src/host";
import { z } from "chrome-vault/src/schemas";
import type { DeviceOfTheTests } from "chrome-vault/test/account-pages";
import { MacOfTheTests } from "chrome-vault/test/mac-of-the-tests";
import { boxOpenedByNode } from "chrome-vault/test/match-devices";
import type { FurtherAccountOfADevice } from "chrome-vault/test/two-accounts";

type CopyOfTheSettings = Extract<
  HostRequest,
  { type: "asking-device-settings" }
>;

export const hostsThatTakeNoCopy = [
  ["knows no such request", { ok: false, error: "unknown-type" }],
  ["never answers", "never"],
  ["ends without an answer", "none"],
] as const;

export function macWithTheCommandsOf(device: DeviceOfTheTests) {
  const mac = new MacOfTheTests();
  device.mac = mac;
  const askingDevice = mac.holdsTheConnectionOf(
    device.addressOfTheServer,
    device.fake.personOf(device.address).id,
  );
  return { mac, askingDevice };
}

export const connectionToAFurtherAccountOn = (
  mac: MacOfTheTests,
  { id, pages }: Pick<FurtherAccountOfADevice, "id" | "pages">,
) =>
  mac.holdsTheConnectionOf(
    pages.addressOfTheServer,
    pages.fake.personOf(pages.address).id,
    id,
  );

function macHolding(server: string, person: string) {
  const mac = new MacOfTheTests();
  mac.holdsTheConnectionOf(server, person);
  return mac;
}

export function macsOfNoAccountOf(device: DeviceOfTheTests) {
  const { id: person } = device.fake.personOf(device.address);
  return {
    "without a connection": new MacOfTheTests(),
    "of another person": macHolding(device.addressOfTheServer, randomUUID()),
    "of another server": macHolding("https://another.company.example", person),
  };
}

export function copyOpened(
  { keyOfTheFile, vault }: Pick<OpenVault, "keyOfTheFile" | "vault">,
  copy: CopyOfTheSettings | undefined,
  askingDevice = copy?.device,
) {
  assert.ok(copy);
  return z
    .unknown()
    .parse(
      JSON.parse(
        boxOpenedByNode(
          keyOfTheFile,
          copy.settings,
          `vault-key/settings-of-the-keys/v1/${vault}/${askingDevice}`,
        ),
      ),
    );
}
