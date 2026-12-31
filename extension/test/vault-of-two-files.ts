import assert from "node:assert/strict";

import { bytesToB64 } from "chrome-vault/src/crypto";
import type { HostRequest, HostResponse } from "chrome-vault/src/host";
import {
  createVault,
  readEntries,
  validateVault,
  writeEntries,
} from "chrome-vault/src/vault";
import type { Entry, Vault } from "chrome-vault/src/vault";
import {
  files,
  hostThatEnded,
  openTheVault,
} from "chrome-vault/test/background-that-asks";
import {
  FurtherFilesOfTheHost,
  isAFurtherRequest,
} from "chrome-vault/test/further-files-of-the-host";
import { furtherVaultWith } from "chrome-vault/test/further-vaults";

const { vault: vaultWithoutEntries, dek } = await createVault(
  "correct horse battery",
  [],
);
const furtherVault = await furtherVaultWith([], {
  vault: vaultWithoutEntries.id,
  keyOfTheFile: dek,
});

export class VaultOfTwoFiles {
  readonly further = new FurtherFilesOfTheHost();
  readonly nameOfTheFurtherFile = furtherVault.own.vault;
  readonly asked = new Array<HostRequest>();
  isAway = false;
  private vault: Vault;
  private dek = dek;
  private writes = 0;

  constructor() {
    this.vault = vaultWithoutEntries;
    files.answer = (message) => this.answer(message);
  }

  open() {
    return openTheVault(bytesToB64(this.dek));
  }

  takesItsPlaceAgain() {
    this.vault = vaultWithoutEntries;
    this.dek = dek;
  }

  async givesItsPlaceToAnotherOne() {
    const another = await createVault("another horse battery", []);
    this.vault = another.vault;
    this.dek = another.dek;
    this.writes += 1;
    this.further.takeAway(this.nameOfTheFurtherFile);
  }

  async hold(entries: Entry[], further: Entry[] = []) {
    this.vault = await writeEntries(this.vault, this.dek, entries);
    this.writes += 1;
    this.further.put(
      await writeEntries(
        furtherVault.vault,
        furtherVault.own.keyOfTheFile,
        further,
      ),
    );
  }

  entries() {
    return readEntries(this.vault, this.dek);
  }

  entriesOfTheFurtherFile() {
    return readEntries(
      this.further.vaultOf(this.nameOfTheFurtherFile),
      furtherVault.own.keyOfTheFile,
    );
  }

  private answer(message: HostRequest) {
    this.asked.push(structuredClone(message));
    if (this.isAway) return hostThatEnded satisfies HostResponse;
    if (isAFurtherRequest(message)) return this.further.answer(message);
    if (message.type === "write") {
      assert.equal(message.baseRevision, this.revision());
      this.vault = validateVault(message.vault);
      this.writes += 1;
    }
    return {
      ok: true,
      vault: message.type === "read" ? structuredClone(this.vault) : undefined,
      revision: this.revision(),
      location: "",
    } satisfies HostResponse;
  }

  private revision() {
    return `r${this.writes}` as const;
  }
}
