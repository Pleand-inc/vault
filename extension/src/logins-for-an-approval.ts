import { inTheOrderOfTheList } from "chrome-vault/src/entry-screens";
import { entriesInUse } from "chrome-vault/src/moves";
import { entryFillability } from "chrome-vault/src/site";
import type { Entry } from "chrome-vault/src/vault";

export function loginsFittingIn(entries: Entry[]) {
  const withAPassword = entriesInUse(entries)
    .filter(({ password }) => Boolean(password))
    .toSorted(inTheOrderOfTheList);
  return (page: string) =>
    withAPassword.filter((entry) => entryFillability(entry, page) === "ok");
}

export type LoginsFitting = ReturnType<typeof loginsFittingIn>;

const givenLoginOf = ({ url, username, password }: Entry) => ({
  url,
  username: username || null,
  password,
});

export function answerAboutALogin(fitting: Entry[], picked: string | null) {
  const [first, ...further] = fitting;
  if (first === undefined) return { notGiven: "no-login" } as const;
  const login =
    further.length === 0 ? first : fitting.find(({ id }) => id === picked);
  if (login === undefined) throw new Error("no login of the card is picked");
  return { login: givenLoginOf(login) };
}

export type AnswerAboutALogin = ReturnType<typeof answerAboutALogin>;
