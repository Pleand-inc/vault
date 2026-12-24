import { randomBytes } from "node:crypto";

import { bytesToB64 } from "chrome-vault/src/crypto";
import { newPasskeyOf } from "chrome-vault/src/passkey-of-a-service";
import type { PasskeyOfAService } from "chrome-vault/src/passkey-of-a-service";
import type { Entry } from "chrome-vault/src/vault";

export const alice = "alice@example.com";
export const handleOfAlice = Buffer.from("alice of the service");

export const written = (bytes: Uint8Array) => ({
  bytes: Buffer.from(bytes).toString("base64"),
});

export interface AskedCreation {
  challenge?: Buffer;
  name?: string;
  handle?: Buffer;
  rp?: { id?: string; name?: string };
  excluded?: string[];
  more?: object;
  beside?: object;
}

const described = (credential: string) => ({
  type: "public-key",
  id: { bytes: credential },
});

export const creationOf = ({
  challenge = randomBytes(32),
  name = alice,
  handle = handleOfAlice,
  rp = {},
  excluded = [],
  more = {},
  beside = {},
}: AskedCreation = {}) => ({
  publicKey: {
    challenge: written(challenge),
    rp: { name: "서비스", ...rp },
    user: { id: written(handle), name, displayName: name },
    pubKeyCredParams: [{ type: "public-key", alg: -7 }],
    excludeCredentials: excluded.map(described),
    ...more,
  },
  ...beside,
});

export interface AskedSignIn {
  challenge?: Buffer;
  rpId?: string;
  allowed?: string[];
  more?: object;
  beside?: object;
}

export const signInOf = ({
  challenge = randomBytes(32),
  rpId,
  allowed,
  more = {},
  beside = {},
}: AskedSignIn = {}) => ({
  publicKey: {
    challenge: written(challenge),
    ...(rpId !== undefined && { rpId }),
    ...(allowed && { allowCredentials: allowed.map(described) }),
    ...more,
  },
  ...beside,
});

export async function passkeyOf({
  rpId = "localhost",
  handle = handleOfAlice,
  userName = alice,
  addedAt = new Date(),
} = {}) {
  const { passkey } = await newPasskeyOf(
    { rpId, userHandle: new Uint8Array(handle), userName },
    addedAt,
  );
  return passkey;
}

export const entryWith = (
  passkey: PasskeyOfAService | undefined,
  more: Partial<Entry> = {},
) =>
  ({
    id: bytesToB64(crypto.getRandomValues(new Uint8Array(6))),
    title: "메일",
    url: "http://localhost",
    username: alice,
    password: "pw-of-the-entry",
    notes: "",
    ...(passkey && { passkey }),
    ...more,
  }) satisfies Entry;
