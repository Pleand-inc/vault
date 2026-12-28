import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";

import { extensionFolder } from "chrome-vault/test/copied-extension";

const repositoryFolder = path.dirname(extensionFolder);

export const filesUnder = (folder: string) =>
  readdirSync(path.join(repositoryFolder, folder), {
    recursive: true,
    encoding: "utf8",
  })
    .map((name) => path.join(folder, name))
    .filter((file) => statSync(path.join(repositoryFolder, file)).isFile());

export const textOfTheFile = (file: string) =>
  readFileSync(path.join(repositoryFolder, file), "utf8");

export const filesOfRustUnder = (folder: string) =>
  filesUnder(folder).filter((file) => file.endsWith(".rs"));

export const filesOfRustWith = (pattern: RegExp, folders: string[]) =>
  folders
    .flatMap(filesOfRustUnder)
    .filter((file) => pattern.test(textOfTheFile(file)));

export const testsOfTheCodes = "crates/vault/tests/codes";

export const helperOfMacos = "crates/vault/presence/main.swift";

export const filesWithTextsOfThePrograms = [
  ...[
    "crates/vault/src",
    "crates/vault-file/src",
    "crates/vault-update/src",
    "crates/vault-key/src",
    "scripts",
    "extension/src",
    "extension/account",
    "extension/content",
    "extension/options",
    "extension/popup",
  ].flatMap(filesUnder),
  helperOfMacos,
];
