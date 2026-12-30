import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";

import { examplesOfTheAccount } from "chrome-vault/scripts/file-of-the-examples";
import {
  derivedFrom,
  keyOfAWrapping,
  nameUnderASeal,
  sealsOfAskingDevices,
  sealsOfDevices,
} from "chrome-vault/src/account-keys";
import type { DerivedKey } from "chrome-vault/src/account-keys";
import { keyOfTheQuestionsOf } from "chrome-vault/src/asking-device-keys";
import { base64UrlOf } from "chrome-vault/src/base64url";
import { parseRecoveryKey } from "chrome-vault/src/crypto";
import { bytesStoredAs, isSignedUnder } from "chrome-vault/src/device-keys";
import {
  keyOfTheEntries,
  openedCiphertext,
} from "chrome-vault/src/entry-ciphertext";
import { countOfBytes } from "chrome-vault/src/kinds-of-numbers";
import { openedQuestion } from "chrome-vault/src/question-of-an-approval";
import { z } from "chrome-vault/src/schemas";
import { answerOpenedByNode } from "chrome-vault/test/asking-mac";

const { extension, app } = examplesOfTheAccount();
const key = bytesStoredAs(extension.key);

type SealedDeviceOfTheFile = typeof app.device;

const devicesAndTheirSeals = [
  { of: "the extension", device: extension.device, seals: sealsOfDevices },
  { of: "the app", device: app.device, seals: sealsOfDevices },
  {
    of: "a Mac that asks",
    device: extension.askingDevice,
    seals: sealsOfAskingDevices,
  },
];

const publicKeysIn = (device: SealedDeviceOfTheFile) => ({
  encryption: bytesStoredAs(device.encryptionPublicKey),
  signature: bytesStoredAs(device.signaturePublicKey),
});

const read = (text: string) =>
  z.record(z.string(), z.unknown()).parse(JSON.parse(text));

const keysWithATime = z.object({
  keys: z.array(z.looseObject({ opensFor: z.unknown() })).min(1),
});

test("the keys that come from the key of the account are those of the examples", async () => {
  const names = [
    "proof",
    "seal",
    "description",
    "entries",
    "askingSeal",
  ] satisfies DerivedKey[];
  const derived = await Promise.all(
    names.map(async (name) => [
      name,
      base64UrlOf(await derivedFrom(key, name)),
    ]),
  );

  assert.deepEqual(Object.fromEntries(derived), extension.derivedKeys);
});

for (const { kind, typed, salt, wrappedKey } of extension.wrappings)
  test(`the example of a wrapping of the kind ${kind} opens with its key`, async () => {
    const bytes = countOfBytes.of(kind === "recovery" ? 20 : 10);
    const typedKey = parseRecoveryKey(typed, bytes);
    assert.ok(typedKey);

    const opened = await keyOfAWrapping(
      { salt: bytesStoredAs(salt), wrappedKey: bytesStoredAs(wrappedKey) },
      kind,
      typedKey,
    );

    assert.deepEqual(opened, key);
  });

for (const { of, device, seals } of devicesAndTheirSeals)
  test(`the example of the device of ${of} holds its seal and its name`, async () => {
    const publicKeys = publicKeysIn(device);

    const seal = await seals.sealOf(key, publicKeys);
    const name = await nameUnderASeal(
      key,
      {
        encryptionPublicKey: publicKeys.encryption,
        signaturePublicKey: publicKeys.signature,
        description: bytesStoredAs(device.description),
        seal,
      },
      seals,
    );

    assert.equal(base64UrlOf(seal), device.seal);
    assert.equal(name, device.name);
  });

for (const { of, device, requests } of [
  { of: "the extension", ...extension },
  { of: "the app", ...app },
])
  test(`the examples of the requests of ${of} are signed over their five lines`, async () => {
    const held = await Promise.all(
      requests.map(({ address, method, path, body, time, signature }) =>
        isSignedUnder(
          device.signaturePublicKey,
          signature,
          [
            address,
            method,
            path,
            time,
            createHash("sha256")
              .update(body ?? "")
              .digest("base64url"),
          ].join("\n"),
        ),
      ),
    );

    assert.deepEqual(held, [true, true]);
  });

test("the examples of the entries open to what they hold", async () => {
  const keyOfEntries = await keyOfTheEntries(key);
  for (const { id, version, deleted, ciphertext, holds } of extension.entries) {
    const opened = await openedCiphertext(
      keyOfEntries,
      { id, version, deleted },
      bytesStoredAs(ciphertext),
    );

    assert.deepEqual(
      opened,
      deleted
        ? { kind: "deletion" }
        : { kind: "entry", entry: { ...read(holds), id } },
    );
  }
});

test("the examples of the questions open under the key that the asking device gives them", async () => {
  const { askingDevice, approvals } = extension;
  const keyOfTheQuestions = await keyOfTheQuestionsOf(
    key,
    publicKeysIn(askingDevice),
  );
  assert.equal(base64UrlOf(keyOfTheQuestions), askingDevice.questionKey);
  for (const { question, asks } of Object.values(approvals)) {
    const opened = await openedQuestion(
      keyOfTheQuestions,
      { person: askingDevice.person, device: askingDevice.id },
      bytesStoredAs(question),
    );

    assert.deepEqual(opened, read(asks));
  }
});

for (const { of, answers } of [
  { of: "the extension", answers: extension.approvals },
  { of: "the app", answers: app.answers },
])
  test(`the examples of the answers of ${of} open for the Mac that asked to what they give`, () => {
    const { askingDevice, approvals } = extension;
    const questions = new Map(
      Object.values(approvals).map(({ approval, question }) => [
        approval,
        question,
      ]),
    );
    for (const { approval, answer, gives } of Object.values(answers)) {
      const opened = answerOpenedByNode(answer, {
        approval,
        question: questions.get(approval) ?? "",
        keyOfTheQuestions: bytesStoredAs(askingDevice.questionKey),
        reader: {
          publicKey: askingDevice.encryptionPublicKey,
          privateKey: askingDevice.encryptionPrivateKey,
        },
      });

      assert.deepEqual(read(opened), read(gives));
    }
  });

test("the app gives in each kind of an answer what the extension gives, but for the time that each key opens for", () => {
  const { keys, keysNotGiven, login, noLogin } = extension.approvals;
  const eachWithoutItsTime = keysWithATime
    .parse(read(keys.gives))
    .keys.map(({ opensFor, ...withoutItsTime }) => {
      assert.notEqual(opensFor, undefined);
      return withoutItsTime;
    });
  assert.deepEqual(read(app.answers.keys.gives), { keys: eachWithoutItsTime });
  assert.deepEqual(
    read(app.answers.keysNotGiven.gives),
    read(keysNotGiven.gives),
  );
  assert.deepEqual(read(app.answers.login.gives), read(login.gives));
  assert.deepEqual(read(app.answers.noLogin.gives), read(noLogin.gives));
});
