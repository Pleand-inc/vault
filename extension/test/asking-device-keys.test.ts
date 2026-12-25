import assert from "node:assert/strict";
import { createHmac, createPrivateKey, hkdfSync } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

import { sealOf, sealsOfAskingDevices } from "chrome-vault/src/account-keys";
import {
  keyOfTheQuestionsOf,
  questionKeyWrappedFor,
} from "chrome-vault/src/asking-device-keys";
import { base64UrlOf } from "chrome-vault/src/base64url";
import type { Bytes } from "chrome-vault/src/crypto";
import { newKeyPairs, publicKeysOf } from "chrome-vault/src/device-keys";
import { z } from "chrome-vault/src/schemas";
import { addressIn } from "chrome-vault/src/server-settings";
import { extensionFolder } from "chrome-vault/test/copied-extension";
import { bytesAskedAs } from "chrome-vault/test/fake-server";
import { unwrappedByNode } from "chrome-vault/test/wrapping-opened-by-node";

const knownKey = Uint8Array.from({ length: 32 }, (_, index) => index);

type FillOfAPoint = 7 | 8 | 9;

const fixedPoint = (fill: FillOfAPoint) =>
  Uint8Array.from({ length: 65 }, (_, index) => (index === 0 ? 4 : fill));

const fixedPublicKeys = {
  encryption: fixedPoint(7),
  signature: fixedPoint(9),
};

const derivedByNode = (key: Bytes, info: Uint8Array) =>
  new Uint8Array(hkdfSync("sha256", key, new Uint8Array(0), info, 32));

const nameOfTheWrapping = "pleand-vault/approval/question-key/v1";

const identity = {
  person: "0f8ad1e0-6a2c-4f5e-9b1d-2c7f5a3e4b60",
  device: "5b1f0c9e-3d7a-4a86-8f42-9e6d1c0b7a35",
};

const useFor = (device: string) => ({
  name: nameOfTheWrapping,
  boundTo: [identity.person, device],
});

const fixtureOfTheCommands = (name: string) =>
  readFileSync(
    path.join(extensionFolder, "../vault-key/tests/fixtures", name),
    "utf8",
  );

test("the seal of known keys is the HMAC-SHA256 of Node under the key of the seals of asking devices, and not the seal of a device with these keys", async () => {
  const expected = createHmac(
    "sha256",
    derivedByNode(knownKey, Buffer.from("pleand-vault/account/asking-seal/v1")),
  )
    .update(fixedPublicKeys.encryption)
    .update(fixedPublicKeys.signature)
    .digest();
  const seal = await sealsOfAskingDevices.sealOf(knownKey, fixedPublicKeys);

  assert.deepEqual(seal, new Uint8Array(expected));
  assert.notDeepEqual(seal, await sealOf(knownKey, fixedPublicKeys));
});

test("the keys of the questions of two asking devices of one account are what HKDF-SHA256 of Node gives for their public keys, and differ", async () => {
  const further = { encryption: fixedPoint(8), signature: fixedPoint(9) };
  const [one, other] = await Promise.all(
    [fixedPublicKeys, further].map(async (keys) => {
      const key = await keyOfTheQuestionsOf(knownKey, keys);
      assert.deepEqual(
        key,
        derivedByNode(
          knownKey,
          Buffer.concat([
            Buffer.from("pleand-vault/account/question/v1"),
            keys.encryption,
            keys.signature,
          ]),
        ),
      );
      return base64UrlOf(key);
    }),
  );

  assert.notEqual(one, other);
});

test("a wrapped key of the questions has 126 bytes that start with 1, and opens outside the extension for its asking device alone", async () => {
  const pairs = await newKeyPairs();
  const keys = publicKeysOf(pairs);
  const key = await keyOfTheQuestionsOf(knownKey, keys);
  const wrapped = await questionKeyWrappedFor(keys.encryption, identity, key);

  assert.equal(bytesAskedAs(wrapped).length, 126);
  assert.equal(bytesAskedAs(wrapped)[0], 1);
  assert.deepEqual(
    unwrappedByNode(wrapped, useFor(identity.device), pairs.encryption),
    key,
  );
  assert.throws(() =>
    unwrappedByNode(wrapped, useFor(identity.person), pairs.encryption),
  );
});

test("two wrappings of one key for one asking device differ in their public key and in the 12 bytes after it", async () => {
  const keys = publicKeysOf(await newKeyPairs());
  const wrap = async () =>
    bytesAskedAs(
      await questionKeyWrappedFor(keys.encryption, identity, knownKey),
    );
  const one = await wrap();
  const other = await wrap();

  assert.notDeepEqual(one.slice(1, 66), other.slice(1, 66));
  assert.notDeepEqual(one.slice(66, 78), other.slice(66, 78));
});

test("the wrapped key that the tests of `vault-key` open is one of the extension, and holds the key that its fixture names", () => {
  const fixture = z
    .object({
      privateKey: z.string(),
      encryptionPublicKey: z.string(),
      person: z.string(),
      device: z.string(),
      keyOfTheQuestions: z.string(),
      questionKey: z.string(),
    })
    .parse(
      JSON.parse(fixtureOfTheCommands("question-key-by-the-extension.json")),
    );
  const point = Buffer.from(fixture.encryptionPublicKey, "base64");
  const privateKey = createPrivateKey({
    format: "jwk",
    key: {
      kty: "EC",
      crv: "P-256",
      d: Buffer.from(fixture.privateKey, "base64").toString("base64url"),
      x: point.subarray(1, 33).toString("base64url"),
      y: point.subarray(33).toString("base64url"),
    },
  }).export({ format: "der", type: "pkcs8" });

  assert.equal(
    base64UrlOf(
      unwrappedByNode(
        fixture.questionKey,
        {
          name: nameOfTheWrapping,
          boundTo: [fixture.person, fixture.device],
        },
        {
          publicKey: point.toString("base64url"),
          privateKey: privateKey.toString("base64url"),
        },
      ),
    ),
    fixture.keyOfTheQuestions,
  );
});

test("the page takes as addresses of a server those that `vault-key` takes", () => {
  const addresses = z
    .object({ taken: z.array(z.string()), refused: z.array(z.string()) })
    .parse(JSON.parse(fixtureOfTheCommands("addresses-of-a-server.json")));

  for (const address of addresses.taken)
    assert.equal(addressIn(address), address);
  for (const address of addresses.refused)
    assert.notEqual(addressIn(address), address);
});
