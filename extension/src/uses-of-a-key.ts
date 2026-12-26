import { base64UrlOf } from "chrome-vault/src/base64url";
import { timeOfAField } from "chrome-vault/src/fields-of-a-change";
import type { EntryOnTwoSides } from "chrome-vault/src/keys-at-the-issuer";
import { z } from "chrome-vault/src/schemas";
import type {
  KeyAtAService,
  StandsOfTheKeys,
  UseAtAService,
} from "chrome-vault/src/services-of-uses";
import type { Entry } from "chrome-vault/src/vault";

const minute = 60_000;
const day = 24 * 60 * minute;

const timeAroundAQuestion = 10 * minute;
const timeUntilTheNextQuestion = day;
const timeUntilAReadingIsWrittenAgain = day;
const timeALineIsKept = 90 * day;
const mostLines = 100;

const keySeen = z.looseObject({
  service: z.string(),
  digest: z.string(),
  id: z.string().optional(),
  name: z.string().optional(),
  madeAt: timeOfAField.optional(),
  askedAt: timeOfAField.optional(),
  readAt: timeOfAField.optional(),
  replacedAt: timeOfAField.optional(),
});

const use = z.looseObject({
  key: z.string(),
  name: z.string(),
  from: z.string(),
  day: z.string(),
  first: timeOfAField,
  last: timeOfAField,
});

const timesOfAKeySeen = ["madeAt", "askedAt", "readAt", "replacedAt"] as const;

export type KeySeen = z.infer<typeof keySeen>;

export type Use = z.infer<typeof use>;

export interface UsesOfAnEntry {
  present: KeySeen | null;
  before: KeySeen[];
  lines: Use[];
}

export interface ToldByAReading {
  service: string;
  digest: string;
  standOf: StandsOfTheKeys;
  asked: string[];
  at: Date;
}

export interface Question {
  service: string;
  digest: string;
  at: Date;
}

interface KeyWithItsUse {
  key: KeySeen;
  lastUse?: UseAtAService;
}

export const keysSeenIn = (entry: Entry) =>
  z.array(keySeen).safeParse(entry.keysSeen).data ?? [];

export const usesIn = (entry: Entry) =>
  z.array(use).safeParse(entry.uses).data ?? [];

export const timesOfTheQuestionsIn = (entry: Entry) =>
  keysSeenIn(entry).flatMap(({ askedAt }) =>
    askedAt === undefined ? [] : [askedAt],
  );

export async function digestOfAValue(value: string) {
  return base64UrlOf(
    new Uint8Array(
      await globalThis.crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(value),
      ),
    ),
  );
}

export const newestLineOf = (lines: Use[], key: string) =>
  lines
    .filter((line) => line.key === key)
    .toSorted((one, other) => Date.parse(other.last) - Date.parse(one.last))
    .at(0) ?? null;

export async function usesOf(entry: Entry) {
  const digest = await digestOfAValue(entry.password);
  const keys = keysSeenIn(entry);
  return {
    present: keys.find((key) => key.digest === digest) ?? null,
    before: keys.filter(
      (key) => key.digest !== digest && key.replacedAt !== undefined,
    ),
    lines: usesIn(entry),
  } satisfies UsesOfAnEntry;
}

function withTheRecord(entry: Entry, keys: KeySeen[], lines: Use[]) {
  const isAsBefore =
    JSON.stringify(keys) === JSON.stringify(keysSeenIn(entry)) &&
    JSON.stringify(lines) === JSON.stringify(usesIn(entry));
  if (isAsBefore) return entry;
  const { keysSeen: _, uses: __, ...rest } = entry;
  return {
    ...rest,
    ...(keys.length > 0 && { keysSeen: keys }),
    ...(lines.length > 0 && { uses: lines }),
  } satisfies Entry;
}

export function isToBeAskedAbout(
  entry: Entry,
  { service, digest, at }: Question,
) {
  const known = keysSeenIn(entry).find(
    (key) => key.service === service && key.digest === digest,
  );
  if (known === undefined) return true;
  return (
    known.id === undefined &&
    (known.askedAt === undefined ||
      at.getTime() - Date.parse(known.askedAt) >= timeUntilTheNextQuestion)
  );
}

export function withAQuestion(entry: Entry, { service, digest, at }: Question) {
  const keys = keysSeenIn(entry);
  const askedAt = at.toISOString();
  const isKnown = keys.some((key) => key.digest === digest);
  return withTheRecord(
    entry,
    isKnown
      ? keys.map((key) => (key.digest === digest ? { ...key, askedAt } : key))
      : [...keys, { service, digest, askedAt } satisfies KeySeen],
    usesIn(entry),
  );
}

export const withTheIdentifier = (entry: Entry, digest: string, id: string) =>
  withTheRecord(
    entry,
    keysSeenIn(entry).map((key) =>
      key.digest === digest ? { ...key, id } : key,
    ),
    usesIn(entry),
  );

function withoutTheReplacement(key: KeySeen) {
  const { replacedAt: _, ...rest } = key;
  return rest satisfies KeySeen;
}

function afterTheValueOf(entry: Entry, key: KeySeen, told: ToldByAReading) {
  if (key.service !== told.service) return [key];
  if (key.digest === told.digest) return [withoutTheReplacement(key)];
  if (key.id === undefined) return [];
  if (key.replacedAt !== undefined) return [key];
  const since = timeOfAField.safeParse(entry.passwordChangedAt).data;
  return [
    {
      ...key,
      replacedAt: since ?? told.at.toISOString(),
    } satisfies KeySeen,
  ];
}

function withTheTimeOfTheReading(key: KeySeen, at: Date) {
  const isWrittenLately =
    key.readAt !== undefined &&
    at.getTime() - Date.parse(key.readAt) < timeUntilAReadingIsWrittenAgain;
  return isWrittenLately
    ? key
    : ({ ...key, readAt: at.toISOString() } satisfies KeySeen);
}

function toldOf(key: KeySeen, { name, madeAt }: KeyAtAService) {
  return {
    ...key,
    name,
    ...(madeAt !== undefined && { madeAt }),
  } satisfies KeySeen;
}

function afterTheLists(key: KeySeen, told: ToldByAReading) {
  if (key.service !== told.service || key.id === undefined)
    return [{ key } satisfies KeyWithItsUse];
  const stand = told.standOf(key.id);
  if (stand.kind === "gone")
    return key.digest === told.digest ? [{ key } satisfies KeyWithItsUse] : [];
  if (stand.kind === "unknown") return [{ key } satisfies KeyWithItsUse];
  const named = toldOf(key, stand.key);
  const { lastUse } = stand.key;
  return lastUse === undefined
    ? [{ key: named } satisfies KeyWithItsUse]
    : [
        {
          key: withTheTimeOfTheReading(named, told.at),
          lastUse,
        } satisfies KeyWithItsUse,
      ];
}

const dayOf = (time: Date) =>
  [
    String(time.getFullYear()),
    String(time.getMonth() + 1).padStart(2, "0"),
    String(time.getDate()).padStart(2, "0"),
  ].join("-");

function withTheUse(
  lines: Use[],
  { key, lastUse }: KeyWithItsUse,
  asked: string[],
) {
  const { id, name = "" } = key;
  if (id === undefined || lastUse === undefined) return lines;
  const at = Date.parse(lastUse.at);
  const isTheQuestionOfTheVault = asked.some(
    (time) => Math.abs(at - Date.parse(time)) <= timeAroundAQuestion,
  );
  const isKnown = lines.some(
    (line) => line.key === id && Date.parse(line.last) >= at,
  );
  if (isTheQuestionOfTheVault || isKnown) return lines;
  const time = new Date(at);
  const last = time.toISOString();
  const { from } = lastUse;
  const same = lines.find(
    (line) => line.key === id && line.from === from && line.day === dayOf(time),
  );
  return same === undefined
    ? [
        ...lines,
        {
          key: id,
          name,
          from,
          day: dayOf(time),
          first: last,
          last,
        } satisfies Use,
      ]
    : lines.map((line) =>
        line === same ? ({ ...line, name, last } satisfies Use) : line,
      );
}

function withinTheLimits(lines: Use[], keys: KeySeen[], now: Date) {
  const newestOfAKey = new Set(
    keys.map(({ id }) => (id === undefined ? null : newestLineOf(lines, id))),
  );
  const kept = lines.filter(
    (line) =>
      newestOfAKey.has(line) ||
      now.getTime() - Date.parse(line.last) < timeALineIsKept,
  );
  const oldestFirst = kept
    .filter((line) => !newestOfAKey.has(line))
    .toSorted((one, other) => Date.parse(one.last) - Date.parse(other.last));
  const tooMany = new Set(
    oldestFirst.slice(0, Math.max(0, kept.length - mostLines)),
  );
  return kept.filter((line) => !tooMany.has(line));
}

export function afterAReading(entry: Entry, told: ToldByAReading) {
  const read = keysSeenIn(entry)
    .flatMap((key) => afterTheValueOf(entry, key, told))
    .flatMap((key) => afterTheLists(key, told));
  const keys = read.map(({ key }) => key);
  const before = usesIn(entry);
  const lines = read.reduce(
    (written, each) => withTheUse(written, each, told.asked),
    before,
  );
  return withTheRecord(
    entry,
    keys,
    lines === before ? before : withinTheLimits(lines, keys, told.at),
  );
}

const laterOf = (...times: (string | undefined)[]) =>
  times
    .filter((time) => time !== undefined)
    .toSorted((one, other) => Date.parse(other) - Date.parse(one))
    .at(0);

function joinedKeySeen(ofTheAccount: KeySeen, ofTheDevice: KeySeen) {
  const joined = { ...ofTheAccount, ...ofTheDevice } satisfies KeySeen;
  return timesOfAKeySeen.reduce<KeySeen>((key, name) => {
    const later = laterOf(ofTheAccount[name], ofTheDevice[name]);
    return later === undefined
      ? key
      : ({ ...key, [name]: later } satisfies KeySeen);
  }, joined);
}

export function joinedKeysSeenOf(
  { account, device }: EntryOnTwoSides,
  digestOfThePresent: string,
) {
  const ofTheDevice = keysSeenIn(device);
  const ofTheAccount = keysSeenIn(account);
  const ofBoth = ofTheAccount.map((key) => {
    const same = ofTheDevice.find(({ digest }) => digest === key.digest);
    return same === undefined ? key : joinedKeySeen(key, same);
  });
  return [
    ...ofBoth,
    ...ofTheDevice.filter(
      (key) => !ofTheAccount.some(({ digest }) => digest === key.digest),
    ),
  ].map((key) =>
    key.digest === digestOfThePresent ? withoutTheReplacement(key) : key,
  );
}

const isTheSameLine = (one: Use, other: Use) =>
  one.key === other.key && one.from === other.from && one.day === other.day;

function joinedLine(ofTheAccount: Use, ofTheDevice: Use) {
  const isEarlier =
    Date.parse(ofTheAccount.first) <= Date.parse(ofTheDevice.first);
  const isLater = Date.parse(ofTheAccount.last) >= Date.parse(ofTheDevice.last);
  return {
    ...(isLater ? ofTheAccount : ofTheDevice),
    first: isEarlier ? ofTheAccount.first : ofTheDevice.first,
  } satisfies Use;
}

export function joinedUsesOf({ account, device }: EntryOnTwoSides) {
  const ofTheDevice = usesIn(device);
  const ofTheAccount = usesIn(account);
  return [
    ...ofTheAccount.map((line) => {
      const same = ofTheDevice.find((each) => isTheSameLine(each, line));
      return same === undefined ? line : joinedLine(line, same);
    }),
    ...ofTheDevice.filter(
      (line) => !ofTheAccount.some((each) => isTheSameLine(each, line)),
    ),
  ];
}
