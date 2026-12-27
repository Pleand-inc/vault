import {
  daysOfAPeriod,
  failuresThatStopTheChanges,
  isWithinTheTimeOfAChange,
  timeOfAField,
  withoutTheFailure,
} from "chrome-vault/src/fields-of-a-change";
import type { MadeKey } from "chrome-vault/src/issuers";
import {
  keysAfterTheChangeOf,
  withAKeyToBeEnded,
} from "chrome-vault/src/keys-at-the-issuer";
import type { KeyAtTheIssuer } from "chrome-vault/src/keys-at-the-issuer";
import { countOfTries } from "chrome-vault/src/kinds-of-numbers";
import { withoutTheMarkOfThePassword } from "chrome-vault/src/marks-of-an-entry";
import { z } from "chrome-vault/src/schemas";
import type { Entry } from "chrome-vault/src/vault";
import { plain } from "code-checks/values/kind";

const changeOfAKey = z.looseObject({
  issuer: z.string(),
  days: daysOfAPeriod,
});

const keyBeingMade = z.looseObject({
  issuer: z.string(),
  name: z.string(),
  since: timeOfAField,
  id: z.string().optional(),
  password: z.string().optional(),
});

const failureOfAKey = z.looseObject({
  at: timeOfAField,
  count: z.unknown().refine(countOfTries.is),
  why: z.enum(["key-refused", "no-maker"]).optional(),
});

export type ChangeOfTheKey = z.infer<typeof changeOfAKey>;

export type KeyBeingMade = z.infer<typeof keyBeingMade>;

export type ReasonOfAFailure = NonNullable<
  z.infer<typeof failureOfAKey>["why"]
>;

export interface NewFailureOfAKey {
  at: Date;
  why: ReasonOfAFailure | null;
}

export const changeOfTheKeyIn = (entry: Entry) =>
  changeOfAKey.safeParse(entry.change).data ?? null;

export const keyBeingMadeIn = (entry: Entry) =>
  keyBeingMade.safeParse(entry.keyBeingMade).data ?? null;

export const failureOfAKeyIn = (entry: Entry) =>
  failureOfAKey.safeParse(entry.changeFailure).data ?? null;

export const isStillBeingMade = ({ since }: KeyBeingMade, now: Date) =>
  isWithinTheTimeOfAChange(since, now);

export const withAKeyBeingMade = (entry: Entry, being: KeyBeingMade) =>
  ({
    ...entry,
    keyBeingMade: being,
    updatedAt: being.since,
  }) satisfies Entry;

export const withTheMadeKey = (entry: Entry, made: MadeKey, now: Date) =>
  ({
    ...entry,
    keyBeingMade: { ...keyBeingMadeIn(entry), ...made },
    updatedAt: now.toISOString(),
  }) satisfies Entry;

export function keyMadeIn(entry: Entry) {
  const being = keyBeingMadeIn(entry);
  if (being?.password === undefined) return null;
  const { issuer, id, password } = being;
  return {
    issuer,
    password,
    ...(id !== undefined && { id }),
  } satisfies KeyAtTheIssuer;
}

export function withoutTheKeyBeingMade(entry: Entry, now: Date) {
  const { keyBeingMade: _, ...rest } = entry;
  const made = keyMadeIn(entry);
  return made === null
    ? ({ ...rest, updatedAt: now.toISOString() } satisfies Entry)
    : withAKeyToBeEnded(rest, made, now);
}

export function withAFailureOfAKey(
  entry: Entry,
  { at, why }: NewFailureOfAKey,
) {
  const before = failureOfAKeyIn(entry);
  const count = before === null ? 1 : plain(before.count) + 1;
  const time = at.toISOString();
  return {
    ...withoutTheKeyBeingMade(entry, at),
    ...(count >= failuresThatStopTheChanges && {
      passwordToChangeSince: entry.passwordToChangeSince ?? time,
    }),
    changeFailure: { at: time, count, ...(why !== null && { why }) },
  } satisfies Entry;
}

export function withTheNewKey(entry: Entry, now: Date) {
  const being = keyBeingMadeIn(entry);
  const made = keyMadeIn(entry);
  if (being === null || made === null) return entry;
  const { keyBeingMade: _, ...settled } = withoutTheFailure(entry);
  const isMarkedLater =
    Date.parse(entry.passwordToChangeSince ?? "") > Date.parse(being.since);
  return {
    ...(isMarkedLater ? settled : withoutTheMarkOfThePassword(settled)),
    password: made.password,
    keysAtTheIssuer: keysAfterTheChangeOf(entry, made, now),
    passwordChangedAt: being.since,
    updatedAt: now.toISOString(),
  } satisfies Entry;
}
