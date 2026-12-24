import type { Bytes } from "chrome-vault/src/crypto";

export interface GivenPasskey {
  credential: Bytes;
  hasPrf: boolean;
  outputs: { first?: Bytes; second?: Bytes };
}

export interface Authenticator {
  create: (asked: PublicKeyCredentialCreationOptions) => Promise<GivenPasskey>;
  get: (asked: PublicKeyCredentialRequestOptions) => Promise<GivenPasskey>;
}

function bytesOf(source: BufferSource | undefined) {
  if (source === undefined) return undefined;
  if (!ArrayBuffer.isView(source)) return new Uint8Array(source);
  return new Uint8Array(
    source.buffer.slice(
      source.byteOffset,
      source.byteOffset + source.byteLength,
    ),
  );
}

function given(credential: Credential | null) {
  if (!(credential instanceof PublicKeyCredential))
    throw new TypeError("The browser gave no passkey");
  const { prf } = credential.getClientExtensionResults();
  return {
    credential: new Uint8Array(credential.rawId),
    hasPrf: prf?.enabled === true,
    outputs: {
      first: bytesOf(prf?.results?.first),
      second: bytesOf(prf?.results?.second),
    },
  } satisfies GivenPasskey;
}

export const authenticatorOfTheBrowser = {
  create: async (publicKey) =>
    given(await navigator.credentials.create({ publicKey })),
  get: async (publicKey) =>
    given(await navigator.credentials.get({ publicKey })),
} satisfies Authenticator;
