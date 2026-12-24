import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { test } from "node:test";

import {
  bytesOfTheCiphertextOf,
  ciphertextOfADeletion,
  ciphertextOfAnEntry,
  keyOfTheEntries,
  openedCiphertext,
} from "chrome-vault/src/entry-ciphertext";
import { version } from "chrome-vault/src/kinds-of-numbers";
import type { Entry } from "chrome-vault/src/vault";
import {
  keyOfTheEntriesByNode,
  sealedByNode,
} from "chrome-vault/test/match-devices";

const keyOfTheAccount = new Uint8Array(randomBytes(32));
const key = await keyOfTheEntries(keyOfTheAccount);
const entry = {
  id: randomUUID(),
  title: "한글 제목",
  password: "a",
  addedLater: [1, "two"],
} satisfies Entry;
const made = { id: entry.id, version: version.of(3), deleted: false };
const versionAfterIt = version.of(4);

test("a ciphertext of an entry opens as the entry under the identifier, the version and the state that it was made for, and under no other", async () => {
  const ciphertext = await ciphertextOfAnEntry(key, entry, made.version);

  assert.deepEqual(await openedCiphertext(key, made, ciphertext), {
    kind: "entry",
    entry,
  });
  for (const other of [
    { ...made, id: randomUUID() },
    { ...made, version: versionAfterIt },
    { ...made, deleted: true },
  ])
    assert.deepEqual(await openedCiphertext(key, other, ciphertext), {
      kind: "not-read",
    });
});

test("two ciphertexts of one entry for one version differ, and each starts with the byte 1", async () => {
  const one = await ciphertextOfAnEntry(key, entry, made.version);
  const other = await ciphertextOfAnEntry(key, entry, made.version);

  assert.notDeepEqual(one, other);
  assert.deepEqual([one[0], other[0]], [1, 1]);
});

test("a ciphertext of a deletion opens as a deletion, and not as a version that lasts", async () => {
  const deletion = { id: entry.id, version: versionAfterIt, deleted: true };
  const ciphertext = await ciphertextOfADeletion(key, entry.id, versionAfterIt);

  assert.deepEqual(await openedCiphertext(key, deletion, ciphertext), {
    kind: "deletion",
  });
  assert.deepEqual(
    await openedCiphertext(key, { ...deletion, deleted: false }, ciphertext),
    { kind: "not-read" },
  );
});

test("the count of the bytes of a ciphertext is the length of the ciphertext, also for text of several bytes a letter", async () => {
  assert.equal(
    bytesOfTheCiphertextOf(entry),
    (await ciphertextOfAnEntry(key, entry, version.of(1))).length,
  );
});

for (const plaintext of [
  "{}",
  '{"password":1}',
  '{"password":"a","title":1}',
  '{"password":"a","kind":"note"}',
  '{"password":"a","scheme":"none"}',
  '"a"',
  "no JSON",
])
  test(`a plaintext ${plaintext} of a version that lasts is not read as an entry`, async () => {
    const ciphertext = sealedByNode(
      keyOfTheEntriesByNode(keyOfTheAccount),
      made,
      plaintext,
    );

    assert.deepEqual(await openedCiphertext(key, made, ciphertext), {
      kind: "not-read",
    });
  });
