import assert from "node:assert/strict";

import {
  newFurtherVault,
  newKeyOfAVault,
  openedFurtherVault,
} from "chrome-vault/src/further-vault";
import type { KeyOfAVault } from "chrome-vault/src/further-vault";
import { readEntries, writeEntries } from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";
import {
  DeviceOfTheTests,
  codeGivenOn,
  keyToKeep,
  listOfDevices,
} from "chrome-vault/test/account-pages";
import type { ServerOfTheTests } from "chrome-vault/test/fake-server";
import type { FurtherFilesOfTheHost } from "chrome-vault/test/further-files-of-the-host";
import { accountAtHome } from "chrome-vault/test/further-vaults";
import type { MatchingDevice } from "chrome-vault/test/match-devices";

export const { address: addressAtHome } = accountAtHome;

export function takeAnyAddressOn(fake: ServerOfTheTests) {
  Object.assign(fake.settings, { mailDomain: undefined });
  return fake;
}

type DeviceWithAFirstFile = Pick<MatchingDevice, "dek" | "file" | "pages">;

export const keyOfTheFirstOn = (
  device: Pick<DeviceWithAFirstFile, "dek" | "file">,
) =>
  ({
    vault: device.file().id,
    keyOfTheFile: device.dek,
  }) satisfies KeyOfAVault;

export async function endThisDeviceOn(pages: DeviceOfTheTests) {
  const page = pages.page();
  const list = listOfDevices(await page.load());
  const row = list.rows.find(({ isThisDevice }) => isThisDevice);
  assert.ok(row);
  await page.endADevice(list, row);
}

export class FurtherAccountOfADevice {
  readonly own = newKeyOfAVault();
  readonly pages: DeviceOfTheTests;
  private readonly device: DeviceWithAFirstFile;
  private readonly host: FurtherFilesOfTheHost;

  constructor(
    device: DeviceWithAFirstFile,
    host: FurtherFilesOfTheHost,
    { fake, address }: { fake: ServerOfTheTests; address: string },
  ) {
    this.device = device;
    this.host = host;
    this.pages = new DeviceOfTheTests(fake);
    this.pages.address = address;
    this.pages.holder = {
      kind: "open",
      ...this.own,
      storage: device.pages.storage,
    };
  }

  get id() {
    return this.own.vault;
  }

  holder() {
    const { holder } = this.pages;
    assert.ok(holder.kind === "open");
    return holder;
  }

  async hold(entries: Entry[]) {
    const { fake, address } = this.pages;
    this.host.put(
      await writeEntries(
        await newFurtherVault(this.own, keyOfTheFirstOn(this.device), {
          server: fake.settings.address,
          address,
        }),
        this.own.keyOfTheFile,
        entries,
      ),
    );
  }

  async connect() {
    const { page, screen } = await codeGivenOn(this.pages);
    const shown = keyToKeep(screen);
    listOfDevices(await page.confirmKept(shown, true));
    return shown.key;
  }

  end() {
    return endThisDeviceOn(this.pages);
  }

  fileOnTheHost() {
    return this.host.vaultOf(this.id);
  }

  entries() {
    return readEntries(this.fileOnTheHost(), this.own.keyOfTheFile);
  }

  onTheServer() {
    const { fake, address } = this.pages;
    return fake.personOf(address).entries;
  }

  opened() {
    return openedFurtherVault(this.fileOnTheHost(), this.device.dek);
  }
}

export async function connectedFurtherAccountOn(
  device: DeviceWithAFirstFile,
  host: FurtherFilesOfTheHost,
  entries: Entry[],
) {
  const { fake } = device.pages;
  const further = new FurtherAccountOfADevice(device, host, {
    fake: takeAnyAddressOn(fake),
    address: addressAtHome,
  });
  await further.hold(entries);
  await further.connect();
  return further;
}
