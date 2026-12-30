import {
  confirmationIn,
  isAskedKey,
  typeIn,
} from "chrome-vault/src/asked-keys";
import type {
  Confirmation,
  ImportanceOfTheTypes,
  TypeOfAKey,
} from "chrome-vault/src/asked-keys";
import { isKey, isMaker } from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";

export type OfferedType = "none" | TypeOfAKey;

export type OfferedConfirmation = "as-the-type" | Confirmation;

export interface TypeAndConfirmation {
  type: "as-it-stood" | OfferedType;
  confirmation: "as-it-stood" | OfferedConfirmation;
}

export const bothAsTheyStood = {
  type: "as-it-stood",
  confirmation: "as-it-stood",
} as const satisfies TypeAndConfirmation;

export const takesAType = (entry: Entry) => isKey(entry) && !isMaker(entry);

export const typeAtWhichItStands = (key: Entry) =>
  typeIn(key) ?? ("none" satisfies OfferedType);

export function confirmationAtWhichItStands(key: Entry) {
  const confirmation = confirmationIn(key);
  if (confirmation !== null) return confirmation;
  return key.level === "asked"
    ? ("important" satisfies OfferedConfirmation)
    : ("as-the-type" satisfies OfferedConfirmation);
}

function withTheType(key: Entry, chosen: TypeAndConfirmation["type"]) {
  if (chosen === "as-it-stood") return key;
  const { type: _, ...rest } = key;
  return chosen === "none" ? rest : ({ ...rest, type: chosen } satisfies Entry);
}

function withTheConfirmation(
  key: Entry,
  chosen: TypeAndConfirmation["confirmation"],
) {
  if (chosen === "as-it-stood") return key;
  const { confirmation: _, level: __, ...rest } = key;
  if (chosen === "as-the-type") return rest;
  if (chosen === "usual")
    return { ...rest, confirmation: chosen } satisfies Entry;
  return { ...rest, confirmation: chosen, level: "asked" } satisfies Entry;
}

export const withTypeAndConfirmation = (
  entry: Entry,
  { type, confirmation }: TypeAndConfirmation,
) =>
  takesAType(entry)
    ? withTheConfirmation(withTheType(entry, type), confirmation)
    : entry;

export const isAskedAsTheTypeSays = (
  key: Entry,
  type: OfferedType,
  isOfAnImportantType: ImportanceOfTheTypes,
) =>
  isAskedKey(
    withTypeAndConfirmation(key, { type, confirmation: "as-the-type" }),
    isOfAnImportantType,
  );
