import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { topLevelKeysOf } from "chrome-vault/test/checks/reading";

const extensionFolder = path.resolve(
  fileURLToPath(import.meta.url),
  "../../..",
);
const formatProgram = path.join(
  extensionFolder,
  "node_modules/oxfmt/bin/oxfmt",
);

const textOf = (fileName: string) =>
  readFileSync(path.join(extensionFolder, fileName), "utf8");

const settingOf = (fileName: string, setting: string) =>
  new RegExp(`"${setting}": [^,\\n]+`, "u").exec(textOf(fileName))?.[0];

const formatCheck = () =>
  spawnSync(process.execPath, [formatProgram, "--check"], {
    cwd: extensionFolder,
    encoding: "utf8",
  });

const formatCheckWith = (sample: string, text: string) => {
  const file = path.join(extensionFolder, sample);
  writeFileSync(file, text);
  try {
    return formatCheck();
  } finally {
    rmSync(file);
  }
};

test("the settings of the format are those of code-checks, with the built folder ignored", () => {
  for (const setting of ["printWidth", "sortImports"]) {
    assert.notEqual(settingOf(".oxfmtrc.json", setting), undefined);
    assert.equal(
      settingOf(".oxfmtrc.json", setting),
      settingOf("../code-checks/oxfmtrc.json", setting),
    );
  }
  assert.deepEqual(topLevelKeysOf(textOf(".oxfmtrc.json")), [
    "$schema",
    "ignorePatterns",
    "printWidth",
    "sortImports",
  ]);
  assert.match(
    textOf(".oxfmtrc.json"),
    /"ignorePatterns": \["\*\*\/\*\.md", "dist"\]/u,
  );
});

test("the script of the format check is oxfmt with --check and nothing else", () => {
  assert.match(textOf("package.json"), /"format:check": "oxfmt --check",/u);
});

test("the format check names a file out of format in the code, in the tests and among the settings", () => {
  const samples = [
    ["src/sample-out-of-format.ts", "export const trial   =   1\n"],
    ["test/sample-out-of-format.ts", "export const trial   =   1\n"],
    ["sample-out-of-format.json", '{"trial":    1}\n'],
  ] as const;
  for (const [sample, text] of samples) {
    const check = formatCheckWith(sample, text);

    assert.notEqual(check.status, 0, sample);
    assert.ok(`${check.stdout}${check.stderr}`.includes(sample), sample);
  }
});

test("the format check passes the files of the branch", () => {
  const check = formatCheck();

  assert.equal(check.status, 0, `${check.stdout}${check.stderr}`);
});
