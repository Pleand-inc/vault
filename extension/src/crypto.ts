import { countOfBytes, iterations } from "chrome-vault/src/kinds-of-numbers";
import type {
  CountOfBytes,
  Iterations,
} from "chrome-vault/src/kinds-of-numbers";
import { plain } from "code-checks/values/kind";

const subtle = globalThis.crypto.subtle;

export type Bytes = Uint8Array<ArrayBuffer>;

const utf8 = (s: string) => new TextEncoder().encode(s);

export interface Box {
  iv: string;
  ct: string;
}

export const PBKDF2_ITERATIONS = iterations.of(600_000);

export const DEK_BYTES = countOfBytes.of(32);
export const RECOVERY_KEY_BYTES = countOfBytes.of(20);
const bytesOfAVector = countOfBytes.of(12);

export function randomBytes(count: CountOfBytes) {
  return globalThis.crypto.getRandomValues(new Uint8Array(plain(count)));
}

export function bytesToB64(bytes: Bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  }
  return btoa(s);
}

export function b64ToBytes(b64: string) {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

export async function deriveKeyFromPassword(
  password: string,
  salt: Bytes,
  count: Iterations,
) {
  const base = await subtle.importKey(
    "raw",
    utf8(password.normalize("NFC")),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: plain(count) },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

async function deriveKeyFromKey(key: Bytes, salt: Bytes, name: string) {
  const base = await subtle.importKey("raw", key, "HKDF", false, ["deriveKey"]);
  return subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt, info: utf8(name) },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export const deriveKeyFromRecoveryKey = (recoveryKey: Bytes, salt: Bytes) =>
  deriveKeyFromKey(recoveryKey, salt, "chrome-vault/recovery-kek/v1");

export const deriveKeyFromPasskey = (output: Bytes, salt: Bytes) =>
  deriveKeyFromKey(output, salt, "chrome-vault/passkey-kek/v1");

export function importDek(raw: Bytes) {
  return subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function seal(key: CryptoKey, plaintext: Bytes, aad: string) {
  const iv = randomBytes(bytesOfAVector);
  const ct = await subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: utf8(aad) },
    key,
    plaintext,
  );
  return {
    iv: bytesToB64(iv),
    ct: bytesToB64(new Uint8Array(ct)),
  } satisfies Box;
}

export async function open(key: CryptoKey, box: Box, aad: string) {
  const pt = await subtle.decrypt(
    { name: "AES-GCM", iv: b64ToBytes(box.iv), additionalData: utf8(aad) },
    key,
    b64ToBytes(box.ct),
  );
  return new Uint8Array(pt);
}

const CROCKFORD_BASE32 = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

export function encodeBase32(bytes: Bytes) {
  let out = "";
  let value = 0;
  let bits = 0;
  for (const b of bytes) {
    value = ((value << 8) | b) & 0xffff;
    bits += 8;
    while (bits >= 5) {
      out += CROCKFORD_BASE32[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += CROCKFORD_BASE32[(value << (5 - bits)) & 31];
  return out;
}

export function decodeBase32(str: string) {
  const out = new Uint8Array(Math.floor((str.length * 5) / 8));
  let at = 0;
  let value = 0;
  let bits = 0;
  for (const ch of str) {
    const v = CROCKFORD_BASE32.indexOf(ch);
    if (v < 0) throw new RangeError(`base32 가 아닌 글자: ${ch}`);
    value = ((value << 5) | v) & 0xffff;
    bits += 5;
    if (bits >= 8) {
      out[at] = (value >>> (bits - 8)) & 0xff;
      at += 1;
      bits -= 8;
    }
  }
  return out;
}

export function formatRecoveryKey(bytes: Bytes) {
  return (encodeBase32(bytes).match(/.{1,4}/g) ?? []).join("-");
}

export function parseRecoveryKey(
  input: string,
  expectedBytes = RECOVERY_KEY_BYTES,
) {
  const s = input
    .toUpperCase()
    .replace(/[\s-]/g, "")
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1");
  const expectedLength = Math.ceil((plain(expectedBytes) * 8) / 5);
  if (s.length !== expectedLength) return null;
  try {
    return decodeBase32(s);
  } catch {
    return null;
  }
}
