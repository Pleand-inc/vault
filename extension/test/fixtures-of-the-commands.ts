import { readFileSync } from "node:fs";
import path from "node:path";

import { extensionFolder } from "chrome-vault/test/copied-extension";

export const fixtureOfTheCommands = (name: string) =>
  readFileSync(
    path.join(extensionFolder, "../crates/vault-key/tests/fixtures", name),
    "utf8",
  );
