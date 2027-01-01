import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const extensionFolder = path.resolve(fileURLToPath(import.meta.url), "../..");
const foldersOfCode = [
  "src",
  "popup",
  "options",
  "content",
  "account",
] as const;
const moduleThatAsksTheServer = "src/server";
const moduleWithTheFetchOfTheBuild = "src/this-device";
const moduleThatAsksAnIssuer = "src/requests-to-an-issuer";
const startOfAMatch = "src/matches";
const approvalsOfThisDevice = "src/approvals-of-this-device";
const usesAtTheComputers = "src/computers-with-uses";
const passkeysOfTheAccount = "src/passkeys-of-the-account";
const pageOfTheAccount = "account/account";
const optionsPage = "options/options";
const serviceWorker = "src/background";
const stepOfTheServer = "src/step-of-the-server";
const waysOfTheOptionsPageToTheServer = [
  passkeysOfTheAccount,
  stepOfTheServer,
  moduleWithTheFetchOfTheBuild,
];

const modulesOf = (folder: (typeof foldersOfCode)[number]) =>
  readdirSync(path.join(extensionFolder, folder))
    .filter((name) => name.endsWith(".ts") && !name.endsWith(".d.ts"))
    .map((name) => `${folder}/${name.slice(0, -".ts".length)}` as const);

const modules = foldersOfCode.flatMap(modulesOf);

const textOf = (module: string) =>
  readFileSync(path.join(extensionFolder, `${module}.ts` as const), "utf8");

const withoutTheImportsOfTypes = (text: string) =>
  text.replaceAll(/^import type [^"]+"[^"]+";$/gmu, "");

const importsOf = (module: string) =>
  [
    ...withoutTheImportsOfTypes(textOf(module)).matchAll(
      /(?:from |import\()"chrome-vault\/(?<imported>[^"]+)"/gu,
    ),
  ].map((found) => found.groups?.imported ?? "");

function reachedFrom(start: string, closed: string[] = []) {
  const reached = new Set<string>();
  const waiting = [start];
  for (let next = waiting.pop(); next !== undefined; next = waiting.pop()) {
    if (reached.has(next) || closed.includes(next)) continue;
    reached.add(next);
    waiting.push(...importsOf(next));
  }
  return reached;
}

const reachedWithoutAskingTheServer = () =>
  new Set(
    modules
      .filter((module) => !module.startsWith("src/"))
      .filter((module) => module !== pageOfTheAccount)
      .flatMap((start) => [
        ...reachedFrom(start, waysOfTheOptionsPageToTheServer),
      ])
      .concat([
        ...reachedFrom(serviceWorker, [
          startOfAMatch,
          approvalsOfThisDevice,
          usesAtTheComputers,
          moduleWithTheFetchOfTheBuild,
        ]),
      ]),
  );

function reachedToAskTheServerAlone() {
  const elsewhere = reachedWithoutAskingTheServer();
  return [
    ...new Set(
      [
        pageOfTheAccount,
        startOfAMatch,
        approvalsOfThisDevice,
        usesAtTheComputers,
        passkeysOfTheAccount,
      ].flatMap((start) => [...reachedFrom(start)]),
    ),
  ].filter((module) => !elsewhere.has(module));
}

test("of the files that the extension starts from, the page of the account, the options page and the background script alone reach the module that asks the server, the options page through the step of the server and the passkeys of the account and the background script through the start of a match, the approvals and the uses at the computers alone", () => {
  const starts = [
    serviceWorker,
    ...modules.filter((module) => !module.startsWith("src/")),
  ];

  assert.deepEqual(
    starts.filter((start) => reachedFrom(start).has(moduleThatAsksTheServer)),
    [serviceWorker, optionsPage, pageOfTheAccount],
  );
  for (const [start, ways] of [
    [serviceWorker, [startOfAMatch, approvalsOfThisDevice, usesAtTheComputers]],
    [optionsPage, [passkeysOfTheAccount, stepOfTheServer]],
  ] satisfies [string, string[]][])
    assert.equal(reachedFrom(start, ways).has(moduleThatAsksTheServer), false);
});

test("neither the page of the account, nor the match, nor the approvals, nor the uses at the computers, nor the passkeys of the account, nor a module that they alone reach records a use of the vault", () => {
  const alone = reachedToAskTheServerAlone();

  for (const module of [
    moduleThatAsksTheServer,
    moduleWithTheFetchOfTheBuild,
    passkeysOfTheAccount,
    pageOfTheAccount,
    startOfAMatch,
    "src/match",
    approvalsOfThisDevice,
    usesAtTheComputers,
    "src/approvals",
  ])
    assert.equal(alone.includes(module), true, module);
  assert.deepEqual(
    alone.filter((module) =>
      /\b(?:touch|unlockSession)\(/u.test(textOf(module)),
    ),
    [],
  );
});

test("no module of the changes of the passwords but the one that keeps the use of the vault names it", () => {
  const reached = [...reachedFrom("src/password-changes")];

  assert.equal(reached.includes("src/tabs-of-the-changes"), true);
  assert.deepEqual(
    reached.filter((module) =>
      /\b(?:touch|unlockSession)\(/u.test(textOf(module)),
    ),
    ["src/store"],
  );
});

test("a call of fetch outside the module that asks the server, the module that asks an issuer and the module with the fetch of the build reads a file of the extension, and no file opens another kind of connection", () => {
  const callsThatLeave = /\bfetch\((?!chrome\.runtime\.getURL\()/u;
  const otherConnections = /XMLHttpRequest|WebSocket|sendBeacon|EventSource/u;

  assert.deepEqual(
    modules.filter((module) => callsThatLeave.test(textOf(module))).toSorted(),
    [
      moduleThatAsksAnIssuer,
      moduleThatAsksTheServer,
      moduleWithTheFetchOfTheBuild,
    ],
  );
  assert.deepEqual(
    modules.filter((module) => otherConnections.test(textOf(module))),
    [],
  );
});
