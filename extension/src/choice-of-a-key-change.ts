import type { ChosenPeriod } from "chrome-vault/src/entry-screens";
import {
  withoutTheChange,
  withoutTheFailure,
} from "chrome-vault/src/fields-of-a-change";
import type { ChangeOfTheKey } from "chrome-vault/src/fields-of-a-key-change";
import {
  KeysOfTheFile,
  nameOfTheIssuerFor,
  servedChangeOfTheKey,
} from "chrome-vault/src/keys-to-change";
import type { IssuersOfADevice } from "chrome-vault/src/keys-to-change";
import { isOfAShopOfACustomer } from "chrome-vault/src/recipes";
import type { Entry } from "chrome-vault/src/vault";

export interface ChoiceForAKey {
  chosen: ChosenPeriod;
  issuers: IssuersOfADevice | null;
}

export function periodOfTheKeyChange(
  key: Entry,
  { entries, issuers }: { entries: Entry[]; issuers: IssuersOfADevice | null },
) {
  const issuer = nameOfTheIssuerFor(key, issuers);
  if (issuer === null || issuers === null) return null;
  const change = servedChangeOfTheKey(key, issuers);
  if (change !== null) return change.days;
  return new KeysOfTheFile(entries, issuers).makersAt(issuer, key).length > 0
    ? ("off" satisfies ChosenPeriod)
    : null;
}

export function withTheChoiceForAKey(
  key: Entry,
  { chosen, issuers }: ChoiceForAKey,
) {
  if (issuers === null) return key;
  if (isOfAShopOfACustomer(key, issuers.wordsOfTheShops))
    return withoutTheChange(key);
  if (chosen === "as-it-stood") return key;
  const issuer = nameOfTheIssuerFor(key, issuers);
  if (chosen === "off" || issuer === null) return withoutTheChange(key);
  return {
    ...withoutTheFailure(key),
    change: { issuer, days: chosen } satisfies ChangeOfTheKey,
  } satisfies Entry;
}
