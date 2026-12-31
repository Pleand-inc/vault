import {
  answerOfACreation,
  answerOfASignIn,
} from "chrome-vault/src/answers-of-a-passkey";
import type {
  CallOfAPage,
  CreationOfAPage,
  SignInOfAPage,
} from "chrome-vault/src/call-of-a-page";
import type { OpenVault } from "chrome-vault/src/connection";
import type { Bytes } from "chrome-vault/src/crypto";
import { furtherFilesOfThisDevice } from "chrome-vault/src/further-files";
import { ConflictError } from "chrome-vault/src/host";
import { withoutTheMarkOfThePasskey } from "chrome-vault/src/marks-of-an-entry";
import type {
  PressThatKeeps,
  PressThatSignsIn,
} from "chrome-vault/src/messages-of-a-question";
import { entriesInUse, entryAtTheEndOf } from "chrome-vault/src/moves";
import {
  markOfThePasskeyIn,
  newPasskeyOf,
  passkeyIn,
  userNameThatIsKept,
} from "chrome-vault/src/passkey-of-a-service";
import type { PasskeyOfAService } from "chrome-vault/src/passkey-of-a-service";
import { companiesOnThisDevice } from "chrome-vault/src/places-of-an-entry";
import {
  getSessionDek,
  lock,
  readVaultFile,
  writeVaultFile,
} from "chrome-vault/src/store";
import type { VaultFile } from "chrome-vault/src/store";
import { storageOf } from "chrome-vault/src/this-device";
import {
  InvalidVaultError,
  isKey,
  readEntries,
  writeEntries,
} from "chrome-vault/src/vault";
import type { Entry, Vault } from "chrome-vault/src/vault";
import type {
  PlaceOfACall,
  VaultOfACall,
} from "chrome-vault/src/view-of-a-call";
import type { ReasonOfNoAnswer } from "chrome-vault/src/words-of-a-passkey";

const mostWrites = 3;

export interface WaitingCall<Asked extends CallOfAPage = CallOfAPage> {
  asked: Asked;
  place: PlaceOfACall;
  isOver: () => boolean;
}

interface LockedVault {
  kind: "locked";
}

export type ResultOfAPress =
  | { kind: "answer"; answer: VaultPasskeyAnswer }
  | { kind: "no-answer"; reason: ReasonOfNoAnswer }
  | { kind: "came-meanwhile"; entry: string; held: string }
  | { kind: "over" }
  | LockedVault;

type StandOfTheVault =
  | { kind: "none" }
  | { kind: "not-read" }
  | LockedVault
  | {
      kind: "open";
      vault: Vault;
      revision: string | null;
      keyOfTheFile: Bytes;
      entries: Entry[];
    };

export async function standOfTheVault() {
  let file: VaultFile;
  try {
    file = await readVaultFile();
  } catch {
    return { kind: "not-read" } satisfies StandOfTheVault;
  }
  const { vault, revision } = file;
  if (vault === null) return { kind: "none" } satisfies StandOfTheVault;
  const keyOfTheFile = await getSessionDek();
  if (keyOfTheFile === null)
    return { kind: "locked" } satisfies StandOfTheVault;
  try {
    const entries = await readEntries(vault, keyOfTheFile);
    return {
      kind: "open",
      vault,
      revision,
      keyOfTheFile,
      entries,
    } satisfies StandOfTheVault;
  } catch (error) {
    if (!(error instanceof InvalidVaultError)) throw error;
    await lock();
    return { kind: "locked" } satisfies StandOfTheVault;
  }
}

export const companiesBeside = async (vault: Vault, keyOfTheFile: Bytes) =>
  companiesOnThisDevice({
    kind: "open",
    keyOfTheFile,
    vault: vault.id,
    storage: storageOf(chrome.storage.local),
  } satisfies OpenVault);

export async function furtherVaultsOfACall() {
  const { files } = await furtherFilesOfThisDevice();
  return Promise.all(
    files.map(
      async ({ holder, entries }) =>
        ({
          entries,
          companies: await companiesOnThisDevice(holder),
        }) satisfies VaultOfACall,
    ),
  );
}

const noAnswer = (reason: ReasonOfNoAnswer) =>
  ({ kind: "no-answer", reason }) satisfies ResultOfAPress;

const noOpenVault = (kind: Exclude<StandOfTheVault["kind"], "open">) =>
  kind === "locked"
    ? ({ kind: "locked" } satisfies ResultOfAPress)
    : noAnswer("not-read");

function entryThatTakes(place: string | null, entries: Entry[]) {
  const entry = place === null ? null : entryAtTheEndOf(place, entries);
  return entry === null || isKey(entry) ? null : entry;
}

function newEntryFor(
  passkey: PasskeyOfAService,
  origin: string,
  userName: string,
) {
  return {
    id: crypto.randomUUID(),
    title: new URL(origin).hostname,
    url: origin,
    username: userNameThatIsKept(userName),
    password: "",
    notes: "",
    createdAt: passkey.addedAt,
    updatedAt: passkey.addedAt,
    passkey,
  } satisfies Entry;
}

const withThePasskey = (entry: Entry, passkey: PasskeyOfAService) =>
  ({
    ...withoutTheMarkOfThePasskey(entry),
    updatedAt: passkey.addedAt,
    passkey,
  }) satisfies Entry;

async function isWritten(vault: Vault, revision: string | null) {
  try {
    await writeVaultFile(vault, revision);
    return "written";
  } catch (error) {
    return error instanceof ConflictError ? "changed-meanwhile" : "not-written";
  }
}

export async function keptPasskeyOf(
  { asked, place, isOver }: WaitingCall<CreationOfAPage>,
  press: PressThatKeeps,
) {
  let made: Awaited<ReturnType<typeof newPasskeyOf>> | undefined;
  for (let write = 1; write <= mostWrites; write++) {
    const stand = await standOfTheVault();
    if (stand.kind !== "open") return noOpenVault(stand.kind);
    const { entries, vault, keyOfTheFile, revision } = stand;
    const target = entryThatTakes(press.entry, entries);
    const mark = target === null ? null : markOfThePasskeyIn(target);
    if (press.entry !== null && mark !== null && mark !== press.held)
      return {
        kind: "came-meanwhile",
        entry: press.entry,
        held: mark,
      } satisfies ResultOfAPress;
    if (isOver()) return { kind: "over" } satisfies ResultOfAPress;
    made ??= await newPasskeyOf(
      {
        rpId: place.rpId,
        userHandle: asked.userHandle,
        userName: asked.userName,
      },
      new Date(),
    );
    const { passkey, publicKey } = made;
    const next =
      target === null
        ? [...entries, newEntryFor(passkey, place.origin, asked.userName)]
        : entries.map((entry) =>
            entry === target ? withThePasskey(entry, passkey) : entry,
          );
    const written = await isWritten(
      await writeEntries(vault, keyOfTheFile, next),
      revision,
    );
    if (written === "written")
      return {
        kind: "answer",
        answer: await answerOfACreation(asked, {
          passkey,
          publicKey,
          origin: place.origin,
        }),
      } satisfies ResultOfAPress;
    if (written === "not-written") break;
  }
  return noAnswer("not-kept");
}

function passkeyPressed(
  { entry: pressed, credential }: PressThatSignsIn,
  rpId: string,
  entries: Entry[],
) {
  const ofTheEntry = entryAtTheEndOf(pressed, entries);
  return (
    [ofTheEntry, ...entriesInUse(entries)]
      .map((entry) => entry && passkeyIn(entry))
      .find(
        (passkey) =>
          passkey?.credential === credential && passkey.rpId === rpId,
      ) ?? null
  );
}

async function passkeyPressedInAFurtherFile(
  press: PressThatSignsIn,
  rpId: string,
) {
  const { files } = await furtherFilesOfThisDevice();
  return (
    files
      .map(({ entries }) => passkeyPressed(press, rpId, entries))
      .find((passkey) => passkey !== null) ?? null
  );
}

export async function signInOf(
  { asked, place, isOver }: WaitingCall<SignInOfAPage>,
  press: PressThatSignsIn,
) {
  const stand = await standOfTheVault();
  if (stand.kind !== "open") return noOpenVault(stand.kind);
  const passkey =
    passkeyPressed(press, place.rpId, stand.entries) ??
    (await passkeyPressedInAFurtherFile(press, place.rpId));
  if (passkey === null) return noAnswer("not-signed");
  if (isOver()) return { kind: "over" } satisfies ResultOfAPress;
  try {
    return {
      kind: "answer",
      answer: await answerOfASignIn(asked, passkey, place.origin),
    } satisfies ResultOfAPress;
  } catch {
    return noAnswer("not-signed");
  }
}
