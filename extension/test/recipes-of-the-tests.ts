import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { recipesUnder } from "chrome-vault/scripts/checked-recipes";
import type {
  Recipe,
  Recipes,
  RecipesOfABuild,
} from "chrome-vault/src/recipes";

export const shopsOfTheTests = ["samplemall1", "SampleStore2", "smplst"];

export const recipesOfTheTests = {
  shopsOfCustomers: shopsOfTheTests,
  recipes: recipesUnder(
    path.resolve(fileURLToPath(import.meta.url), "../../recipes"),
    shopsOfTheTests,
  ),
} satisfies RecipesOfABuild;

export const recipesOfTheTestsWith = (more: Recipes) =>
  ({
    ...recipesOfTheTests,
    recipes: { ...recipesOfTheTests.recipes, ...more },
  }) satisfies RecipesOfABuild;

export function recipeOfTheTestSite() {
  const recipe = recipesOfTheTests.recipes["test-site"];
  assert.ok(recipe);
  return recipe satisfies Recipe;
}

export function fileOfTheWordsIn(folder: string) {
  const file = path.join(folder, "words.txt");
  writeFileSync(file, `${shopsOfTheTests.join("\n")}\n`);
  return file;
}
