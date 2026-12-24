import assert from "node:assert/strict";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import { recipesUnder } from "chrome-vault/scripts/checked-recipes";
import { lengthOfAPassword } from "chrome-vault/src/kinds-of-numbers";
import {
  nameOfTheRecipeServing,
  recipesOfTheBuild,
  sharesItsSignIn,
} from "chrome-vault/src/recipes";
import type { Recipe } from "chrome-vault/src/recipes";
import type { Entry } from "chrome-vault/src/vault";
import {
  buildOf,
  copyTheExtensionInto,
  extensionFolder,
} from "chrome-vault/test/copied-extension";
import {
  fileOfTheWordsIn,
  shopsOfTheTests,
} from "chrome-vault/test/recipes-of-the-tests";

const folderOfTheRepository = path.join(extensionFolder, "recipes");
const temporary = mkdtempSync(path.join(os.tmpdir(), "vault-recipes-"));
after(() => rmSync(temporary, { recursive: true, force: true }));

const site = "http://localhost:47318/";

const whole = {
  hosts: ["localhost:47318"],
  password: {
    length: lengthOfAPassword.of(20),
    sets: ["lower", "upper", "digits"],
    symbols: "!-_",
  },
  steps: [
    { open: site },
    { fill: "userName", selector: "#user" },
    { fill: "presentPassword", selector: "#password" },
    { press: "#sign-in" },
    { waitFor: { selector: "#signed-in" } },
    { waitFor: { text: "signed in" } },
    { fill: "newPassword", selector: "#new" },
    { press: "#change", sendsNewPassword: true },
    { expect: { text: "changed" } },
    { expect: { selector: "#changed" } },
  ],
} satisfies Recipe;

const [
  open,
  fillTheUserName,
  fillThePresentPassword,
  press,
  waitFor,
  ,
  fillTheNewPassword,
  send,
  expectAText,
] = whole.steps;

let foldersMade = 0;

function folderWith(files: Record<string, unknown>) {
  foldersMade += 1;
  const folder = path.join(temporary, String(foldersMade));
  mkdirSync(folder);
  for (const [fileName, held] of Object.entries(files))
    writeFileSync(
      path.join(folder, fileName),
      typeof held === "string" ? held : JSON.stringify(held),
    );
  return folder;
}

const withSteps = (...steps: unknown[]) => ({ ...whole, steps });

const withAStepInPlaceOf = (replaced: unknown, step: unknown) =>
  withSteps(...whole.steps.map((each) => (each === replaced ? step : each)));

const of = (host: string, address: string = `https://${host}/`) => ({
  ...whole,
  hosts: [host],
  steps: whole.steps.toSpliced(0, 1, { open: address }),
});

function buildOfACopyWith(recipes: string) {
  const copy = path.join(temporary, "extension");
  copyTheExtensionInto(copy, ["recipes"]);
  cpSync(recipes, path.join(copy, "recipes"), { recursive: true });
  return buildOf(copy, { VAULT_WORDS_FILE: fileOfTheWordsIn(temporary) });
}

const refusedAs = (fileName: string, held: unknown) =>
  assert.throws(
    () => recipesUnder(folderWith({ [fileName]: held }), shopsOfTheTests),
    new RegExp(`recipes/${fileName.replace(".", "\\.")}`, "u"),
  );

test("a build writes a recipe with each of the five steps, and the extension reads it with its steps in their order", async (t) => {
  const built = buildOfACopyWith(folderWith({ "whole.json": whole }));
  Object.assign(globalThis, {
    chrome: { runtime: { getURL: (name: string) => name } },
  });
  t.mock.method(
    globalThis,
    "fetch",
    async (name: string) =>
      new Response(readFileSync(path.join(built.dist, name))),
  );

  assert.equal(built.status, 0, built.stderr);
  assert.deepEqual(await recipesOfTheBuild(), {
    shopsOfCustomers: shopsOfTheTests,
    recipes: { whole },
  });
});

test("a build with a recipe of another form ends with another status than 0, names its file and writes nothing", () => {
  const built = buildOfACopyWith(
    folderWith({ "gone-wrong.json": { ...whole, hosts: [] } }),
  );

  assert.notEqual(built.status, 0);
  assert.match(built.stderr, /recipes\/gone-wrong\.json/u);
  assert.equal(existsSync(built.dist), false);
});

test("a build with a recipe for the host of a shop ends with another status than 0 and names its file, and prints none of the words", () => {
  const built = buildOfACopyWith(
    folderWith({ "tried.json": of("smplst.example.com") }),
  );
  const printed = `${built.stdout}${built.stderr}`.toLowerCase();

  assert.notEqual(built.status, 0);
  assert.match(built.stderr, /recipes\/tried\.json/u);
  for (const shop of shopsOfTheTests)
    assert.equal(printed.includes(shop.toLowerCase()), false);
});

test("the repository holds the recipe of the site of the tests alone, for its one host", () => {
  const recipes = recipesUnder(folderOfTheRepository, shopsOfTheTests);

  assert.deepEqual(
    Object.entries(recipes).map(([name, { hosts }]) => [name, hosts]),
    [["test-site", ["localhost:47318"]]],
  );
});

for (const [name, refused] of Object.entries({
  "a field more": { ...whole, note: "" },
  "a further field inside a step": withAStepInPlaceOf(open, {
    ...open,
    note: "",
  }),
  "a step of code": withSteps(...whole.steps, { run: "alert(1)" }),
  "an open without an address": withAStepInPlaceOf(open, { open: "" }),
  "a press without a selector": withAStepInPlaceOf(press, { press: "" }),
  "a fill of another value": withAStepInPlaceOf(fillTheUserName, {
    fill: "note",
    selector: "#user",
  }),
  "a waitFor with neither form": withAStepInPlaceOf(waitFor, { waitFor: {} }),
  "a password of 11 characters": {
    ...whole,
    password: { ...whole.password, length: 11 },
  },
  "a password of 65 characters": {
    ...whole,
    password: { ...whole.password, length: 65 },
  },
  "no sets": { ...whole, password: { length: 20, sets: [] } },
  "another set": { ...whole, password: { length: 20, sets: ["digit"] } },
  "a letter as a symbol": {
    ...whole,
    password: { ...whole.password, symbols: "!a" },
  },
  "no host": { ...whole, hosts: [] },
  "a host in upper case": { ...of("example.com"), hosts: ["Example.com"] },
  "a host with a wildcard": { ...of("example.com"), hosts: ["*.example.com"] },
  "a file that is no JSON": "{",
  "an address at a host that it does not name": {
    ...of("example.com"),
    hosts: ["www.example.com"],
  },
  "an address without https": of("example.com", "http://example.com/"),
  "a press before the first open": withSteps(press, ...whole.steps),
  "no sending step": withAStepInPlaceOf(send, { press: "#change" }),
  "two sending steps": withAStepInPlaceOf(press, send),
  "a fill as the sending step": withSteps(
    ...whole.steps.slice(0, 6),
    { ...fillTheNewPassword, sendsNewPassword: true },
    expectAText,
  ),
  "no fill of the user name": withSteps(
    ...whole.steps.filter((step) => step !== fillTheUserName),
  ),
  "no fill of the present password": withSteps(
    ...whole.steps.filter((step) => step !== fillThePresentPassword),
  ),
  "no fill of the new password before the sending step": withSteps(
    ...whole.steps.slice(0, 6),
    send,
    fillTheNewPassword,
    expectAText,
  ),
  "an expect before the sending step": withAStepInPlaceOf(waitFor, expectAText),
  "a waitFor as the last step": withSteps(...whole.steps, waitFor),
}))
  test(`a recipe with ${name} is refused with the name of its file`, () => {
    refusedAs("tried.json", refused);
  });

test("a recipe whose host or address holds the word of a shop of a customer is refused with the name of its file", () => {
  for (const shop of shopsOfTheTests) {
    refusedAs("tried.json", of(`${shop.toLowerCase()}.example.com`));
    refusedAs(
      "tried.json",
      of("www.example.com", `https://www.example.com/${shop.toLowerCase()}`),
    );
  }
});

for (const fileName of ["Test_Site.json", `${"a".repeat(33)}.json`])
  test(`a recipe in the file ${fileName} is refused with that name`, () => {
    refusedAs(fileName, whole);
  });

test("a recipe in a file whose name has 32 characters is read, and two recipes that name one host are refused", () => {
  const longest = "a".repeat(32);

  assert.deepEqual(
    Object.keys(recipesUnder(folderWith({ [`${longest}.json`]: whole }), [])),
    [longest],
  );
  assert.throws(
    () =>
      recipesUnder(folderWith({ "one.json": whole, "two.json": whole }), []),
    /recipes\/two\.json/u,
  );
});

test("a recipe serves the exact host and port of an address, over https or on this computer, for a login with a user name", () => {
  const recipes = {
    here: { ...whole, hosts: ["localhost:47318", "127.0.0.1:47319"] },
    there: { ...whole, hosts: ["example.com"] },
  } satisfies Record<string, Recipe>;
  const servedAt = (url: string, username = "alice@example.com") =>
    nameOfTheRecipeServing(recipes, { url, username });

  assert.deepEqual(
    [
      "http://localhost:47318",
      "http://localhost:47318/login",
      "https://localhost:47318",
      "http://127.0.0.1:47319",
      "https://example.com",
    ].map((address) => servedAt(address)),
    ["here", "here", "here", "here", "there"],
  );
  assert.deepEqual(
    [
      "http://localhost:47319",
      "http://127.0.0.1:47318",
      "https://www.example.com",
      "http://example.com",
      "https://example.com:8443",
      "",
    ].map((address) => servedAt(address)),
    [null, null, null, null, null, null],
  );
  assert.equal(servedAt("https://example.com", ""), null);
});

test("two logins share their sign-in when a recipe names the hosts of both and their user names differ in case at most", () => {
  const login = {
    id: "x",
    url: "http://localhost:47318",
    username: "alice@example.com",
    password: "old-secret-1",
  };
  const other = { ...login, id: "other", url: "http://localhost:47320" };
  const used = { ...whole, hosts: ["localhost:47318", "localhost:47320"] };
  const shares = (beside: Entry) =>
    sharesItsSignIn(login, [login, beside], used);

  assert.equal(shares({ ...other, username: "Alice@Example.com" }), true);
  assert.equal(shares({ ...login, id: "y", url: `${site}login` }), true);
  assert.equal(shares({ ...other, username: "bob@example.com" }), false);
  assert.equal(shares({ ...other, url: "http://localhost:47321" }), false);
  assert.equal(shares({ ...other, kind: "key" }), false);
  assert.equal(sharesItsSignIn(login, [login], used), false);
});
