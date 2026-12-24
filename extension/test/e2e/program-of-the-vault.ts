import { execFileSync } from "node:child_process";
import path from "node:path";

import { extensionFolder } from "chrome-vault/test/copied-extension";

const targetIn = (folder: string) => path.join(folder, "target");

export const programIn = (folder: string) =>
  path.join(targetIn(folder), "debug", "vault");

export function buildTheProgramIn(folder: string) {
  execFileSync(
    "cargo",
    ["build", "--locked", "-p", "vault", "--target-dir", targetIn(folder)],
    { cwd: path.resolve(extensionFolder, ".."), stdio: "inherit" },
  );
}
