import {
  standOfThePassword,
  withoutWhatAChangeLeft,
} from "chrome-vault/src/fields-of-a-change";
import type { LoginOfAPage } from "chrome-vault/src/logins-of-a-page";
import { z } from "chrome-vault/src/schemas";
import { siteLabel } from "chrome-vault/src/site";
import type { Entry } from "chrome-vault/src/vault";

export const whatIsAsked = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("keep"), whose: z.string() }),
  z.object({
    kind: z.literal("change"),
    whose: z.string(),
    vault: z.string().nullable(),
    id: z.string(),
  }),
]);

export type WhatIsAsked = z.infer<typeof whatIsAsked>;

interface PasswordThatIsMeant {
  password: string;
  present: string | null;
}

export interface TypedLogin extends PasswordThatIsMeant {
  page: string;
  username: string;
}

const meant = (password: string, present: string | undefined) =>
  ({
    password,
    present: present === undefined || present === password ? null : present,
  }) satisfies PasswordThatIsMeant;

export function passwordMeantBy(fields: VaultPasswordInAField[]) {
  const [first, second, ...more] = fields.map(({ value }) => value);
  const [marked, ...furtherMarked] = fields.filter(({ isNew }) => isNew);
  if (first === undefined) return null;
  if (marked !== undefined)
    return furtherMarked.every(({ value }) => value === marked.value)
      ? meant(marked.value, fields.find(({ isNew }) => !isNew)?.value)
      : null;
  if (second === undefined) return meant(first, undefined);
  const isRepeated = more.length === 1 && more[0] === second;
  return more.length === 0 || isRepeated ? meant(second, first) : null;
}

export const isOneUserName = (one: string | undefined, other: string) =>
  one?.trim().toLowerCase() === other.trim().toLowerCase();

const isNamedAs = ({ username }: TypedLogin, { entry }: LoginOfAPage) =>
  username !== "" && isOneUserName(entry.username, username);

export const isHeld = (typed: TypedLogin, logins: LoginOfAPage[]) =>
  logins.some(
    (login) =>
      login.entry.password === typed.password &&
      (typed.username === "" || isNamedAs(typed, login)),
  );

function loginsThatAreMeant(typed: TypedLogin, logins: LoginOfAPage[]) {
  const named = logins.filter((login) => isNamedAs(typed, login));
  if (named.length > 0) return named;
  const holders = logins.filter(
    ({ entry }) => entry.password === typed.present,
  );
  return holders.length === 1 ? holders : [];
}

const wordsOf = (...words: (string | undefined)[]) =>
  words.filter(Boolean).join(" · ");

export function whatToAsk(
  typed: TypedLogin,
  logins: LoginOfAPage[],
  now: Date,
) {
  const { username, page } = typed;
  const [login, ...more] = loginsThatAreMeant(typed, logins);
  if (login === undefined)
    return username !== "" || logins.length === 0
      ? ({
          kind: "keep",
          whose: wordsOf(username, siteLabel(page)),
        } satisfies WhatIsAsked)
      : null;
  const { vault, entry } = login;
  const isAsked =
    more.length === 0 &&
    entry.password !== typed.password &&
    standOfThePassword(entry, now) === "settled";
  return isAsked
    ? ({
        kind: "change",
        whose: wordsOf(entry.title || siteLabel(entry.url), entry.username),
        vault,
        id: entry.id,
      } satisfies WhatIsAsked)
    : null;
}

export function isOneQuestion(one: WhatIsAsked | null, other: WhatIsAsked) {
  if (one?.kind === "change" && other.kind === "change")
    return one.vault === other.vault && one.id === other.id;
  return one?.kind === other.kind;
}

export function keptLogin({ page, username, password }: TypedLogin, now: Date) {
  const at = now.toISOString();
  return {
    id: crypto.randomUUID(),
    title: siteLabel(page),
    url: page,
    username,
    notes: "",
    password,
    createdAt: at,
    updatedAt: at,
  } satisfies Entry;
}

export function withTheTypedPassword(
  entry: Entry,
  { password }: TypedLogin,
  now: Date,
) {
  const at = now.toISOString();
  return {
    ...withoutWhatAChangeLeft(entry, at),
    password,
    updatedAt: at,
  } satisfies Entry;
}
