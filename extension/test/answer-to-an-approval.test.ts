import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { test } from "node:test";

import { sealedAnswer } from "chrome-vault/src/answer-to-an-approval";
import { base64UrlOf } from "chrome-vault/src/base64url";
import { newKeyPairs, publicKeysOf } from "chrome-vault/src/device-keys";
import {
  answerAboutKeys,
  keysNamedIn,
} from "chrome-vault/src/keys-for-an-approval";
import { startingSettings } from "chrome-vault/src/settings-of-the-keys";
import type { Entry } from "chrome-vault/src/vault";
import {
  answerOpenedByNode,
  keyAsked,
  questionOf,
} from "chrome-vault/test/asking-mac";
import { bytesAskedAs } from "chrome-vault/test/fake-server";
import {
  deviceWithAPopup,
  keyOf,
  keysOfTheVault,
  reasonsOfACard,
} from "chrome-vault/test/popup-of-a-device";

const bytes32 = () => new Uint8Array(randomBytes(32));

const answerOf = (entries: Entry[], name: string) =>
  answerAboutKeys(
    questionOf([keyAsked(name)], new Date()),
    keysNamedIn(entries, () => startingSettings),
  );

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

test("a maker is no key for an approval, and a key that is being changed is given with its present value alone", () => {
  const at = "2026-12-22T09:10:11.012Z";
  const maker = keyOf("records-maker", "value of the maker", {
    level: "maker",
  });
  const changing = keyOf("records", "present value", {
    change: { issuer: "test-issuer", days: 30 },
    keyBeingMade: {
      issuer: "test-issuer",
      name: "vault-20261222-0123456789abcdef",
      since: at,
      password: "value that is made",
    },
    keysAtTheIssuer: [
      { issuer: "test-issuer", password: "replaced value", until: at },
    ],
  });
  const answerFor = (name: string) => answerOf([maker, changing], name);

  assert.deepEqual(answerFor("records-maker"), {
    notGiven: [{ ...keyAsked("records-maker"), reason: "no-key" }],
  });
  const answer = JSON.stringify(answerFor("records"));
  assert.equal(answer.includes("present value"), true);
  for (const absent of ["value that is made", "replaced value", "test-issuer"])
    assert.equal(answer.includes(absent), false);
});

test("a card for a maker says that the vault has no such key, and the answer that it sends holds the reason alone", async () => {
  const { mac, popup } = await deviceWithAPopup([
    keyOf("records-maker", "value of the maker", { level: "maker" }),
  ]);
  const approval = mac.asksFor("records-maker");
  await popup.openForAPress();
  const card = popup.card();
  assert.ok(
    card.texts().includes("이 기기의 금고에 records-maker 키가 없어요"),
  );
  assert.deepEqual(card.buttons(), reasonsOfACard);

  await card.press("이유 보내기");

  assert.deepEqual(mac.opened(approval), {
    notGiven: [{ ...keyAsked("records-maker"), reason: "no-key" }],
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

test("the answer of `승인` holds the nine fields of each key, with null for an environment and a user name that a key does not have", async () => {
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
        opensFor: { minutes: 480 },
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
        opensFor: { minutes: 15 },
      },
    ],
  });
});

test("the answer of `승인` gives a key with a type and a choice the level that they make, and holds neither of the two", async () => {
  const { mac, popup } = await deviceWithAPopup([
    keyOf("panel", "value of panel", { type: "service-management" }),
    keyOf("pages", "value of pages", {
      type: "service-management",
      level: "asked",
      confirmation: "usual",
    }),
  ]);
  const approval = mac.asksFor("panel", "pages");
  await popup.openForAPress();

  await popup.card().press("승인");

  const given = {
    environment: null,
    kind: "key",
    url: "https://api.example.com/v1",
    scheme: "bearer",
    username: null,
  };
  assert.deepEqual(mac.keysGivenTo(approval), [
    {
      ...given,
      name: "panel",
      level: "asked",
      password: "value of panel",
      opensFor: { minutes: 15 },
    },
    {
      ...given,
      name: "pages",
      level: "open",
      password: "value of pages",
      opensFor: { minutes: 480 },
    },
  ]);
});

test("an entry that `vault-key` reads as no key, and a value, stand for none", () => {
  const { kind: _, ...login } = keyOf("first", "value");
  const { scheme: __, ...withoutAScheme } = keyOf("first", "value");
  for (const entry of [
    login,
    withoutAScheme,
    { ...login, url: "", scheme: "variable" } satisfies Entry,
    keyOf("first", "value", { url: "", scheme: "variable" }),
    keyOf("first", "value", { url: "http://api.example.com" }),
    keyOf("first", "value", { url: "https://api.example.com/v1?query" }),
    keyOf("first", "value", { environment: "Production" }),
  ])
    assert.deepEqual(answerOf([entry], "first"), {
      notGiven: [{ ...keyAsked("first"), reason: "no-key" }],
    });
});
