import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";

import {
  agreementsOf,
  digestOf,
  keepTheAgreements,
} from "chrome-vault/src/agreements";
import type { Agreements } from "chrome-vault/src/agreements";
import type { OpenVault } from "chrome-vault/src/connection";
import { version } from "chrome-vault/src/kinds-of-numbers";
import { nameOfTheAgreementsOf } from "chrome-vault/src/store";
import type { Entry } from "chrome-vault/src/vault";
import { storageArea } from "chrome-vault/test/fakes";
import { digestByNode } from "chrome-vault/test/match-devices";

const entry = {
  id: "one",
  title: "GitHub",
  url: "https://github.com",
  username: "name",
  password: "a",
  notes: "note",
  kind: "key",
  scheme: "bearer",
  createdAt: "2026-12-01T00:00:00.000Z",
  updatedAt: "2026-12-02T00:00:00.000Z",
  addedLater: 1,
} satisfies Entry;

const kept = {
  one: { version: version.of(2), digest: "digest", sentByThisDevice: true },
} satisfies Agreements;

const holderOf = (vault: string) =>
  ({
    kind: "open",
    keyOfTheFile: new Uint8Array(randomBytes(32)),
    vault,
    storage: storageArea(),
    hasAServer: true,
  }) satisfies OpenVault;

test("the digest of an entry is the SHA-256 of its content with the field names in ascending order, without its identifier and its times", async () => {
  assert.equal(await digestOf(entry), digestByNode(entry));
  assert.equal(
    await digestOf({
      updatedAt: "2027-01-02T00:00:00.000Z",
      createdAt: "2027-01-01T00:00:00.000Z",
      addedLater: 1,
      scheme: "bearer",
      kind: "key",
      notes: "note",
      password: "a",
      username: "name",
      url: "https://github.com",
      title: "GitHub",
      id: "another",
    }),
    await digestOf(entry),
  );
});

for (const changed of [
  { title: "GitLab" },
  { url: "https://gitlab.com" },
  { username: "other" },
  { password: "b" },
  { notes: "" },
  { scheme: "sigv4" },
  { addedLater: 2 },
] as const)
  test(`an entry with another ${Object.keys(changed).join()} has another digest`, async () => {
    assert.notEqual(
      await digestOf({ ...entry, ...changed }),
      await digestOf(entry),
    );
  });

test("the agreements that a device keeps are read again by the same vault and key", async () => {
  const holder = holderOf("vault-1");

  await keepTheAgreements(holder, kept);

  assert.deepEqual(await agreementsOf(holder), kept);
  assert.equal(
    JSON.stringify([...holder.storage.data]).includes("digest"),
    false,
  );
});

test("a device reads no agreements under another key of the file, from the record of another vault, or from a record that is no agreements", async () => {
  const holder = holderOf("vault-1");
  await keepTheAgreements(holder, kept);
  const stored = holder.storage.data.get(nameOfTheAgreementsOf("vault-1"));
  const ofAnotherVault = { ...holder, vault: "vault-2" } satisfies OpenVault;
  await holder.storage.set({ [nameOfTheAgreementsOf("vault-2")]: stored });
  const ofAnotherShape = holderOf("vault-3");
  await keepTheAgreements(ofAnotherShape, {
    one: Object.assign({ ...kept.one }, { version: 0 }),
  });

  assert.deepEqual(
    await agreementsOf({ ...holder, keyOfTheFile: randomBytes(32) }),
    {},
  );
  assert.deepEqual(await agreementsOf(ofAnotherVault), {});
  assert.deepEqual(await agreementsOf(ofAnotherShape), {});
  assert.deepEqual(await agreementsOf(holderOf("vault-4")), {});
});
