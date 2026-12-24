import { base64UrlOf, joined } from "chrome-vault/src/base64url";
import type { CallOfAPage } from "chrome-vault/src/call-of-a-page";
import { b64ToBytes } from "chrome-vault/src/crypto";
import type { Bytes } from "chrome-vault/src/crypto";
import { signatureOf } from "chrome-vault/src/passkey-of-a-service";
import type { PasskeyOfAService } from "chrome-vault/src/passkey-of-a-service";

const lengthOfACoordinate = 32;
const tagOfASequence = 0x30;
const tagOfANumber = 0x02;

const utf8 = (text: string) => new TextEncoder().encode(text);

const flagsOf = {
  creation: Uint8Array.of(0x5d),
  "sign-in": Uint8Array.of(0x1d),
} as const;
const counter = new Uint8Array(4);
const nameOfNoMaker = new Uint8Array(16);
const startOfTheKey = Uint8Array.of(
  0xa5,
  0x01,
  0x02,
  0x03,
  0x26,
  0x20,
  0x01,
  0x21,
);
const startOfACoordinate = Uint8Array.of(0x58, lengthOfACoordinate);
const nameOfTheSecondCoordinate = Uint8Array.of(0x22);
const startOfTheAttestation = joined(
  Uint8Array.of(0xa3, 0x63),
  utf8("fmt"),
  Uint8Array.of(0x64),
  utf8("none"),
  Uint8Array.of(0x67),
  utf8("attStmt"),
  Uint8Array.of(0xa0, 0x68),
  utf8("authData"),
);

export function clientDataOf(
  { kind, challenge }: Pick<CallOfAPage, "kind" | "challenge">,
  origin: string,
) {
  return utf8(
    JSON.stringify({
      type: kind === "creation" ? "webauthn.create" : "webauthn.get",
      challenge: base64UrlOf(challenge),
      origin,
      crossOrigin: false,
    }),
  );
}

const sha256 = async (hashed: Bytes) =>
  new Uint8Array(await crypto.subtle.digest("SHA-256", hashed));

const startOfTheData = async (rpId: string, kind: CallOfAPage["kind"]) =>
  joined(await sha256(utf8(rpId)), flagsOf[kind], counter);

function keyOfTheData(publicKey: Bytes) {
  const x = publicKey.slice(-2 * lengthOfACoordinate, -lengthOfACoordinate);
  const y = publicKey.slice(-lengthOfACoordinate);
  return joined(
    startOfTheKey,
    startOfACoordinate,
    x,
    nameOfTheSecondCoordinate,
    startOfACoordinate,
    y,
  );
}

function numberInDer(unsigned: Bytes) {
  const start = unsigned.findIndex((byte) => byte !== 0);
  const digits = start === -1 ? Uint8Array.of(0) : unsigned.slice(start);
  const isNegative = (digits[0] ?? 0) >= 0x80;
  const written = isNegative ? joined(Uint8Array.of(0), digits) : digits;
  return joined(Uint8Array.of(tagOfANumber, written.length), written);
}

export function signatureInDer(signature: Bytes) {
  const half = signature.length / 2;
  const numbers = joined(
    numberInDer(signature.slice(0, half)),
    numberInDer(signature.slice(half)),
  );
  return joined(Uint8Array.of(tagOfASequence, numbers.length), numbers);
}

export function resultsOfTheExtensions({ kind, extensions }: CallOfAPage) {
  const { credProps, prf, largeBlob, appid } = extensions;
  if (kind === "creation")
    return {
      ...(credProps && { credProps: { rk: true } }),
      ...(prf && { prf: { enabled: false } }),
      ...(largeBlob && { largeBlob: { supported: false } }),
    };
  return {
    ...(prf && { prf: {} }),
    ...(largeBlob?.read && { largeBlob: {} }),
    ...(largeBlob?.write && { largeBlob: { written: false } }),
    ...(appid && { appid: false }),
  };
}

export interface CreationToAnswer {
  passkey: PasskeyOfAService;
  publicKey: Bytes;
  origin: string;
}

export async function answerOfACreation(
  call: CallOfAPage,
  { passkey, publicKey, origin }: CreationToAnswer,
) {
  const credential = b64ToBytes(passkey.credential);
  const authenticatorData = joined(
    await startOfTheData(passkey.rpId, "creation"),
    nameOfNoMaker,
    Uint8Array.of(0, credential.length),
    credential,
    keyOfTheData(publicKey),
  );
  return {
    kind: "creation",
    id: base64UrlOf(credential),
    results: resultsOfTheExtensions(call),
    clientDataJSON: base64UrlOf(clientDataOf(call, origin)),
    authenticatorData: base64UrlOf(authenticatorData),
    publicKey: base64UrlOf(publicKey),
    attestationObject: base64UrlOf(
      joined(
        startOfTheAttestation,
        Uint8Array.of(0x58, authenticatorData.length),
        authenticatorData,
      ),
    ),
  } satisfies VaultPasskeyAnswer;
}

export async function answerOfASignIn(
  call: CallOfAPage,
  passkey: PasskeyOfAService,
  origin: string,
) {
  const clientData = clientDataOf(call, origin);
  const authenticatorData = await startOfTheData(passkey.rpId, "sign-in");
  const signature = await signatureOf(
    passkey,
    joined(authenticatorData, await sha256(clientData)),
  );
  return {
    kind: "sign-in",
    id: base64UrlOf(b64ToBytes(passkey.credential)),
    results: resultsOfTheExtensions(call),
    clientDataJSON: base64UrlOf(clientData),
    authenticatorData: base64UrlOf(authenticatorData),
    signature: base64UrlOf(signatureInDer(signature)),
    userHandle: base64UrlOf(b64ToBytes(passkey.userHandle)),
  } satisfies VaultPasskeyAnswer;
}
