import assert from "node:assert/strict";
import { test } from "node:test";

import {
  changePassword,
  readEntries,
  recoverWithRecoveryKey,
  rotateRecoveryKey,
  writeEntries,
} from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";
import { CredentialOfTheTests } from "chrome-vault/test/authenticators";
import { DeviceWithPasskeys } from "chrome-vault/test/passkey-pages";

const keyWithNeither = {
  id: "k2",
  title: "records",
  url: "https://staging.example.com/",
  password: "value of staging",
  kind: "key",
  scheme: "bearer",
} satisfies Entry;

const askedKey = {
  ...keyWithNeither,
  id: "k1",
  url: "https://example.com/",
  password: "value of production",
  environment: "production",
  level: "asked",
} satisfies Entry;

const changesOfNoEntry = {
  "another master password": async (device) =>
    device.put(
      await changePassword(device.file, device.dek, "new password 123"),
    ),
  "a new recovery key": async (device) =>
    device.put((await rotateRecoveryKey(device.file, device.dek)).vault),
  "a recovery": async (device) =>
    device.put(
      (
        await recoverWithRecoveryKey(
          device.file,
          device.recoveryKey,
          "brand new pass!",
        )
      ).vault,
    ),
  "a passkey that is added": (device) => device.add(),
  "a passkey that is taken out": async (device) => {
    const slot = await device.hold(new CredentialOfTheTests());
    assert.ok((await device.remove(slot)).isDone);
  },
} satisfies Record<string, (device: DeviceWithPasskeys) => Promise<unknown>>;

for (const [change, make] of Object.entries(changesOfNoEntry))
  test(`${change} leaves the environment and the level of a key, and gives none to a key with neither`, async () => {
    const device = new DeviceWithPasskeys();
    device.put(
      await writeEntries(device.file, device.dek, [askedKey, keyWithNeither]),
    );
    await device.open();
    const before = device.revision;

    await make(device);

    assert.ok(device.revision > before);
    assert.deepEqual(await readEntries(device.file, device.dek), [
      askedKey,
      keyWithNeither,
    ]);
  });
