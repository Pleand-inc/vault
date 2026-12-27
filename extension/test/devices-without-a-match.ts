import assert from "node:assert/strict";

import { changeTheConnection } from "chrome-vault/src/connection";
import type { Connection } from "chrome-vault/src/connection";
import { answeredWith, listOfDevices } from "chrome-vault/test/account-pages";
import { serverOfTheTests } from "chrome-vault/test/fake-server";
import {
  MatchingDevice,
  entryOf,
  firstDevice,
} from "chrome-vault/test/match-devices";

async function connectionIn(
  device: MatchingDevice,
  state: Connection["state"],
) {
  await changeTheConnection(device.holder(), (held) => {
    assert.ok(held);
    return { ...held, state };
  });
}

async function connectedAnd(prepare: (device: MatchingDevice) => unknown) {
  const { device } = await firstDevice(serverOfTheTests(), [
    entryOf("one", "a"),
  ]);
  await prepare(device);
  return device;
}

export async function devicesWithoutAMatch() {
  const unconnected = new MatchingDevice(serverOfTheTests());
  await unconnected.hold([entryOf("one", "a")]);
  return [
    unconnected,
    await connectedAnd((device) =>
      connectionIn(device, { kind: "waits", connectedBefore: false }),
    ),
    await connectedAnd((device) => connectionIn(device, { kind: "ended" })),
    await connectedAnd(async (device) => {
      const page = device.pages.page();
      const shown = listOfDevices(await page.load());
      const [row] = shown.rows;
      assert.ok(row);
      const end = `POST /api/devices/${row.id}/end` as const;
      device.fake.next(end, answeredWith(503));
      device.fake.next(end, answeredWith(503));
      await page.endADevice(shown, row);
    }),
    await connectedAnd((device) => {
      device.isLocked = true;
    }),
    await connectedAnd((device) => {
      device.vault = null;
    }),
    await connectedAnd((device) => {
      device.hostIsAway = true;
    }),
  ];
}
