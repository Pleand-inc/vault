import { unknownCompany } from "chrome-vault/src/account-words";
import { connectedDeviceOf } from "chrome-vault/src/connection";
import type { OpenVault } from "chrome-vault/src/connection";
import { standOfThePassword } from "chrome-vault/src/fields-of-a-change";
import {
  keptCompaniesOf,
  keyOfTheNewestGenerationIn,
} from "chrome-vault/src/kept-companies";
import { hasAKeyThatWasNotEnded } from "chrome-vault/src/keys-at-the-issuer";
import { passkeyIn } from "chrome-vault/src/passkey-of-a-service";
import type { Entry } from "chrome-vault/src/vault";
import { endTheKeyYouUsedBefore } from "chrome-vault/src/words-of-a-key-change";
import { labelOfThePasskey } from "chrome-vault/src/words-of-a-passkey";

export const labelOfThePlace = "보관할 곳";
export const descriptionOfThePlace =
  "회사를 고르면 그 회사의 구성원이 함께 써요";
const placeOfThePerson = "개인";
const changeThePassword = "비밀번호를 바꿔 주세요";
const confirmThePassword = "비밀번호를 확인해 주세요";
const changeThePasskey = "패스키를 바꿔 주세요";

export interface CompanyOnThisDevice {
  company: string;
  name: string;
  isShared: boolean;
}

export interface PlaceOfAnEntry {
  company: string | null;
  name: string;
}

export const placeOfThePersonAlone = {
  company: null,
  name: placeOfThePerson,
} satisfies PlaceOfAnEntry;

export async function companiesOnThisDevice(holder: OpenVault) {
  const isConnected = (await connectedDeviceOf(holder)) !== null;
  return Object.entries(await keptCompaniesOf(holder)).flatMap(
    ([company, kept]) =>
      kept.name === null
        ? []
        : [
            {
              company,
              name: kept.name,
              isShared:
                isConnected && keyOfTheNewestGenerationIn(kept) !== undefined,
            } satisfies CompanyOnThisDevice,
          ],
  );
}

export const nameOfTheCompany = (
  company: string,
  companies: CompanyOnThisDevice[],
) => companies.find((each) => each.company === company)?.name ?? unknownCompany;

export function placesFor(
  entry: Entry | null,
  companies: CompanyOnThisDevice[],
) {
  const own = entry?.company;
  const offered = companies
    .filter(({ company, isShared }) => isShared || company === own)
    .map(({ company, name }) => ({ company, name }) satisfies PlaceOfAnEntry);
  const known = offered.some(({ company }) => company === own);
  const places = [
    ...offered,
    ...(own === undefined || known
      ? []
      : [{ company: own, name: unknownCompany } satisfies PlaceOfAnEntry]),
  ].toSorted((one, other) => one.name.localeCompare(other.name, "ko"));
  return places.length === 0 ? [] : [placeOfThePersonAlone, ...places];
}

function markOfThePassword(entry: Entry, now: Date) {
  if (standOfThePassword(entry, now) === "unsure") return confirmThePassword;
  return entry.passwordToChangeSince === undefined ? null : changeThePassword;
}

export const companyIn = (entry: Entry, companies: CompanyOnThisDevice[]) =>
  entry.company === undefined
    ? null
    : nameOfTheCompany(entry.company, companies);

export const marksOfTheRow = (
  entry: Entry,
  companies: CompanyOnThisDevice[],
  now: Date,
) => ({
  company: companyIn(entry, companies),
  passkey: passkeyIn(entry) === null ? null : labelOfThePasskey,
  password: markOfThePassword(entry, now),
  keyToEnd: hasAKeyThatWasNotEnded(entry) ? endTheKeyYouUsedBefore : null,
  passkeyToChange:
    entry.passkeyToChangeSince === undefined ? null : changeThePasskey,
});
