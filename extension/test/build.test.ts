import assert from "node:assert/strict";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import vm from "node:vm";

import { z } from "chrome-vault/src/schemas";
import {
  buildOf,
  extensionFolder,
  serverOfABuild,
  variablesOfTheServer,
} from "chrome-vault/test/copied-extension";
import type { VariablesOfABuild } from "chrome-vault/test/copied-extension";
import {
  fileOfTheWordsIn,
  shopsOfTheTests,
} from "chrome-vault/test/recipes-of-the-tests";

const builtFolder = path.join(extensionFolder, "dist");
const folderOfBuiltPackages = "node_modules/";
const folderOfTheBuiltCodeChecks = "code-checks/";
const foldersOfModules = [
  "src",
  "popup",
  "options",
  "account",
  "content",
] as const;
const fileOfTheServer = "server.json";
const fileOfTheBuiltRecipes = "recipes.json";
const filesCopiedAsTheyAre = [
  "account/account.css",
  "account/account.html",
  "icons/icon128.png",
  "icons/icon16.png",
  "icons/icon32.png",
  "icons/icon48.png",
  "manifest.json",
  "options/options.css",
  "options/options.html",
  "popup/passkey-question.css",
  "popup/passkey-question.html",
  "popup/popup.css",
  "popup/popup.html",
  "public_suffix_list.dat",
  "src/recovery-readme.md",
  "src/ui.css",
];

const filesUnder = (folder: string) =>
  readdirSync(folder, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      path
        .relative(folder, path.join(entry.parentPath, entry.name))
        .split(path.sep)
        .join("/"),
    )
    .toSorted();

const isModule = (fileName: string) =>
  fileName.endsWith(".ts") && !fileName.endsWith(".d.ts");

const builtNamesOf = (folder: (typeof foldersOfModules)[number]) =>
  readdirSync(path.join(extensionFolder, folder))
    .filter(isModule)
    .map((fileName) => `${folder}/${path.basename(fileName, ".ts")}.js`);

const builtFiles = () => filesUnder(builtFolder);

const builtScripts = () =>
  builtFiles().filter((fileName) => fileName.endsWith(".js"));

const isOfTheCodeChecks = (fileName: string) =>
  fileName.startsWith(folderOfTheBuiltCodeChecks);

const isOfAPackage = (fileName: string) =>
  fileName.startsWith(folderOfBuiltPackages) || isOfTheCodeChecks(fileName);

const isAContentScript = (fileName: string) => fileName.startsWith("content/");

const codeOfTheFrame = /function kindOf\(/u;

const namesThatAContentScriptSets = {
  "content/choose.js": ["vaultChooseCandidate"],
  "content/inline.js": ["vaultInlineStarted"],
  "content/passkey-calls.js": [],
  "content/passkey-page.js": [],
};

const textOfBuilt = (fileName: string) =>
  readFileSync(path.join(builtFolder, fileName), "utf8");

const importedPathsOf = (fileName: string) =>
  [
    ...textOfBuilt(fileName).matchAll(
      /^(?:import|export)\s[^"']*["']([^"']+)["']/gmu,
    ),
  ].map((match) => match[1] ?? "");

const builtFilesImportedBy = (fileName: string) =>
  importedPathsOf(fileName).map((imported) =>
    path.posix.join(path.posix.dirname(fileName), imported),
  );

const namedInQuotes = (text: string, ending: string) =>
  [...text.matchAll(/"([^"]+)"/gu)]
    .map((match) => match[1] ?? "")
    .filter((quoted) => quoted.endsWith(ending));

const packagesNamedUnder = (heading: string) =>
  namedInQuotes(
    new RegExp(`"${heading}": \\{[^}]*\\}`, "u").exec(
      readFileSync(path.join(extensionFolder, "package.json"), "utf8"),
    )?.[0] ?? "",
    "",
  ).filter(
    (quoted) => quoted !== heading && !/^(?:[\^~]?\d|file:)/u.test(quoted),
  );

const folderOfThePackage = (name: string) =>
  name === "code-checks"
    ? folderOfTheBuiltCodeChecks
    : (`${folderOfBuiltPackages}${name}/` as const);

const temporary = mkdtempSync(path.join(os.tmpdir(), "vault-words-"));
const fileOfTheWords = fileOfTheWordsIn(temporary);

const buildWith = (variables: VariablesOfABuild) =>
  buildOf(extensionFolder, variables);

function builtWith(variables: VariablesOfABuild) {
  const build = buildWith(variables);
  assert.equal(build.status, 0, build.stderr);
  return build;
}

const parsedOfBuilt = (fileName: string) =>
  z.unknown().parse(JSON.parse(textOfBuilt(fileName)));

const variablesNamedBy = ({ stderr }: ReturnType<typeof buildWith>) =>
  variablesOfTheServer.filter((variable) => stderr.includes(variable));

function fileOfWordsWith(text: string) {
  const file = path.join(temporary, "of-a-case.txt");
  writeFileSync(file, text);
  return file;
}

before(() => {
  mkdirSync(path.join(builtFolder, "src"), { recursive: true });
  writeFileSync(path.join(builtFolder, "src/left-behind.js"), "");
  builtWith({ ...serverOfABuild, VAULT_WORDS_FILE: fileOfTheWords });
});

after(() => rmSync(temporary, { recursive: true, force: true }));

test("the build writes the scripts and the file for a page that the manifest names, and the scripts that the four pages name", () => {
  const { web_accessible_resources: forPages } = z
    .looseObject({
      web_accessible_resources: z.array(
        z.looseObject({ resources: z.array(z.string()) }),
      ),
    })
    .parse(JSON.parse(textOfBuilt("manifest.json")));
  const namedByTheManifest = namedInQuotes(
    readFileSync(path.join(extensionFolder, "manifest.json"), "utf8"),
    ".js",
  );
  const namedByThePages = [
    "popup/popup",
    "popup/passkey-question",
    "options/options",
    "account/account",
  ].flatMap((page) =>
    namedInQuotes(
      readFileSync(path.join(extensionFolder, `${page}.html`), "utf8"),
      ".js",
    ).map((script) => `${path.dirname(page)}/${script}`),
  );

  assert.deepEqual(namedByTheManifest.toSorted(), [
    "content/choose.js",
    "content/inline.js",
    "content/passkey-calls.js",
    "content/passkey-page.js",
    "src/background.js",
  ]);
  assert.deepEqual(namedByThePages, [
    "popup/popup.js",
    "popup/passkey-question.js",
    "options/options.js",
    "account/account.js",
  ]);
  for (const file of [
    ...namedByTheManifest,
    ...namedByThePages,
    ...forPages.flatMap(({ resources }) => resources),
  ]) {
    assert.ok(existsSync(path.join(builtFolder, file)), file);
  }
});

test("the built scripts of the extension are one a module, without a file of an earlier build and without a source map", () => {
  assert.deepEqual(
    builtScripts().filter((fileName) => !isOfAPackage(fileName)),
    foldersOfModules.flatMap(builtNamesOf).toSorted(),
  );
  assert.deepEqual(
    builtFiles().filter((fileName) => fileName.endsWith(".map")),
    [],
  );
});

test("each built script of a package lies under a package that the extension depends on", () => {
  const packages = packagesNamedUnder("dependencies");
  const ofPackages = builtScripts().filter(isOfAPackage);

  assert.deepEqual(packages, ["code-checks", "zod"]);
  assert.notEqual(ofPackages.length, 0);
  for (const script of ofPackages) {
    assert.ok(
      packages.some((name) => script.startsWith(folderOfThePackage(name))),
      script,
    );
  }
});

test("each built script of code-checks has its source at its path under the values of code-checks", () => {
  const ofTheCodeChecks = builtScripts().filter(isOfTheCodeChecks);

  assert.notEqual(ofTheCodeChecks.length, 0);
  for (const script of ofTheCodeChecks) {
    assert.match(script, /^code-checks\/values\//u);
    assert.ok(
      existsSync(
        path.join(extensionFolder, "..", script.replace(/\.js$/u, ".ts")),
      ),
      script,
    );
  }
});

test("the built kinds of the numbers import the frame of the kinds, and no other built module holds its code", () => {
  assert.ok(
    builtFilesImportedBy("src/kinds-of-numbers.js").includes(
      "code-checks/values/kind.js",
    ),
  );
  assert.match(textOfBuilt("code-checks/values/kind.js"), codeOfTheFrame);
  for (const script of builtScripts().filter(
    (fileName) => !isOfAPackage(fileName) && !isAContentScript(fileName),
  )) {
    assert.doesNotMatch(textOfBuilt(script), codeOfTheFrame, script);
  }
});

test("no built script of a package is of a package of development", () => {
  const packagesOfDevelopment = packagesNamedUnder("devDependencies");

  assert.ok(packagesOfDevelopment.includes("rolldown"));
  for (const name of packagesOfDevelopment) {
    assert.ok(
      !existsSync(path.join(builtFolder, folderOfBuiltPackages, name)),
      name,
    );
  }
});

test("a built script of the extension imports zod from its built files and does not hold its code", () => {
  assert.ok(
    builtFilesImportedBy("src/schemas.js").some((imported) =>
      imported.startsWith(`${folderOfBuiltPackages}zod/`),
    ),
  );
  for (const script of builtScripts().filter(
    (fileName) => !isOfAPackage(fileName),
  )) {
    assert.doesNotMatch(textOfBuilt(script), /ZodType|\$ZodCheck/u, script);
  }
});

test("each built script of a package is imported by another built script", () => {
  const imported = new Set(builtScripts().flatMap(builtFilesImportedBy));
  for (const script of builtScripts().filter(isOfAPackage)) {
    assert.ok(imported.has(script), script);
  }
});

test("a built script imports a built file by a relative path that ends with .js", () => {
  for (const script of builtScripts()) {
    for (const imported of importedPathsOf(script)) {
      assert.match(imported, /^\..*\.js$/u, `${script} imports ${imported}`);
      assert.ok(
        existsSync(path.join(builtFolder, path.dirname(script), imported)),
        `${script} imports ${imported}`,
      );
    }
  }
});

test("a built content script holds no import and no export", () => {
  for (const script of builtScripts().filter(isAContentScript)) {
    assert.doesNotMatch(textOfBuilt(script), /^(?:import|export)\s/mu, script);
  }
});

test("a built content script whose source gives a number its kind holds the code of the frame itself", () => {
  assert.deepEqual(
    builtScripts().filter(
      (fileName) =>
        isAContentScript(fileName) &&
        codeOfTheFrame.test(textOfBuilt(fileName)),
    ),
    ["content/passkey-calls.js", "content/passkey-page.js"],
  );
});

test("each built content script is read as a script that is no module", () => {
  for (const script of builtScripts().filter(isAContentScript)) {
    assert.doesNotThrow(() => new vm.Script(textOfBuilt(script)), script);
  }
});

function errorOfARunIn(page: vm.Context, script: string) {
  try {
    vm.runInContext(textOfBuilt(script), page);
    return "";
  } catch (error) {
    return String(error);
  }
}

test("a built content script gives its page the names that its source sets on the global object, and declares no other there", () => {
  assert.deepEqual(
    builtScripts().filter(isAContentScript),
    Object.keys(namesThatAContentScriptSets),
  );
  for (const [script, names] of Object.entries(namesThatAContentScriptSets)) {
    const page = vm.createContext({});
    errorOfARunIn(page, script);

    assert.doesNotMatch(errorOfARunIn(page, script), /^SyntaxError/u, script);
    assert.deepEqual(Object.keys(page), names, script);
  }
});

test("the files that are no scripts are copied byte for byte, and the files of the server and of the recipes alone are written besides", () => {
  assert.deepEqual(
    builtFiles().filter((fileName) => !fileName.endsWith(".js")),
    [
      ...filesCopiedAsTheyAre,
      fileOfTheServer,
      fileOfTheBuiltRecipes,
    ].toSorted(),
  );
  for (const copied of filesCopiedAsTheyAre) {
    assert.deepEqual(
      readFileSync(path.join(builtFolder, copied)),
      readFileSync(path.join(extensionFolder, copied)),
      copied,
    );
  }
});

test("the built recipes are the one of the test site as its file has it, and no other, with the words of the file of the build", () => {
  assert.deepEqual(parsedOfBuilt(fileOfTheBuiltRecipes), {
    shopsOfCustomers: shopsOfTheTests,
    recipes: {
      "test-site": z
        .unknown()
        .parse(
          JSON.parse(
            readFileSync(
              path.join(extensionFolder, "recipes/test-site.json"),
              "utf8",
            ),
          ),
        ),
    },
  });
});

test("the built manifest names the hosts and the permissions that it names without the changes of passwords, and none to ask for later", () => {
  const manifest = z
    .looseObject({
      host_permissions: z.array(z.string()),
      permissions: z.array(z.string()),
    })
    .parse(JSON.parse(textOfBuilt("manifest.json")));

  assert.deepEqual(manifest.host_permissions, [
    "https://*/*",
    "http://localhost/*",
    "http://127.0.0.1/*",
  ]);
  assert.deepEqual(manifest.permissions, [
    "storage",
    "activeTab",
    "scripting",
    "alarms",
    "idle",
    "nativeMessaging",
  ]);
  assert.equal("optional_permissions" in manifest, false);
});

test("a build without a variable ends with 0, writes no server and no recipe, and holds no file of the page of the account", () => {
  builtWith({});

  assert.equal(parsedOfBuilt(fileOfTheServer), null);
  assert.equal(parsedOfBuilt(fileOfTheBuiltRecipes), null);
  assert.deepEqual(
    builtFiles().filter((fileName) => fileName.startsWith("account/")),
    [],
  );
});

test("a build with an empty name of the file of words ends with 0 and writes no recipe", () => {
  builtWith({ VAULT_WORDS_FILE: "" });

  assert.equal(parsedOfBuilt(fileOfTheBuiltRecipes), null);
});

test("the words of the shops of customers and the recipes stand in a build whatever its other variables hold", () => {
  builtWith({ VAULT_WORDS_FILE: fileOfTheWords });
  const withoutAServer = textOfBuilt(fileOfTheBuiltRecipes);

  builtWith({ ...serverOfABuild, VAULT_WORDS_FILE: fileOfTheWords });

  assert.equal(textOfBuilt(fileOfTheBuiltRecipes), withoutAServer);
});

for (const [name, text] of [
  [
    "an empty line and spaces around a word",
    "samplemall1\n\n SampleStore2 \nsmplst",
  ],
  [
    "lines that end as on Windows",
    "samplemall1\r\n\r\nSampleStore2\r\nsmplst\r\n",
  ],
] as const)
  test(`a build reads the words of a file with ${name}, writes them alone and prints none`, () => {
    const { stdout, stderr } = builtWith({
      VAULT_WORDS_FILE: fileOfWordsWith(text),
    });
    const { shopsOfCustomers } = z
      .looseObject({ shopsOfCustomers: z.unknown() })
      .parse(parsedOfBuilt(fileOfTheBuiltRecipes));

    assert.deepEqual(shopsOfCustomers, shopsOfTheTests);
    for (const shop of shopsOfTheTests)
      assert.equal(`${stdout}${stderr}`.includes(shop), false);
  });

for (const [name, fileOfTheCase] of [
  ["that is not there", () => path.join(temporary, "gone.txt")],
  ["that is empty", () => fileOfWordsWith("")],
  ["of spaces and empty lines", () => fileOfWordsWith("  \n\n \r\n\t\n")],
] as const)
  test(`a build fails and names the variable for a file of words ${name}`, () => {
    const build = buildWith({ VAULT_WORDS_FILE: fileOfTheCase() });

    assert.notEqual(build.status, 0);
    assert.match(build.stderr, /VAULT_WORDS_FILE/u);
  });

test("a build with one or two of the values of a server fails and names those that are not set alone", () => {
  for (const variable of variablesOfTheServer) {
    const { [variable]: value, ...others } = serverOfABuild;
    const besides = variablesOfTheServer.filter((each) => each !== variable);

    const alone = buildWith({ [variable]: value });
    const without = buildWith(others);
    const empty = buildWith({ [variable]: "" });

    assert.notEqual(alone.status, 0, variable);
    assert.deepEqual(variablesNamedBy(alone), besides);
    assert.notEqual(without.status, 0, variable);
    assert.deepEqual(variablesNamedBy(without), [variable]);
    assert.notEqual(empty.status, 0, variable);
    assert.deepEqual(variablesNamedBy(empty), besides);
  }
});

test("a build with the three variables names that server and those domains", () => {
  for (const address of [
    "https://vault-develop.company.example",
    "http://127.0.0.1:4010",
  ]) {
    builtWith({ ...serverOfABuild, VAULT_SERVER_ADDRESS: address });

    assert.deepEqual(parsedOfBuilt(fileOfTheServer), {
      address,
      mailDomain: "example.test",
      passkeyDomain: "localhost",
    });
  }
});

test("a build fails and names the variable alone for an address that is no origin of the server and for a domain that is no domain name", () => {
  const refused = [
    ["VAULT_SERVER_ADDRESS", "https://example.com/api"],
    ["VAULT_SERVER_ADDRESS", "https://example.com/"],
    ["VAULT_SERVER_ADDRESS", "http://example.com"],
    ["VAULT_SERVER_ADDRESS", "example.com"],
    ["VAULT_SERVER_ADDRESS", "ftp://127.0.0.1"],
    ["VAULT_MAIL_DOMAIN", ""],
    ["VAULT_MAIL_DOMAIN", "@company.example"],
    ["VAULT_MAIL_DOMAIN", "company example"],
    ["VAULT_MAIL_DOMAIN", "Company.example"],
    ["VAULT_MAIL_DOMAIN", "https://company.example"],
    ["VAULT_MAIL_DOMAIN", "company.example:443"],
    ["VAULT_MAIL_DOMAIN", "company.example/"],
    ["VAULT_MAIL_DOMAIN", "127.0.0.1"],
    ["VAULT_PASSKEY_DOMAIN", "https://example.com"],
    ["VAULT_PASSKEY_DOMAIN", "example.com:443"],
    ["VAULT_PASSKEY_DOMAIN", "example.com/"],
    ["VAULT_PASSKEY_DOMAIN", "Example.com"],
    ["VAULT_PASSKEY_DOMAIN", "127.0.0.1"],
    ["VAULT_PASSKEY_DOMAIN", "[::1]"],
    ["VAULT_PASSKEY_DOMAIN", "a..b"],
    ["VAULT_PASSKEY_DOMAIN", "my vault.com"],
    ["VAULT_PASSKEY_DOMAIN", ""],
  ] as const;
  const builtBefore = textOfBuilt(fileOfTheServer);
  for (const [variable, value] of refused) {
    const build = buildWith({ ...serverOfABuild, [variable]: value });

    assert.notEqual(build.status, 0, value);
    assert.deepEqual(variablesNamedBy(build), [variable], value);
  }
  assert.equal(textOfBuilt(fileOfTheServer), builtBefore);
});
