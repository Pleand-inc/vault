import {
  bytesOfALayoutAroundItsPlaintext,
  derivedFrom,
  laidOut,
  openedLayout,
} from "chrome-vault/src/account-keys";
import type { Bytes } from "chrome-vault/src/crypto";
import { bytesStoredAs } from "chrome-vault/src/device-keys";
import type { Generation, Version } from "chrome-vault/src/kinds-of-numbers";
import { z } from "chrome-vault/src/schemas";
import { KEY_SCHEMES } from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";
import { plain } from "code-checks/values/kind";

export const mostBytesOfACiphertext = 65_536;

export interface VersionOfAnEntry {
  id: string;
  version: Version;
  deleted: boolean;
}

export interface GenerationOfACompany {
  company: string;
  generation: Generation;
}

export interface KeyOfEntries {
  key: CryptoKey;
  generation: GenerationOfACompany | null;
}

export type Opened =
  | { kind: "entry"; entry: Entry }
  | { kind: "deletion" }
  | { kind: "not-read" };

const nameOfTheLayout = "pleand-vault/entry/v1";
const nameOfTheLayoutInACompany = "pleand-vault/company/entry/v1";

const fieldsOutsideThePlaintext = ["id", "company", "movedTo"];

const utf8 = (text: string) => new TextEncoder().encode(text);

const text = z.string().optional();

const entryWithoutItsPlace = z.looseObject({
  title: text,
  url: text,
  username: text,
  password: z.string(),
  notes: text,
  kind: z.literal("key").optional(),
  scheme: z.enum(KEY_SCHEMES).optional(),
  createdAt: text,
  updatedAt: text,
  passwordToChangeSince: text,
  passkeyToChangeSince: text,
});

const linesOfThePlace = (generation: GenerationOfACompany | null) =>
  generation === null
    ? [nameOfTheLayout]
    : [
        nameOfTheLayoutInACompany,
        generation.company,
        String(plain(generation.generation)),
      ];

const boundTo = (
  generation: GenerationOfACompany | null,
  version: VersionOfAnEntry,
) =>
  utf8(
    [
      ...linesOfThePlace(generation),
      version.id,
      String(plain(version.version)),
      version.deleted ? "1" : "0",
    ].join("\n"),
  );

const plaintextOf = (entry: Entry) =>
  utf8(
    JSON.stringify(
      Object.fromEntries(
        Object.entries(entry).filter(
          ([name]) => !fieldsOutsideThePlaintext.includes(name),
        ),
      ),
    ),
  );

export const bytesOfTheCiphertextOf = (entry: Entry) =>
  bytesOfALayoutAroundItsPlaintext + plaintextOf(entry).length;

const keyOfCiphertexts = (bytes: Bytes) =>
  globalThis.crypto.subtle.importKey("raw", bytes, "AES-GCM", false, [
    "encrypt",
    "decrypt",
  ]);

export async function keyOfTheEntries(keyOfTheAccount: Bytes) {
  return {
    key: await keyOfCiphertexts(await derivedFrom(keyOfTheAccount, "entries")),
    generation: null,
  } satisfies KeyOfEntries;
}

export async function keyOfTheEntriesOfACompany(
  generation: GenerationOfACompany,
  key: string,
) {
  return {
    key: await keyOfCiphertexts(bytesStoredAs(key)),
    generation,
  } satisfies KeyOfEntries;
}

export const ciphertextOfAnEntry = (
  { key, generation }: KeyOfEntries,
  entry: Entry,
  version: Version,
) =>
  laidOut(
    key,
    plaintextOf(entry),
    boundTo(generation, { id: entry.id, version, deleted: false }),
  );

export const ciphertextOfADeletion = (
  { key, generation }: KeyOfEntries,
  id: string,
  version: Version,
) =>
  laidOut(key, utf8("{}"), boundTo(generation, { id, version, deleted: true }));

function entryIn(plaintext: Bytes, place: Pick<Entry, "id" | "company">) {
  try {
    const read = entryWithoutItsPlace.safeParse(
      JSON.parse(new TextDecoder().decode(plaintext)),
    );
    if (!read.success) return { kind: "not-read" } satisfies Opened;
    const { company: _, movedTo: __, ...fields } = read.data;
    return {
      kind: "entry",
      entry: { ...fields, ...place },
    } satisfies Opened;
  } catch {
    return { kind: "not-read" } satisfies Opened;
  }
}

export async function openedCiphertext(
  { key, generation }: KeyOfEntries,
  version: VersionOfAnEntry,
  ciphertext: Bytes,
) {
  const plaintext = await openedLayout(
    key,
    ciphertext,
    boundTo(generation, version),
  );
  if (plaintext === null) return { kind: "not-read" } satisfies Opened;
  if (version.deleted) return { kind: "deletion" } satisfies Opened;
  return entryIn(plaintext, {
    id: version.id,
    ...(generation !== null && { company: generation.company }),
  });
}
