import { base64UrlOf } from "chrome-vault/src/base64url";
import type { OpenVault } from "chrome-vault/src/connection";
import { version } from "chrome-vault/src/kinds-of-numbers";
import { z } from "chrome-vault/src/schemas";
import { keepASealedItem, sealedItemOf } from "chrome-vault/src/sealed-items";
import type { PlaceOfAnItem } from "chrome-vault/src/sealed-items";
import {
  nameOfTheAgreementsOf,
  nameOfTheAgreementsOfTheCompaniesOf,
} from "chrome-vault/src/store";
import type { Entry } from "chrome-vault/src/vault";

const digestsOfTheParts = z.object({
  password: z.string(),
  change: z.string(),
  others: z.string(),
});

const agreement = z.object({
  version: z.unknown().refine(version.is),
  digest: z.string(),
  parts: digestsOfTheParts.optional(),
  sentByThisDevice: z.boolean(),
});

const agreements = z.record(z.string(), agreement);

const agreementsOfEachCompany = z.record(z.string(), agreements);

const fieldsOutsideTheContent = [
  "id",
  "createdAt",
  "updatedAt",
  "passwordToChangeSince",
  "passkeyToChangeSince",
  "movedTo",
];

const fieldsOfThePassword = [
  "password",
  "passwordBeingSet",
  "passwordKept",
  "passwordChangedAt",
  "changeFailure",
  "keyBeingMade",
];

const fieldsOutsideTheParts = ["keysAtTheIssuer", "keysSeen", "uses"];

export type DigestsOfTheParts = z.infer<typeof digestsOfTheParts>;

export type PartOfAnEntry = keyof DigestsOfTheParts;

export interface DigestsOfAnEntry {
  digest: string;
  parts: DigestsOfTheParts;
}

export type Agreement = z.infer<typeof agreement>;

export type Agreements = z.infer<typeof agreements>;

export type AgreementsOfTheCompanies = z.infer<typeof agreementsOfEachCompany>;

const placeOfTheAgreementsOf = (vault: string) =>
  ({
    name: nameOfTheAgreementsOf(vault),
    boundTo: `chrome-vault/account-agreements/v1/${vault}` as const,
  }) satisfies PlaceOfAnItem;

const isOfTheContent = (name: string) =>
  !fieldsOutsideTheContent.includes(name);

export function partWith(name: string) {
  if (!isOfTheContent(name) || fieldsOutsideTheParts.includes(name))
    return null;
  if (fieldsOfThePassword.includes(name))
    return "password" satisfies PartOfAnEntry;
  return name === "change"
    ? ("change" satisfies PartOfAnEntry)
    : ("others" satisfies PartOfAnEntry);
}

export const fieldsOfThePart = (entry: Entry, part: PartOfAnEntry) =>
  Object.fromEntries(
    Object.entries(entry).filter(([name]) => partWith(name) === part),
  );

async function digestOfTheFields(fields: Record<string, unknown>) {
  const sorted = Object.fromEntries(
    Object.entries(fields).toSorted(([one], [other]) => (one < other ? -1 : 1)),
  );
  return base64UrlOf(
    new Uint8Array(
      await globalThis.crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(JSON.stringify(sorted)),
      ),
    ),
  );
}

export const digestOf = (entry: Entry) =>
  digestOfTheFields(
    Object.fromEntries(
      Object.entries(entry).filter(([name]) => isOfTheContent(name)),
    ),
  );

export const digestOfThePart = (entry: Entry, part: PartOfAnEntry) =>
  digestOfTheFields(fieldsOfThePart(entry, part));

export const digestsOf = async (entry: Entry) =>
  ({
    digest: await digestOf(entry),
    parts: {
      password: await digestOfThePart(entry, "password"),
      change: await digestOfThePart(entry, "change"),
      others: await digestOfThePart(entry, "others"),
    },
  }) satisfies DigestsOfAnEntry;

export async function agreementsOf(holder: OpenVault) {
  return (
    (await sealedItemOf(
      holder,
      placeOfTheAgreementsOf(holder.vault),
      agreements,
    )) ?? ({} satisfies Agreements)
  );
}

export const keepTheAgreements = (holder: OpenVault, kept: Agreements) =>
  keepASealedItem(
    holder,
    placeOfTheAgreementsOf(holder.vault),
    JSON.stringify(kept),
  );

const placeOfTheAgreementsOfTheCompaniesOf = (vault: string) =>
  ({
    name: nameOfTheAgreementsOfTheCompaniesOf(vault),
    boundTo: `chrome-vault/account-companies-agreements/v1/${vault}` as const,
  }) satisfies PlaceOfAnItem;

export async function agreementsOfTheCompanies(holder: OpenVault) {
  return (
    (await sealedItemOf(
      holder,
      placeOfTheAgreementsOfTheCompaniesOf(holder.vault),
      agreementsOfEachCompany,
    )) ?? ({} satisfies AgreementsOfTheCompanies)
  );
}

export const keepTheAgreementsOfTheCompanies = (
  holder: OpenVault,
  kept: AgreementsOfTheCompanies,
) =>
  keepASealedItem(
    holder,
    placeOfTheAgreementsOfTheCompaniesOf(holder.vault),
    JSON.stringify(kept),
  );
