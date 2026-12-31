import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

import { b64ToBytes, bytesToB64 } from "chrome-vault/src/crypto";
import {
  newKeyOfAVault,
  openedFurtherVault,
  validateFurtherVault,
  withTheAccount,
} from "chrome-vault/src/further-vault";
import type { FurtherVault, KeyOfAVault } from "chrome-vault/src/further-vault";
import { z } from "chrome-vault/src/schemas";
import {
  InvalidVaultError,
  changePassword,
  createVault,
  hasMasterPassword,
  readEntries,
  rotateRecoveryKey,
  unlockWithPassword,
  unlockWithRecoveryKey,
  withPasskey,
} from "chrome-vault/src/vault";
import { CredentialOfTheTests } from "chrome-vault/test/authenticators";
import { extensionFolder } from "chrome-vault/test/copied-extension";
import {
  accountAtHome,
  furtherVaultWith,
} from "chrome-vault/test/further-vaults";
import { boxOpenedByNode, entryOf } from "chrome-vault/test/match-devices";

const { vault: made, dek, recoveryKey } = await createVault("first password!!");
const first = { vault: made.id, keyOfTheFile: dek } satisfies KeyOfAVault;

test("a further file opens under the key of the vault that it names, with its account and its entries", async () => {
  const entry = entryOf("Home", "a");
  const { own, vault } = await furtherVaultWith([entry], first);

  assert.equal(vault.openedBy.vault, made.id);
  assert.deepEqual(await openedFurtherVault(vault, dek), {
    ...own,
    account: accountAtHome,
    entries: [entry],
  });
});

test("a further file shows neither its account nor an entry, and holds no other way to open it", async () => {
  const { vault } = await furtherVaultWith(
    [entryOf("Home", "a password")],
    first,
  );
  const text = JSON.stringify(vault);

  for (const secret of [...Object.values(accountAtHome), "Home", "a password"])
    assert.equal(text.includes(secret), false, secret);
  for (const way of ["password", "recovery", "passkeys"])
    assert.equal(way in vault, false, way);
});

test("each box of a further file is bound to the identifier of the file and to what it holds", async () => {
  const { own, vault } = await furtherVaultWith([], first);
  const boundTo = `chrome-vault/v1/${own.vault}` as const;

  assert.equal(
    boxOpenedByNode(
      own.keyOfTheFile,
      vault.account,
      `${boundTo}/account` as const,
    ),
    JSON.stringify(accountAtHome),
  );
  assert.equal(
    boxOpenedByNode(own.keyOfTheFile, vault.data, `${boundTo}/data` as const),
    "[]",
  );
  assert.doesNotThrow(() =>
    boxOpenedByNode(
      dek,
      vault.openedBy.wrapped,
      `${boundTo}/dek/vault` as const,
    ),
  );
});

test("a further file does not open with another key, with the key of another further file and with a box that was changed", async () => {
  const { vault } = await furtherVaultWith([], first);
  const { vault: another } = await furtherVaultWith([], first);

  assert.equal(
    await openedFurtherVault(vault, newKeyOfAVault().keyOfTheFile),
    null,
  );
  for (const changed of [
    { openedBy: { ...vault.openedBy, wrapped: another.openedBy.wrapped } },
    { account: another.account },
    { data: another.data },
  ] satisfies Partial<FurtherVault>[])
    assert.equal(
      await openedFurtherVault({ ...vault, ...changed }, dek),
      null,
      Object.keys(changed).join(),
    );
});

test("a further file opens with the first vault after each change of the ways to open that one, and keeps its bytes", async () => {
  const { vault } = await furtherVaultWith([entryOf("Home", "a")], first);
  const before = JSON.stringify(vault);
  const credential = new CredentialOfTheTests();

  const withAPassword = await changePassword(made, dek, "second password!!");
  const { vault: rotated, recoveryKey: next } = await rotateRecoveryKey(
    withAPassword,
    dek,
  );
  const changed = withPasskey(rotated, await credential.slotIn(rotated, dek));

  assert.ok(hasMasterPassword(changed));
  for (const opened of [
    await unlockWithRecoveryKey(made, recoveryKey),
    await unlockWithPassword(changed, "second password!!"),
    await unlockWithRecoveryKey(changed, next),
    await credential.opens(changed),
  ])
    assert.equal((await openedFurtherVault(vault, opened))?.entries.length, 1);
  assert.equal(JSON.stringify(vault), before);
});

test("the account of a further file is written anew beside its entries", async () => {
  const entry = entryOf("Home", "a");
  const { own, vault } = await furtherVaultWith([entry], first);
  const moved = { ...accountAtHome, server: "https://vault.another.example" };

  const opened = await openedFurtherVault(
    await withTheAccount(vault, own, moved),
    dek,
  );

  assert.deepEqual(opened?.account, moved);
  assert.deepEqual(opened?.entries, [entry]);
});

test("what is no further file is refused, and a field that nobody knows stays", async () => {
  const { vault } = await furtherVaultWith([], first);

  assert.deepEqual(validateFurtherVault({ ...vault, later: 1 }), {
    ...vault,
    later: 1,
  });
  for (const name of [
    "format",
    "version",
    "id",
    "createdAt",
    "updatedAt",
    "openedBy",
    "account",
  ])
    assert.throws(
      () => validateFurtherVault({ ...vault, [name]: undefined }),
      InvalidVaultError,
      name,
    );
  assert.throws(() => validateFurtherVault(made), InvalidVaultError);
});

const example = z
  .object({
    keyOfTheFirstVault: z.string(),
    nameOfTheFile: z.string(),
    account: z.object({ server: z.string(), address: z.string() }),
    titles: z.array(z.string()),
    file: z.unknown(),
  })
  .parse(
    JSON.parse(
      readFileSync(
        path.join(extensionFolder, "../test-vectors/further-file.json"),
        "utf8",
      ),
    ),
  );

test("the further file of the file of examples opens to its account and its entries, and its name is its identifier", async () => {
  const vault = validateFurtherVault(example.file);

  const opened = await openedFurtherVault(
    vault,
    b64ToBytes(example.keyOfTheFirstVault),
  );

  assert.ok(opened);
  assert.deepEqual(opened.account, example.account);
  assert.deepEqual(
    (await readEntries(vault, opened.keyOfTheFile)).map(({ title }) => title),
    example.titles,
  );
  assert.equal(
    bytesToB64(
      Uint8Array.from(
        Buffer.from(example.nameOfTheFile.replace(".json", ""), "hex"),
      ),
    ),
    vault.id,
  );
});
