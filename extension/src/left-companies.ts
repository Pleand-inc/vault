import type { OpenVault } from "chrome-vault/src/connection";
import { countOfEntries } from "chrome-vault/src/kinds-of-numbers";
import { z } from "chrome-vault/src/schemas";
import { keepASealedItem, sealedItemOf } from "chrome-vault/src/sealed-items";
import type { PlaceOfAnItem } from "chrome-vault/src/sealed-items";
import { nameOfTheLeftCompaniesOf } from "chrome-vault/src/store";
import { plain } from "code-checks/values/kind";

const count = z.unknown().refine(countOfEntries.is);

const leftCompany = z.object({
  name: z.string().nullable(),
  removed: count,
  kept: count,
});

const leftCompanies = z.array(leftCompany);

export type LeftCompany = z.infer<typeof leftCompany>;

const placeOfTheLeftCompaniesOf = (vault: string) =>
  ({
    name: nameOfTheLeftCompaniesOf(vault),
    boundTo: `chrome-vault/account-companies-left/v1/${vault}` as const,
  }) satisfies PlaceOfAnItem;

const lockOf = (vault: string) =>
  `chrome-vault/account-companies-left/${vault}` as const;

const leftCompaniesOf = async (holder: OpenVault) =>
  (await sealedItemOf(
    holder,
    placeOfTheLeftCompaniesOf(holder.vault),
    leftCompanies,
  )) ?? [];

export async function tellOfTheCompaniesLeft(
  holder: OpenVault,
  left: LeftCompany[],
) {
  const told = left.filter(
    ({ removed, kept }) => plain(countOfEntries.sum([removed, kept])) > 0,
  );
  if (told.length === 0) return;
  await navigator.locks.request(lockOf(holder.vault), async () =>
    keepASealedItem(
      holder,
      placeOfTheLeftCompaniesOf(holder.vault),
      JSON.stringify([...(await leftCompaniesOf(holder)), ...told]),
    ),
  );
}

export async function takeTheCompaniesLeft(holder: OpenVault) {
  return navigator.locks.request(lockOf(holder.vault), async () => {
    const left = await leftCompaniesOf(holder);
    if (left.length > 0)
      await holder.storage.remove(nameOfTheLeftCompaniesOf(holder.vault));
    return left;
  });
}
