import { b64ToBytes, bytesToB64, randomBytes } from "chrome-vault/src/crypto";
import type { Bytes } from "chrome-vault/src/crypto";
import { countOfBytes } from "chrome-vault/src/kinds-of-numbers";
import { z } from "chrome-vault/src/schemas";
import { isKey } from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";

const lengthOfACredential = countOfBytes.of(32);
const longestUserHandle = 64;
const longestUserName = 256;
const keysOfAPasskey = { name: "ECDSA", namedCurve: "P-256" } as const;

const bytesInBase64 = z.base64({ abort: true }).min(1);

const passkeyOfAService = z.looseObject({
  credential: bytesInBase64,
  privateKey: bytesInBase64,
  rpId: z.string().min(1),
  userHandle: bytesInBase64.refine(
    (text) => b64ToBytes(text).length <= longestUserHandle,
  ),
  userName: z.string(),
  addedAt: z.string(),
});

export type PasskeyOfAService = z.infer<typeof passkeyOfAService>;

export interface AccountOfAService {
  rpId: string;
  userHandle: Bytes;
  userName: string;
}

const passkeyOfAnotherForm = "of-another-form";

export const isAPasskeyOfAService = (value: unknown) =>
  passkeyOfAService.safeParse(value).success;

export function passkeyIn(entry: Entry) {
  if (isKey(entry)) return null;
  const read = passkeyOfAService.safeParse(entry.passkey);
  return read.success ? read.data : null;
}

export function markOfThePasskeyIn(entry: Entry) {
  if (entry.passkey === undefined) return null;
  return passkeyIn(entry)?.credential ?? passkeyOfAnotherForm;
}

export function userNameThatIsKept(userName: string) {
  let length = 0;
  let kept = "";
  for (const letter of userName) {
    length += new TextEncoder().encode(letter).length;
    if (length > longestUserName) return kept;
    kept += letter;
  }
  return kept;
}

export async function newPasskeyOf(
  { rpId, userHandle, userName }: AccountOfAService,
  now: Date,
) {
  const { privateKey, publicKey } = await crypto.subtle.generateKey(
    keysOfAPasskey,
    true,
    ["sign", "verify"],
  );
  const [written, shown] = await Promise.all([
    crypto.subtle.exportKey("pkcs8", privateKey),
    crypto.subtle.exportKey("spki", publicKey),
  ]);
  return {
    publicKey: new Uint8Array(shown),
    passkey: {
      credential: bytesToB64(randomBytes(lengthOfACredential)),
      privateKey: bytesToB64(new Uint8Array(written)),
      rpId,
      userHandle: bytesToB64(userHandle),
      userName: userNameThatIsKept(userName),
      addedAt: now.toISOString(),
    } satisfies PasskeyOfAService,
  };
}

export async function signatureOf(
  { privateKey }: PasskeyOfAService,
  signed: Bytes,
) {
  const key = await crypto.subtle.importKey(
    "pkcs8",
    b64ToBytes(privateKey),
    keysOfAPasskey,
    false,
    ["sign"],
  );
  return new Uint8Array(
    await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, signed),
  );
}
