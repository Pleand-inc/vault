import type {
  Authenticator,
  GivenPasskey,
} from "chrome-vault/src/authenticator";
import { b64ToBytes, bytesToB64, randomBytes } from "chrome-vault/src/crypto";
import type { Bytes } from "chrome-vault/src/crypto";
import { countOfBytes } from "chrome-vault/src/kinds-of-numbers";
import {
  answered,
  askForOneOf,
  describedCredential,
  isNamed,
  newChallenge,
  reasonOfNoAnswer,
} from "chrome-vault/src/passkey-asks";
import type { AskedPasskey } from "chrome-vault/src/passkey-asks";
import {
  nameOfTheUserOn,
  noPasskeyIsAdded,
  reasonsOfNoAddition,
  reasonsOfNoOpening,
  sentenceOfTheAddition,
  theMasterPasswordIsRemoved,
  theMasterPasswordStays,
  thePasskeyHasToStay,
  thePasskeyIsAdded,
  thePasskeyIsNotUsable,
  thePasskeyIsRemoved,
  thePasskeyIsRemovedHereAlone,
  thePasskeyMayBeDeleted,
  theRecoveryKeyStays,
} from "chrome-vault/src/passkey-words";
import type { PasskeysOfTheAccount } from "chrome-vault/src/passkeys-of-the-account";
import type { updateTheVaultOf } from "chrome-vault/src/store";
import { errorMessage } from "chrome-vault/src/ui";
import {
  createVaultWithAPasskey,
  hasMasterPassword,
  hasToKeep,
  passkeysMadeFor,
  rotateRecoveryKey,
  rpIdOf,
  slotOfAPasskey,
  unlockWithPasskey,
  usablePasskeysOf,
  withPasskey,
  withoutPasskey,
  withoutTheMasterPassword,
} from "chrome-vault/src/vault";
import type { NewPasskey, PasskeySlot, Vault } from "chrome-vault/src/vault";

type AskedSlot = Pick<PasskeySlot, "credential" | "salt" | "accountSalt">;

type ReasonsOfAnAsk = Record<keyof typeof reasonsOfNoOpening, string>;

interface PageOfPasskeys {
  authenticator: Authenticator;
  account: Pick<PasskeysOfTheAccount, "leave" | "takeAway">;
  vault: () => Promise<Vault>;
}

export interface PageOfAnOpenVault extends PageOfPasskeys {
  isStillOpen: () => Promise<boolean>;
  change: typeof updateTheVaultOf;
}

export interface PageThatAdds extends PageOfAnOpenVault {
  rpId: string;
  keyOfTheFile: Bytes;
  nameOfTheDevice: () => Promise<string>;
}

export interface PageThatAsksFirst extends PageOfAnOpenVault {
  confirm: () => Promise<boolean>;
}

export type PageThatConfirms = Pick<
  PageOfAnOpenVault,
  "authenticator" | "vault" | "isStillOpen"
>;

export interface PageOfALockedVault extends PageOfPasskeys {
  unlock: (keyOfTheFile: Bytes) => Promise<void>;
}

export type PageWithoutAVault = Pick<
  PageThatAdds,
  "authenticator" | "rpId" | "nameOfTheDevice"
>;

export type Addition =
  | { isAdded: true; sentences: string[]; leaving: Promise<void> }
  | { isAdded: false; sentences: string[] };

export type Opening =
  | { isOpen: true; leaving: Promise<void> }
  | { isOpen: false; reason: string };

export type Step<Result> =
  | { isDone: true; result: Result }
  | { isDone: false; reason: string | null };

const leftAsItWas = { isDone: false, reason: null } satisfies Step<never>;

const bytesOfASalt = countOfBytes.of(32);
const bytesOfAUser = countOfBytes.of(32);
const signaturesOfAPasskey = [-7, -257] as const;

const askedAs = (slot: AskedSlot) =>
  ({
    credential: b64ToBytes(slot.credential),
    salts: {
      first: b64ToBytes(slot.salt),
      second: b64ToBytes(slot.accountSalt),
    },
  }) satisfies AskedPasskey;

async function creationOf(page: PageWithoutAVault, excluded: PasskeySlot[]) {
  const user = nameOfTheUserOn(await page.nameOfTheDevice());
  return {
    challenge: newChallenge(),
    rp: { id: page.rpId, name: "Chrome Vault" },
    user: { id: randomBytes(bytesOfAUser), name: user, displayName: user },
    pubKeyCredParams: signaturesOfAPasskey.map((alg) => ({
      type: "public-key",
      alg,
    })),
    authenticatorSelection: {
      residentKey: "required",
      userVerification: "required",
    },
    excludeCredentials: excluded.map(({ credential }) =>
      describedCredential(b64ToBytes(credential)),
    ),
    extensions: {
      prf: {
        eval: {
          first: randomBytes(bytesOfASalt),
          second: randomBytes(bytesOfASalt),
        },
      },
    },
  } satisfies PublicKeyCredentialCreationOptions;
}

const reasonOfNoCreation = (error: unknown) =>
  isNamed(error, "InvalidStateError")
    ? reasonsOfNoAddition.alreadyAdded
    : reasonOfNoAnswer(error, reasonsOfNoAddition);

async function madeOn(page: PageWithoutAVault, excluded: PasskeySlot[]) {
  const creation = await creationOf(page, excluded);
  const created = await answered(
    page.authenticator.create(creation),
    reasonOfNoCreation,
  );
  const { first, second } = creation.extensions.prf.eval;
  return {
    created,
    passkey: {
      credential: bytesToB64(created.credential),
      rpId: page.rpId,
      salt: bytesToB64(first),
      accountSalt: bytesToB64(second),
    } satisfies Omit<NewPasskey, "output">,
  };
}

interface OutputsOfASlot {
  ofTheFile: Bytes;
  ofTheAccount: Bytes | undefined;
}

function outputsAtTheCreation({ hasPrf, outputs }: GivenPasskey) {
  if (!hasPrf) throw new Error(reasonsOfNoAddition.noOutput);
  const { first, second } = outputs;
  if (first === undefined || second === undefined) return undefined;
  return { ofTheFile: first, ofTheAccount: second } satisfies OutputsOfASlot;
}

async function outputsAtTheAsk(page: PageWithoutAVault, slot: AskedSlot) {
  const { outputs } = await answered(
    page.authenticator.get(askForOneOf([askedAs(slot)], page.rpId)),
    (error) => reasonOfNoAnswer(error, reasonsOfNoAddition),
  );
  if (!outputs.first) throw new Error(reasonsOfNoAddition.noOutput);
  return {
    ofTheFile: outputs.first,
    ofTheAccount: outputs.second,
  } satisfies OutputsOfASlot;
}

const sentencesOfNoAddition = (reason: string, isMade: boolean) =>
  isMade ? [reason, thePasskeyMayBeDeleted] : [reason];

async function requireAnOpenVault(
  page: Pick<PageOfAnOpenVault, "isStillOpen">,
) {
  if (!(await page.isStillOpen())) throw new Error(reasonsOfNoAddition.locked);
}

async function outputsWhileTheVaultIsOpen(page: PageThatAdds, slot: AskedSlot) {
  await requireAnOpenVault(page);
  return outputsAtTheAsk(page, slot);
}

export async function addAPasskey(page: PageThatAdds) {
  let isMade = false;
  try {
    const vault = await page.vault();
    const { created, passkey } = await madeOn(
      page,
      passkeysMadeFor(vault, page.rpId),
    );
    isMade = true;
    const outputs =
      outputsAtTheCreation(created) ??
      (await outputsWhileTheVaultIsOpen(page, passkey));
    const slot = await slotOfAPasskey(vault, page.keyOfTheFile, {
      ...passkey,
      output: outputs.ofTheFile,
    });
    await page.change(vault.id, async (latest) => {
      await requireAnOpenVault(page);
      return withPasskey(latest, slot);
    });
    return {
      isAdded: true,
      sentences: [thePasskeyIsAdded],
      leaving: page.account.leave(vault.id, {
        ...slot,
        output: outputs.ofTheAccount,
      }),
    } satisfies Addition;
  } catch (error) {
    const reason = (await page.isStillOpen())
      ? errorMessage(error)
      : reasonsOfNoAddition.locked;
    return {
      isAdded: false,
      sentences: sentencesOfNoAddition(reason, isMade),
    } satisfies Addition;
  }
}

export async function drawAVaultWithAPasskey(page: PageWithoutAVault) {
  let isMade = false;
  try {
    const { created, passkey } = await madeOn(page, []);
    isMade = true;
    const outputs =
      outputsAtTheCreation(created) ?? (await outputsAtTheAsk(page, passkey));
    const drawn = await createVaultWithAPasskey({
      ...passkey,
      output: outputs.ofTheFile,
    });
    return { isDrawn: true, ...drawn } as const;
  } catch (error) {
    return {
      isDrawn: false,
      sentences: sentencesOfNoAddition(errorMessage(error), isMade),
    } as const;
  }
}

async function givenOn(
  page: Pick<PageOfPasskeys, "authenticator" | "vault">,
  reasons: ReasonsOfAnAsk,
) {
  const vault = await page.vault();
  const rpId = rpIdOf(vault);
  if (rpId === null) throw new Error(reasons.opensNothing);
  const slots = usablePasskeysOf(vault);
  const { credential, outputs } = await answered(
    page.authenticator.get(askForOneOf(slots.map(askedAs), rpId)),
    (error) => reasonOfNoAnswer(error, reasons),
  );
  const given = bytesToB64(credential);
  return {
    vault: vault.id,
    keyOfTheFile: async (latest: Vault) => {
      try {
        return await unlockWithPasskey(latest, given, outputs.first);
      } catch (error) {
        throw new Error(reasons.opensNothing, { cause: error });
      }
    },
    toLeave: slots
      .filter((slot) => slot.credential === given)
      .map((slot) => ({ ...slot, output: outputs.second })),
  };
}

async function leaveEach(page: PageOfPasskeys, given: GivenOnAPage) {
  for (const passkey of given.toLeave)
    await page.account.leave(given.vault, passkey);
}

type GivenOnAPage = Awaited<ReturnType<typeof givenOn>>;

export async function openWithAPasskey(page: PageOfALockedVault) {
  try {
    const given = await givenOn(page, reasonsOfNoOpening);
    await page.unlock(await given.keyOfTheFile(await page.vault()));
    return { isOpen: true, leaving: leaveEach(page, given) } satisfies Opening;
  } catch (error) {
    return { isOpen: false, reason: errorMessage(error) } satisfies Opening;
  }
}

async function withoutAWordAfterALock<Result>(
  page: Pick<PageOfAnOpenVault, "isStillOpen">,
  step: () => Promise<Step<Result>>,
) {
  try {
    return await step();
  } catch (error) {
    return {
      isDone: false,
      reason: (await page.isStillOpen()) ? errorMessage(error) : null,
    } satisfies Step<Result>;
  }
}

export const removeAPasskey = (page: PageThatAsksFirst, credential: string) =>
  withoutAWordAfterALock(page, async () => {
    const refuseTheLastOneOf = (vault: Vault) => {
      if (hasToKeep(vault, credential)) throw new Error(thePasskeyHasToStay);
    };
    const vault = await page.vault();
    refuseTheLastOneOf(vault);
    await requireAnOpenVault(page);
    if (!(await page.confirm())) return leftAsItWas;
    await requireAnOpenVault(page);
    const outcome = await page.account.takeAway(vault.id, {
      credential,
      beforeTheDelete: async () => {
        refuseTheLastOneOf(await page.vault());
        await requireAnOpenVault(page);
      },
    });
    await page.change(vault.id, async (latest) => {
      refuseTheLastOneOf(latest);
      await requireAnOpenVault(page);
      return withoutPasskey(latest, credential);
    });
    return {
      isDone: true,
      result:
        outcome === "connection-ended"
          ? thePasskeyIsRemovedHereAlone
          : thePasskeyIsRemoved,
    } as const;
  });

const oneReason = (reason: string) =>
  ({
    opensNothing: reason,
    notGiven: reason,
    fault: reason,
  }) satisfies ReasonsOfAnAsk;

export const removeTheMasterPassword = (page: PageThatAsksFirst) =>
  withoutAWordAfterALock(page, async () => {
    if (!(await page.confirm())) return leftAsItWas;
    await requireAnOpenVault(page);
    const given = await givenOn(page, oneReason(theMasterPasswordStays));
    await page.change(given.vault, async (latest) => {
      await given.keyOfTheFile(latest);
      await requireAnOpenVault(page);
      return withoutTheMasterPassword(latest);
    });
    return { isDone: true, result: theMasterPasswordIsRemoved } as const;
  });

export const drawANewRecoveryKey = (page: PageOfAnOpenVault) =>
  withoutAWordAfterALock(page, async () => {
    const given = await givenOn(page, oneReason(theRecoveryKeyStays));
    const vault = await page.vault();
    const keyOfTheFile = await given.keyOfTheFile(vault);
    await requireAnOpenVault(page);
    return {
      isDone: true,
      result: await rotateRecoveryKey(vault, keyOfTheFile),
    } as const;
  });

export const keyOfTheFileByAPasskey = (
  page: PageThatConfirms,
  reasonOfNoKey: string,
) =>
  withoutAWordAfterALock(page, async () => {
    const given = await givenOn(page, oneReason(reasonOfNoKey));
    const keyOfTheFile = await given.keyOfTheFile(await page.vault());
    await requireAnOpenVault(page);
    return { isDone: true, result: keyOfTheFile } as const;
  });

const rowsOfThePasskeysOf = (vault: Vault, now: Date) =>
  (vault.passkeys ?? []).map(({ credential, rpId, addedAt }) => ({
    credential,
    added: sentenceOfTheAddition(new Date(addedAt), now),
    note: rpId === rpIdOf(vault) ? null : thePasskeyIsNotUsable,
  }));

export type RowOfAPasskey = ReturnType<typeof rowsOfThePasskeysOf>[number];

export function cardOfThePasskeysOf(
  vault: Vault,
  domainOfTheDevice: string | null,
  now: Date,
) {
  const rows = rowsOfThePasskeysOf(vault, now);
  const offersANewOne = domainOfTheDevice !== null;
  if (rows.length === 0 && !offersANewOne) return null;
  return {
    rows,
    sentenceWithoutARow: rows.length === 0 ? noPasskeyIsAdded : "",
    offersANewOne,
    offersToRemoveTheMasterPassword:
      hasMasterPassword(vault) && rows.length > 0,
  };
}
