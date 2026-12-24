import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import {
  extensionFolder,
  noVariableOfABuild,
} from "chrome-vault/test/copied-extension";
import {
  repositoryIn,
  versionOfTheRepository,
  writeANamelessCrateBeside,
} from "chrome-vault/test/repository-of-a-small-vault";
import * as z from "zod";

const onWindows = process.platform === "win32";
const onAMac = process.platform === "darwin";

const temporary = mkdtempSync(path.join(os.tmpdir(), "vault-scripts-"));
after(() => rmSync(temporary, { recursive: true, force: true }));

const newPlace = () => mkdtempSync(path.join(temporary, "place-"));

const manifest = z.object({
  version: z.string(),
  version_name: z.string(),
  key: z.string(),
});

const manifestIn = (extension: string) =>
  manifest.parse(
    JSON.parse(readFileSync(path.join(extension, "manifest.json"), "utf8")),
  );

const noVariableOfAScript = {
  ...noVariableOfABuild,
  CARGO_TARGET_DIR: undefined,
  VAULT_BUILD_VERSION: undefined,
  VAULT_GOARCH: undefined,
  VAULT_INSTALL_DIR: undefined,
  VAULT_STAGE_ONLY: undefined,
  VAULT_VERSION_NAME: undefined,
  GIT_CONFIG_COUNT: "1",
  GIT_CONFIG_KEY_0: "protocol.file.allow",
  GIT_CONFIG_VALUE_0: "always",
};

type Variables = Partial<Record<string, string>>;

const scriptIn = (repository: string, line: string[], variables: Variables) => {
  const [command = "", ...words] = line;
  return spawnSync(command, words, {
    cwd: repository,
    encoding: "utf8",
    env: { ...process.env, ...noVariableOfAScript, ...variables },
  });
};

const prepared = (
  repository: string,
  folder: string,
  variables: Variables = {},
) =>
  onWindows
    ? scriptIn(
        repository,
        [
          "powershell",
          "-NoProfile",
          "-ExecutionPolicy",
          "Bypass",
          "-File",
          String.raw`scripts\install.ps1`,
        ],
        { ...variables, VAULT_INSTALL_DIR: folder, VAULT_STAGE_ONLY: "1" },
      )
    : scriptIn(repository, ["scripts/install.sh"], {
        ...variables,
        VAULT_STAGE_ONLY: folder,
      });

const versionOfTheProgramIn = (folder: string) =>
  execFileSync(path.join(folder, onWindows ? "vault.exe" : "vault"), [
    "version",
  ])
    .toString()
    .trim();

const namesIn = (folder: string) =>
  readdirSync(folder, { recursive: true, encoding: "utf8" }).toSorted();

const contentOf = (folder: string) =>
  namesIn(folder)
    .map((name) => path.join(folder, name))
    .filter((file) => statSync(file).isFile())
    .map((file) => [file, readFileSync(file, "base64")]);

test("a prepared folder holds the program and the extension with the version of the clone, and nothing of an earlier extension", () => {
  const { repository, extension, commit } = repositoryIn(newPlace());
  const folder = path.join(newPlace(), "stage");
  mkdirSync(path.join(folder, "extension", "earlier"), { recursive: true });
  writeFileSync(path.join(folder, "extension", "earlier.js"), "");
  writeFileSync(path.join(folder, "extension", "earlier", "more.js"), "");

  const { status, stderr } = prepared(repository, folder);

  assert.equal(status, 0, stderr);
  const stamped = manifestIn(path.join(folder, "extension"));
  assert.equal(versionOfTheProgramIn(folder), versionOfTheRepository);
  assert.equal(stamped.version, versionOfTheRepository);
  assert.match(
    stamped.version_name,
    new RegExp(
      String.raw`^1\.1\.12 \(${commit} \d{4}-\d\d-\d\dT\d\d:\d\dZ\)$`,
      "u",
    ),
  );
  assert.equal(
    stamped.key,
    z
      .object({ key: z.string() })
      .parse(
        JSON.parse(readFileSync(path.join(extension, "manifest.json"), "utf8")),
      ).key,
  );
  assert.deepEqual(
    namesIn(path.join(folder, "extension")),
    namesIn(path.join(extension, "dist")),
  );
});

test("the name of a build says that a file of the clone differs from its commit, and is the one that is given", () => {
  const { repository, commit } = repositoryIn(newPlace());
  appendFileSync(path.join(repository, "vault", "src", "main.rs"), "\n");
  const [changed, named] = [newPlace(), newPlace()];

  assert.equal(prepared(repository, changed).status, 0);
  assert.equal(
    prepared(repository, named, { VAULT_VERSION_NAME: "1.1.12 (trial)" })
      .status,
    0,
  );

  assert.ok(
    manifestIn(path.join(changed, "extension")).version_name.startsWith(
      `1.1.12 (${commit}-dirty `,
    ),
  );
  const stamped = manifestIn(path.join(named, "extension"));
  assert.equal(stamped.version_name, "1.1.12 (trial)");
  assert.equal(stamped.version, versionOfTheRepository);
});

test("a file of words is found from the folder of the clone", () => {
  const { repository } = repositoryIn(newPlace());
  writeFileSync(path.join(repository, "words.txt"), "example-shop\n");
  const folder = newPlace();

  const { status, stderr } = prepared(repository, folder, {
    VAULT_WORDS_FILE: "words.txt",
  });

  assert.equal(status, 0, stderr);
  assert.match(
    readFileSync(path.join(folder, "extension", "recipes.json"), "utf8"),
    /example-shop/u,
  );
});

for (const [name, breakIt] of [
  [
    "program",
    (repository: string) =>
      appendFileSync(
        path.join(repository, "vault", "src", "main.rs"),
        "fn main(\n",
      ),
  ],
  [
    "extension",
    (repository: string) =>
      appendFileSync(
        path.join(repository, "extension", "src", "site.ts"),
        'import "chrome-vault/src/not-there";\n',
      ),
  ],
] as const)
  test(`a prepared folder stays as it is when the ${name} does not build`, () => {
    const { repository } = repositoryIn(newPlace());
    const folder = newPlace();
    assert.equal(prepared(repository, folder).status, 0);
    const before = contentOf(folder);
    breakIt(repository);

    const { status } = prepared(repository, folder);

    assert.notEqual(status, 0);
    assert.deepEqual(contentOf(folder), before);
  });

const foldersOfAnInstall = (place: string) => ({
  VAULT_SUDO: "",
  VAULT_BIN_DIR: path.join(place, "bin"),
  VAULT_EXT_DIR: path.join(place, "extension"),
  VAULT_CODE_DIR: path.join(place, "code"),
  VAULT_HOST_DIR: path.join(place, "hosts"),
});

const timeOfTheLastChange = (file: string) =>
  statSync(file, { bigint: true }).ctimeNs;

test(
  "install.sh installs into the folders that it is given, and writes the manifest of the extension last",
  { skip: !onAMac },
  () => {
    const { repository, extension } = repositoryIn(newPlace());
    const place = newPlace();
    const folders = foldersOfAnInstall(place);
    mkdirSync(path.join(folders.VAULT_EXT_DIR, "src"), { recursive: true });
    const earlier = path.join(folders.VAULT_EXT_DIR, "src", "earlier.js");
    writeFileSync(earlier, "");

    const { status, stderr } = scriptIn(
      repository,
      ["scripts/install.sh"],
      folders,
    );

    assert.equal(status, 0, stderr);
    assert.equal(
      versionOfTheProgramIn(folders.VAULT_BIN_DIR),
      versionOfTheRepository,
    );
    assert.equal(
      manifestIn(folders.VAULT_EXT_DIR).version,
      versionOfTheRepository,
    );
    assert.ok(
      existsSync(path.join(folders.VAULT_HOST_DIR, "com.pleand.vault.json")),
    );
    assert.ok(!existsSync(earlier));
    const others = readdirSync(path.join(extension, "dist"), {
      recursive: true,
      encoding: "utf8",
    }).filter((name) => name !== "manifest.json");
    const last = timeOfTheLastChange(
      path.join(folders.VAULT_EXT_DIR, "manifest.json"),
    );
    for (const name of others)
      assert.ok(
        timeOfTheLastChange(path.join(folders.VAULT_EXT_DIR, name)) < last,
        name,
      );
  },
);

test(
  "install.sh changes nothing that is installed when a program does not build",
  { skip: !onAMac },
  () => {
    const { repository } = repositoryIn(newPlace());
    const place = newPlace();
    const folders = foldersOfAnInstall(place);
    const install = () =>
      scriptIn(repository, ["scripts/install.sh"], folders).status;
    assert.equal(install(), 0);
    const before = contentOf(place);

    for (const program of ["vault", "vault-key-code"]) {
      const code = path.join(repository, program, "src", "main.rs");
      const whole = readFileSync(code, "utf8");
      appendFileSync(code, "fn main(\n");

      assert.notEqual(install(), 0, program);
      assert.deepEqual(contentOf(place), before, program);
      writeFileSync(code, whole);
    }
  },
);

test(
  "install.sh builds for the processor of the Mac and for the one that is chosen, and refuses another word",
  { skip: !onAMac },
  () => {
    const { repository } = repositoryIn(newPlace());
    const ofTheMac = process.arch === "arm64" ? "arm64" : "x86_64";
    const word = process.arch === "arm64" ? "arm64" : "amd64";
    for (const variables of [{}, { VAULT_GOARCH: word }]) {
      const folder = newPlace();
      const { status, stderr } = prepared(repository, folder, variables);

      assert.equal(status, 0, stderr);
      assert.equal(
        execFileSync("lipo", ["-archs", path.join(folder, "vault")])
          .toString()
          .trim(),
        ofTheMac,
      );
    }
    const folder = path.join(newPlace(), "stage");

    const refused = prepared(repository, folder, { VAULT_GOARCH: "x86_64" });

    assert.notEqual(refused.status, 0);
    assert.match(refused.stderr, /arm64 또는 amd64/u);
    assert.ok(!existsSync(folder));
  },
);

function addANamelessPackage(extension: string) {
  const packages = path.join(extension, "node_modules");
  rmSync(packages);
  mkdirSync(path.join(packages, "nameless"), { recursive: true });
  for (const name of readdirSync(path.join(extensionFolder, "node_modules")))
    symlinkSync(
      path.join(extensionFolder, "node_modules", name),
      path.join(packages, name),
    );
  writeFileSync(
    path.join(packages, "nameless", "package.json"),
    '{ "version": "0.1.0", "license": "MIT" }',
  );
  const file = path.join(extension, "package.json");
  writeFileSync(
    file,
    readFileSync(file, "utf8").replace(
      '"dependencies": {',
      '"dependencies": { "nameless": "0.1.0",',
    ),
  );
}

for (const [name, repositoryWithIt] of [
  [
    "crate",
    (place: string) => {
      writeANamelessCrateBeside(place);
      return repositoryIn(place, 'nameless = { path = "../../nameless" }\n');
    },
  ],
  [
    "package of the extension",
    (place: string) => {
      const made = repositoryIn(place);
      addANamelessPackage(made.extension);
      return made;
    },
  ],
] as const)
  test(
    `bundle-macos.sh names a ${name} without a license and leaves no file of a release`,
    { skip: !onAMac },
    () => {
      const { repository } = repositoryWithIt(newPlace());

      const { status, stderr } = scriptIn(
        repository,
        ["scripts/bundle-macos.sh", "build"],
        {},
      );

      assert.notEqual(status, 0);
      assert.match(stderr, /라이브러리: nameless 0\.1\.0\n/u);
      assert.deepEqual(readdirSync(path.join(repository, "build")), []);
    },
  );
