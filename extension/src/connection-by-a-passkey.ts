import {
  isAWrappingThatIsRead,
  keyOfAWrapping,
} from "chrome-vault/src/account-keys";
import type { Wrapping } from "chrome-vault/src/account-keys";
import { messages } from "chrome-vault/src/account-words";
import type { Authenticator } from "chrome-vault/src/authenticator";
import { base64UrlOf } from "chrome-vault/src/base64url";
import type { Bytes } from "chrome-vault/src/crypto";
import {
  answered,
  askForOneOf,
  reasonOfNoAnswer,
} from "chrome-vault/src/passkey-asks";
import type { WrappingOfTheServer } from "chrome-vault/src/server";
import { errorMessage } from "chrome-vault/src/ui";

export interface OfferedPasskey extends Wrapping {
  credential: Bytes;
}

export interface AskOfTheAccount {
  authenticator: Authenticator;
  rpId: string;
  offered: OfferedPasskey[];
}

type KeyByAPasskey =
  | { isOpened: true; keyOfTheAccount: Bytes }
  | { isOpened: false; reason: string };

const bytesOfASaltOfAPasskey = 32;

const reasonsOfNoConnection = {
  notGiven: messages.passkeyNotGiven,
  fault: messages.fault,
} as const;

export const offeredPasskeysOf = (
  wrappings: WrappingOfTheServer[],
  rpId: string,
) =>
  wrappings.flatMap((wrapping) =>
    wrapping.kind === "passkey" &&
    wrapping.credential !== undefined &&
    wrapping.rpId === rpId &&
    wrapping.salt.length === bytesOfASaltOfAPasskey &&
    isAWrappingThatIsRead(wrapping)
      ? [
          {
            credential: wrapping.credential,
            salt: wrapping.salt,
            wrappedKey: wrapping.wrappedKey,
          } satisfies OfferedPasskey,
        ]
      : [],
  );

async function openedBy({ authenticator, rpId, offered }: AskOfTheAccount) {
  const given = await answered(
    authenticator.get(
      askForOneOf(
        offered.map(({ credential, salt }) => ({
          credential,
          salts: { first: salt },
        })),
        rpId,
      ),
    ),
    (error) => reasonOfNoAnswer(error, reasonsOfNoConnection),
  );
  const wrapping = offered.find(
    ({ credential }) =>
      base64UrlOf(credential) === base64UrlOf(given.credential),
  );
  const output = given.outputs.first;
  if (wrapping === undefined || output === undefined) return null;
  return keyOfAWrapping(wrapping, "passkey", output);
}

export async function keyOfTheAccountByAPasskey(ask: AskOfTheAccount) {
  try {
    const keyOfTheAccount = await openedBy(ask);
    if (keyOfTheAccount === null)
      throw new Error(messages.passkeyOfAnotherAccount);
    return { isOpened: true, keyOfTheAccount } satisfies KeyByAPasskey;
  } catch (error) {
    return {
      isOpened: false,
      reason: errorMessage(error),
    } satisfies KeyByAPasskey;
  }
}
