import { b64ToBytes, bytesToB64 } from "chrome-vault/src/crypto";
import type { Bytes } from "chrome-vault/src/crypto";
import { z } from "chrome-vault/src/schemas";

export const base64UrlOf = (bytes: Bytes) =>
  bytesToB64(bytes)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");

const lettersOfBase64Url = /^[A-Za-z0-9_-]*$/u;

export function bytesOfBase64Url(text: string) {
  if (!lettersOfBase64Url.test(text) || text.length % 4 === 1) return null;
  return b64ToBytes(text.replaceAll("-", "+").replaceAll("_", "/"));
}

export const bytesOfTheServer = z.string().transform((text, context) => {
  const bytes = bytesOfBase64Url(text);
  if (bytes !== null) return bytes;
  context.addIssue({ code: "custom", message: "not base64url" });
  return z.NEVER;
});

export function joined(...parts: Bytes[]) {
  const whole = new Uint8Array(
    parts.reduce((length, part) => length + part.length, 0),
  );
  let offset = 0;
  for (const part of parts) {
    whole.set(part, offset);
    offset += part.length;
  }
  return whole;
}
