import assert from "node:assert/strict";
import { test } from "node:test";

import { bytesToB64, randomBytes } from "chrome-vault/src/crypto";
import { countOfBytes } from "chrome-vault/src/kinds-of-numbers";
import {
  InvalidVaultError,
  VAULT_VERSION,
  WrongSecretError,
  changePassword,
  createVault,
  readEntries,
  recoverWithRecoveryKey,
  rotateRecoveryKey,
  unlockWithPassword,
  unlockWithRecoveryKey,
  validateVault,
  withPasskey,
  writeEntries,
} from "chrome-vault/src/vault";
import type { Vault } from "chrome-vault/src/vault";
import {
  CredentialOfTheTests,
  bytesOf,
  domainOfTheTests,
} from "chrome-vault/test/authenticators";
import {
  keyOfTheFileOpenedByNode,
  passwordOfTheTests,
} from "chrome-vault/test/passkey-pages";

const { vault, dek, recoveryKey } = await createVault(passwordOfTheTests, [
  { id: "e1", password: "S3cret!pw" },
]);
const credentials = [new CredentialOfTheTests(), new CredentialOfTheTests()];

async function vaultWithTwoPasskeys() {
  const [one, other] = credentials;
  assert.ok(one && other);
  return withPasskey(
    withPasskey(vault, {
      ...(await one.slotIn(vault, dek)),
      addedByAnotherClient: { kept: true },
    }),
    await other.slotIn(vault, dek),
  );
}

function withoutTheMasterPassword(of: Vault) {
  const { password: _, ...rest } = of;
  return rest satisfies Vault;
}

test("a slot of a known output holds two different salts of 32 bytes, and another implementation opens it to the key of the file of the version 1", async () => {
  const credential = new CredentialOfTheTests();
  const slot = await credential.slotIn(vault, dek);
  const file = withPasskey(vault, slot);

  assert.equal(bytesOf(slot.salt).length, 32);
  assert.equal(bytesOf(slot.accountSalt).length, 32);
  assert.notEqual(slot.salt, slot.accountSalt);
  assert.deepEqual(
    keyOfTheFileOpenedByNode(
      vault.id,
      slot,
      credential.output(bytesOf(slot.salt)),
    ),
    dek,
  );
  assert.equal(file.version, VAULT_VERSION);
  assert.equal(file.version, 1);
});

test("a slot does not open in the file of another vault, with the right output", async () => {
  const credential = new CredentialOfTheTests();
  const file = withPasskey(vault, await credential.slotIn(vault, dek));

  assert.deepEqual(await credential.opens(file), dek);
  await assert.rejects(
    credential.opens({
      ...file,
      id: bytesToB64(randomBytes(countOfBytes.of(16))),
    }),
    WrongSecretError,
  );
});

test("a file from before the passkeys opens with the master password and with the recovery key", async () => {
  assert.equal("passkeys" in vault, false);
  assert.equal(validateVault(vault), vault);
  assert.deepEqual(await unlockWithPassword(vault, passwordOfTheTests), dek);
  assert.deepEqual(await unlockWithRecoveryKey(vault, recoveryKey), dek);
});

test("a file with a passkey and no master password opens with the recovery key and with the passkey, and with no master password", async () => {
  const [credential] = credentials;
  assert.ok(credential);
  const file = withoutTheMasterPassword(
    withPasskey(vault, await credential.slotIn(vault, dek)),
  );

  assert.deepEqual(await unlockWithRecoveryKey(file, recoveryKey), dek);
  assert.deepEqual(await credential.opens(file), dek);
  await assert.rejects(
    unlockWithPassword(file, passwordOfTheTests),
    WrongSecretError,
  );
});

test("a file with neither a master password nor a passkey is refused", () => {
  const neither = withoutTheMasterPassword(vault);

  for (const file of [neither, { ...neither, passkeys: [] }])
    assert.throws(() => validateVault(file), InvalidVaultError);
});

test("a file whose passkeys are no list, or whose slot has another form, is refused", async () => {
  const slot = await new CredentialOfTheTests().slotIn(vault, dek);
  const { iv, ct } = slot.wrapped;
  const { addedAt: _, ...withoutATime } = slot;
  const faults = {
    "another kdf": { ...slot, kdf: "HKDF-SHA512" },
    "an empty credential": { ...slot, credential: "" },
    "an empty rpId": { ...slot, rpId: "" },
    "a salt of 31 bytes": {
      ...slot,
      salt: bytesToB64(randomBytes(countOfBytes.of(31))),
    },
    "a salt of 33 bytes": {
      ...slot,
      salt: bytesToB64(randomBytes(countOfBytes.of(33))),
    },
    "a salt without padding": { ...slot, salt: slot.salt.slice(0, -1) },
    "an account salt of 16 bytes": {
      ...slot,
      accountSalt: bytesToB64(randomBytes(countOfBytes.of(16))),
    },
    "no iv": { ...slot, wrapped: { ct } },
    "no ct": { ...slot, wrapped: { iv } },
    "no time": withoutATime,
  };

  assert.ok(validateVault({ ...vault, passkeys: [slot] }));
  assert.throws(
    () => validateVault({ ...vault, passkeys: { 0: slot } }),
    InvalidVaultError,
  );
  for (const [fault, faulty] of Object.entries(faults))
    assert.throws(
      () => validateVault({ ...vault, passkeys: [slot, faulty] }),
      InvalidVaultError,
      fault,
    );
});

test("the entries, another master password, a new recovery key and a recovery leave each slot and each of its fields as it was", async () => {
  const file = await vaultWithTwoPasskeys();
  const written = {
    entries: await writeEntries(file, dek, []),
    "another master password": await changePassword(file, dek, "another pw 1"),
    "a new recovery key": (await rotateRecoveryKey(file, dek)).vault,
    "a recovery": (
      await recoverWithRecoveryKey(file, recoveryKey, "another pw 2")
    ).vault,
  } satisfies Record<string, Vault>;

  for (const [write, next] of Object.entries(written)) {
    assert.deepEqual(next.passkeys, file.passkeys, write);
    for (const credential of credentials)
      assert.deepEqual(await credential.opens(next), dek, write);
  }
});

test("a vault without a master password is written without the field of one", async () => {
  const [credential] = credentials;
  assert.ok(credential);
  const file = withoutTheMasterPassword(
    withPasskey(vault, await credential.slotIn(vault, dek)),
  );
  const next = await writeEntries(file, dek, [
    { id: "e2", password: "An0ther!pw" },
  ]);

  assert.equal("password" in JSON.parse(JSON.stringify(next)), false);
  assert.equal((await readEntries(next, dek)).length, 1);
  assert.deepEqual(await credential.opens(next), dek);
  assert.equal(next.passkeys?.[0]?.rpId, domainOfTheTests);
});
