import { lengthOfAPassword } from "chrome-vault/src/kinds-of-numbers";
import { z } from "chrome-vault/src/schemas";
import { isKey } from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";
import type { WordsOfTheShops } from "chrome-vault/src/words-of-the-shops";

export const fileOfTheRecipes = "recipes.json";

const localHosts = ["localhost", "127.0.0.1"];

const selector = z.string().min(1);

const thingOfAPage = z.union([
  z.strictObject({ selector }),
  z.strictObject({ text: z.string().min(1) }),
]);

const stepOfARecipe = z.union([
  z.strictObject({ open: z.url() }),
  z.strictObject({
    fill: z.enum(["userName", "presentPassword", "newPassword"]),
    selector,
  }),
  z.strictObject({
    press: selector,
    sendsNewPassword: z.literal(true).optional(),
  }),
  z.strictObject({ waitFor: thingOfAPage }),
  z.strictObject({ expect: thingOfAPage }),
]);

const nameAndPort = /^[a-z\d-]+(?:\.[a-z\d-]+)*(?::\d+)?$/u;

const isAHost = (text: string) =>
  nameAndPort.test(text) &&
  URL.canParse(`https://${text}/`) &&
  new URL(`https://${text}/`).host === text;

export const recipe = z.strictObject({
  hosts: z.array(z.string().refine(isAHost)).min(1),
  password: z.strictObject({
    length: z.unknown().refine(lengthOfAPassword.is),
    sets: z.array(z.enum(["lower", "upper", "digits"])).min(1),
    symbols: z
      .string()
      .regex(/^[!-/:-@[-`{-~]+$/u)
      .optional(),
  }),
  steps: z.array(stepOfARecipe).min(1),
});

const recipesByTheirIdentifier = z.record(z.string(), recipe);

export type ThingOfAPage = z.infer<typeof thingOfAPage>;

export type StepOfARecipe = z.infer<typeof stepOfARecipe>;

export type Recipe = z.infer<typeof recipe>;

export type Recipes = z.infer<typeof recipesByTheirIdentifier>;

export interface RecipesOfADevice {
  wordsOfTheShops: WordsOfTheShops;
  recipes: Recipes;
}

export type SiteOfALogin = Pick<Entry, "url" | "username">;

type TextsOfALogin = Pick<Entry, "title" | "url" | "username" | "notes">;

export async function recipesOfTheBuild() {
  const file = await fetch(chrome.runtime.getURL(fileOfTheRecipes), {
    cache: "no-store",
  });
  return recipesByTheirIdentifier.parse(await file.json());
}

function namesAShopOfACustomer(text: string, words: WordsOfTheShops) {
  const lower = text.toLowerCase();
  return words.some((word) => lower.includes(word.toLowerCase()));
}

export const isOfAShopOfACustomer = (
  { title, url, username, notes }: TextsOfALogin,
  words: WordsOfTheShops,
) =>
  [title, url, username, notes].some((text) =>
    namesAShopOfACustomer(text ?? "", words),
  );

export const addressesOpenedBy = ({ steps }: Pick<Recipe, "steps">) =>
  steps.flatMap((step) => ("open" in step ? [step.open] : []));

const isARecipeOfAShop = (each: Recipe, words: WordsOfTheShops) =>
  [...each.hosts, ...addressesOpenedBy(each)].some((address) =>
    namesAShopOfACustomer(address, words),
  );

export const recipesOfADevice = (
  words: WordsOfTheShops | null,
  built: Recipes,
) =>
  words === null
    ? null
    : ({
        wordsOfTheShops: words,
        recipes: Object.fromEntries(
          Object.entries(built).filter(
            ([, each]) => !isARecipeOfAShop(each, words),
          ),
        ),
      } satisfies RecipesOfADevice);

export const isASafeAddress = ({ protocol, hostname }: URL) =>
  protocol === "https:" ||
  (protocol === "http:" && localHosts.includes(hostname));

export const isAtAHostOf = (
  { hosts }: Pick<Recipe, "hosts">,
  address: string,
) =>
  URL.canParse(address) &&
  hosts.includes(new URL(address).host) &&
  isASafeAddress(new URL(address));

export function nameOfTheRecipeServing(
  recipes: Recipes,
  { url, username }: SiteOfALogin,
) {
  if (!username) return null;
  return (
    Object.entries(recipes).find(([, each]) =>
      isAtAHostOf(each, url ?? ""),
    )?.[0] ?? null
  );
}

const hostOf = ({ url }: SiteOfALogin) =>
  URL.canParse(url ?? "") ? new URL(url ?? "").host : null;

const nameToSignInWith = ({ username }: SiteOfALogin) =>
  (username ?? "").toLowerCase();

export function sharesItsSignIn(login: Entry, logins: Entry[], used: Recipe) {
  return logins.some((other) => {
    const host = hostOf(other);
    return (
      other.id !== login.id &&
      !isKey(other) &&
      nameToSignInWith(other) === nameToSignInWith(login) &&
      host !== null &&
      used.hosts.includes(host)
    );
  });
}
