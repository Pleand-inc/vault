import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { test } from "node:test";

import { textOfTheFile } from "chrome-vault/test/checks/files-of-the-repository";
import { extensionFolder } from "chrome-vault/test/copied-extension";
import { z } from "zod";

const foldersOfTheRoot = [
  ".cargo",
  ".github",
  "code-checks",
  "crates",
  "docs",
  "extension",
  "ios",
  "scripts",
  "specs",
  "test-vectors",
  "units",
];
const folderThatMayBeMissing = "findings";
const folderOfTheCrates = "crates";
const modeOfALink = "120000";
const modeOfASubmodule = "160000";
const tableOfATarget = /^\[\[?(?:bin|lib|test|example|bench)\]\]?$/u;

const tracked = execFileSync("git", ["ls-files", "--stage", "-z"], {
  cwd: path.dirname(extensionFolder),
  encoding: "utf8",
})
  .split("\0")
  .filter((entry) => entry !== "")
  .map((entry) => {
    const [described = "", file = ""] = entry.split("\t");
    const [mode = ""] = described.split(" ");
    return { mode, parts: file.split("/") };
  });

const trackedInTheCrates = tracked
  .map(({ parts }) => parts)
  .filter(([first]) => first === folderOfTheCrates);

const foldersOfTheCrates = [
  ...new Set(trackedInTheCrates.map(([, folder = ""]) => folder)),
];

const listOfTheWorkspace = (name: string) => {
  const [, list = "[]"] =
    new RegExp(`^${name} = (\\[.*\\])$`, "mu").exec(
      textOfTheFile("Cargo.toml"),
    ) ?? [];
  return z.array(z.string()).parse(JSON.parse(list));
};

const manifestOf = (folder: string) =>
  textOfTheFile(`${folderOfTheCrates}/${folder}/Cargo.toml`);

const pathsOfPackagesIn = (manifest: string) =>
  manifest
    .split(/^(?=\[)/mu)
    .filter((table) => !tableOfATarget.test(table.split("\n", 1)[0] ?? ""))
    .flatMap((table) =>
      [...table.matchAll(/\bpath = "([^"]*)"/gu)].map(
        ([, named = ""]) => named,
      ),
    );

const faultsOfTheRoot = (folders: string[]) => ({
  missing: foldersOfTheRoot.filter((folder) => !folders.includes(folder)),
  notOfTheList: folders.filter(
    (folder) =>
      folder !== folderThatMayBeMissing && !foldersOfTheRoot.includes(folder),
  ),
});

test("the folders that git tracks at the root are those of the list", () => {
  const folders = new Set(
    tracked
      .filter(
        ({ mode, parts }) => parts.length > 1 || mode === modeOfASubmodule,
      )
      .map(({ parts: [first = ""] }) => first),
  );

  assert.deepEqual(faultsOfTheRoot([...folders]), {
    missing: [],
    notOfTheList: [],
  });
});

test("the folder of the findings may be at the root and may be missing", () => {
  for (const folders of [foldersOfTheRoot, [...foldersOfTheRoot, "findings"]]) {
    assert.deepEqual(faultsOfTheRoot(folders), {
      missing: [],
      notOfTheList: [],
    });
  }
});

test("a folder of the list that is missing and one that the list does not name are told", () => {
  assert.deepEqual(
    faultsOfTheRoot([
      "findings",
      ...foldersOfTheRoot.filter((folder) => folder !== "docs"),
    ]),
    { missing: ["docs"], notOfTheList: [] },
  );
  assert.deepEqual(faultsOfTheRoot([...foldersOfTheRoot, "tools"]), {
    missing: [],
    notOfTheList: ["tools"],
  });
});

test("git tracks no link at the root", () => {
  assert.deepEqual(
    tracked.filter(
      ({ mode, parts }) => parts.length === 1 && mode === modeOfALink,
    ),
    [],
  );
});

test("the members of the workspace are the folders of crates", () => {
  assert.deepEqual(listOfTheWorkspace("members"), [`${folderOfTheCrates}/*`]);
});

test("the workspace leaves out no folder of crates", () => {
  assert.deepEqual(
    listOfTheWorkspace("exclude").filter(
      (left) =>
        left === folderOfTheCrates || left.startsWith(`${folderOfTheCrates}/`),
    ),
    [],
  );
});

test("each folder of crates is the crate of its name, and crates holds no file of its own", () => {
  assert.deepEqual(
    trackedInTheCrates.filter((parts) => parts.length < 3),
    [],
  );
  assert.deepEqual(
    foldersOfTheCrates.map((folder) => {
      const [, name] =
        /^\[package\]\n(?:.*\n)*?name = "([^"]*)"/mu.exec(manifestOf(folder)) ??
        [];
      return name;
    }),
    foldersOfTheCrates,
  );
});

test("a crate names by a path itself or a crate of another folder of crates", () => {
  const allowed = new Set([
    ".",
    ...foldersOfTheCrates.map((folder) => `../${folder}`),
  ]);

  assert.deepEqual(
    foldersOfTheCrates.flatMap((folder) =>
      pathsOfPackagesIn(manifestOf(folder))
        .filter((named) => !allowed.has(named))
        .map((named) => `${folder}: ${named}`),
    ),
    [],
  );
});
