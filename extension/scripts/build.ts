import { cpSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { checkTheListAt } from "chrome-vault/scripts/checked-public-suffixes";
import { recipesUnder } from "chrome-vault/scripts/checked-recipes";
import {
  endAtAnImportThatIsNotThere,
  joinedScriptOf,
} from "chrome-vault/scripts/joined-script";
import { serverIn } from "chrome-vault/scripts/server-of-the-build";
import {
  variableOfTheWords,
  wordsOfTheShopsIn,
} from "chrome-vault/scripts/words-of-the-shops";
import { fileOfThePublicSuffixes } from "chrome-vault/src/public-suffixes";
import { fileOfTheRecipes } from "chrome-vault/src/recipes";
import type { RecipesOfABuild } from "chrome-vault/src/recipes";
import { fileOfTheServer } from "chrome-vault/src/server-settings";
import { build } from "rolldown";

const extensionFolder = path.resolve(fileURLToPath(import.meta.url), "../..");
const builtFolder = path.join(extensionFolder, "dist");
const folderOfTheRecipes = path.join(extensionFolder, "recipes");
const folderOfContentScripts = "content";

const server = serverIn(process.env);

const foldersOfModules = [
  "src",
  "popup",
  "options",
  ...(server === null ? [] : (["account"] as const)),
] as const;
const filesCopiedAsTheyAre = [
  "manifest.json",
  fileOfThePublicSuffixes,
  "icons",
  "src/ui.css",
  "src/recovery-readme.md",
  "popup/popup.html",
  "popup/popup.css",
  "popup/passkey-question.html",
  "popup/passkey-question.css",
  "options/options.html",
  "options/options.css",
  ...(server === null ? [] : ["account/account.html", "account/account.css"]),
];

const isModule = (fileName: string) =>
  fileName.endsWith(".ts") && !fileName.endsWith(".d.ts");

const modulesOf = (
  folder: (typeof foldersOfModules)[number] | typeof folderOfContentScripts,
) =>
  readdirSync(path.join(extensionFolder, folder))
    .filter(isModule)
    .map((fileName) => `${folder}/${path.basename(fileName, ".ts")}` as const);

const sourceOf = (module: string) => path.join(extensionFolder, `${module}.ts`);

const sourceOfEachBuiltFile = Object.fromEntries(
  foldersOfModules
    .flatMap(modulesOf)
    .map((module) => [module, sourceOf(module)]),
);

function recipesOfTheBuild() {
  const file = process.env[variableOfTheWords];
  if (!file) {
    recipesUnder(folderOfTheRecipes, []);
    return null;
  }
  const shopsOfCustomers = wordsOfTheShopsIn(file);
  return {
    shopsOfCustomers,
    recipes: recipesUnder(folderOfTheRecipes, shopsOfCustomers),
  } satisfies RecipesOfABuild;
}

checkTheListAt(path.join(extensionFolder, fileOfThePublicSuffixes));

const filesWrittenByTheBuild = {
  [fileOfTheServer]: server,
  [fileOfTheRecipes]: recipesOfTheBuild(),
};

rmSync(builtFolder, { recursive: true, force: true });

const joinedScripts = await Promise.all(
  modulesOf(folderOfContentScripts).map(
    async (module) =>
      ({
        fileName: `${module}.js`,
        code: await joinedScriptOf(sourceOf(module)),
      }) as const,
  ),
);

const { output: writtenModules } = await build({
  ...endAtAnImportThatIsNotThere,
  cwd: extensionFolder,
  input: sourceOfEachBuiltFile,
  treeshake: false,
  write: false,
  output: {
    dir: builtFolder,
    format: "es",
    preserveModules: true,
    preserveModulesRoot: extensionFolder,
    entryFileNames: "[name].js",
    sourcemap: false,
  },
});

for (const { fileName, code } of [
  ...joinedScripts,
  ...writtenModules.filter((written) => written.type === "chunk"),
]) {
  const destination = path.join(builtFolder, fileName);
  mkdirSync(path.dirname(destination), { recursive: true });
  writeFileSync(destination, code);
}

for (const copied of filesCopiedAsTheyAre) {
  const destination = path.join(builtFolder, copied);
  mkdirSync(path.dirname(destination), { recursive: true });
  cpSync(path.join(extensionFolder, copied), destination, { recursive: true });
}

for (const [fileName, held] of Object.entries(filesWrittenByTheBuild))
  writeFileSync(
    path.join(builtFolder, fileName),
    `${JSON.stringify(held, null, 2)}\n`,
  );

console.log(`빌드: ${builtFolder}`);
