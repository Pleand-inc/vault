import {
  daysBetween,
  lastChangeIn,
  timeUntilTheNextTry,
} from "chrome-vault/src/fields-of-a-change";
import {
  changeOfTheKeyIn,
  failureOfAKeyIn,
  isStillBeingMade,
  keyBeingMadeIn,
} from "chrome-vault/src/fields-of-a-key-change";
import type {
  ChangeOfTheKey,
  KeyBeingMade,
} from "chrome-vault/src/fields-of-a-key-change";
import type { Issuers } from "chrome-vault/src/issuers";
import {
  isToBeEnded,
  keysAtTheIssuerIn,
  withTheTimesOfItsKeys,
} from "chrome-vault/src/keys-at-the-issuer";
import type { KeyAtTheIssuer } from "chrome-vault/src/keys-at-the-issuer";
import { entriesInUse } from "chrome-vault/src/moves";
import { isOfAShopOfACustomer } from "chrome-vault/src/recipes";
import { isKey, isMaker } from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";
import type { WordsOfTheShops } from "chrome-vault/src/words-of-the-shops";

export interface IssuersOfADevice {
  wordsOfTheShops: WordsOfTheShops;
  issuers: Issuers;
}

export const issuersOfADevice = (
  words: WordsOfTheShops | null,
  issuers: Issuers,
) =>
  words === null
    ? null
    : ({ wordsOfTheShops: words, issuers } satisfies IssuersOfADevice);

const isAtAHost = ({ url }: Entry, hosts: string[]) =>
  URL.canParse(url ?? "") && hosts.includes(new URL(url ?? "").host);

export function nameOfTheIssuerFor(key: Entry, held: IssuersOfADevice | null) {
  if (
    held === null ||
    !isKey(key) ||
    isMaker(key) ||
    key.scheme === "sigv4" ||
    isOfAShopOfACustomer(key, held.wordsOfTheShops)
  )
    return null;
  return (
    Object.entries(held.issuers).find(([, { hosts }]) =>
      isAtAHost(key, hosts),
    )?.[0] ?? null
  );
}

export function servedChangeOfTheKey(
  key: Entry,
  held: IssuersOfADevice | null,
) {
  const change = changeOfTheKeyIn(key);
  return change !== null && nameOfTheIssuerFor(key, held) === change.issuer
    ? change
    : null;
}

function isDue(key: Entry, { days }: ChangeOfTheKey, now: Date) {
  const last = lastChangeIn(key);
  return (
    key.passwordToChangeSince !== undefined ||
    last === null ||
    daysBetween(last, now) >= days
  );
}

function waitsAfterAFailure(key: Entry, makers: Entry[], now: Date) {
  const failure = failureOfAKeyIn(key);
  if (failure === null) return false;
  const at = Date.parse(failure.at);
  const hasANewMaker =
    failure.why === "no-maker" &&
    makers.some(({ updatedAt }) => Date.parse(updatedAt ?? "") > at);
  return !hasANewMaker && now.getTime() - at < timeUntilTheNextTry;
}

export function isCalledOff(
  key: Entry,
  { issuer, since }: KeyBeingMade,
  words: WordsOfTheShops,
) {
  const last = lastChangeIn(key);
  return (
    changeOfTheKeyIn(key)?.issuer !== issuer ||
    (last !== null && last.getTime() > Date.parse(since)) ||
    isOfAShopOfACustomer(key, words)
  );
}

export class KeysOfTheFile {
  private readonly inUse: Entry[];
  private readonly held: IssuersOfADevice;

  constructor(entries: Entry[], held: IssuersOfADevice) {
    this.inUse = entriesInUse(entries);
    this.held = held;
  }

  private all() {
    return this.inUse.filter(isKey);
  }

  makersAt(issuer: string, { company }: Entry) {
    const hosts = this.held.issuers[issuer]?.hosts ?? [];
    return this.inUse.filter(
      (entry) =>
        isMaker(entry) &&
        entry.company === company &&
        isAtAHost(entry, hosts) &&
        !this.isOfAShop(entry),
    );
  }

  isOfAShop(entry: Entry) {
    return isOfAShopOfACustomer(entry, this.held.wordsOfTheShops);
  }

  isUsedBesides(key: Entry) {
    return this.inUse.some(
      ({ id, password }) => id !== key.id && password === key.password,
    );
  }

  uses({ password }: Pick<KeyAtTheIssuer, "password">) {
    return this.inUse.some((entry) => entry.password === password);
  }

  toChange(now: Date) {
    return this.all().filter((key) => {
      const change = servedChangeOfTheKey(key, this.held);
      if (change === null || key.keyBeingMade !== undefined) return false;
      const makers = this.makersAt(change.issuer, key);
      return (
        makers.length > 0 &&
        isDue(key, change, now) &&
        !waitsAfterAFailure(key, makers, now) &&
        !this.isUsedBesides(key)
      );
    });
  }

  withACutChange(now: Date) {
    return this.all().filter((key) => {
      const being = keyBeingMadeIn(key);
      return (
        being !== null &&
        !isStillBeingMade(being, now) &&
        this.held.issuers[being.issuer] !== undefined &&
        (being.password !== undefined || !this.isOfAShop(key))
      );
    });
  }

  withAnEnd(now: Date) {
    return this.all().filter((key) => this.toEndOf(key, now).length > 0);
  }

  withoutTheirTimes(now: Date) {
    return this.all().filter((key) => withTheTimesOfItsKeys(key, now) !== key);
  }

  toEndOf(key: Entry, now: Date) {
    return keysAtTheIssuerIn(key).filter(
      (each) => isToBeEnded(each, now) && !this.uses(each),
    );
  }
}
