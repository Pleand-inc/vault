import { isAskedKey } from "chrome-vault/src/asked-keys";
import { changeOfTheKeyIn } from "chrome-vault/src/fields-of-a-key-change";
import { countOfAPeriod } from "chrome-vault/src/kinds-of-numbers";
import { entriesInUse } from "chrome-vault/src/moves";
import type {
  KeyAsked,
  QuestionOfARun,
} from "chrome-vault/src/question-of-an-approval";
import { z } from "chrome-vault/src/schemas";
import {
  importanceBy,
  minutesOf,
  theOtherUnlessLonger,
} from "chrome-vault/src/settings-of-the-keys";
import type {
  Period,
  SettingsForAKey,
  TimeOfAKey,
} from "chrome-vault/src/settings-of-the-keys";
import {
  SCHEME_OF_A_VALUE,
  SCHEMES_OF_A_SERVICE,
} from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";

export const addressOfAKey = /^https:\/\/[A-Za-z0-9.:-]+(?:\/[^?#]*)?$/u;
export const environmentOfAKey = /^[a-z0-9-]{1,32}$/u;

const textOrNone = z.string().default("");

const fieldsOfEachKey = z.object({
  kind: z.literal("key"),
  title: textOrNone,
  environment: z.string().regex(environmentOfAKey).optional(),
  level: z.literal("asked").optional(),
  password: textOrNone,
});

const keyOfAService = fieldsOfEachKey.extend({
  url: z.string().regex(addressOfAKey),
  scheme: z.enum(SCHEMES_OF_A_SERVICE),
  username: textOrNone,
});

const noText = z.literal("").default("");

const valueOfAVault = fieldsOfEachKey.extend({
  url: noText,
  scheme: z.literal(SCHEME_OF_A_VALUE),
  username: noText,
});

const keyOrValue = z.union([keyOfAService, valueOfAVault]);

interface NamedKey extends KeyAsked {
  entry: Entry;
  key: z.infer<typeof keyOrValue>;
  isAskedEachTime: boolean;
  timeByTheSettings: TimeOfAKey;
}

const longestOfAKeyThatTheVaultChanges = {
  count: countOfAPeriod.of(7),
  unit: "day",
} satisfies Period;

const shortenedForAChange = (key: Entry, time: TimeOfAKey) =>
  changeOfTheKeyIn(key) === null
    ? time
    : theOtherUnlessLonger(longestOfAKeyThatTheVaultChanges, time);

function namedAs(
  entry: Entry,
  key: NamedKey["key"],
  settingsFor: SettingsForAKey,
) {
  const isAskedEachTime = isAskedKey(entry, importanceBy(settingsFor));
  const { important, usual } = settingsFor(entry);
  return {
    name: key.title,
    environment: key.environment ?? null,
    entry,
    key,
    isAskedEachTime,
    timeByTheSettings: shortenedForAChange(
      entry,
      isAskedEachTime ? important : usual,
    ),
  } satisfies NamedKey;
}

export function keysNamedIn(entries: Entry[], settingsFor: SettingsForAKey) {
  const keys = entriesInUse(entries).flatMap((entry) => {
    const { data: key } = keyOfAService.safeParse(entry);
    return key === undefined ? [] : [namedAs(entry, key, settingsFor)];
  });
  return ({ name, environment }: KeyAsked) =>
    keys.filter((key) => key.name === name && key.environment === environment);
}

export type KeysNamed = ReturnType<typeof keysNamedIn>;

type KeysAndTimesOfAQuestion = Pick<
  QuestionOfARun,
  "keys" | "takesOpensFor" | "keyMinutes" | "askedMinutes"
>;

type TimesOfAQuestion = Omit<KeysAndTimesOfAQuestion, "keys">;

export function timeOfTheKey(
  { isAskedEachTime, timeByTheSettings }: NamedKey,
  { takesOpensFor, keyMinutes, askedMinutes }: TimesOfAQuestion,
) {
  if (takesOpensFor) return timeByTheSettings;
  return { minutes: isAskedEachTime ? askedMinutes : keyMinutes };
}

function opensForOf(time: ReturnType<typeof timeOfTheKey>) {
  return "count" in time ? { minutes: minutesOf(time) } : time;
}

const keyWithoutATime = (named: NamedKey) => ({
  name: named.name,
  environment: named.environment,
  level: named.isAskedEachTime ? "asked" : "open",
  kind: named.key.kind,
  url: named.key.url,
  scheme: named.key.scheme,
  username: named.key.username === "" ? null : named.key.username,
  password: named.key.password,
});

export type KeyWithoutATime = ReturnType<typeof keyWithoutATime>;

export function keyGivenWithoutAPerson(
  entry: Entry,
  settingsFor: SettingsForAKey,
) {
  const { data: key } = keyOrValue.safeParse(entry);
  if (key === undefined) return null;
  const named = namedAs(entry, key, settingsFor);
  return named.isAskedEachTime ? null : keyWithoutATime(named);
}

const givenKeyOf = (named: NamedKey, times: TimesOfAQuestion) => ({
  ...keyWithoutATime(named),
  opensFor: opensForOf(timeOfTheKey(named, times)),
});

export function answerAboutKeys(
  { keys, ...times }: KeysAndTimesOfAQuestion,
  keysNamed: KeysNamed,
) {
  const found = keys.map((key) => ({ ...key, held: keysNamed(key) }));
  const notGiven = found
    .filter(({ held }) => held.length !== 1)
    .map(({ name, environment, held }) => ({
      name,
      environment,
      reason: held.length === 0 ? "no-key" : "two-keys",
    }));
  return notGiven.length > 0
    ? { notGiven }
    : {
        keys: found.flatMap(({ held }) =>
          held.map((named) => givenKeyOf(named, times)),
        ),
      };
}

export type AnswerAboutKeys = ReturnType<typeof answerAboutKeys>;
