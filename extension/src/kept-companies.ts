import type { OpenVault } from "chrome-vault/src/connection";
import { generationOrNone } from "chrome-vault/src/kinds-of-numbers";
import { z } from "chrome-vault/src/schemas";
import { keepASealedItem, sealedItemOf } from "chrome-vault/src/sealed-items";
import type { PlaceOfAnItem } from "chrome-vault/src/sealed-items";
import { nameOfTheCompaniesOf } from "chrome-vault/src/store";
import { plain } from "code-checks/values/kind";

export const noGeneration = generationOrNone.of(0);

const texts = z.array(z.string());

const numberOfAGeneration = z.unknown().refine(generationOrNone.is);

const keptCompany = z.object({
  name: z.string().nullable(),
  root: z
    .object({
      person: z.string(),
      device: z.string(),
      encryptionPublicKey: z.string(),
      signaturePublicKey: z.string(),
    })
    .nullable(),
  keys: z.record(z.string(), z.string()),
  newestGeneration: numberOfAGeneration,
  generationOfTheEntries: numberOfAGeneration.default(noGeneration),
  signaturesRead: texts,
  devicesThatEnded: texts,
  grantsThatEnded: z.array(z.object({ grant: z.string(), device: z.string() })),
  personsWhoAreNoMember: texts,
  personsWhoMayNotManage: texts,
});

const keptCompanies = z.record(z.string(), keptCompany);

export type KeptCompany = z.infer<typeof keptCompany>;

export type KeptCompanies = z.infer<typeof keptCompanies>;

export type RootOfACompany = NonNullable<KeptCompany["root"]>;

const placeOfTheCompaniesOf = (vault: string) =>
  ({
    name: nameOfTheCompaniesOf(vault),
    boundTo: `chrome-vault/account-companies/v1/${vault}` as const,
  }) satisfies PlaceOfAnItem;

export const companyNotKeptYet = (name: string) =>
  ({
    name,
    root: null,
    keys: {},
    newestGeneration: noGeneration,
    generationOfTheEntries: noGeneration,
    signaturesRead: [],
    devicesThatEnded: [],
    grantsThatEnded: [],
    personsWhoAreNoMember: [],
    personsWhoMayNotManage: [],
  }) satisfies KeptCompany;

export const withoutItsNameAndKeys = (kept: KeptCompany) =>
  ({ ...kept, name: null, keys: {} }) satisfies KeptCompany;

export const hasItsNameOrAKey = ({ name, keys }: KeptCompany) =>
  name !== null || Object.keys(keys).length > 0;

export const keyOfTheNewestGenerationIn = (kept: KeptCompany) =>
  kept.keys[String(plain(kept.newestGeneration))];

export const sameKept = (
  one: KeptCompany | undefined,
  other: KeptCompany | undefined,
) => JSON.stringify(one) === JSON.stringify(other);

export async function keptCompaniesOf(holder: OpenVault) {
  return (
    (await sealedItemOf(
      holder,
      placeOfTheCompaniesOf(holder.vault),
      keptCompanies,
    )) ?? ({} satisfies KeptCompanies)
  );
}

export const keepTheCompanies = (holder: OpenVault, kept: KeptCompanies) =>
  keepASealedItem(
    holder,
    placeOfTheCompaniesOf(holder.vault),
    JSON.stringify(kept),
  );

export async function dropTheKeysOfTheCompanies(holder: OpenVault) {
  const kept = await keptCompaniesOf(holder);
  if (Object.keys(kept).length === 0) return;
  await keepTheCompanies(
    holder,
    Object.fromEntries(
      Object.entries(kept).map(([company, each]) => [
        company,
        { ...each, keys: {} },
      ]),
    ),
  );
}
