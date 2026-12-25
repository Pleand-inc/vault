import { derivedUnder } from "chrome-vault/src/account-keys";
import type { PublicKeysOfADevice } from "chrome-vault/src/account-keys";
import { base64UrlOf, joined } from "chrome-vault/src/base64url";
import type { Bytes } from "chrome-vault/src/crypto";
import { wrappedForAPublicKey } from "chrome-vault/src/wrapping-for-a-public-key";

const nameOfTheKeyOfTheQuestions = "pleand-vault/account/question/v1";
const nameOfTheWrapping = "pleand-vault/approval/question-key/v1";

export interface AskingDeviceOfAPerson {
  person: string;
  device: string;
}

export const keyOfTheQuestionsOf = (
  keyOfTheAccount: Bytes,
  { encryption, signature }: PublicKeysOfADevice,
) =>
  derivedUnder(
    keyOfTheAccount,
    joined(
      new TextEncoder().encode(nameOfTheKeyOfTheQuestions),
      encryption,
      signature,
    ),
  );

export async function questionKeyWrappedFor(
  encryptionPublicKey: Bytes,
  { person, device }: AskingDeviceOfAPerson,
  keyOfTheQuestions: Bytes,
) {
  return base64UrlOf(
    await wrappedForAPublicKey(
      base64UrlOf(encryptionPublicKey),
      { name: nameOfTheWrapping, boundTo: [person, device] },
      keyOfTheQuestions,
    ),
  );
}
