import { isAskedKey } from "chrome-vault/src/asked-keys";
import type { ImportanceOfTheTypes } from "chrome-vault/src/asked-keys";
import { entriesInUse } from "chrome-vault/src/moves";
import type { KeyAsked } from "chrome-vault/src/question-of-an-approval";
import { z } from "chrome-vault/src/schemas";
import { KEY_SCHEMES } from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";

const addressOfAKey = /^https:\/\/[A-Za-z0-9.:-]+(?:\/[^?#]*)?$/u;
const environmentOfAKey = /^[a-z0-9-]{1,32}$/u;

const textOrNone = z.string().default("");

const keyOfAVault = z.object({
  kind: z.literal("key"),
  title: textOrNone,
  url: z.string().regex(addressOfAKey),
  scheme: z.enum(KEY_SCHEMES),
  environment: z.string().regex(environmentOfAKey).optional(),
  level: z.literal("asked").optional(),
  username: textOrNone,
  password: textOrNone,
});

interface NamedKey extends KeyAsked {
  entry: Entry;
  key: z.infer<typeof keyOfAVault>;
  isAskedEachTime: boolean;
}

function namedKeysOf(entry: Entry, isOfAnImportantType: ImportanceOfTheTypes) {
  const { data: key } = keyOfAVault.safeParse(entry);
  if (key === undefined) return [];
  return [
    {
      name: key.title,
      environment: key.environment ?? null,
      entry,
      key,
      isAskedEachTime: isAskedKey(entry, isOfAnImportantType),
    } satisfies NamedKey,
  ];
}

export function keysNamedIn(
  entries: Entry[],
  isOfAnImportantType: ImportanceOfTheTypes,
) {
  const keys = entriesInUse(entries).flatMap((entry) =>
    namedKeysOf(entry, isOfAnImportantType),
  );
  return ({ name, environment }: KeyAsked) =>
    keys.filter((key) => key.name === name && key.environment === environment);
}

export type KeysNamed = ReturnType<typeof keysNamedIn>;

const givenKeyOf = (named: NamedKey) => ({
  name: named.name,
  environment: named.environment,
  level: named.isAskedEachTime ? "asked" : "open",
  kind: named.key.kind,
  url: named.key.url,
  scheme: named.key.scheme,
  username: named.key.username === "" ? null : named.key.username,
  password: named.key.password,
});

export function answerAboutKeys(asked: KeyAsked[], keysNamed: KeysNamed) {
  const found = asked.map((key) => ({ ...key, held: keysNamed(key) }));
  const notGiven = found
    .filter(({ held }) => held.length !== 1)
    .map(({ name, environment, held }) => ({
      name,
      environment,
      reason: held.length === 0 ? "no-key" : "two-keys",
    }));
  return notGiven.length > 0
    ? { notGiven }
    : { keys: found.flatMap(({ held }) => held.map(givenKeyOf)) };
}

export type AnswerAboutKeys = ReturnType<typeof answerAboutKeys>;
