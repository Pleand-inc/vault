import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

import {
  changeTheGithub,
  githubIn,
  writeTheGithub,
} from "chrome-vault/test/checks/github-of-a-release";
import { endOfTheWorkflow } from "chrome-vault/test/checks/run-of-a-release";
import type { Start } from "chrome-vault/test/checks/run-of-a-release";
import { repositoryFolder } from "chrome-vault/test/checks/workflows-of-the-repository";

const checksFolder = path.join(repositoryFolder, "extension/test/checks");
const toolOfARelease = path.join(repositoryFolder, "target/debug/release");
const bytesOfASeed = 32;

export const keyOfTheTests = readFileSync(
  path.join(
    repositoryFolder,
    "crates/vault-release/tests/fixtures/private-key-by-go.txt",
  ),
  "utf8",
).trim();

const publicKeyOfTheTests = Buffer.from(keyOfTheTests, "base64")
  .subarray(bytesOfASeed)
  .toString("base64");

export const buildTheTool = () =>
  execFileSync("cargo", ["build", "--locked", "-p", "vault-release"], {
    cwd: repositoryFolder,
    env: { ...process.env, CARGO_TARGET_DIR: undefined },
    stdio: "ignore",
  });

export const signedBy = (key: string, version: string, folder: string) =>
  execFileSync(
    toolOfARelease,
    [
      "manifest",
      `--version=${version}`,
      `--asset=darwin-arm64=${folder}/vault-${version}-darwin-arm64.tar.gz`,
      `--asset=darwin-amd64=${folder}/vault-${version}-darwin-amd64.tar.gz`,
      `--asset=windows-amd64=${folder}/vault-setup-${version}.exe`,
    ],
    {
      encoding: "utf8",
      env: { ...process.env, VAULT_UPDATE_SIGNING_KEY: key },
    },
  );

export function anotherKeyIn(folder: string) {
  const file = path.join(folder, "another-key");
  execFileSync(toolOfARelease, ["keygen", "--out", file], { stdio: "ignore" });
  return readFileSync(file, "utf8").trim();
}

const programsOfARunner = {
  arch: 'shift\nexec "$@"',
  cargo: [
    '[ "$*" = "build --locked --release -p vault-release" ]',
    "mkdir -p target/release",
    'cp "$(dirname "$0")/release" target/release/release',
  ].join("\n"),
  choco: "exit 0",
  gh: `exec "${process.execPath}" --disable-warning=ExperimentalWarning "${checksFolder}/gh-of-a-release.ts" "$@"`,
  pwsh: 'exec scripts/build-installer.sh "$1"',
  release: [
    `[ "$1" != verify ] || exec "${toolOfARelease}" verify --pubkey "${publicKeyOfTheTests}" "$2"`,
    `exec "${toolOfARelease}" "$@"`,
  ].join("\n"),
  rustup: "exit 0",
  softwareupdate: "exit 0",
} as const;

function writeThePrograms(folder: string) {
  mkdirSync(folder);
  for (const [name, text] of Object.entries(programsOfARunner))
    writeFileSync(path.join(folder, name), `#!/bin/sh\nset -eu\n${text}\n`, {
      mode: 0o755,
    });
}

const git = (repository: string, ...line: string[]) =>
  execFileSync(
    "git",
    ["-c", "user.name=Dana", "-c", "user.email=dana@example.com", ...line],
    { cwd: repository, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
  ).trim();

const commitIn = (repository: string) =>
  git(repository, "commit", "--quiet", "--allow-empty", "--message=change");

function writeTheRepository(repository: string, version: string) {
  const [major = "", minor = "", commits = ""] = version.split(".");
  mkdirSync(path.join(repository, "extension"), { recursive: true });
  cpSync(path.join(checksFolder, "stand-ins"), `${repository}/scripts`, {
    recursive: true,
  });
  cpSync(
    path.join(repositoryFolder, "scripts/release"),
    `${repository}/scripts/release`,
    { recursive: true },
  );
  writeFileSync(
    path.join(repository, "extension/manifest.json"),
    `{\n  "version": "${major}.${minor}.0"\n}\n`,
  );
  git(repository, "init", "--quiet", "--initial-branch=main");
  git(repository, "add", "--all");
  for (let count = 0; count < Number(commits); count++) commitIn(repository);
}

const checksThatSucceeded = [
  { name: "test (macos-latest)", state: "success" },
  { name: "installer", state: "success" },
];

export class PlaceOfARelease {
  readonly github: string;
  readonly #repository: string;
  readonly #programs: string;

  constructor(folder: string, version: string) {
    this.github = path.join(folder, "github");
    this.#repository = path.join(this.github, "repository");
    this.#programs = path.join(folder, "programs");
    mkdirSync(path.join(this.github, "artifacts"), { recursive: true });
    writeThePrograms(this.#programs);
    writeTheRepository(this.#repository, version);
    writeTheGithub(this.github, {
      releases: [],
      tags: {},
      checks: {},
      changedAtTheUpload: {},
    });
    this.letTheChecksEndWith(checksThatSucceeded);
  }

  newestCommit() {
    return git(this.#repository, "rev-parse", "main");
  }

  addACommit() {
    commitIn(this.#repository);
    this.letTheChecksEndWith(checksThatSucceeded);
  }

  letTheChecksEndWith(checks: typeof checksThatSucceeded | undefined) {
    const commit = this.newestCommit();
    changeTheGithub(this.github, (github) => {
      if (checks === undefined) delete github.checks[commit];
      else github.checks[commit] = checks;
    });
  }

  holdTheRelease(version: string) {
    const folder = path.join(this.github, `files-of-${version}`);
    mkdirSync(folder);
    const names = [
      `vault-${version}-darwin-arm64.tar.gz`,
      `vault-${version}-darwin-amd64.tar.gz`,
      `vault-setup-${version}.exe`,
      `vault-setup-${version}.pkg`,
    ];
    for (const name of names)
      writeFileSync(path.join(folder, name), `${name} from before`);
    writeFileSync(
      path.join(folder, "latest.json"),
      signedBy(keyOfTheTests, version, folder),
    );
    changeTheGithub(this.github, (github) => {
      for (const release of github.releases) release.isTheLatest = false;
      github.releases.push({
        tag: `v${version}` as const,
        commit: "0".repeat(40),
        isADraft: false,
        isTheLatest: true,
        files: Object.fromEntries(
          [...names, "latest.json"].map((name) => [
            name,
            path.join(folder, name),
          ]),
        ),
      });
    });
  }

  run(start: Partial<Start> = {}) {
    return endOfTheWorkflow({
      github: this.github,
      programs: this.#programs,
      ref: "refs/heads/main",
      commit: this.newestCommit(),
      key: keyOfTheTests,
      variables: {},
      beforeTheJob: {},
      ...start,
    });
  }

  latestRelease() {
    const latest = githubIn(this.github).releases.find(
      ({ isTheLatest }) => isTheLatest,
    );
    if (latest === undefined) return undefined;
    const contents = Object.entries(latest.files).map(
      ([name, file]) => [name, readFileSync(file, "base64")] as const,
    );
    return { ...latest, contents: Object.fromEntries(contents) };
  }
}
