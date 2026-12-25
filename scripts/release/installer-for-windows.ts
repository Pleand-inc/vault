import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";

import { newFolder } from "steps-of-a-release/built-vault";
import { variable } from "steps-of-a-release/commands";

export const folderOfTheInstalledVault = () =>
  path.join(variable("ProgramFiles"), "vault");

export function installWithoutQuestions(installer: string) {
  const log = path.join(newFolder("setup"), "setup.log");
  const { status, error } = spawnSync(
    path.resolve(installer),
    ["/VERYSILENT", "/SUPPRESSMSGBOXES", "/NORESTART", `/LOG=${log}`],
    { stdio: "inherit" },
  );
  if (error) throw error;
  if (status === 0) return;
  console.log(readFileSync(log, "utf8"));
  throw new Error(`${path.basename(installer)} ended with ${status}`);
}
