import {
  timeOfAField,
  timeUntilTheNextTry,
} from "chrome-vault/src/fields-of-a-change";
import { z } from "chrome-vault/src/schemas";
import type { Entry } from "chrome-vault/src/vault";

const timeUntilAReplacedKeyEnds = 7 * 24 * 60 * 60_000;

const keyAtTheIssuer = z.looseObject({
  issuer: z.string(),
  password: z.string(),
  id: z.string().optional(),
  until: timeOfAField.optional(),
  triedAt: timeOfAField.optional(),
});

export type KeyAtTheIssuer = z.infer<typeof keyAtTheIssuer>;

export interface EntryOnTwoSides {
  account: Entry;
  device: Entry;
}

export const keysAtTheIssuerIn = (entry: Entry) =>
  z.array(keyAtTheIssuer).safeParse(entry.keysAtTheIssuer).data ?? [];

function withTheKeys(entry: Entry, keys: KeyAtTheIssuer[], now: Date) {
  const { keysAtTheIssuer: _, ...rest } = entry;
  return {
    ...rest,
    ...(keys.length > 0 && { keysAtTheIssuer: keys }),
    updatedAt: now.toISOString(),
  } satisfies Entry;
}

function withoutItsTimes(key: KeyAtTheIssuer) {
  const { until: _, triedAt: __, ...rest } = key;
  return rest satisfies KeyAtTheIssuer;
}

const endOfAKeyReplacedAt = (now: Date) =>
  new Date(now.getTime() + timeUntilAReplacedKeyEnds).toISOString();

function keyReplacedIn(entry: Entry, issuer: string, now: Date) {
  const known = keysAtTheIssuerIn(entry).find(
    ({ password }) => password === entry.password,
  );
  return {
    ...(known === undefined
      ? { issuer, password: entry.password }
      : withoutItsTimes(known)),
    until: endOfAKeyReplacedAt(now),
  } satisfies KeyAtTheIssuer;
}

export const keysAfterTheChangeOf = (
  entry: Entry,
  made: KeyAtTheIssuer,
  now: Date,
) =>
  [
    ...keysAtTheIssuerIn(entry).filter(
      ({ password }) =>
        password !== entry.password && password !== made.password,
    ),
    made,
    keyReplacedIn(entry, made.issuer, now),
  ] satisfies KeyAtTheIssuer[];

export const withAKeyToBeEnded = (
  entry: Entry,
  made: KeyAtTheIssuer,
  now: Date,
) =>
  withTheKeys(
    entry,
    [
      ...keysAtTheIssuerIn(entry).filter(
        ({ password }) => password !== made.password,
      ),
      { ...made, until: now.toISOString() },
    ],
    now,
  );

function withTheTimesItNeeds(key: KeyAtTheIssuer, entry: Entry, now: Date) {
  if (key.password !== entry.password)
    return key.until === undefined
      ? ({ ...key, until: endOfAKeyReplacedAt(now) } satisfies KeyAtTheIssuer)
      : key;
  return key.until === undefined && key.triedAt === undefined
    ? key
    : withoutItsTimes(key);
}

export function withTheTimesOfItsKeys(entry: Entry, now: Date) {
  const keys = keysAtTheIssuerIn(entry);
  const timed = keys.map((key) => withTheTimesItNeeds(key, entry, now));
  return timed.every((key, at) => key === keys[at])
    ? entry
    : withTheKeys(entry, timed, now);
}

export const isToBeEnded = ({ until, triedAt }: KeyAtTheIssuer, now: Date) =>
  until !== undefined &&
  Date.parse(until) <= now.getTime() &&
  (triedAt === undefined ||
    now.getTime() - Date.parse(triedAt) >= timeUntilTheNextTry);

export const holdsTheKey = (entry: Entry, { password }: KeyAtTheIssuer) =>
  keysAtTheIssuerIn(entry).some((key) => key.password === password);

export const withoutTheEndedKey = (
  entry: Entry,
  { password }: KeyAtTheIssuer,
  now: Date,
) =>
  withTheKeys(
    entry,
    keysAtTheIssuerIn(entry).filter((key) => key.password !== password),
    now,
  );

export const withATryOfTheKey = (
  entry: Entry,
  { password }: KeyAtTheIssuer,
  now: Date,
) =>
  withTheKeys(
    entry,
    keysAtTheIssuerIn(entry).map((key) =>
      key.password === password ? { ...key, triedAt: now.toISOString() } : key,
    ),
    now,
  );

export const hasAKeyThatWasNotEnded = (entry: Entry) =>
  keysAtTheIssuerIn(entry).some(({ triedAt }) => triedAt !== undefined);

const inTheirOrder = (...times: (string | undefined)[]) =>
  times
    .filter((time) => time !== undefined)
    .toSorted((one, other) => Date.parse(one) - Date.parse(other));

function joinedKey(ofTheAccount: KeyAtTheIssuer, ofTheDevice: KeyAtTheIssuer) {
  const until = inTheirOrder(ofTheAccount.until, ofTheDevice.until).at(0);
  const triedAt = inTheirOrder(ofTheAccount.triedAt, ofTheDevice.triedAt).at(
    -1,
  );
  return {
    ...ofTheAccount,
    ...ofTheDevice,
    ...(until !== undefined && { until }),
    ...(triedAt !== undefined && { triedAt }),
  } satisfies KeyAtTheIssuer;
}

export function joinedKeysOf(
  { account, device }: EntryOnTwoSides,
  present: string,
) {
  const ofTheDevice = keysAtTheIssuerIn(device);
  const ofBoth = keysAtTheIssuerIn(account).map((key) => {
    const same = ofTheDevice.find(({ password }) => password === key.password);
    return same === undefined ? key : joinedKey(key, same);
  });
  const joined = [
    ...ofBoth,
    ...ofTheDevice.filter((key) => !holdsTheKey(account, key)),
  ];
  return joined.map((key) =>
    key.password === present ? withoutItsTimes(key) : key,
  );
}
