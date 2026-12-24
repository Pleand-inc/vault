import assert from "node:assert/strict";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, beforeEach, test } from "node:test";

import {
  buildOf,
  copyTheExtensionInto,
  extensionFolder,
} from "chrome-vault/test/copied-extension";

const temporary = mkdtempSync(path.join(os.tmpdir(), "vault-build-"));
const copy = path.join(temporary, "extension");
const built = path.join(copy, "dist");
const packages = "node_modules";

beforeEach(() => copyTheExtensionInto(copy));
after(() => rmSync(temporary, { recursive: true, force: true }));

function takeTheFilesOfTheCodeChecksAway() {
  rmSync(path.join(copy, packages));
  mkdirSync(path.join(copy, packages, "code-checks"), { recursive: true });
  for (const name of readdirSync(path.join(extensionFolder, packages)))
    if (name !== "code-checks")
      symlinkSync(
        path.join(extensionFolder, packages, name),
        path.join(copy, packages, name),
        "junction",
      );
}

const namesInTheBuiltFolder = () =>
  existsSync(built) ? readdirSync(built) : [];

for (const module of ["popup/popup.ts", "content/choose.ts"])
  test(`a build ends with an error that names an import of ${module} that is not there, and leaves no built file`, () => {
    appendFileSync(
      path.join(copy, module),
      '\nimport "chrome-vault/src/no-such-module";\n',
    );
    mkdirSync(built);
    writeFileSync(path.join(built, "left-behind.js"), "");

    const { status, stderr } = buildOf(copy);

    assert.notEqual(status, 0);
    assert.match(stderr, /chrome-vault\/src\/no-such-module/u);
    assert.deepEqual(namesInTheBuiltFolder(), []);
  });

test("a build without the files of code-checks ends with an error that names a module of its values, and leaves what an earlier build wrote", () => {
  takeTheFilesOfTheCodeChecksAway();
  mkdirSync(built);
  writeFileSync(path.join(built, "left-behind.js"), "");

  const { status, stderr } = buildOf(copy);

  assert.notEqual(status, 0);
  assert.match(stderr, /code-checks\/values\//u);
  assert.deepEqual(namesInTheBuiltFolder(), ["left-behind.js"]);
});
