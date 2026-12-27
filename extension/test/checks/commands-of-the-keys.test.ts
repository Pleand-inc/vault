import assert from "node:assert/strict";
import { test } from "node:test";

import {
  filesUnder,
  textOfTheFile,
} from "chrome-vault/test/checks/files-of-the-repository";

const foldersOfTexts = [
  "vault/src",
  "vault-key/src",
  "vault-key-code/src",
  "extension/src",
  "scripts",
];

const documents = ["README.md", "extension/README.md"];

const oldCommand =
  /vault-key (?:add|added|remove|run|stand|record|state|lock|enroll)(?![\w-])/u;

const oldOptionOfACommand = /vault key.*--in[ =<`]|vault key [^`]*--key[ =<]/u;

const linesThatHold = (pattern: RegExp) =>
  [...foldersOfTexts.flatMap(filesUnder), ...documents].flatMap((file) =>
    textOfTheFile(file)
      .split("\n")
      .flatMap((line, index) =>
        pattern.test(line) ? [`${file}:${index + 1}: ${line}`] : [],
      ),
  );

test("no text of a program, of a script or of the two documents names an old command of the keys", () => {
  assert.deepEqual(linesThatHold(oldCommand), []);
});

test("no command of vault key in those texts has an old option", () => {
  assert.deepEqual(linesThatHold(oldOptionOfACommand), []);
});
