import {
  agreementsOf,
  agreementsOfTheCompanies,
  digestOf,
} from "chrome-vault/src/agreements";
import type {
  OpenVault,
  StorageOfAConnection,
} from "chrome-vault/src/connection";
import { FileOfAMatch, openedFileOf } from "chrome-vault/src/file-of-a-match";
import type { DeviceWithAFile } from "chrome-vault/src/file-of-a-match";
import type { WhatAMatchReached } from "chrome-vault/src/match";
import { isOverTheSize } from "chrome-vault/src/match-plan";
import type { ClockOfAChange } from "chrome-vault/src/steps-of-a-change";
import type { Entry } from "chrome-vault/src/vault";
import { plain } from "code-checks/values/kind";

export interface DeviceThatChanges extends DeviceWithAFile, ClockOfAChange {
  local: StorageOfAConnection;
  match: () => Promise<WhatAMatchReached>;
}

export type StandWithTheAccount = "agreed" | "refused" | "open";

const changedEntries = (before: Entry[], after: Entry[]) => ({
  entries: after,
  isChanged:
    after.length !== before.length ||
    after.some((entry, at) => entry !== before[at]),
});

export const isInAPlaceReached = (
  { company }: Entry,
  { companies }: WhatAMatchReached,
) => company === undefined || companies.includes(company);

export async function openedOn(device: DeviceThatChanges) {
  const keyOfTheFile = await device.keyOfTheFile();
  if (keyOfTheFile === null) return null;
  const opened = await openedFileOf(device, keyOfTheFile);
  if (opened === null) return null;
  return {
    kind: "open",
    keyOfTheFile,
    vault: opened.vault.id,
    storage: device.local,
  } satisfies OpenVault;
}

export class FileOfAChange {
  readonly holder: OpenVault;
  private readonly device: DeviceThatChanges;

  constructor(device: DeviceThatChanges, holder: OpenVault) {
    this.device = device;
    this.holder = holder;
  }

  now() {
    return new Date(plain(this.device.now()));
  }

  entries() {
    return this.file().entries();
  }

  change(next: (entries: Entry[]) => Entry[]) {
    return this.file().change(async (entries) =>
      changedEntries(entries, next(entries)),
    );
  }

  async standOf(entry: Entry, { notTaken }: WhatAMatchReached) {
    if ((await this.agreedDigestOf(entry)) === (await digestOf(entry)))
      return "agreed" satisfies StandWithTheAccount;
    return notTaken.includes(entry.id) || isOverTheSize(entry)
      ? ("refused" satisfies StandWithTheAccount)
      : ("open" satisfies StandWithTheAccount);
  }

  private file() {
    return new FileOfAMatch(this.device, this.holder.vault);
  }

  private async agreedDigestOf({ id, company }: Entry) {
    const agreements =
      company === undefined
        ? await agreementsOf(this.holder)
        : (await agreementsOfTheCompanies(this.holder))[company];
    return agreements?.[id]?.digest;
  }
}
