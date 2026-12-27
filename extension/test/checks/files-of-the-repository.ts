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
