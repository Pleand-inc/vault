import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import { extensionFolder } from "chrome-vault/test/copied-extension";

const repositoryFolder = path.dirname(extensionFolder);
const submodule = "code-checks";

const temporary = mkdtempSync(path.join(os.tmpdir(), "vault-checkout-"));
after(() => rmSync(temporary, { recursive: true, force: true }));

const settingsOfThePerson = path.join(temporary, "settings-of-git");
const clone = path.join(temporary, "vault");

const isOfAnotherRun = (name: string) =>
  name.startsWith("npm_") || name === "NODE_TEST_CONTEXT";

const environment = {
  ...Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !isOfAnotherRun(name)),
  ),
  GIT_CONFIG_GLOBAL: settingsOfThePerson,
};

const run = (folder: string, [command = "", ...words]: string[]) =>
  execFileSync(command, words, {
    cwd: folder,
    encoding: "utf8",
    env: environment,
    stdio: ["ignore", "pipe", "pipe"],
  });

const settingsOfGit = () =>
  [
    settingsOfThePerson,
    path.join(clone, ".git", "config"),
    path.join(clone, ".git", "modules", submodule, "config"),
  ].map((file) => readFileSync(file, "utf8"));

function cloneWithItsSubmodule() {
  writeFileSync(settingsOfThePerson, "[user]\n\tname = Dana\n");
  run(temporary, ["git", "clone", "--quiet", repositoryFolder, clone]);
  run(clone, [
    "git",
    "config",
    `submodule.${submodule}.url`,
    path.join(repositoryFolder, submodule),
  ]);
  run(clone, [
    "git",
    "-c",
    "protocol.file.allow=always",
    "submodule",
    "--quiet",
    "update",
    "--init",
    submodule,
  ]);
}

test("npm ci alone makes a clone with its submodule ready for the test of the build, and changes no setting of git and no file of the submodule", () => {
  cloneWithItsSubmodule();
  const before = settingsOfGit();
  const extension = path.join(clone, "extension");

  run(extension, ["npm", "ci"]);
  run(extension, [process.execPath, "--test", "test/build.test.ts"]);

  assert.deepEqual(settingsOfGit(), before);
  assert.equal(
    run(path.join(clone, submodule), ["git", "status", "--short", "--ignored"]),
    "",
  );
});
