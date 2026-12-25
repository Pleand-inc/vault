import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { test } from "node:test";

import { sealedAnswer } from "chrome-vault/src/answer-to-an-approval";
import { base64UrlOf } from "chrome-vault/src/base64url";
import { newKeyPairs, publicKeysOf } from "chrome-vault/src/device-keys";
import {
  contentsOfAnAnswer,
  keysNamedIn,
} from "chrome-vault/src/keys-for-an-approval";
import { answerOpenedByNode, keyAsked } from "chrome-vault/test/asking-mac";
import { bytesAskedAs } from "chrome-vault/test/fake-server";
import {
  deviceWithAPopup,
  keyOf,
  keysOfTheVault,
} from "chrome-vault/test/popup-of-a-device";

const bytes32 = () => new Uint8Array(randomBytes(32));

async function answerOfTheTests() {
  const pairs = await newKeyPairs();
  const place = {
    approval: randomUUID(),
    question: base64UrlOf(bytes32()),
    keyOfTheQuestions: bytes32(),
    reader: pairs.encryption,
  };
  const answer = await sealedAnswer(
    { approval: place.approval, question: bytesAskedAs(place.question) },
    {
      encryptionPublicKey: publicKeysOf(pairs).encryption,
      keyOfTheQuestions: place.keyOfTheQuestions,
    },
    { notGiven: [{ ...keyAsked("first"), reason: "no-key" }] },
  );
  return { answer: base64UrlOf(answer), place };
}

test("an answer starts with the byte 1 and opens outside the extension to its JSON object", async () => {
  const { answer, place } = await answerOfTheTests();

  assert.equal(bytesAskedAs(answer)[0], 1);
  assert.deepEqual(JSON.parse(answerOpenedByNode(answer, place)), {
    notGiven: [{ name: "first", environment: null, reason: "no-key" }],
  });
});

test("an answer with a changed byte, and one in another place, does not open", async () => {
  const { answer, place } = await answerOfTheTests();
  const { encryption: another } = await newKeyPairs();
  const changed = Buffer.from(answer, "base64url");
  const last = changed.length - 1;
  changed.writeUInt8(changed.readUInt8(last) ^ 1, last);

  assert.throws(() => answerOpenedByNode(changed.toString("base64url"), place));
  for (const other of [
    { approval: randomUUID() },
    { question: base64UrlOf(bytes32()) },
    { keyOfTheQuestions: bytes32() },
    { reader: another },
  ])
    assert.throws(() => answerOpenedByNode(answer, { ...place, ...other }));
});

test("the answer of `승인` holds the eight fields of each key, with null for an environment and a user name that a key does not have", async () => {
  const { mac, popup } = await deviceWithAPopup([
    ...keysOfTheVault(),
    keyOf("store", "value of store", { scheme: "sigv4", username: "AKID" }),
  ]);
  const approval = mac.asksFor("store", keyAsked("records", "production"));
  await popup.openForAPress();

  await popup.card().press("승인");

  assert.deepEqual(mac.opened(approval), {
    keys: [
      {
        name: "store",
        environment: null,
        level: "open",
        kind: "key",
        url: "https://api.example.com/v1",
        scheme: "sigv4",
        username: "AKID",
        password: "value of store",
      },
      {
        name: "records",
        environment: "production",
        level: "asked",
        kind: "key",
        url: "https://api.example.com/v1",
        scheme: "bearer",
        username: null,
        password: "value of records",
      },
    ],
  });
});

test("an entry that `vault-key` reads as no key stands for none", () => {
  const { kind: _, ...login } = keyOf("first", "value");
  const { scheme: __, ...withoutAScheme } = keyOf("first", "value");
  for (const entry of [
    login,
    withoutAScheme,
    keyOf("first", "value", { url: "http://api.example.com" }),
    keyOf("first", "value", { url: "https://api.example.com/v1?query" }),
    keyOf("first", "value", { environment: "Production" }),
  ])
    assert.deepEqual(
      contentsOfAnAnswer([keyAsked("first")], keysNamedIn([entry])),
      { notGiven: [{ ...keyAsked("first"), reason: "no-key" }] },
    );
});
