import type { GivenPasskey } from "chrome-vault/src/authenticator";
import { base64UrlOf } from "chrome-vault/src/base64url";
import { randomBytes } from "chrome-vault/src/crypto";
import type { Bytes } from "chrome-vault/src/crypto";
import { countOfBytes } from "chrome-vault/src/kinds-of-numbers";

export interface AskedPasskey {
  credential: Bytes;
  salts: AuthenticationExtensionsPRFValues;
}

interface ReasonsOfNoAnswer {
  notGiven: string;
  fault: string;
}

const bytesOfAChallenge = countOfBytes.of(32);

export const newChallenge = () => randomBytes(bytesOfAChallenge);

export const describedCredential = (credential: Bytes) =>
  ({
    type: "public-key",
    id: credential,
  }) satisfies PublicKeyCredentialDescriptor;

export const askForOneOf = (passkeys: AskedPasskey[], rpId: string) =>
  ({
    challenge: newChallenge(),
    rpId,
    userVerification: "required",
    allowCredentials: passkeys.map(({ credential }) =>
      describedCredential(credential),
    ),
    extensions: {
      prf: {
        evalByCredential: Object.fromEntries(
          passkeys.map(({ credential, salts }) => [
            base64UrlOf(credential),
            salts,
          ]),
        ),
      },
    },
  }) satisfies PublicKeyCredentialRequestOptions;

export const isNamed = (error: unknown, name: string) =>
  error instanceof DOMException && error.name === name;

export const reasonOfNoAnswer = (error: unknown, reasons: ReasonsOfNoAnswer) =>
  isNamed(error, "NotAllowedError") ? reasons.notGiven : reasons.fault;

export async function answered(
  ask: Promise<GivenPasskey>,
  reasonOf: (error: unknown) => string,
) {
  try {
    return await ask;
  } catch (error) {
    throw new Error(reasonOf(error), { cause: error });
  }
}
