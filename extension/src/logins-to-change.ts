import {
  changeIn,
  daysBetween,
  failureIn,
  failuresThatStopTheChanges,
  lastChangeIn,
  timeUntilTheNextTry,
} from "chrome-vault/src/fields-of-a-change";
import type { Change } from "chrome-vault/src/fields-of-a-change";
import { entriesInUse } from "chrome-vault/src/moves";
import {
  isOfAShopOfACustomer,
  nameOfTheRecipeServing,
  sharesItsSignIn,
} from "chrome-vault/src/recipes";
import type { Recipe, RecipesOfABuild } from "chrome-vault/src/recipes";
import { isKey } from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";
import { plain } from "code-checks/values/kind";

export interface LoginToChange {
  login: Entry;
  recipe: Recipe;
}

export const loginsIn = (entries: Entry[]) =>
  entriesInUse(entries).filter((entry) => !isKey(entry));

export const nameOfTheRecipeFor = (entry: Entry, built: RecipesOfABuild) =>
  built === null ||
  entry.password === "" ||
  isKey(entry) ||
  isOfAShopOfACustomer(entry, built.shopsOfCustomers)
    ? null
    : nameOfTheRecipeServing(built.recipes, entry);

export function servedChangeOf(login: Entry, built: RecipesOfABuild) {
  const change = changeIn(login);
  if (change === null || nameOfTheRecipeFor(login, built) !== change.recipe)
    return null;
  const recipe = built?.recipes[change.recipe];
  return recipe === undefined ? null : { change, recipe };
}

function isDue(login: Entry, { days }: Change, now: Date) {
  const last = lastChangeIn(login);
  return (
    login.passwordToChangeSince !== undefined ||
    last === null ||
    daysBetween(last, now) >= days
  );
}

function waitsAfterAFailure(login: Entry, now: Date) {
  const failure = failureIn(login);
  return (
    failure !== null &&
    (plain(failure.count) >= failuresThatStopTheChanges ||
      now.getTime() - Date.parse(failure.at) < timeUntilTheNextTry)
  );
}

export function loginsToChange(
  entries: Entry[],
  built: RecipesOfABuild,
  now: Date,
) {
  const logins = loginsIn(entries);
  return logins.flatMap((login) => {
    const served = servedChangeOf(login, built);
    return served !== null &&
      login.passwordBeingSet === undefined &&
      isDue(login, served.change, now) &&
      !waitsAfterAFailure(login, now) &&
      !sharesItsSignIn(login, logins, served.recipe)
      ? [{ login, recipe: served.recipe } satisfies LoginToChange]
      : [];
  });
}
