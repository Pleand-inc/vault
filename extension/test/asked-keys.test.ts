import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";

import { typesOfAKey } from "chrome-vault/src/asked-keys";
import { keysNamedIn } from "chrome-vault/src/keys-for-an-approval";
import { z } from "chrome-vault/src/schemas";
import { startingSettings } from "chrome-vault/src/settings-of-the-keys";
import { keyAsked } from "chrome-vault/test/asking-mac";
import { extensionFolder } from "chrome-vault/test/copied-extension";

const casesOfTheFile = z
  .array(
    z.strictObject({
      name: z.string(),
      entry: z.strictObject({
        environment: z.string().optional(),
        level: z.string().optional(),
        type: z.unknown().optional(),
        confirmation: z.unknown().optional(),
      }),
      decides: z.enum(["asked", "not-asked", "no-key"]),
    }),
  )
  .min(1)
  .parse(
    JSON.parse(
      readFileSync(
        path.join(extensionFolder, "../test-vectors/asked-keys.json"),
        "utf8",
      ),
    ),
  );

type FieldsOfACase = (typeof casesOfTheFile)[number]["entry"];

const keyWith = (fields: object) => ({
  id: "k1",
  title: "panel",
  url: "https://api.example.com/v1",
  password: "value of panel",
  kind: "key" as const,
  scheme: "bearer" as const,
  ...fields,
});

function decidedFor(fields: FieldsOfACase) {
  const [found] = keysNamedIn(
    [keyWith(fields)],
    () => startingSettings,
  )(keyAsked("panel", fields.environment ?? null));
  if (found === undefined) return "no-key";
  return found.isAskedEachTime ? "asked" : "not-asked";
}

for (const { name, entry, decides } of casesOfTheFile)
  test(`the extension decides ${decides} for the shared case of ${name}`, () => {
    assert.equal(decidedFor(entry), decides);
  });

const isNoWordOf = (words: string[], value: unknown) =>
  typeof value === "string" && !words.includes(value);

const isNoText = (value: unknown) =>
  value !== undefined && typeof value !== "string";

const holdsOnly = (entry: FieldsOfACase, ...names: string[]) =>
  Object.keys(entry).toSorted().join() === names.toSorted().join();

const covered = {
  ...Object.fromEntries(
    typesOfAKey.map((type) => [
      `the type ${type} without an environment`,
      (entry) => holdsOnly(entry, "type") && entry.type === type,
    ]),
  ),
  "an important type of production": (entry) =>
    entry.environment === "production" && entry.type === "customer-data",
  "an important type of another environment": (entry) =>
    entry.environment === "staging" && entry.type === "customer-data",
  "`usual` against a level": (entry) =>
    entry.confirmation === "usual" && entry.level === "asked",
  "`usual` against a type": (entry) =>
    entry.confirmation === "usual" && entry.type === "service-management",
  "`important` against a level": (entry) =>
    entry.confirmation === "important" && entry.level === undefined,
  "`important` against a type": (entry) =>
    entry.confirmation === "important" && entry.type === "team-internal",
  "the level `asked` beside a type that is not important": (entry) =>
    entry.level === "asked" && entry.type === "usage-fees",
  "none of the four": (entry) => holdsOnly(entry),
  "a type that is no word of the six": ({ type }) =>
    isNoWordOf(typesOfAKey, type),
  "a choice that is no word of the two": ({ confirmation }) =>
    isNoWordOf(["important", "usual"], confirmation),
  "a type that is no text": ({ type }) => isNoText(type),
  "a choice that is no text": ({ confirmation }) => isNoText(confirmation),
  "the level `maker`": ({ level }) => level === "maker",
  "a level that is no word of its own": ({ level }) =>
    isNoWordOf(["asked", "maker"], level),
  "an environment that is not of its form": ({ environment }) =>
    environment === "Production",
} satisfies Record<string, (entry: FieldsOfACase) => boolean>;

for (const [what, isOne] of Object.entries(covered))
  test(`the shared cases cover ${what}`, () => {
    assert.ok(casesOfTheFile.some(({ entry }) => isOne(entry)));
  });
