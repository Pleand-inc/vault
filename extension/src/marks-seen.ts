import type { StorageOfAConnection } from "chrome-vault/src/connection";
import type { IssuersOfADevice } from "chrome-vault/src/keys-to-change";
import { countOfKeysWithAMark } from "chrome-vault/src/kinds-of-numbers";
import { kindsOfTheMarksIn, marksOfUses } from "chrome-vault/src/marks-of-uses";
import type { KindOfAMark } from "chrome-vault/src/marks-of-uses";
import { z } from "chrome-vault/src/schemas";
import { digestOfAValue, usesOf } from "chrome-vault/src/uses-of-a-key";
import { isKey } from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";

export interface MomentOfTheMarks {
  held: IssuersOfADevice | null;
  now: Date;
}

const nameOfTheMarksSeen = "marks-of-keys-seen";
const digestsOfMarks = z.array(z.string());

export const messageThatTheMarksWereSeen = {
  type: "marks-of-keys-seen",
} as const;

export const tellsThatTheMarksWereSeen = (message: unknown) =>
  typeof message === "object" &&
  message !== null &&
  "type" in message &&
  message.type === messageThatTheMarksWereSeen.type;

const digestOfAMark = (id: string, kind: KindOfAMark) =>
  digestOfAValue(`${id}\n${kind}` as const);

async function marksOfAKey(entry: Entry, { held, now }: MomentOfTheMarks) {
  const marks = marksOfUses({ entry, uses: await usesOf(entry) }, held, now);
  return Promise.all(
    kindsOfTheMarksIn(marks).map((kind) => digestOfAMark(entry.id, kind)),
  );
}

export const marksCarriedBy = (entries: Entry[], at: MomentOfTheMarks) =>
  Promise.all(entries.filter(isKey).map((entry) => marksOfAKey(entry, at)));

export async function marksSeenIn(local: StorageOfAConnection) {
  const { [nameOfTheMarksSeen]: kept } = await local.get(nameOfTheMarksSeen);
  return digestsOfMarks.safeParse(kept).data ?? [];
}

export const keepAsSeen = (local: StorageOfAConnection, carried: string[][]) =>
  local.set({ [nameOfTheMarksSeen]: carried.flat() });

export const keysWithANewMarkAmong = (carried: string[][], seen: string[]) =>
  countOfKeysWithAMark.of(
    carried.filter((marks) => marks.some((mark) => !seen.includes(mark)))
      .length,
  );
