import assert from "node:assert/strict";
import {
  createHash,
  createPrivateKey,
  createPublicKey,
  verify,
} from "node:crypto";
import type { KeyObject } from "node:crypto";

import {
  algorithmOfAKey,
  countOfBytes,
} from "chrome-vault/src/kinds-of-numbers";
import type { CountOfBytes } from "chrome-vault/src/kinds-of-numbers";
import { z } from "chrome-vault/src/schemas";
import { plain } from "code-checks/values/kind";

const base64Url = z.string().regex(/^[\w-]*$/u);

const partsOfEachAnswer = {
  id: base64Url,
  rawId: base64Url,
  type: z.literal("public-key"),
  authenticatorAttachment: z.literal("platform"),
  clientExtensionResults: z.record(z.string(), z.unknown()),
};

export const registration = z.strictObject({
  ...partsOfEachAnswer,
  response: z.strictObject({
    clientDataJSON: base64Url,
    authenticatorData: base64Url,
    transports: z.array(z.string()),
    publicKey: base64Url,
    publicKeyAlgorithm: z.unknown().refine(algorithmOfAKey.is),
    attestationObject: base64Url,
  }),
});

export const assertion = z.strictObject({
  ...partsOfEachAnswer,
  response: z.strictObject({
    clientDataJSON: base64Url,
    authenticatorData: base64Url,
    signature: base64Url,
    userHandle: base64Url,
  }),
});

export const read = (text: string) => Buffer.from(text, "base64url");
export const sha256 = (hashed: string | Buffer) =>
  createHash("sha256").update(hashed).digest();

const oneByte = countOfBytes.of(1);
const twoBytes = countOfBytes.of(2);

class ReaderOfCbor {
  private readonly bytes: Buffer;
  private at = 0;

  constructor(bytes: Buffer) {
    this.bytes = bytes;
  }

  private take(count: CountOfBytes) {
    const length = plain(count);
    const taken = this.bytes.subarray(this.at, this.at + length);
    assert.equal(taken.length, length, "the bytes are there");
    this.at += length;
    return taken;
  }

  private start() {
    const first = this.take(oneByte).readUInt8();
    const short = first & 31;
    assert.ok(short < 26, "a number of two bytes at most");
    const number =
      short < 24
        ? short
        : this.take(short === 24 ? oneByte : twoBytes).toString("hex");
    return {
      kind: first >> 5,
      number: typeof number === "number" ? number : Number.parseInt(number, 16),
    };
  }

  private part() {
    const { kind, number } = this.start();
    if (kind === 0) return number;
    if (kind === 1) return -1 - number;
    if (kind === 2) return this.take(countOfBytes.of(number));
    if (kind === 3) return this.take(countOfBytes.of(number)).toString("utf8");
    assert.equal(kind, 5, "a map");
    const map = new Map<unknown, unknown>();
    for (let member = 0; member < number; member++)
      map.set(this.part(), this.part());
    return map;
  }

  whole() {
    const map = this.part();
    assert.equal(this.at, this.bytes.length, "no byte is left");
    assert.ok(map instanceof Map);
    return map;
  }
}

const mapIn = (bytes: Buffer) => new ReaderOfCbor(bytes).whole();

const bytesUnder = (map: Map<unknown, unknown>, key: unknown) => {
  const held = map.get(key);
  assert.ok(Buffer.isBuffer(held));
  return held;
};

export interface AskOfAService {
  origin: string;
  rpId: string;
  challenge: Buffer;
}

function checkTheClientData(
  written: string,
  { origin, challenge }: AskOfAService,
  type: string,
) {
  const { challenge: given, ...rest } = z
    .strictObject({
      type: z.string(),
      challenge: z.string(),
      origin: z.string(),
      crossOrigin: z.boolean(),
    })
    .parse(JSON.parse(read(written).toString("utf8")));
  assert.deepEqual(read(given), challenge);
  assert.deepEqual(rest, { type, origin, crossOrigin: false });
}

const flagsOf = { creation: 0x5d, "sign-in": 0x1d } as const;

function checkTheStartOf(
  data: Buffer,
  rpId: string,
  kind: keyof typeof flagsOf,
) {
  assert.deepEqual(data.subarray(0, 32), sha256(rpId));
  assert.equal(data.readUInt8(32), flagsOf[kind]);
  assert.equal(data.readUInt32BE(33), 0);
}

export function keyOf(cose: Map<unknown, unknown>) {
  assert.deepEqual([...cose.keys()], [1, 3, -1, -2, -3]);
  assert.deepEqual([cose.get(1), cose.get(3), cose.get(-1)], [2, -7, 1]);
  return createPublicKey({
    format: "jwk",
    key: {
      kty: "EC",
      crv: "P-256",
      x: bytesUnder(cose, -2).toString("base64url"),
      y: bytesUnder(cose, -3).toString("base64url"),
    },
  });
}

export function acceptedRegistration(asked: AskOfAService, answer: unknown) {
  const { id, rawId, response } = registration.parse(answer);
  checkTheClientData(response.clientDataJSON, asked, "webauthn.create");
  const attestation = mapIn(read(response.attestationObject));
  assert.deepEqual([...attestation.keys()], ["fmt", "attStmt", "authData"]);
  assert.equal(attestation.get("fmt"), "none");
  assert.deepEqual(attestation.get("attStmt"), new Map());
  const data = bytesUnder(attestation, "authData");
  assert.deepEqual(data, read(response.authenticatorData));
  checkTheStartOf(data, asked.rpId, "creation");
  assert.deepEqual(data.subarray(37, 53), Buffer.alloc(16));
  assert.equal(data.readUInt16BE(53), 32);
  const credential = data.subarray(55, 87);
  assert.deepEqual(credential, read(rawId));
  assert.equal(id, rawId);
  const publicKey = keyOf(mapIn(data.subarray(87)));
  assert.deepEqual(
    publicKey.export({ format: "der", type: "spki" }),
    read(response.publicKey),
  );
  assert.equal(response.publicKeyAlgorithm, -7);
  assert.deepEqual(response.transports, ["internal"]);
  return { credential: id, publicKey };
}

export interface Registered {
  credential: string;
  publicKey: KeyObject;
}

export function acceptedAssertion(
  asked: AskOfAService,
  answer: unknown,
  registered: Registered,
) {
  const { id, rawId, response } = assertion.parse(answer);
  checkTheClientData(response.clientDataJSON, asked, "webauthn.get");
  const data = read(response.authenticatorData);
  assert.equal(data.length, 37);
  checkTheStartOf(data, asked.rpId, "sign-in");
  assert.deepEqual([id, rawId], [registered.credential, registered.credential]);
  assert.ok(
    verify(
      "sha256",
      Buffer.concat([data, sha256(read(response.clientDataJSON))]),
      registered.publicKey,
      read(response.signature),
    ),
    "the signature is of the public key",
  );
  return { userHandle: read(response.userHandle) };
}

const keyIn = (privateKey: string) =>
  createPrivateKey({
    format: "der",
    type: "pkcs8",
    key: Buffer.from(privateKey, "base64"),
  });

export const publicKeyOf = (privateKey: string) =>
  createPublicKey(keyIn(privateKey));

export function writingsOfBytes(bytes: Uint8Array) {
  const buffer = Buffer.from(bytes);
  return [
    buffer.toString("base64").replace(/=+$/u, ""),
    buffer.toString("base64url"),
    buffer.toString("hex"),
    [...buffer].join(","),
  ];
}

export function writingsOf(privateKey: string) {
  const { d } = keyIn(privateKey).export({ format: "jwk" });
  assert.ok(d);
  return [
    Buffer.from(privateKey, "base64"),
    Buffer.from(d, "base64url"),
  ].flatMap(writingsOfBytes);
}
