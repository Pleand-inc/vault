import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const extensionFolder = path.resolve(
  fileURLToPath(import.meta.url),
  "../../..",
);
const sample = "src/sample-of-the-kinds.ts";

const moduleOf = {
  Port: "chrome-vault/src/kinds-of-numbers",
  Tab: "chrome-vault/src/kinds-of-numbers",
  Version: "chrome-vault/src/kinds-of-numbers",
  Generation: "chrome-vault/src/kinds-of-numbers",
  CountOfEntries: "chrome-vault/src/kinds-of-numbers",
  Step: "chrome-vault/src/kinds-of-numbers",
  Moment: "chrome-vault/src/kinds-of-numbers",
  MomentOfAPage: "chrome-vault/src/kinds-of-numbers",
  SecondSince1970: "chrome-vault/src/kinds-of-numbers",
  Milliseconds: "code-checks/values/time",
} as const;

const kinds = Object.keys(moduleOf);

const importsOf = Object.entries(moduleOf).map(
  ([kind, module]) => `import type { ${kind} } from "${module}";` as const,
);

const givenAs = (given: string, asked: string) =>
  `export const ${given}As${asked} = (value: ${given}) => (function asked(taken: ${asked}) { return taken; })(value);` as const;

function linesReportedIn(lines: string[]) {
  const file = path.join(extensionFolder, sample);
  writeFileSync(file, `${lines.join("\n")}\n`);
  try {
    const check = spawnSync(
      process.execPath,
      [
        path.join(extensionFolder, "node_modules/typescript/bin/tsc"),
        "-p",
        "tsconfig.json",
        "--pretty",
        "false",
      ],
      { cwd: extensionFolder, encoding: "utf8" },
    );
    const reported = [
      ...check.stdout.matchAll(/^(\S+)\((\d+),\d+\): error/gmu),
    ];
    return {
      status: check.status,
      files: [...new Set(reported.map(([, name]) => name))],
      texts: reported.map(([, , line]) => lines[Number(line) - 1]),
    };
  } finally {
    rmSync(file);
  }
}

test("the type check refuses each kind where each other one is asked for, and takes it where it is asked for", () => {
  const ofOneKind = kinds.map((kind) => givenAs(kind, kind));
  const ofTwoKinds = kinds.flatMap((given) =>
    kinds
      .filter((asked) => asked !== given)
      .map((asked) => givenAs(given, asked)),
  );
  const check = linesReportedIn([...importsOf, ...ofOneKind, ...ofTwoKinds]);

  assert.notEqual(check.status, 0);
  assert.deepEqual(check.files, [sample]);
  assert.deepEqual(check.texts, ofTwoKinds);
});

test("the type check refuses the length of a list where a port is asked for", () => {
  const lengthAsAPort =
    "export const portOf = (list: string[]) => port(list.length);";
  const check = linesReportedIn([
    'import type { Port } from "chrome-vault/src/kinds-of-numbers";',
    "function port(taken: Port) { return taken; }",
    lengthAsAPort,
  ]);

  assert.notEqual(check.status, 0);
  assert.deepEqual(check.files, [sample]);
  assert.deepEqual(check.texts, [lengthAsAPort]);
});

test("the type check takes a part of a kind for the whole kind, and not the whole for the part", () => {
  const pairs = [
    ["Generation", "GenerationOrNone"],
    ["Version", "VersionAnswered"],
    ["WholeSecondSince1970", "SecondSince1970"],
  ] as const;
  const check = linesReportedIn([
    `import type { ${pairs.flat().join(", ")} } from "chrome-vault/src/kinds-of-numbers";` as const,
    ...pairs.map(([part, whole]) => givenAs(part, whole)),
    ...pairs.map(([part, whole]) => givenAs(whole, part)),
  ]);

  assert.notEqual(check.status, 0);
  assert.deepEqual(
    check.texts,
    pairs.map(([part, whole]) => givenAs(whole, part)),
  );
});
