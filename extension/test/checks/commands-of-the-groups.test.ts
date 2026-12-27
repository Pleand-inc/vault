import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";

import {
  filesUnder,
  textOfTheFile,
} from "chrome-vault/test/checks/files-of-the-repository";

const fileThatReadsTheOldWords = path.join("vault", "src", "old_words.rs");

const sources = [
  "vault/src",
  "vault-file/src",
  "vault-key/src",
  "vault-key-code/src",
  "vault-release/src",
  "vault-update/src",
  "extension/src",
  "extension/popup",
  "extension/options",
  "extension/account",
  "extension/content",
  "extension/scripts",
]
  .flatMap(filesUnder)
  .filter((file) => file !== fileThatReadsTheOldWords);

const scriptsAndWorkflows = ["scripts", ".github/workflows"].flatMap(
  filesUnder,
);

const documents = ["README.md", "extension/README.md"];

const oldWord =
  "(?:init|where|use|passwd|recover|recovery-key|connect-chrome|disconnect-chrome|update-source)(?![\\w-])";

const anotherWordThanAnAct =
  "(?!\\s|(?:check|install|source|--apply)(?![\\w-]))\\S+";

const placesOf = (pattern: string, files: string[]) =>
  files.flatMap((file) => {
    const text = textOfTheFile(file);
    return [...text.matchAll(new RegExp(pattern, "gu"))].map(
      (match) =>
        `${file}:${text.slice(0, match.index).split("\n").length}: ${match[0]}`,
    );
  });

test("no source, script, workflow or document names a command of a group by its old word, other than the file that reads the old words", () => {
  assert.deepEqual(
    placesOf(`vault\\s+${oldWord}`, [
      ...sources,
      ...scriptsAndWorkflows,
      ...documents,
    ]),
    [],
  );
});

test("no source, script, workflow or document names vault update before another word than an act or --apply", () => {
  assert.deepEqual(
    placesOf(`vault\\s+update\\s+${anotherWordThanAnAct}`, [
      ...sources,
      ...scriptsAndWorkflows,
      ...documents,
    ]),
    [],
  );
});

test("no text between backticks of the two documents starts with an old word", () => {
  assert.deepEqual(placesOf(`\`${oldWord}`, documents), []);
});

test("no script and no job of a workflow starts vault with an old word, in a line of a shell or in a list of words", () => {
  const programInALine = "(?:vault(?:\\.exe)?[\"']|\\$\\{?\\w+\\}?[\"']?)\\s+";

  assert.deepEqual(
    placesOf(`(?:${programInALine}|["'])${oldWord}`, scriptsAndWorkflows),
    [],
  );
  assert.deepEqual(
    placesOf(
      `${programInALine}update\\s+${anotherWordThanAnAct}|["']update["'],\\s*["']--(?:check|yes)`,
      scriptsAndWorkflows,
    ),
    [],
  );
});
