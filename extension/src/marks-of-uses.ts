import { timeOfAField } from "chrome-vault/src/fields-of-a-change";
import { servedChangeOfTheKey } from "chrome-vault/src/keys-to-change";
import type { IssuersOfADevice } from "chrome-vault/src/keys-to-change";
import { newestLineOf } from "chrome-vault/src/uses-of-a-key";
import type {
  KeySeen,
  Use,
  UsesOfAnEntry,
} from "chrome-vault/src/uses-of-a-key";
import { isKey } from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";

const day = 24 * 60 * 60_000;
const timeUntilAKeyIsOld = 90 * day;
const timeAKeyBeforeIsWatched = 35 * day;

export const timeAReadingTells = 2 * day;

export const kindsOfAMark = ["old", "before-used", "before-to-delete"] as const;

export type KindOfAMark = (typeof kindsOfAMark)[number];

export interface KeyWithItsUses {
  entry: Entry;
  uses: UsesOfAnEntry;
}

export interface TimeAKeyWasMade {
  kind: "changed" | "added";
  at: Date;
}

export interface KeyBeforeWithItsUse {
  key: KeySeen;
  newest: Use | null;
}

export interface MarksOfUses {
  made: TimeAKeyWasMade | null;
  isOld: boolean;
  stillUsed: KeyBeforeWithItsUse[];
  toDelete: KeyBeforeWithItsUse[];
}

export function timeTheKeyWasMade({ entry, uses }: KeyWithItsUses) {
  const changed =
    uses.present?.madeAt ??
    timeOfAField.safeParse(entry.passwordChangedAt).data;
  if (changed !== undefined)
    return {
      kind: "changed",
      at: new Date(changed),
    } satisfies TimeAKeyWasMade;
  const added = timeOfAField.safeParse(entry.createdAt).data;
  return added === undefined
    ? null
    : ({ kind: "added", at: new Date(added) } satisfies TimeAKeyWasMade);
}

function isStillUsed({ key, newest }: KeyBeforeWithItsUse) {
  if (
    newest === null ||
    key.readAt === undefined ||
    key.replacedAt === undefined
  )
    return false;
  const last = Date.parse(newest.last);
  return (
    last > Date.parse(key.replacedAt) &&
    Date.parse(key.readAt) - last < timeAKeyBeforeIsWatched
  );
}

function isToDelete({ key, newest }: KeyBeforeWithItsUse, now: Date) {
  if (key.readAt === undefined || key.replacedAt === undefined) return false;
  const read = Date.parse(key.readAt);
  const lastSign = Math.max(
    Date.parse(key.replacedAt),
    newest === null ? 0 : Date.parse(newest.last),
  );
  return (
    now.getTime() - read < timeAReadingTells &&
    read - lastSign >= timeAKeyBeforeIsWatched
  );
}

export function marksOfUses(
  key: KeyWithItsUses,
  held: IssuersOfADevice | null,
  now: Date,
) {
  const { entry, uses } = key;
  const made = timeTheKeyWasMade(key);
  const before = uses.before.map(
    (each) =>
      ({
        key: each,
        newest:
          each.id === undefined ? null : newestLineOf(uses.lines, each.id),
      }) satisfies KeyBeforeWithItsUse,
  );
  return {
    made,
    isOld:
      isKey(entry) &&
      made !== null &&
      servedChangeOfTheKey(entry, held) === null &&
      now.getTime() - made.at.getTime() >= timeUntilAKeyIsOld,
    stillUsed: before.filter(isStillUsed),
    toDelete: before.filter((each) => isToDelete(each, now)),
  } satisfies MarksOfUses;
}

export function kindsOfTheMarksIn({ isOld, stillUsed, toDelete }: MarksOfUses) {
  const carried = {
    old: isOld,
    "before-used": stillUsed.length > 0,
    "before-to-delete": toDelete.length > 0,
  } satisfies Record<KindOfAMark, boolean>;
  return kindsOfAMark.filter((kind) => carried[kind]);
}
