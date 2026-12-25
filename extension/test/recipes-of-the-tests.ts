import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { recipesUnder } from "chrome-vault/scripts/checked-recipes";
import type {
  Recipe,
  Recipes,
  RecipesOfADevice,
} from "chrome-vault/src/recipes";

export const shopsOfTheTests = ["samplemall1", "SampleStore2", "smplst"];

export const builtRecipesOfTheTests = recipesUnder(
  path.resolve(fileURLToPath(import.meta.url), "../../recipes"),
) satisfies Recipes;

export const recipesOfTheTestsWith = (more: Recipes) =>
  ({
    wordsOfTheShops: shopsOfTheTests,
    recipes: { ...builtRecipesOfTheTests, ...more },
  }) satisfies RecipesOfADevice;

export const recipesOfTheTests = recipesOfTheTestsWith({});

export function recipeOfTheTestSite() {
  const recipe = builtRecipesOfTheTests["test-site"];
  assert.ok(recipe);
  return recipe satisfies Recipe;
}
