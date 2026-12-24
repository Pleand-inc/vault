import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const scriptsFolder = path.resolve(
  fileURLToPath(import.meta.url),
  "../../../../scripts",
);

const linesOf = (script: string) =>
  readFileSync(path.join(scriptsFolder, script), "utf8").split("\n");

test("install.sh ends at the first command that fails and brings the submodule before it reads the commit or builds", () => {
  const lines = linesOf("install.sh");
  const submodule = lines.indexOf("git submodule update --init code-checks");
  const firstAfterIt = lines.findIndex((line) =>
    /git rev-parse|cargo build|npm ci|scripts\/build\.ts|\binstall -/u.test(
      line.replace(/^#.*/u, ""),
    ),
  );

  assert.ok(lines.indexOf("set -eu") >= 0);
  assert.ok(submodule > lines.indexOf("set -eu"));
  assert.ok(firstAfterIt > submodule);
});

test("install.ps1 brings the submodule before it reads the commit or builds, through the function that throws at a failure", () => {
  const lines = linesOf("install.ps1");
  const submodule = lines.indexOf(
    "Invoke-Native git @('submodule', 'update', '--init', 'code-checks') | Out-Null",
  );
  const firstAfterIt = lines.findIndex((line) =>
    /'rev-parse'|Invoke-Native cargo|'ci'|scripts\/build\.ts|Copy-Item/u.test(
      line.replace(/^\s*#.*/u, ""),
    ),
  );

  assert.ok(submodule >= 0);
  assert.ok(firstAfterIt > submodule);
  assert.ok(
    lines.some((line) =>
      line.includes("$LASTEXITCODE -ne 0 -and -not $AllowFailure) { throw"),
    ),
  );
});
