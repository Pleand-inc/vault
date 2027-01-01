import { sealsOfAskingDevices } from "chrome-vault/src/account-keys";
import { keyOfTheQuestionsOf } from "chrome-vault/src/asking-device-keys";
import type { ReaderOfACopy } from "chrome-vault/src/copy-for-an-asking-device";
import type { PlaceOfASeal } from "chrome-vault/src/seal-of-a-permission";
import type { AskingDeviceOfTheServer } from "chrome-vault/src/server-of-asking-devices";

export async function readerAmong(
  devices: AskingDeviceOfTheServer[],
  askingDevice: string,
  { person, keyOfTheAccount }: PlaceOfASeal,
) {
  const found = devices.find(
    ({ id, endedAt }) => id === askingDevice && endedAt === null,
  );
  if (found === undefined) return null;
  const publicKeys = {
    encryption: found.encryptionPublicKey,
    signature: found.signaturePublicKey,
  };
  if (
    !(await sealsOfAskingDevices.sealHolds(
      keyOfTheAccount,
      publicKeys,
      found.seal,
    ))
  )
    return null;
  return {
    person,
    keyOfTheAccount,
    encryptionPublicKey: publicKeys.encryption,
    keyOfTheQuestions: await keyOfTheQuestionsOf(keyOfTheAccount, publicKeys),
  } satisfies ReaderOfACopy;
}
