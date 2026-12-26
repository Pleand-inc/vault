import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import { version } from "chrome-vault/src/kinds-of-numbers";
import * as z from "zod";

const bytes = z.base64url();

const sealedDevice = z.strictObject({
  name: z.string(),
  encryptionPublicKey: bytes,
  signaturePublicKey: bytes,
  description: bytes,
  seal: bytes,
});

const signedRequest = z.strictObject({
  address: z.string(),
  method: z.enum(["GET", "PUT"]),
  path: z.string(),
  body: z.string().nullable(),
  time: z.string(),
  signature: bytes,
});

const answer = z.strictObject({
  approval: z.uuid(),
  answer: bytes,
  gives: z.string(),
});

const approval = answer.extend({ question: bytes, asks: z.string() });

const kindOfAnAnswer = z.enum(["keys", "keysNotGiven", "login", "noLogin"]);

const partOfTheExtension = z.strictObject({
  key: bytes,
  derivedKeys: z.strictObject({
    proof: bytes,
    seal: bytes,
    description: bytes,
    entries: bytes,
    askingSeal: bytes,
  }),
  wrappings: z.array(
    z.strictObject({
      kind: z.enum(["recovery", "admission"]),
      typed: z.string(),
      salt: bytes,
      wrappedKey: bytes,
    }),
  ),
  device: sealedDevice,
  requests: z.array(signedRequest),
  entries: z.array(
    z.strictObject({
      id: z.string(),
      version: z.unknown().refine(version.is),
      deleted: z.boolean(),
      ciphertext: bytes,
      holds: z.string(),
    }),
  ),
  askingDevice: sealedDevice.extend({
    person: z.uuid(),
    id: z.uuid(),
    encryptionPrivateKey: bytes,
    questionKey: bytes,
  }),
  approvals: z.record(kindOfAnAnswer, approval),
});

const partOfTheApp = z.strictObject({
  device: sealedDevice,
  requests: z.array(signedRequest),
  answers: z.record(kindOfAnAnswer, answer),
});

const examples = z.strictObject({
  extension: partOfTheExtension,
  app: partOfTheApp,
});

export type ExamplesOfTheExtension = z.infer<typeof partOfTheExtension>;

const place = path.resolve(
  import.meta.dirname,
  "..",
  "..",
  "test-vectors",
  "account.json",
);

export const examplesOfTheAccount = () =>
  examples.parse(JSON.parse(readFileSync(place, "utf8")));

export function writeTheExamplesOfTheExtension(
  extension: ExamplesOfTheExtension,
) {
  writeFileSync(place, `${JSON.stringify({ extension }, null, 2)}\n`);
  return place;
}
