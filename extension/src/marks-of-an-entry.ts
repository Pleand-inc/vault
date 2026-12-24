import type { Entry } from "chrome-vault/src/vault";

const marksOf = ({ passwordToChangeSince, passkeyToChangeSince }: Entry) => ({
  ...(passwordToChangeSince !== undefined && { passwordToChangeSince }),
  ...(passkeyToChangeSince !== undefined && { passkeyToChangeSince }),
});

export const haveTheSameMarks = (one: Entry, other: Entry) =>
  one.passwordToChangeSince === other.passwordToChangeSince &&
  one.passkeyToChangeSince === other.passkeyToChangeSince;

export function withTheMarksOf(entry: Entry, marked: Entry) {
  const {
    passwordToChangeSince: _,
    passkeyToChangeSince: __,
    ...unmarked
  } = entry;
  return { ...unmarked, ...marksOf(marked) } satisfies Entry;
}

export function markedSince(entry: Entry, moment: string | null) {
  if (moment === null) return entry;
  return {
    ...entry,
    ...(entry.password !== "" && { passwordToChangeSince: moment }),
    ...(entry.passkey !== undefined && { passkeyToChangeSince: moment }),
    ...marksOf(entry),
  } satisfies Entry;
}

export function withoutTheMarkOfThePasskey(entry: Entry) {
  const { passkeyToChangeSince: _, ...rest } = entry;
  return rest satisfies Entry;
}

export function withoutTheMarkOfThePassword(entry: Entry) {
  const { passwordToChangeSince: _, ...rest } = entry;
  return rest satisfies Entry;
}
