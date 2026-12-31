import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import type { FurtherVault } from "chrome-vault/src/further-vault";
import type { HostRequest, HostResponse } from "chrome-vault/src/host";

type FurtherRequest = Extract<HostRequest, { type: `further-${string}` }>;

interface KeptFile {
  vault: FurtherVault;
  revision: string;
}

export const isAFurtherRequest = (
  request: HostRequest,
): request is FurtherRequest => request.type.startsWith("further-");

const refused = (error: string) =>
  ({ ok: false, error }) satisfies HostResponse;

export class FurtherFilesOfTheHost {
  readonly asked = new Array<FurtherRequest>();
  readonly unread = new Array<string>();
  isOfAnEarlierVersion = false;
  refusesWrites = false;
  private readonly kept = new Map<string, KeptFile>();

  put(vault: FurtherVault) {
    this.kept.set(vault.id, {
      vault: structuredClone(vault),
      revision: randomUUID(),
    });
  }

  takeAway(id: string) {
    this.kept.delete(id);
  }

  vaults() {
    return [...this.kept.values()]
      .map(({ vault }) => vault)
      .toSorted((one, other) => one.createdAt.localeCompare(other.createdAt));
  }

  vaultOf(id: string) {
    const file = this.kept.get(id);
    assert.ok(file, `the host keeps no further file ${id}`);
    return file.vault;
  }

  writes() {
    return this.asked.filter(({ type }) => type === "further-write").length;
  }

  answer(request: FurtherRequest) {
    this.asked.push(structuredClone(request));
    if (this.isOfAnEarlierVersion) return refused("unknown-type");
    if (request.type === "further-list")
      return {
        ok: true,
        furtherVaults: this.vaults().map(({ id }) => id),
        unread: [...this.unread],
      } satisfies HostResponse;
    if (request.type === "further-read")
      return {
        ok: true,
        vault: null,
        revision: null,
        ...structuredClone(this.kept.get(request.furtherVault)),
      } satisfies HostResponse;
    return this.written(request);
  }

  private written({
    vault,
    baseRevision,
  }: Extract<FurtherRequest, { type: "further-write" }>) {
    if (this.refusesWrites) return refused("io");
    if ((this.kept.get(vault.id)?.revision ?? null) !== baseRevision)
      return refused("conflict");
    this.put(vault);
    return {
      ok: true,
      revision: this.kept.get(vault.id)?.revision ?? null,
    } satisfies HostResponse;
  }
}
