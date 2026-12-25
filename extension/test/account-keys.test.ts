import assert from "node:assert/strict";
import { createHmac, hkdfSync } from "node:crypto";
import { test } from "node:test";

import {
  derivedFrom,
  descriptionOf,
  isAWrappingThatIsRead,
  keyOfANewAccount,
  keyOfAWrapping,
  nameOfADescription,
  newConnectionKey,
  newOneTimeKey,
  sealHolds,
  sealOf,
  wrappingOf,
} from "chrome-vault/src/account-keys";
import type { DerivedKey } from "chrome-vault/src/account-keys";
import { base64UrlOf, bytesOfBase64Url } from "chrome-vault/src/base64url";
import type { Bytes } from "chrome-vault/src/crypto";
import {
  newKeyPairs,
  publicKeysOf,
  signatureBy,
} from "chrome-vault/src/device-keys";
import {
  openedByNode,
  wrappingOpenedByNode,
} from "chrome-vault/test/opened-by-node";

const knownKey = Uint8Array.from({ length: 32 }, (_, index) => index);

type FillOfAPoint = 7 | 8 | 9;

const fixedPoint = (fill: FillOfAPoint) =>
  Uint8Array.from({ length: 65 }, (_, index) => (index === 0 ? 4 : fill));

const fixedPublicKeys = {
  encryption: fixedPoint(7),
  signature: fixedPoint(9),
};

const namesOfAnotherImplementation = {
  proof: "pleand-vault/account/proof/v1",
  seal: "pleand-vault/account/seal/v1",
  description: "pleand-vault/account/description/v1",
  entries: "pleand-vault/account/entries/v1",
  askingSeal: "pleand-vault/account/asking-seal/v1",
} as const satisfies Record<DerivedKey, string>;

const derivedByNode = (key: Bytes, name: string) =>
  new Uint8Array(hkdfSync("sha256", key, new Uint8Array(0), name, 32));

test("each derived value of a known key is what HKDF-SHA256 of Node gives for its name, and no two are equal", async () => {
  const values = new Array<string>();
  for (const name of [
    "proof",
    "seal",
    "description",
    "entries",
    "askingSeal",
  ] as const) {
    const derived = await derivedFrom(knownKey, name);
    assert.deepEqual(
      derived,
      derivedByNode(knownKey, namesOfAnotherImplementation[name]),
    );
    values.push(base64UrlOf(derived));
  }
  assert.equal(new Set(values).size, 5);
});

test("the key of a new account has 32 bytes and differs from the next one", () => {
  const first = keyOfANewAccount();
  assert.equal(first.length, 32);
  assert.notDeepEqual(first, keyOfANewAccount());
});

test("a connection key has 20 bytes and differs from the next one", () => {
  const first = newConnectionKey();
  assert.equal(first.length, 20);
  assert.notDeepEqual(first, newConnectionKey());
});

test("a one-time key has 10 bytes and differs from the next one", () => {
  const first = newOneTimeKey();
  assert.equal(first.length, 10);
  assert.notDeepEqual(first, newOneTimeKey());
});

test("the seal of known keys is the HMAC-SHA256 of Node over the encryption key followed by the signature key", async () => {
  const expected = createHmac(
    "sha256",
    derivedByNode(knownKey, namesOfAnotherImplementation.seal),
  )
    .update(fixedPublicKeys.encryption)
    .update(fixedPublicKeys.signature)
    .digest();
  assert.deepEqual(
    await sealOf(knownKey, fixedPublicKeys),
    new Uint8Array(expected),
  );
});

test("a seal holds under the key of its account, and not under another key or with a changed public key", async () => {
  const seal = await sealOf(knownKey, fixedPublicKeys);
  assert.equal(await sealHolds(knownKey, fixedPublicKeys, seal), true);
  assert.equal(
    await sealHolds(keyOfANewAccount(), fixedPublicKeys, seal),
    false,
  );
  assert.equal(
    await sealHolds(
      knownKey,
      { ...fixedPublicKeys, signature: fixedPoint(8) },
      seal,
    ),
    false,
  );
  assert.equal(
    await sealHolds(
      knownKey,
      { ...fixedPublicKeys, encryption: fixedPoint(8) },
      seal,
    ),
    false,
  );
});

test("a description starts with the byte 1 and opens to its name with the key of the descriptions and the signature key", async () => {
  const description = await descriptionOf(
    knownKey,
    fixedPublicKeys.signature,
    "재훈의 맥북",
  );
  assert.equal(description[0], 1);
  assert.equal(
    new TextDecoder().decode(
      openedByNode(
        derivedByNode(knownKey, namesOfAnotherImplementation.description),
        description,
        fixedPublicKeys.signature,
      ),
    ),
    '{"name":"재훈의 맥북"}',
  );
  assert.equal(
    await nameOfADescription(knownKey, fixedPublicKeys.signature, description),
    "재훈의 맥북",
  );
});

test("two descriptions of one name differ in the 12 bytes after the first", async () => {
  const first = await descriptionOf(knownKey, fixedPublicKeys.signature, "PC");
  const second = await descriptionOf(knownKey, fixedPublicKeys.signature, "PC");
  assert.notDeepEqual(first.slice(1, 13), second.slice(1, 13));
});

test("a name of 80 characters is cut to its first 64", async () => {
  const long = "가".repeat(60) + "😀".repeat(20);
  assert.equal(
    await nameOfADescription(
      knownKey,
      fixedPublicKeys.signature,
      await descriptionOf(knownKey, fixedPublicKeys.signature, long),
    ),
    "가".repeat(60) + "😀".repeat(4),
  );
});

test("a description opens neither under another device nor under another account", async () => {
  const description = await descriptionOf(
    knownKey,
    fixedPublicKeys.signature,
    "PC",
  );
  assert.equal(
    await nameOfADescription(knownKey, fixedPublicKeys.encryption, description),
    null,
  );
  assert.equal(
    await nameOfADescription(
      keyOfANewAccount(),
      fixedPublicKeys.signature,
      description,
    ),
    null,
  );
});

test("bytes that are no description of this layout have no name", async () => {
  const description = await descriptionOf(
    knownKey,
    fixedPublicKeys.signature,
    "PC",
  );
  const ofAnotherLayout = Uint8Array.from(description);
  ofAnotherLayout[0] = 2;
  for (const bytes of [ofAnotherLayout, Uint8Array.of(1, 2, 3)]) {
    assert.equal(
      await nameOfADescription(knownKey, fixedPublicKeys.signature, bytes),
      null,
    );
  }
});

for (const [title, kind, newKey, name] of [
  [
    "a connection key",
    "recovery",
    newConnectionKey,
    "pleand-vault/account/connection-key/v1",
  ],
  [
    "a one-time key",
    "admission",
    newOneTimeKey,
    "pleand-vault/account/one-time-key/v1",
  ],
] as const)
  test(`a wrapping under ${title} has a salt of 16 bytes and opens, by Node, to the key of the account with the name as associated data`, async () => {
    const keyOfThePerson = newKey();
    const wrapping = await wrappingOf(knownKey, kind, keyOfThePerson);
    assert.equal(wrapping.salt.length, 16);
    assert.equal(wrapping.wrappedKey.length, 1 + 12 + 32 + 16);
    assert.equal(wrapping.wrappedKey[0], 1);
    assert.deepEqual(
      wrappingOpenedByNode(wrapping, name, keyOfThePerson),
      knownKey,
    );
    assert.deepEqual(
      await keyOfAWrapping(wrapping, kind, keyOfThePerson),
      knownKey,
    );
  });

test("two wrappings of one key have two salts", async () => {
  const connectionKey = newConnectionKey();
  assert.notDeepEqual(
    (await wrappingOf(knownKey, "recovery", connectionKey)).salt,
    (await wrappingOf(knownKey, "recovery", connectionKey)).salt,
  );
});

test("a wrapping opens to nothing with another connection key, as another kind, with another salt, and in another layout", async () => {
  const connectionKey = newConnectionKey();
  const wrapping = await wrappingOf(knownKey, "recovery", connectionKey);
  const ofAnotherLayout = Uint8Array.from(wrapping.wrappedKey);
  ofAnotherLayout[0] = 2;
  assert.equal(
    await keyOfAWrapping(wrapping, "recovery", newConnectionKey()),
    null,
  );
  assert.equal(
    await keyOfAWrapping(wrapping, "admission", connectionKey),
    null,
  );
  assert.equal(
    await keyOfAWrapping(
      { ...wrapping, salt: new Uint8Array(16) },
      "recovery",
      connectionKey,
    ),
    null,
  );
  assert.equal(
    await keyOfAWrapping(
      { ...wrapping, wrappedKey: ofAnotherLayout },
      "recovery",
      connectionKey,
    ),
    null,
  );
  assert.equal(isAWrappingThatIsRead(wrapping), true);
  assert.equal(
    isAWrappingThatIsRead({ ...wrapping, wrappedKey: ofAnotherLayout }),
    false,
  );
});

test("a wrapping of bytes that are no key of an account opens to nothing", async () => {
  const connectionKey = newConnectionKey();
  assert.equal(
    await keyOfAWrapping(
      await wrappingOf(new Uint8Array(31), "recovery", connectionKey),
      "recovery",
      connectionKey,
    ),
    null,
  );
});

test("the two key pairs of a device have public keys of 65 bytes that start with 4 and differ, and differ from those of the next device", async () => {
  const first = publicKeysOf(await newKeyPairs());
  const second = publicKeysOf(await newKeyPairs());
  for (const publicKey of [first.encryption, first.signature]) {
    assert.equal(publicKey.length, 65);
    assert.equal(publicKey[0], 4);
  }
  assert.notDeepEqual(first.encryption, first.signature);
  assert.notDeepEqual(first.signature, second.signature);
  assert.notDeepEqual(first.encryption, second.encryption);
});

test("a signature has 64 bytes and holds under the signature key as a key of ECDSA, and not under the encryption key", async () => {
  const pairs = await newKeyPairs();
  const signature = await signatureBy(pairs, "five\nlines");
  const publicKeys = publicKeysOf(pairs);
  const holdsUnder = async (publicKey: Bytes, text: string) =>
    globalThis.crypto.subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      await globalThis.crypto.subtle.importKey(
        "raw",
        publicKey,
        { name: "ECDSA", namedCurve: "P-256" },
        false,
        ["verify"],
      ),
      signature,
      new TextEncoder().encode(text),
    );
  assert.equal(signature.length, 64);
  assert.equal(await holdsUnder(publicKeys.signature, "five\nlines"), true);
  assert.equal(await holdsUnder(publicKeys.signature, "five\nline"), false);
  assert.equal(await holdsUnder(publicKeys.encryption, "five\nlines"), false);
});

test("bytes go as base64url without padding, and text that is none gives no bytes", () => {
  const bytes = Uint8Array.of(251, 255, 254, 1);
  assert.equal(base64UrlOf(bytes), "-__-AQ");
  assert.deepEqual(bytesOfBase64Url("-__-AQ"), bytes);
  assert.deepEqual(bytesOfBase64Url(""), new Uint8Array(0));
  for (const text of ["+/8=", "a b", "A"]) {
    assert.equal(bytesOfBase64Url(text), null, text);
  }
});
