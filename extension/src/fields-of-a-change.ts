import {
  countOfTries,
  step as stepKind,
} from "chrome-vault/src/kinds-of-numbers";
import type { Step } from "chrome-vault/src/kinds-of-numbers";
import { withoutTheMarkOfThePassword } from "chrome-vault/src/marks-of-an-entry";
import { z } from "chrome-vault/src/schemas";
import type { Entry } from "chrome-vault/src/vault";
import { plain } from "code-checks/values/kind";

const minute = 60_000;
const day = 24 * 60 * minute;

const longestTimeOfAChange = 15 * minute;
export const timeUntilTheNextTry = day;
export const failuresThatStopTheChanges = 3;
const daysAPasswordIsKept = 30;
const mostKeptPasswords = 10;

export const timeOfAField = z
  .string()
  .refine((text) => !Number.isNaN(Date.parse(text)));

export const daysOfAPeriod = z.union([z.literal(30), z.literal(90)]);

const change = z.looseObject({
  recipe: z.string(),
  days: daysOfAPeriod,
});

const passwordBeingSet = z.looseObject({
  password: z.string(),
  since: timeOfAField,
});

const keptPassword = z.looseObject({
  password: z.string(),
  until: timeOfAField,
});

const failure = z.looseObject({
  at: timeOfAField,
  count: z.unknown().refine(countOfTries.is),
  step: z.unknown().refine(stepKind.is).optional(),
});

export type Change = z.infer<typeof change>;

export type PasswordBeingSet = z.infer<typeof passwordBeingSet>;

export type KeptPassword = z.infer<typeof keptPassword>;

export type StandOfThePassword = "settled" | "being-set" | "unsure";

export interface NewFailure {
  at: Date;
  step: Step | null;
}

export const changeIn = (entry: Entry) =>
  change.safeParse(entry.change).data ?? null;

export const passwordBeingSetIn = (entry: Entry) =>
  passwordBeingSet.safeParse(entry.passwordBeingSet).data ?? null;

const keptPasswordsIn = (entry: Entry) =>
  z.array(keptPassword).safeParse(entry.passwordKept).data ?? [];

export const failureIn = (entry: Entry) =>
  failure.safeParse(entry.changeFailure).data ?? null;

export function lastChangeIn({ passwordChangedAt }: Entry) {
  const last = timeOfAField.safeParse(passwordChangedAt).data;
  return last === undefined ? null : new Date(last);
}

export const daysBetween = (earlier: Date, later: Date) =>
  (later.getTime() - earlier.getTime()) / day;

export const isWithinTheTimeOfAChange = (since: string, now: Date) =>
  Math.abs(now.getTime() - Date.parse(since)) < longestTimeOfAChange;

export function standOfThePassword(entry: Entry, now: Date) {
  const set = passwordBeingSetIn(entry);
  if (set === null) return "settled" satisfies StandOfThePassword;
  return isWithinTheTimeOfAChange(set.since, now)
    ? ("being-set" satisfies StandOfThePassword)
    : ("unsure" satisfies StandOfThePassword);
}

export const isSetting = (entry: Entry, password: string) =>
  passwordBeingSetIn(entry)?.password === password;

function withKept(entry: Entry, added: string[], since: string) {
  const until = new Date(
    Date.parse(since) + daysAPasswordIsKept * day,
  ).toISOString();
  const all = [
    ...keptPasswordsIn(entry),
    ...added.map((password) => ({ password, until }) satisfies KeptPassword),
  ];
  while (all.length > mostKeptPasswords) {
    const times = all.map((kept) => Date.parse(kept.until));
    all.splice(times.indexOf(Math.min(...times)), 1);
  }
  return all.length === 0 ? {} : { passwordKept: all };
}

export const withPasswordsKept = (
  entry: Entry,
  passwords: string[],
  now: Date,
) =>
  passwords.length === 0
    ? entry
    : ({
        ...entry,
        ...withKept(entry, passwords, now.toISOString()),
        updatedAt: now.toISOString(),
      } satisfies Entry);

export function withoutThePasswordBeingSet(entry: Entry, now: Date) {
  const { passwordBeingSet: _, ...rest } = entry;
  return { ...rest, updatedAt: now.toISOString() } satisfies Entry;
}

export function withoutTheFailure(entry: Entry) {
  const { changeFailure: _, ...rest } = entry;
  return rest satisfies Entry;
}

export function withoutTheChange(entry: Entry) {
  const { change: _, ...rest } = withoutTheFailure(entry);
  return rest satisfies Entry;
}

export const withAPasswordBeingSet = (entry: Entry, set: PasswordBeingSet) =>
  ({
    ...entry,
    passwordBeingSet: set,
    updatedAt: set.since,
  }) satisfies Entry;

export function withTheNewPassword(
  entry: Entry,
  { password, since }: PasswordBeingSet,
  now: Date,
) {
  const replaced = [entry.password, passwordBeingSetIn(entry)?.password ?? ""];
  const isMarkedLater =
    Date.parse(entry.passwordToChangeSince ?? "") > Date.parse(since);
  const settled = withoutTheFailure(withoutThePasswordBeingSet(entry, now));
  return {
    ...(isMarkedLater ? settled : withoutTheMarkOfThePassword(settled)),
    password,
    ...withKept(
      entry,
      replaced.filter((each) => each !== "" && each !== password),
      since,
    ),
    passwordChangedAt: since,
  } satisfies Entry;
}

export function withAFailure(entry: Entry, { at, step }: NewFailure) {
  const before = failureIn(entry);
  const count = before === null ? 1 : plain(before.count) + 1;
  const time = at.toISOString();
  return {
    ...withoutThePasswordBeingSet(entry, at),
    ...(count >= failuresThatStopTheChanges && {
      passwordToChangeSince: entry.passwordToChangeSince ?? time,
    }),
    changeFailure: { at: time, count, ...(step !== null && { step }) },
  } satisfies Entry;
}

export const withThePresentPassword = (
  entry: Entry,
  { password, since }: PasswordBeingSet,
  now: Date,
) =>
  ({
    ...withAFailure(entry, { at: now, step: null }),
    ...withKept(entry, [password], since),
  }) satisfies Entry;

export function withoutWhatAChangeLeft(entry: Entry, now: string) {
  const { passwordBeingSet: _, ...rest } = withoutTheFailure(
    withoutTheMarkOfThePassword(entry),
  );
  return { ...rest, passwordChangedAt: now } satisfies Entry;
}

export const passwordsStillKeptIn = (entry: Entry, now: Date) =>
  keptPasswordsIn(entry).filter(
    ({ until }) => Date.parse(until) > now.getTime(),
  );

export function withoutWhatPassed(entry: Entry, now: Date) {
  const still = passwordsStillKeptIn(entry, now);
  if (still.length === keptPasswordsIn(entry).length) return entry;
  const { passwordKept: _, ...rest } = entry;
  return {
    ...rest,
    ...(still.length > 0 && { passwordKept: still }),
    updatedAt: now.toISOString(),
  } satisfies Entry;
}
