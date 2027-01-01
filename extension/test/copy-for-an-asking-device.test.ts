import assert from "node:assert/strict";
import { createPrivateKey } from "node:crypto";
import { test } from "node:test";

import { bytesOfTheServer } from "chrome-vault/src/base64url";
import { wasMadeByTheAccount } from "chrome-vault/src/copy-for-an-asking-device";
import { version } from "chrome-vault/src/kinds-of-numbers";
import { z } from "chrome-vault/src/schemas";
import { openedByTheMac } from "chrome-vault/test/asking-mac";
import { bytesAskedAs } from "chrome-vault/test/fake-server";
import { fixtureOfTheCommands } from "chrome-vault/test/fixtures-of-the-commands";
import { plain } from "code-checks/values/kind";

const deviceOfTheCommands = z.object({
  privateKey: z.string(),
  encryptionPublicKey: z.string(),
  keyOfTheQuestions: z.string(),
});

const allowedByTheExtension = z.object({
  keyOfTheAccount: z.string(),
  person: z.string(),
  permission: z.object({
    id: z.string(),
    askingDevice: z.string(),
    entry: z.string(),
    version: z.unknown().refine(version.is),
    description: bytesOfTheServer,
    sealedKey: z.string(),
  }),
  gives: z.unknown(),
});

function privateKeyOf({
  privateKey,
  encryptionPublicKey,
}: z.infer<typeof deviceOfTheCommands>) {
  const point = Buffer.from(encryptionPublicKey, "base64");
  return createPrivateKey({
    format: "jwk",
    key: {
      kty: "EC",
      crv: "P-256",
      d: Buffer.from(privateKey, "base64").toString("base64url"),
      x: point.subarray(1, 33).toString("base64url"),
      y: point.subarray(33).toString("base64url"),
    },
  })
    .export({ format: "der", type: "pkcs8" })
    .toString("base64url");
}

test("the permission that the tests of `vault-key` read is one of the extension, and its copy holds the key that the fixture names", async () => {
  const device = deviceOfTheCommands.parse(
    JSON.parse(fixtureOfTheCommands("question-key-by-the-extension.json")),
  );
  const { keyOfTheAccount, person, permission, gives } =
    allowedByTheExtension.parse(
      JSON.parse(fixtureOfTheCommands("allowed-key-by-the-extension.json")),
    );
  const encryptionPublicKey = new Uint8Array(
    Buffer.from(device.encryptionPublicKey, "base64"),
  );
  const keyOfTheQuestions = bytesAskedAs(device.keyOfTheQuestions);

  assert.equal(
    await wasMadeByTheAccount(
      {
        person,
        keyOfTheAccount: bytesAskedAs(keyOfTheAccount),
        encryptionPublicKey,
        keyOfTheQuestions,
      },
      permission,
    ),
    true,
  );
  assert.deepEqual(
    JSON.parse(
      openedByTheMac(
        permission.sealedKey,
        {
          keyOfTheQuestions,
          reader: {
            publicKey: Buffer.from(encryptionPublicKey).toString("base64url"),
            privateKey: privateKeyOf(device),
          },
        },
        [
          "pleand-vault/allowed-key/v1",
          permission.id,
          permission.entry,
          plain(permission.version),
        ].join("\n"),
      ),
    ),
    gives,
  );
});
