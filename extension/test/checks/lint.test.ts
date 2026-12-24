import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { topLevelKeysOf } from "chrome-vault/test/checks/reading";

const extensionFolder = path.resolve(
  fileURLToPath(import.meta.url),
  "../../..",
);
const lintProgram = path.join(
  extensionFolder,
  "node_modules/oxlint/bin/oxlint",
);
const foldersOfCode = [
  "src",
  "test",
  "popup",
  "options",
  "account",
  "content",
  "scripts",
] as const;

const textOf = (fileName: string) =>
  readFileSync(path.join(extensionFolder, fileName), "utf8");

const lintIn = (folder: string, options: readonly string[]) =>
  spawnSync(process.execPath, [lintProgram, "--deny-warnings", ...options], {
    cwd: folder,
    encoding: "utf8",
  });

const lintWith = (
  sample: string,
  text: string,
  options: readonly string[] = [],
) => {
  const file = path.join(extensionFolder, sample);
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, text);
  try {
    return lintIn(extensionFolder, options);
  } finally {
    rmSync(file);
  }
};

const reportsUnder = (output: string, rule: string, sample: string) =>
  output.includes(rule) && output.includes(sample);

test("the settings of the lint extend those of code-checks and set no rule", () => {
  assert.deepEqual(topLevelKeysOf(textOf(".oxlintrc.json")), [
    "$schema",
    "extends",
    "ignorePatterns",
  ]);
  assert.match(
    textOf(".oxlintrc.json"),
    /"extends": \["\.\.\/code-checks\/oxlintrc\.json"\]/u,
  );
  assert.match(textOf(".oxlintrc.json"), /"ignorePatterns": \["dist"\]/u);
});

test("the script of the lint is oxlint with --deny-warnings and nothing else", () => {
  assert.match(textOf("package.json"), /"lint": "oxlint --deny-warnings",/u);
});

test("the lint reports a comment in each folder of code", () => {
  for (const folder of foldersOfCode) {
    const sample = `${folder}/sample-with-a-comment.ts`;
    const lint = lintWith(sample, "// trial\nexport const trial = 1;\n");

    assert.notEqual(lint.status, 0, sample);
    assert.ok(
      reportsUnder(lint.stdout, "code-checks(no-comments)", sample),
      lint.stdout,
    );
  }
});

test("the lint reports a promise that nothing does anything with", () => {
  const sample = "src/sample-with-a-promise.ts";
  const lint = lintWith(
    sample,
    "const wait = async () => {};\nwait();\nexport {};\n",
  );

  assert.notEqual(lint.status, 0);
  assert.ok(
    reportsUnder(lint.stdout, "no-floating-promises", sample),
    lint.stdout,
  );
});

for (const folder of [...foldersOfCode, "test/checks", "test/e2e"])
  test(`the lint reports a type and a schema of a bare number in ${folder}, and no number whose type is not written`, () => {
    const sample = `${folder}/sample-with-a-number.ts`;
    const lint = lintWith(
      sample,
      [
        'import { z } from "zod";',
        "export const longestWait = 1_000;",
        "export const isLong = (wait: number) => wait > longestWait;",
        "export const entry = z.object({ version: z.int().min(1) });",
        "",
      ].join("\n"),
      ["--format", "unix"],
    );
    const reported = lint.stdout
      .split("\n")
      .filter((line) => line.startsWith(`${sample}:`))
      .map((line) => line.replace(/:\d+: .* \[Error\/(.*)\]$/u, " $1"));

    assert.notEqual(lint.status, 0);
    assert.deepEqual(reported.toSorted(), [
      `${sample}:3 code-checks(no-bare-number)`,
      `${sample}:4 code-checks(no-schema-of-a-bare-number)`,
    ]);
  });

test("the lint ends with a status other than 0 on a warning alone", () => {
  const settings = path.join(extensionFolder, "settings-with-a-warning.json");
  const sample = path.join(extensionFolder, "src/sample-with-a-warning.ts");
  writeFileSync(
    settings,
    '{"extends":["./.oxlintrc.json"],"rules":{"eslint/no-console":"warn"}}\n',
  );
  writeFileSync(sample, 'console.log("trial");\n');
  try {
    const underTheSettingsOfTheExtension = lintIn(extensionFolder, [
      "src/sample-with-a-warning.ts",
    ]);
    const withTheWarning = lintIn(extensionFolder, [
      "--config",
      "settings-with-a-warning.json",
      "src/sample-with-a-warning.ts",
    ]);

    assert.equal(
      underTheSettingsOfTheExtension.status,
      0,
      underTheSettingsOfTheExtension.stdout,
    );
    assert.notEqual(withTheWarning.status, 0);
    assert.match(withTheWarning.stdout, /no-console/u);
  } finally {
    rmSync(settings);
    rmSync(sample);
  }
});

test("the lint passes the files of the branch and reads no built file", () => {
  const lint = lintWith(
    "dist/src/sample-with-a-comment.ts",
    "// trial\nexport const trial = 1;\n",
  );

  assert.equal(lint.status, 0, lint.stdout);
  assert.doesNotMatch(lint.stdout, /sample-with-a-comment/u);
});

test("the lint refuses a relative path, with a file extension and without one, and a path with a file extension", () => {
  const samples = [
    'import { isKey } from "../src/vault.ts";\nexport const trial = isKey;\n',
    'import { isKey } from "../src/vault";\nexport const trial = isKey;\n',
    'import { isKey } from "chrome-vault/src/vault.ts";\nexport const trial = isKey;\n',
  ];
  for (const text of samples) {
    const sample = "test/sample-with-an-import.ts";
    const lint = lintWith(sample, text);

    assert.notEqual(lint.status, 0, text);
    assert.ok(
      reportsUnder(lint.stdout, "no-restricted-imports", sample),
      lint.stdout,
    );
  }
});

test("the name of the package resolves to a file of each folder of code", () => {
  const oneFileOfEachFolder = [
    "src/vault",
    "test/xlang",
    "popup/popup",
    "options/options",
    "account/account",
    "content/inline",
    "scripts/build",
  ];
  for (const file of oneFileOfEachFolder) {
    assert.equal(
      fileURLToPath(import.meta.resolve(`chrome-vault/${file}`)),
      path.join(extensionFolder, `${file}.ts`),
    );
  }
});

test("the type check reads each folder of code and no other", () => {
  const included =
    /"include": \[([^\]]*)\]/u.exec(textOf("tsconfig.json"))?.[1] ?? "";

  assert.deepEqual(
    [...included.matchAll(/"([^"]+)"/gu)]
      .map((match) => match[1] ?? "")
      .toSorted(),
    foldersOfCode.toSorted(),
  );
});

test("no other mapping than exports gives a file of the extension its path", () => {
  assert.doesNotMatch(textOf("package.json"), /"imports":/u);
  assert.doesNotMatch(textOf("tsconfig.json"), /"paths":/u);
});

test("the tools of the checks have the versions that code-checks names", () => {
  const developmentPackages =
    /"devDependencies": \{[^}]*\}/u.exec(textOf("package.json"))?.[0] ?? "";
  const runtimePackages =
    /"dependencies": \{[^}]*\}/u.exec(textOf("package.json"))?.[0] ?? "";
  for (const tool of ["oxlint", "oxfmt", "tsrs"]) {
    const versionInCodeChecks =
      new RegExp(`"${tool}": "[^"]+"`, "u").exec(
        textOf("../code-checks/package.json"),
      )?.[0] ?? "no version";

    assert.ok(developmentPackages.includes(versionInCodeChecks), tool);
    assert.ok(!runtimePackages.includes(`"${tool}"`), tool);
  }
});
