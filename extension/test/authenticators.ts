import assert from "node:assert/strict";
import { createHmac } from "node:crypto";

import type { Authenticator } from "chrome-vault/src/authenticator";
import { base64UrlOf } from "chrome-vault/src/base64url";
import { bytesToB64, randomBytes } from "chrome-vault/src/crypto";
import type { Bytes } from "chrome-vault/src/crypto";
import { countOfBytes } from "chrome-vault/src/kinds-of-numbers";
import { slotOfAPasskey, unlockWithPasskey } from "chrome-vault/src/vault";
import type { Vault } from "chrome-vault/src/vault";

export const domainOfTheTests = "vault.example.test";

export const bytesOf = (text: string) =>
  new Uint8Array(Buffer.from(text, "base64"));

const bytesIn = (source: BufferSource) =>
  ArrayBuffer.isView(source)
    ? new Uint8Array(source.buffer, source.byteOffset, source.byteLength)
    : new Uint8Array(source);

export const base64Of = (source: BufferSource | undefined) => {
  assert.ok(source);
  return Buffer.from(bytesIn(source)).toString("base64");
};

export class CredentialOfTheTests {
  readonly id = randomBytes(countOfBytes.of(16));
  private readonly secret = randomBytes(countOfBytes.of(32));

  output(salt: BufferSource) {
    return new Uint8Array(
      createHmac("sha256", this.secret).update(bytesIn(salt)).digest(),
    );
  }

  async slotIn(vault: Vault, dek: Bytes, rpId = domainOfTheTests) {
    const salt = randomBytes(countOfBytes.of(32));
    return slotOfAPasskey(vault, dek, {
      credential: bytesToB64(this.id),
      rpId,
      salt: bytesToB64(salt),
      accountSalt: bytesToB64(randomBytes(countOfBytes.of(32))),
      output: this.output(salt),
    });
  }

  opens(vault: Vault) {
    const credential = bytesToB64(this.id);
    const slot = vault.passkeys?.find((each) => each.credential === credential);
    assert.ok(slot, "the file has a slot for the credential");
    return unlockWithPasskey(
      vault,
      credential,
      this.output(bytesOf(slot.salt)),
    );
  }
}

type OutputsOfTheTests = "both" | "first" | "none";

const outputsOf = (
  credential: CredentialOfTheTests,
  salts: AuthenticationExtensionsPRFValues,
  given: OutputsOfTheTests,
) => ({
  first: given === "none" ? undefined : credential.output(salts.first),
  second:
    given === "both" && salts.second
      ? credential.output(salts.second)
      : undefined,
});

export class AuthenticatorOfTheTests {
  readonly creations = new Array<PublicKeyCredentialCreationOptions>();
  readonly asks = new Array<PublicKeyCredentialRequestOptions>();
  readonly credentials = new Array<CredentialOfTheTests>();
  hasPrf = true;
  outputsAtTheCreation: OutputsOfTheTests = "both";
  outputsAtTheAsk: OutputsOfTheTests = "both";
  failureOfTheCreation: Error | undefined;
  failureOfTheAsk: Error | undefined;
  beforeTheCreation: () => Promise<void> = async () => undefined;
  beforeTheAnswer: () => Promise<void> = async () => undefined;

  last() {
    const credential = this.credentials.at(-1);
    assert.ok(credential, "the authenticator holds a credential");
    return credential;
  }

  readonly asksOfThePage = {
    create: async (asked) => {
      this.creations.push(asked);
      await this.beforeTheCreation();
      if (this.failureOfTheCreation) throw this.failureOfTheCreation;
      const credential = new CredentialOfTheTests();
      this.credentials.push(credential);
      const salts = asked.extensions?.prf?.eval;
      assert.ok(salts);
      return {
        credential: credential.id,
        hasPrf: this.hasPrf,
        outputs: outputsOf(
          credential,
          salts,
          this.hasPrf ? this.outputsAtTheCreation : "none",
        ),
      };
    },
    get: async (asked) => {
      this.asks.push(asked);
      await this.beforeTheAnswer();
      if (this.failureOfTheAsk) throw this.failureOfTheAsk;
      const saltsOfEach = asked.extensions?.prf?.evalByCredential ?? {};
      const held = this.credentials.find(
        ({ id }) => base64UrlOf(id) in saltsOfEach,
      );
      assert.ok(held, "the authenticator holds an allowed credential");
      const salts = saltsOfEach[base64UrlOf(held.id)];
      assert.ok(salts);
      return {
        credential: held.id,
        hasPrf: false,
        outputs: outputsOf(held, salts, this.outputsAtTheAsk),
      };
    },
  } satisfies Authenticator;
}

export const failureOf = (name: string) => new DOMException("", name);
