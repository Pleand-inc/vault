import { spawn } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { setTimeout } from "node:timers/promises";

import {
  failWhenItHasAnotherVersion,
  sayingOf,
} from "steps-of-a-release/built-vault";
import { runTheStep, variable } from "steps-of-a-release/commands";
import {
  filesByPlatform,
  nameOfTheManifest,
} from "steps-of-a-release/files-of-a-release";
import {
  folderOfTheInstalledVault,
  installWithoutQuestions,
} from "steps-of-a-release/installer-for-windows";

const originOfTheExtension =
  "chrome-extension://edabhbnanfaficofdkiibfopdoodgjhc/";
const pause = 200;
const longestStartOfAHost = 1_000;
const longestInstallation = 180_000;
const longestEndOfAHost = 10_000;

const folder = path.resolve("files");

async function isTrueWithin(
  milliseconds: typeof longestInstallation | typeof longestEndOfAHost,
  condition: () => boolean,
) {
  const end = performance.now() + milliseconds;
  while (!condition()) {
    if (performance.now() > end) return false;
    await setTimeout(pause);
  }
  return true;
}

async function hostOf(program: string) {
  const host = spawn(program, [originOfTheExtension], {
    stdio: ["pipe", "pipe", "inherit"],
    windowsHide: true,
  });
  await setTimeout(longestStartOfAHost);
  const hasEnded = () => host.exitCode !== null || host.signalCode !== null;
  if (hasEnded()) throw new Error("the host ended before the update");
  return { host, hasEnded };
}

function recordOfTheInstaller(updates: string) {
  const [update = ""] = readdirSync(updates);
  const record = path.join(updates, update, "setup.log");
  return existsSync(record) ? readFileSync(record, "utf8") : "";
}

async function applyTheUpdate(app: string, installer: string) {
  const program = [path.join(app, "vault.exe")];
  const manifest = path.join(folder, nameOfTheManifest);
  console.log(sayingOf(program, ["update", "--apply", installer, manifest]));
  const updates = path.join(app, "update");
  const hasEnded = await isTrueWithin(longestInstallation, () =>
    recordOfTheInstaller(updates).includes("Log closed"),
  );
  const record = recordOfTheInstaller(updates);
  console.log(record);
  if (!hasEnded)
    throw new Error("the installer of the update did not end in 3 minutes");
  if (!record.includes("Installation process succeeded"))
    throw new Error("the installer of the update ended with a failure");
}

await runTheStep(async () => {
  const name = filesByPlatform(variable("VERSION"))["windows-amd64"];
  const installer = path.join(folder, name);
  installWithoutQuestions(installer);
  const app = folderOfTheInstalledVault();
  const program = path.join(app, "vault.exe");
  const { host, hasEnded } = await hostOf(program);
  try {
    await applyTheUpdate(app, installer);
    if (!(await isTrueWithin(longestEndOfAHost, hasEnded)))
      throw new Error("the installer did not end the host that held vault.exe");
    failWhenItHasAnotherVersion([program], "the updated vault");
  } finally {
    host.kill();
  }
});
