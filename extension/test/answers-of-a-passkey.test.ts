import assert from "node:assert/strict";
import { createPrivateKey } from "node:crypto";
import { beforeEach, test } from "node:test";

import { signatureInDer } from "chrome-vault/src/answers-of-a-passkey";
import { passkeyIn } from "chrome-vault/src/passkey-of-a-service";
import { entryWith, passkeyOf } from "chrome-vault/test/asks-of-a-service";
import {
  PageOfTheTests,
  callAt,
  callOf,
  creation,
  extension,
  extensionsWith,
  keptBy,
  signIn,
} from "chrome-vault/test/calls-of-pages";
import { read, sha256 } from "chrome-vault/test/service-of-the-tests";

beforeEach(() => extension.beginAnew());

type CallOfTheTests = ReturnType<typeof callOf>;

async function answerOf(call: CallOfTheTests) {
  const outcome = await call.settled();
  assert.ok(outcome.kind === "answer");
  return outcome.answer;
}

async function answerOfAPress(asked: Parameters<typeof callOf>[0]) {
  const call = callOf(asked);
  const question = await call.question();
  if (asked.kind === "creation") await question.keep();
  else await question.signInWith(0);
  return answerOf(call);
}

test("the client data of a creation and of a sign-in are the bytes of the specification", async () => {
  const origin = "https://login.example.com:8443";
  const challenge = Buffer.from("fbff00", "hex").toString("base64url");
  const held = callAt(origin, creation({ challenge }));
  await (await held.question()).keep();
  const kept = await answerOf(held);
  const signing = callAt(origin, signIn({ challenge }));
  await (await signing.question()).signInWith(0);

  assert.deepEqual(
    [kept, await answerOf(signing)].map(({ clientDataJSON }) =>
      read(clientDataJSON).toString("utf8"),
    ),
    ["webauthn.create", "webauthn.get"].map(
      (type) =>
        `{"type":"${type}","challenge":"-_8A","origin":"https://login.example.com:8443","crossOrigin":false}` as const,
    ),
  );
});

test("the client data hold the origin that Chrome names, whatever origin the message of the page names", async () => {
  const named = { origin: "https://example.com", host: "example.com" };
  const call = new PageOfTheTests().call(
    { ...creation({ rpId: "localhost" }), ...named },
    named,
  );
  await (await call.question()).keep();

  await call.registered();
});

test("an attestation object begins with the bytes of the format none and goes on with 164 bytes of authenticator data", async () => {
  const answer = await answerOfAPress(creation());
  assert.ok(answer.kind === "creation");
  const start = Buffer.from(
    "a363666d74646e6f6e656761747453746d74a068617574684461746158a4",
    "hex",
  );
  const bytes = read(answer.attestationObject);

  assert.deepEqual(bytes.subarray(0, start.length), start);
  assert.equal(bytes.length, start.length + 164);
});

test("the authenticator data of a sign-in are the hash of the RP ID, the flags 1d and a counter of 0", async () => {
  await keptBy(creation());
  const answer = await answerOfAPress(signIn());

  assert.equal(
    read(answer.authenticatorData).toString("hex"),
    `${sha256("localhost").toString("hex")}1d00000000`,
  );
});

function numbersIn(signature: Buffer) {
  assert.deepEqual(
    [signature[0], signature[1]],
    [0x30, signature.length - 2],
    "a sequence of the whole length",
  );
  const numbers = new Array<string>();
  for (let at = 2; at < signature.length;) {
    assert.equal(signature[at], 0x02, "a number");
    const start = at + 2;
    at = start + (signature[at + 1] ?? 0);
    const number = signature.subarray(start, at);
    assert.ok(number.length > 0 && (number[0] ?? 0) < 0x80, "not negative");
    assert.ok(
      number.length === 1 || number[0] !== 0 || (number[1] ?? 0) >= 0x80,
      "no byte too many",
    );
    numbers.push(number.toString("hex").replace(/^0+/u, ""));
  }
  return numbers;
}

test("a signature is DER whose numbers a reader takes, for a first bit 1, a byte 00 and two bytes 00", () => {
  const plain = `7f${"11".repeat(31)}` as const;
  for (const number of [
    `80${"11".repeat(31)}` as const,
    `00${"7f".repeat(31)}` as const,
    `00${"ff".repeat(31)}` as const,
    `0000${"7f".repeat(30)}` as const,
    `0000${"ff".repeat(30)}` as const,
  ])
    for (const [r, s] of [
      [number, plain],
      [plain, number],
    ] as const)
      assert.deepEqual(
        numbersIn(
          Buffer.from(
            signatureInDer(new Uint8Array(Buffer.from(r + s, "hex"))),
          ),
        ),
        [r, s].map((each) => each.replace(/^0+/u, "")),
      );
});

const blob = (asked: Partial<VaultPasskeyExtensions["largeBlob"]>) => ({
  largeBlob: { read: false, write: false, ...asked },
});

for (const [name, asked, results] of [
  ["credProps", { credProps: true }, { credProps: { rk: true } }],
  ["prf", { prf: true }, { prf: { enabled: false } }],
  [
    "largeBlob",
    blob({ support: "preferred" }),
    { largeBlob: { supported: false } },
  ],
  ["no extension", {}, {}],
  ["appid", { appid: true }, {}],
] as const)
  test(`a creation with ${name} gets the results of the table`, async () => {
    const { results: given } = await answerOfAPress(
      creation({ extensions: extensionsWith(asked) }),
    );
    assert.deepEqual(given, results);
  });

for (const [name, asked, results] of [
  ["credProps", { credProps: true }, {}],
  ["prf", { prf: true }, { prf: {} }],
  ["largeBlob to read", blob({ read: true }), { largeBlob: {} }],
  [
    "largeBlob to write",
    blob({ write: true }),
    { largeBlob: { written: false } },
  ],
  ["appid", { appid: true }, { appid: false }],
  ["no extension", {}, {}],
] as const)
  test(`a sign-in with ${name} gets the results of the table`, async () => {
    await extension.hold([entryWith(await passkeyOf())]);
    const { results: given } = await answerOfAPress(
      signIn({ extensions: extensionsWith(asked) }),
    );
    assert.deepEqual(given, results);
  });

test("neither the page nor the question is told the private key", async () => {
  const made = callOf(creation());
  const ofTheCreation = await made.question();
  await ofTheCreation.keep();
  await made.registered();
  const signing = callOf(signIn());
  const ofTheSignIn = await signing.question();
  await ofTheSignIn.signInWith(0);
  await signing.settled();

  const [entry] = await extension.entries();
  const passkey = entry && passkeyIn(entry);
  assert.ok(passkey);
  const { d } = createPrivateKey({
    format: "der",
    type: "pkcs8",
    key: Buffer.from(passkey.privateKey, "base64"),
  }).export({ format: "jwk" });
  assert.ok(d);
  const told = JSON.stringify([
    made.told,
    signing.told,
    ofTheCreation.views,
    ofTheSignIn.views,
  ]);
  for (const written of [
    passkey.privateKey,
    d,
    Buffer.from(d, "base64url").toString("base64"),
  ])
    assert.equal(told.includes(written), false);
});
