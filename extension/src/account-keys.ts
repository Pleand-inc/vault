import { joined } from "chrome-vault/src/base64url";
import { randomBytes } from "chrome-vault/src/crypto";
import type { Bytes } from "chrome-vault/src/crypto";
import { countOfBytes } from "chrome-vault/src/kinds-of-numbers";
import { z } from "chrome-vault/src/schemas";
import { plain } from "code-checks/values/kind";

const subtle = globalThis.crypto.subtle;
const utf8 = (text: string) => new TextEncoder().encode(text);

export const bytesOfTheKeyOfAnAccount = countOfBytes.of(32);
export const bytesOfAConnectionKey = countOfBytes.of(20);
export const bytesOfAOneTimeKey = countOfBytes.of(10);
export const bytesOfAPublicKey = 65;
export const longestNameOfADevice = 64;

const bytesOfASaltOfAWrapping = countOfBytes.of(16);
const bytesOfAVector = countOfBytes.of(12);
const bytesOfATag = 16;
const versionOfALayout = 1;
const startOfTheCiphertext = 1 + plain(bytesOfAVector);

export const bytesOfALayoutAroundItsPlaintext =
  startOfTheCiphertext + bytesOfATag;

const namesOfTheDerivedKeys = {
  proof: "pleand-vault/account/proof/v1",
  seal: "pleand-vault/account/seal/v1",
  description: "pleand-vault/account/description/v1",
  entries: "pleand-vault/account/entries/v1",
  askingSeal: "pleand-vault/account/asking-seal/v1",
} as const;

const namesOfTheWrappings = {
  recovery: "pleand-vault/account/connection-key/v1",
  admission: "pleand-vault/account/one-time-key/v1",
  passkey: "pleand-vault/account/passkey/v1",
} as const;

export type DerivedKey = keyof typeof namesOfTheDerivedKeys;

export type KindOfAWrapping = keyof typeof namesOfTheWrappings;

export interface PublicKeysOfADevice {
  encryption: Bytes;
  signature: Bytes;
}

export interface Wrapping {
  salt: Bytes;
  wrappedKey: Bytes;
}

interface WrappingKey {
  kind: KindOfAWrapping;
  keyOfThePerson: Bytes;
  salt: Bytes;
}

const described = z.object({ name: z.string() });

export const keyOfANewAccount = () => randomBytes(bytesOfTheKeyOfAnAccount);

export const newConnectionKey = () => randomBytes(bytesOfAConnectionKey);

export const newOneTimeKey = () => randomBytes(bytesOfAOneTimeKey);

export async function derivedUnder(keyOfTheAccount: Bytes, info: Bytes) {
  const base = await subtle.importKey("raw", keyOfTheAccount, "HKDF", false, [
    "deriveBits",
  ]);
  return new Uint8Array(
    await subtle.deriveBits(
      {
        name: "HKDF",
        hash: "SHA-256",
        salt: new Uint8Array(0),
        info,
      },
      base,
      256,
    ),
  );
}

export const derivedFrom = (keyOfTheAccount: Bytes, name: DerivedKey) =>
  derivedUnder(keyOfTheAccount, utf8(namesOfTheDerivedKeys[name]));

const sealed = (publicKeys: PublicKeysOfADevice) =>
  joined(publicKeys.encryption, publicKeys.signature);

type KeyOfSeals = "seal" | "askingSeal";

function sealsMadeWith(name: KeyOfSeals) {
  const keyOfTheSeals = async (keyOfTheAccount: Bytes) =>
    subtle.importKey(
      "raw",
      await derivedFrom(keyOfTheAccount, name),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign", "verify"],
    );
  return {
    sealOf: async (keyOfTheAccount: Bytes, publicKeys: PublicKeysOfADevice) =>
      new Uint8Array(
        await subtle.sign(
          "HMAC",
          await keyOfTheSeals(keyOfTheAccount),
          sealed(publicKeys),
        ),
      ),
    sealHolds: async (
      keyOfTheAccount: Bytes,
      publicKeys: PublicKeysOfADevice,
      seal: Bytes,
    ) =>
      subtle.verify(
        "HMAC",
        await keyOfTheSeals(keyOfTheAccount),
        seal,
        sealed(publicKeys),
      ),
  };
}

export const sealsOfDevices = sealsMadeWith("seal");

export const { sealOf, sealHolds } = sealsOfDevices;

export const sealsOfAskingDevices = sealsMadeWith("askingSeal");

async function keyOfTheDescriptions(keyOfTheAccount: Bytes) {
  return subtle.importKey(
    "raw",
    await derivedFrom(keyOfTheAccount, "description"),
    "AES-GCM",
    false,
    ["encrypt", "decrypt"],
  );
}

export async function laidOut(key: CryptoKey, plaintext: Bytes, bound: Bytes) {
  const vector = randomBytes(bytesOfAVector);
  const ciphertext = await subtle.encrypt(
    { name: "AES-GCM", iv: vector, additionalData: bound },
    key,
    plaintext,
  );
  return joined(
    Uint8Array.of(versionOfALayout),
    vector,
    new Uint8Array(ciphertext),
  );
}

export async function openedLayout(
  key: CryptoKey,
  layout: Bytes,
  bound: Bytes,
) {
  if (layout[0] !== versionOfALayout) return null;
  try {
    return new Uint8Array(
      await subtle.decrypt(
        {
          name: "AES-GCM",
          iv: layout.slice(1, startOfTheCiphertext),
          additionalData: bound,
        },
        key,
        layout.slice(startOfTheCiphertext),
      ),
    );
  } catch {
    return null;
  }
}

export async function descriptionOf(
  keyOfTheAccount: Bytes,
  signaturePublicKey: Bytes,
  name: string,
) {
  return laidOut(
    await keyOfTheDescriptions(keyOfTheAccount),
    utf8(
      JSON.stringify({
        name: Array.from(
          new Intl.Segmenter().segment(name),
          (character) => character.segment,
        )
          .slice(0, longestNameOfADevice)
          .join(""),
      } satisfies z.infer<typeof described>),
    ),
    signaturePublicKey,
  );
}

function nameIn(plaintext: Bytes) {
  try {
    const read = described.safeParse(
      JSON.parse(new TextDecoder().decode(plaintext)),
    );
    return read.success ? read.data.name : null;
  } catch {
    return null;
  }
}

export async function nameOfADescription(
  keyOfTheAccount: Bytes,
  signaturePublicKey: Bytes,
  description: Bytes,
) {
  const plaintext = await openedLayout(
    await keyOfTheDescriptions(keyOfTheAccount),
    description,
    signaturePublicKey,
  );
  return plaintext === null ? null : nameIn(plaintext);
}

export interface SealedDevice {
  encryptionPublicKey: Bytes;
  signaturePublicKey: Bytes;
  description: Bytes;
  seal: Bytes;
}

export async function nameUnderASeal(
  keyOfTheAccount: Bytes,
  device: SealedDevice,
  seals: Pick<typeof sealsOfAskingDevices, "sealHolds">,
) {
  const isSealed = await seals.sealHolds(
    keyOfTheAccount,
    {
      encryption: device.encryptionPublicKey,
      signature: device.signaturePublicKey,
    },
    device.seal,
  );
  return isSealed
    ? nameOfADescription(
        keyOfTheAccount,
        device.signaturePublicKey,
        device.description,
      )
    : null;
}

async function keyThatWraps({ kind, keyOfThePerson, salt }: WrappingKey) {
  const base = await subtle.importKey("raw", keyOfThePerson, "HKDF", false, [
    "deriveKey",
  ]);
  return subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt,
      info: utf8(namesOfTheWrappings[kind]),
    },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function wrappingUnder(by: WrappingKey, keyOfTheAccount: Bytes) {
  return {
    salt: by.salt,
    wrappedKey: await laidOut(
      await keyThatWraps(by),
      keyOfTheAccount,
      utf8(namesOfTheWrappings[by.kind]),
    ),
  } satisfies Wrapping;
}

export const wrappingOf = (
  keyOfTheAccount: Bytes,
  kind: Exclude<KindOfAWrapping, "passkey">,
  keyOfThePerson: Bytes,
) =>
  wrappingUnder(
    { kind, keyOfThePerson, salt: randomBytes(bytesOfASaltOfAWrapping) },
    keyOfTheAccount,
  );

export const isAWrappingThatIsRead = (wrapping: Wrapping) =>
  wrapping.wrappedKey[0] === versionOfALayout;

export async function keyOfAWrapping(
  wrapping: Wrapping,
  kind: KindOfAWrapping,
  keyOfThePerson: Bytes,
) {
  const opened = await openedLayout(
    await keyThatWraps({ kind, keyOfThePerson, salt: wrapping.salt }),
    wrapping.wrappedKey,
    utf8(namesOfTheWrappings[kind]),
  );
  if (opened?.length !== plain(bytesOfTheKeyOfAnAccount)) return null;
  return opened;
}
