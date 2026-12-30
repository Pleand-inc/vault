import {
  typeIn,
  typesImportantFromTheStart,
  typesOfAKey,
} from "chrome-vault/src/asked-keys";
import type { ImportanceOfTheTypes } from "chrome-vault/src/asked-keys";
import {
  countOfAPeriod,
  minutesOfAnOpenKey,
} from "chrome-vault/src/kinds-of-numbers";
import type { CountOfAPeriod } from "chrome-vault/src/kinds-of-numbers";
import { z } from "chrome-vault/src/schemas";
import type { Entry } from "chrome-vault/src/vault";
import { plain } from "code-checks/values/kind";

const minutesInAnHour = 60;
const minutesInADay = 24 * minutesInAnHour;

const minutesInEachUnit = {
  minute: 1,
  hour: minutesInAnHour,
  day: minutesInADay,
  month: 30 * minutesInADay,
  year: 365 * minutesInADay,
} as const;

export type UnitOfAPeriod = keyof typeof minutesInEachUnit;

export interface Period {
  count: CountOfAPeriod;
  unit: UnitOfAPeriod;
}

const wholeMinutesOf = ({ count, unit }: Period) =>
  plain(count) * minutesInEachUnit[unit];

const isNotTooLong = (period: Period) =>
  minutesOfAnOpenKey.is(wholeMinutesOf(period));

const count = z.unknown().refine(countOfAPeriod.is, { abort: true });

const periodOfUsualKeys = z
  .object({ count, unit: z.enum(["hour", "day", "month", "year"]) })
  .refine(isNotTooLong);

export const periodOfImportantKeys = z
  .object({ count, unit: z.enum(["minute", "hour", "day", "month", "year"]) })
  .refine(isNotTooLong);

export const eachUse = z.object({ each: z.literal("use") });

const settingsOfTheKeys = z.object({
  usual: periodOfUsualKeys,
  important: z.union([eachUse, periodOfImportantKeys]),
  importantTypes: z
    .array(z.string())
    .transform((words) => typesOfAKey.filter((type) => words.includes(type))),
});

export type SettingsOfTheKeys = z.infer<typeof settingsOfTheKeys>;

export type TimeOfAKey = Period | z.infer<typeof eachUse>;

export const answerWithTheSettings = z.object({
  person: settingsOfTheKeys,
  companies: z.array(settingsOfTheKeys.extend({ company: z.string().min(1) })),
});

export type AnswerWithTheSettings = z.infer<typeof answerWithTheSettings>;

const settingsOfAnOwner = z.object({
  company: z.string().nullable(),
  follows: settingsOfTheKeys,
  onceConfirmed: settingsOfTheKeys,
});

export const settingsOfTheOwners = z.array(settingsOfAnOwner);

export type SettingsOfAnOwner = z.infer<typeof settingsOfAnOwner>;

export type SettingsOfTheOwners = z.infer<typeof settingsOfTheOwners>;

export const startingSettings = {
  usual: { count: countOfAPeriod.of(8), unit: "hour" },
  important: { count: countOfAPeriod.of(15), unit: "minute" },
  importantTypes: typesImportantFromTheStart,
} satisfies SettingsOfTheKeys;

export const noSettingsOfAnOwner =
  new Array<SettingsOfAnOwner>() satisfies SettingsOfTheOwners;

export const minutesOf = (period: Period) =>
  minutesOfAnOpenKey.of(wholeMinutesOf(period));

const lengthOf = (time: TimeOfAKey) =>
  "each" in time ? 0 : wholeMinutesOf(time);

export const theOtherUnlessLonger = <
  One extends TimeOfAKey,
  Other extends TimeOfAKey,
>(
  one: One,
  other: Other,
) => (lengthOf(other) > lengthOf(one) ? one : other);

const theStricterOf = (followed: SettingsOfTheKeys, read: SettingsOfTheKeys) =>
  ({
    usual: theOtherUnlessLonger(followed.usual, read.usual),
    important: theOtherUnlessLonger(followed.important, read.important),
    importantTypes: typesOfAKey.filter((type) =>
      [followed, read].some(({ importantTypes }) =>
        importantTypes.includes(type),
      ),
    ),
  }) satisfies SettingsOfTheKeys;

export const settingsFollowedFor = (
  owners: SettingsOfTheOwners,
  company: string | null,
) =>
  owners.find((each) => each.company === company)?.follows ?? startingSettings;

export const settingsFollowedIn = (owners: SettingsOfTheOwners) =>
  ({
    person: settingsFollowedFor(owners, null),
    companies: owners.flatMap(({ company, follows }) =>
      company === null ? [] : [{ company, ...follows }],
    ),
  }) satisfies AnswerWithTheSettings;

export const followTheSame = (
  owners: SettingsOfTheOwners,
  others: SettingsOfTheOwners,
) =>
  [null, ...[...owners, ...others].map(({ company }) => company)].every(
    (company) =>
      JSON.stringify(settingsFollowedFor(owners, company)) ===
      JSON.stringify(settingsFollowedFor(others, company)),
  );

export type SettingsForAKey = (key: Entry) => SettingsOfTheKeys;

export const settingsForAKeyBy =
  (owners: SettingsOfTheOwners) =>
  ({ company }: Entry) =>
    settingsFollowedFor(owners, company ?? null);

export const importanceBy = (settingsFor: SettingsForAKey) =>
  ((key) => {
    const type = typeIn(key);
    return type !== null && settingsFor(key).importantTypes.includes(type);
  }) satisfies ImportanceOfTheTypes;

export function afterAReading(
  owners: SettingsOfTheOwners,
  { person, companies }: AnswerWithTheSettings,
) {
  const named = [{ company: null, ...person }, ...companies].map(
    ({ company, ...read }) =>
      ({
        company,
        follows: theStricterOf(settingsFollowedFor(owners, company), read),
        onceConfirmed: read,
      }) satisfies SettingsOfAnOwner,
  );
  const namedNoLonger = owners
    .filter(({ company }) => !named.some((each) => each.company === company))
    .map(({ company, follows }) => {
      const stricter = theStricterOf(follows, startingSettings);
      return {
        company,
        follows: stricter,
        onceConfirmed: stricter,
      } satisfies SettingsOfAnOwner;
    });
  return [...named, ...namedNoLonger] satisfies SettingsOfTheOwners;
}

export const afterTheConfirmationOf = (
  owners: SettingsOfTheOwners,
  company: string | null,
) =>
  owners.map((each) =>
    each.company === company
      ? ({ ...each, follows: each.onceConfirmed } satisfies SettingsOfAnOwner)
      : each,
  );

const partThatWaits = <Time extends TimeOfAKey>(follows: Time, waits: Time) =>
  lengthOf(waits) > lengthOf(follows) ? { follows, waits } : null;

const partsThatWait = ({
  company,
  follows,
  onceConfirmed,
}: SettingsOfAnOwner) => ({
  company,
  usual: partThatWaits(follows.usual, onceConfirmed.usual),
  important: partThatWaits(follows.important, onceConfirmed.important),
  typesThatBecomeUsual: follows.importantTypes.filter(
    (type) => !onceConfirmed.importantTypes.includes(type),
  ),
});

export type PartsThatWait = ReturnType<typeof partsThatWait>;

export const waitingIn = (owners: SettingsOfTheOwners) =>
  owners
    .map(partsThatWait)
    .filter(
      ({ usual, important, typesThatBecomeUsual }) =>
        usual !== null || important !== null || typesThatBecomeUsual.length > 0,
    );
