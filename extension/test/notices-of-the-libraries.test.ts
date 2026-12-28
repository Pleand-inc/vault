import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, test } from "node:test";

import {
  copyTheExtensionInto,
  extensionFolder,
} from "chrome-vault/test/copied-extension";
import * as z from "zod";

const repositoryFolder = path.dirname(extensionFolder);
const macWithAnAppleProcessor = "aarch64-apple-darwin";
const platforms = {
  macOS: [macWithAnAppleProcessor, "x86_64-apple-darwin"],
  Windows: ["x86_64-pc-windows-msvc"],
};
const lineBetweenLibraries = `\n${"#".repeat(80)}\n`;

const temporary = mkdtempSync(path.join(os.tmpdir(), "vault-notices-"));
after(() => rmSync(temporary, { recursive: true, force: true }));

function noticesWrittenIn(extension: string, targets: string[]) {
  const file = path.join(
    mkdtempSync(path.join(temporary, "notices-")),
    "notices.txt",
  );
  const { status, stderr } = spawnSync(
    process.execPath,
    ["scripts/notices-of-the-libraries.ts", file, ...targets],
    { cwd: extension, encoding: "utf8" },
  );
  return { status, stderr, file };
}

function noticesOf(targets: string[], extension = extensionFolder) {
  const { status, stderr, file } = noticesWrittenIn(extension, targets);
  assert.equal(status, 0, stderr);
  const [, ...notices] = readFileSync(file, "utf8").split(lineBetweenLibraries);
  return new Map(
    notices.map((notice) => [notice.slice(0, notice.indexOf("\n")), notice]),
  );
}

const cratesOnTheEdges = (kinds: string, target: string) =>
  execFileSync(
    "cargo",
    [
      "tree",
      "--locked",
      "--package=vault",
      `--edges=${kinds}`,
      `--target=${target}`,
      "--prefix=none",
    ],
    { cwd: repositoryFolder, encoding: "utf8" },
  )
    .trim()
    .split("\n")
    .map((line) => line.split(" v", 2))
    .map(([name = "", rest = ""]) => `${name} ${rest.split(" ", 1).join()}`);

const versionIn = (folder: string) =>
  z
    .object({ version: z.string() })
    .parse(JSON.parse(readFileSync(path.join(folder, "package.json"), "utf8")))
    .version;

for (const [platform, targets] of Object.entries(platforms))
  test(`the notices for ${platform} name each library that the program links there, and none of a test or a build`, () => {
    const linked = new Set(
      targets.flatMap((target) => cratesOnTheEdges("normal", target)),
    );
    const others = targets
      .flatMap((target) => cratesOnTheEdges("normal,build,dev", target))
      .filter((crate) => !linked.has(crate));

    const named = new Set(noticesOf(targets).keys());

    assert.ok(linked.size > 50);
    assert.ok(others.length > 0);
    for (const crate of linked)
      assert.equal(named.has(crate), !crate.startsWith("vault 0."), crate);
    for (const crate of others) assert.ok(!named.has(crate), crate);
  });

test("a notice holds the license of the library and the whole of each text, also of one that lies deeper in its folder", () => {
  const notices = noticesOf([macWithAnAppleProcessor]);
  const [, ofTheCryptography = ""] =
    [...notices].find(([title]) => title.startsWith("aws-lc-sys ")) ?? [];
  const [, ofTheFile = ""] =
    [...notices].find(([title]) => title.startsWith("vault-file ")) ?? [];

  assert.match(ofTheCryptography, /^라이선스: ISC AND /mu);
  for (const file of [
    "LICENSE",
    "aws-lc/LICENSE",
    "aws-lc/third_party/fiat/LICENSE",
  ])
    assert.ok(ofTheCryptography.includes(`\n--- ${file} ---\n`), file);
  for (const file of ["LICENSE", "NOTICE"])
    assert.ok(
      ofTheFile.includes(
        readFileSync(path.join(repositoryFolder, file), "utf8").trimEnd(),
      ),
      file,
    );
});

test("the notices hold the standard library of Rust with its two licenses", () => {
  const [, notice = ""] =
    [...noticesOf([macWithAnAppleProcessor])].find(([title]) =>
      /^Rust 표준 라이브러리 1\.\d+\.\d+$/u.test(title),
    ) ?? [];

  assert.match(notice, /^라이선스: MIT OR Apache-2\.0$/mu);
  assert.match(notice, /Copyright \(c\) The Rust Project Contributors/u);
  assert.match(notice, /TERMS AND CONDITIONS FOR USE, REPRODUCTION/u);
});

test("the notices for macOS hold the crate of the QR code with the license that the repository keeps", () => {
  const notice = noticesOf(platforms.macOS).get("qrcodegen 1.8.0") ?? "";

  assert.match(notice, /^라이선스: MIT$/mu);
  assert.match(notice, /^Copyright \(c\) Project Nayuki\. \(MIT License\)$/mu);
  assert.ok(
    notice.includes(
      readFileSync(
        path.join(
          extensionFolder,
          "scripts/licenses-of-libraries/qrcodegen-1.8.0/LICENSE",
        ),
        "utf8",
      ).trimEnd(),
    ),
  );
});

test("the notices hold the libraries of the extension and none of its tools", () => {
  const notices = noticesOf([macWithAnAppleProcessor]);
  const packages = path.join(extensionFolder, "node_modules");
  const codeChecks = path.join(repositoryFolder, "code-checks");
  const commit = execFileSync("git", ["rev-parse", "HEAD"], {
    cwd: codeChecks,
    encoding: "utf8",
  }).trim();
  const zod = path.join(packages, "zod");

  for (const [title, license, folder, files] of [
    [`zod ${versionIn(zod)}`, "MIT", zod, ["LICENSE"]],
    [
      `code-checks ${commit}`,
      "(MIT OR Apache-2.0)",
      codeChecks,
      ["LICENSE-APACHE", "LICENSE-MIT"],
    ],
  ] as const) {
    const notice = notices.get(title) ?? "";
    assert.ok(notice.includes(`\n라이선스: ${license}\n`), title);
    for (const file of files)
      assert.ok(
        notice.includes(
          readFileSync(path.join(folder, file), "utf8").trimEnd(),
        ),
        `${title} ${file}`,
      );
  }
  for (const tool of ["puppeteer-core", "rolldown", "typescript"])
    assert.ok(
      !notices.has(`${tool} ${versionIn(path.join(packages, tool))}`),
      tool,
    );
});

test("the notices hold the list of the public suffixes with its license and the address of its source", () => {
  const [, notice = ""] =
    [...noticesOf([macWithAnAppleProcessor])].find(([title]) =>
      title.startsWith("public_suffix_list.dat "),
    ) ?? [];

  assert.match(notice, /^라이선스: Mozilla Public License 2\.0$/mu);
  assert.ok(
    notice.includes("https://publicsuffix.org/list/public_suffix_list.dat"),
  );
  assert.ok(notice.includes("https://mozilla.org/MPL/2.0/"));
});

const crateNamed = (name: string, dependencies: string) =>
  `[package]\nname = "${name}"\nversion = "0.1.0"\nedition = "2021"\nlicense = "MIT"\n\n[dependencies]\n${dependencies}`;

function writeACrate(folder: string, manifest: string) {
  mkdirSync(path.join(folder, "src"), { recursive: true });
  writeFileSync(path.join(folder, "Cargo.toml"), manifest);
  writeFileSync(path.join(folder, "src", "lib.rs"), "");
}

function repositoryWhoseProgramUses(dependencies: string) {
  const place = mkdtempSync(path.join(temporary, "repository-"));
  const repository = path.join(place, "vault");
  writeACrate(path.join(place, "nameless"), crateNamed("nameless", ""));
  mkdirSync(repository);
  writeFileSync(
    path.join(repository, "Cargo.toml"),
    '[workspace]\nmembers = ["vault"]\nresolver = "3"\n',
  );
  writeACrate(
    path.join(repository, "vault"),
    crateNamed("vault", dependencies),
  );
  execFileSync("cargo", ["generate-lockfile", "--offline"], {
    cwd: repository,
    stdio: "ignore",
  });
  const extension = path.join(repository, "extension");
  copyTheExtensionInto(extension);
  return { extension };
}

const repositoryWithANamelessCrate = () =>
  repositoryWhoseProgramUses('nameless = { path = "../../nameless" }\n');

function repositoryWithANamelessPackage() {
  const { extension } = repositoryWhoseProgramUses("");
  const packages = path.join(extension, "node_modules");
  rmSync(packages);
  mkdirSync(path.join(packages, "nameless"), { recursive: true });
  for (const name of readdirSync(path.join(extensionFolder, "node_modules")))
    symlinkSync(
      path.join(extensionFolder, "node_modules", name),
      path.join(packages, name),
      "junction",
    );
  writeFileSync(
    path.join(packages, "nameless", "package.json"),
    '{ "version": "1.2.3", "license": "MIT" }',
  );
  const manifest = path.join(extension, "package.json");
  writeFileSync(
    manifest,
    readFileSync(manifest, "utf8").replace(
      '"dependencies": {',
      '"dependencies": { "nameless": "1.2.3",',
    ),
  );
  return { extension };
}

const keptLicense = "The license of nameless that the repository keeps";

function keepALicenseOf(library: string, extension: string) {
  const folder = path.join(extension, "scripts/licenses-of-libraries", library);
  mkdirSync(folder);
  writeFileSync(path.join(folder, "LICENSE"), `${keptLicense}\n`);
}

for (const [kind, repositoryWithIt, version] of [
  ["crate", repositoryWithANamelessCrate, "0.1.0"],
  ["package of the extension", repositoryWithANamelessPackage, "1.2.3"],
] as const) {
  for (const [name, keptVersions] of [
    ["no license", []],
    ["one of another version alone", ["0.1.1", "1.2.30"]],
  ] as const)
    test(`a ${kind} without a file of a license, for which the repository keeps ${name}, is named, and no notices are written`, () => {
      const { extension } = repositoryWithIt();
      for (const kept of keptVersions)
        keepALicenseOf(`nameless-${kept}`, extension);

      const { status, stderr, file } = noticesWrittenIn(extension, [
        macWithAnAppleProcessor,
      ]);

      assert.equal(status, 1);
      const [, named] =
        /라이선스 파일이 없는 라이브러리: (.*?)\r?\n/u.exec(stderr) ?? [];
      assert.equal(named, `nameless ${version}`);
      assert.ok(!existsSync(file));
    });

  test(`a ${kind} without a file of a license stands on each platform with the text that the repository keeps for its version`, () => {
    const { extension } = repositoryWithIt();
    keepALicenseOf(`nameless-${version}`, extension);

    for (const targets of Object.values(platforms))
      assert.equal(
        noticesOf(targets, extension).get(`nameless ${version}`)?.trimEnd(),
        `nameless ${version}\n라이선스: MIT\n\n--- LICENSE ---\n\n${keptLicense}`,
      );
  });
}
