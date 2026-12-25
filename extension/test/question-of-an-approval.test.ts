import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";

import { openedQuestion } from "chrome-vault/src/question-of-an-approval";
import { z } from "chrome-vault/src/schemas";
import {
  keyAsked,
  questionOf,
  questionSealedByNode,
} from "chrome-vault/test/asking-mac";
import { bytesAskedAs } from "chrome-vault/test/fake-server";
import { fixtureOfTheCommands } from "chrome-vault/test/fixtures-of-the-commands";

const keyOfTheQuestions = new Uint8Array(randomBytes(32));
const place = {
  person: "0f8ad1e0-6a2c-4f5e-9b1d-2c7f5a3e4b60",
  device: "5b1f0c9e-3d7a-4a86-8f42-9e6d1c0b7a35",
};
const question = questionOf(
  [keyAsked("first"), keyAsked("records", "production")],
  new Date("2026-12-22T03:00:00Z"),
);

const openedFrom = (sealed: string, readAt = place) =>
  openedQuestion(keyOfTheQuestions, readAt, bytesAskedAs(sealed));

const sealed = (asked: object) =>
  questionSealedByNode(keyOfTheQuestions, place, JSON.stringify(asked));

test("a question that Node sealed under the key of the questions opens to what it was", async () => {
  assert.deepEqual(await openedFrom(sealed(question)), question);
});

test("a question that `vault-key` sealed opens to what its fixture says was asked", async () => {
  const mac = z
    .object({
      person: z.string(),
      device: z.string(),
      keyOfTheQuestions: z.string(),
    })
    .parse(
      JSON.parse(fixtureOfTheCommands("question-key-by-the-extension.json")),
    );
  const approval = z
    .object({
      asked: z.record(z.string(), z.unknown()),
      question: z.string(),
    })
    .parse(
      JSON.parse(
        fixtureOfTheCommands("approval-answered-by-the-extension.json"),
      ),
    );

  assert.deepEqual(
    await openedQuestion(
      bytesAskedAs(mac.keyOfTheQuestions),
      mac,
      bytesAskedAs(approval.question),
    ),
    approval.asked,
  );
});

test("a question opens for no other person, no other asking device and under no other version", async () => {
  const bytes = sealed(question);
  const ofAnotherVersion = Buffer.from(bytes, "base64url");
  ofAnotherVersion.writeUInt8(2, 0);

  for (const opened of [
    await openedFrom(bytes, { ...place, person: place.device }),
    await openedFrom(bytes, { ...place, device: place.person }),
    await openedFrom(ofAnotherVersion.toString("base64url")),
  ])
    assert.equal(opened, null);
});

test("minutes are taken from 1 to 1440 for a key and to 480 for an asked key", async () => {
  for (const [keyMinutes, askedMinutes] of [
    [1, 1],
    [1440, 480],
  ] as const)
    assert.notEqual(
      await openedFrom(sealed({ ...question, keyMinutes, askedMinutes })),
      null,
    );
});

for (const [name, changed] of [
  ["0 minutes of a key", { keyMinutes: 0 }],
  ["1441 minutes of a key", { keyMinutes: 1441 }],
  ["minutes that are no whole number", { keyMinutes: 1.5 }],
  ["0 minutes of an asked key", { askedMinutes: 0 }],
  ["481 minutes of an asked key", { askedMinutes: 481 }],
  ["a nonce of 15 bytes", { nonce: randomBytes(15).toString("base64url") }],
  ["a time that is none", { askedAt: "yesterday" }],
  ["no program", { program: undefined }],
  ["no key", { keys: [] }],
  ["a key without an environment", { keys: [{ name: "first" }] }],
] as const)
  test(`a question with ${name} is none`, async () => {
    assert.equal(await openedFrom(sealed({ ...question, ...changed })), null);
  });
