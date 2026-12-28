import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import {
  filesOfRustUnder,
  filesOfRustWith,
  testsOfTheCodes,
  textOfTheFile,
} from "chrome-vault/test/checks/files-of-the-repository";
import * as z from "zod";

const repositoryFolder = path.resolve(
  fileURLToPath(import.meta.url),
  "../../../..",
);
const workflow = readFileSync(
  path.join(repositoryFolder, ".github/workflows/ci.yml"),
  "utf8",
);

const jobNamed = (name: string) =>
  new RegExp(`\\n  ${name}:\\n(?:(?:    .*)?\\n)+`, "u").exec(workflow)?.[0] ??
  "";

const stepsOf = (job: string) => job.split(/\n {6}- /u).slice(1);

const stepThatRuns = (command: string) =>
  stepsOf(jobNamed("test")).find((step) =>
    step.split("\n").includes(`        run: ${command}`),
  ) ?? "";

const commentCheckOf = (root: string) =>
  spawnSync(
    process.execPath,
    ["code-checks/scripts/find-comments.ts", "--root", root],
    { cwd: repositoryFolder, encoding: "utf8" },
  );

const commentCheckWith = (sample: string, text: string) => {
  const file = path.join(repositoryFolder, "extension", sample);
  writeFileSync(file, text);
  try {
    return commentCheckOf("extension");
  } finally {
    rmSync(file);
  }
};

test("the workflow starts for each push and each pull request, and names no secret and no condition of a job", () => {
  assert.match(workflow, /\non:\n {2}push:\n {2}pull_request:\npermissions:/u);
  assert.doesNotMatch(workflow, /secrets\b|github\.token/u);
  assert.doesNotMatch(workflow, /^ {4}if:/mu);
});

test("the jobs of the workflow may read the repository alone, and release nothing", () => {
  const permissions = workflow.match(/^ *permissions:.*(?:\n {2,}\S.*)?/gmu);

  assert.deepEqual(permissions, ["permissions:\n  contents: read"]);
  assert.doesNotMatch(
    workflow,
    /upload-artifact|aws s3|git tag|git push|gh release|gh api|release manifest|-p vault-release --/u,
  );
  const actions = new Set(
    [...workflow.matchAll(/uses: (\S+)/gu)].map(([, action]) => action),
  );
  assert.deepEqual(
    actions,
    new Set(["actions/checkout@v4", "actions/setup-node@v4"]),
  );
});

test("the workflow names no address, no mail address and no storage", () => {
  assert.doesNotMatch(
    workflow,
    /https?:|\b[a-z\d-]+\.(?:com|kr|co|net|org|dev|app)\b|_BUCKET|_ENDPOINT/u,
  );
});

test("the tests of the crates run on macOS for the whole workspace and on Windows for the crates of vault, and no step hides a failure", () => {
  const steps = stepsOf(jobNamed("test")).filter((step) =>
    /run: (?:cargo|npm) test\b/u.test(step),
  );

  assert.match(jobNamed("test"), /os: \[macos-latest, windows-latest\]/u);
  assert.deepEqual(
    steps.map((step) => /run: (.*)/u.exec(step)?.[1]),
    [
      "npm test",
      "cargo test --locked",
      "cargo test --locked --no-fail-fast -p vault-file -p vault-update -p vault-release -p vault",
    ],
  );
  for (const step of steps) assert.doesNotMatch(step, /continue-on-error/u);
});

test("the job that tests on Windows runs the tests of the helper of the key program with Windows PowerShell, and hides no failure", () => {
  const step = stepThatRuns(".\\crates\\vault\\presence\\main.test.ps1");

  assert.match(step, /\n {8}if: runner\.os == 'Windows'\n/u);
  assert.match(step, /\n {8}shell: powershell\n/u);
  assert.doesNotMatch(step, /continue-on-error/u);
});

test("a job on Linux tests the library of the keys and vault, and no step hides a failure", () => {
  const job = jobNamed("key-programs-on-linux");
  const steps = stepsOf(job).filter((step) => /cargo test\b/u.test(step));

  assert.match(job, /\n {4}runs-on: ubuntu-latest\n/u);
  assert.deepEqual(
    steps.map((step) => /run: (.*)/u.exec(step)?.[1]),
    ["cargo test --locked -p vault-key", "cargo test --locked -p vault"],
  );
  assert.doesNotMatch(job, /continue-on-error|\|\||; /u);
});

const testsOfTheKeys = "crates/vault/tests/keys";

test("no test of the keys or of the codes is marked as ignored, and none of the keys is left out on a system, but for the folder of vault, which is for macOS and Linux", () => {
  assert.deepEqual(
    [
      ...filesOfRustWith(/#!?\[(?:ignore|cfg(?:_attr)?\((?!test\)))/u, [
        "crates/vault-key/tests",
      ]),
      ...filesOfRustWith(
        /#!?\[(?:ignore|cfg(?:_attr)?\((?!(?:test|unix)\)))/u,
        [testsOfTheKeys],
      ),
      ...filesOfRustWith(
        /#!?\[(?:ignore|cfg(?:_attr)?\([^\]]*(?:target_|unix|windows))/u,
        ["crates/vault-key/src"],
      ),
      ...filesOfRustWith(/#!?\[(?:ignore|cfg_attr\([^\]]*\bignore)\b/u, [
        testsOfTheCodes,
      ]),
    ],
    [],
  );
});

test("a test of vault that starts an act of the keys without --vault stands in the folder of the keys, or in that of the codes", () => {
  const listsOfWords =
    /\[\s*"key",\s*"(?:add|list|remove|run|stand|record|state|lock|enroll)"[^\]]*\]/gu;
  const wordsOfAnotherCommand = /"--vault"|"--help"|"-h"/u;
  const wordsOfAPattern = /,\s*\.\.\s*\]/u;

  const elsewhere = filesOfRustUnder("crates/vault/tests")
    .filter(
      (file) =>
        !file.startsWith(testsOfTheKeys) && !file.startsWith(testsOfTheCodes),
    )
    .flatMap((file) =>
      [...textOfTheFile(file).matchAll(listsOfWords)]
        .map(([words]) => words)
        .filter(
          (words) =>
            !wordsOfAnotherCommand.test(words) && !wordsOfAPattern.test(words),
        )
        .map((words) => `${file}: ${words}` as const),
    );

  assert.deepEqual(elsewhere, []);
});

const targetsOfThePackages = z
  .object({
    packages: z.array(
      z.object({
        name: z.string(),
        targets: z.array(
          z.object({
            kind: z.array(z.string()),
            name: z.string(),
            src_path: z.string(),
            test: z.boolean(),
            "required-features": z.array(z.string()).default([]),
          }),
        ),
      }),
    ),
  })
  .transform(({ packages }) =>
    packages.flatMap(({ name, targets }) =>
      targets.map((target) => ({ ...target, package: name })),
    ),
  )
  .parse(
    JSON.parse(
      execFileSync(
        "cargo",
        ["metadata", "--no-deps", "--locked", "--format-version", "1"],
        { cwd: repositoryFolder, encoding: "utf8" },
      ),
    ),
  );

test("the package vault-key is a library, and no package builds a program vault-key or vault-key-code", () => {
  const ofTheKeys = targetsOfThePackages.filter(
    (target) => target.package === "vault-key",
  );
  const programs = targetsOfThePackages.filter(({ kind }) =>
    kind.includes("bin"),
  );

  assert.ok(ofTheKeys.some(({ kind }) => kind.includes("lib")));
  assert.ok(!programs.some((target) => target.package === "vault-key"));
  const names = programs.map(({ name }) => name);
  for (const name of ["vault-key", "vault-key-code"])
    assert.ok(!names.includes(name), name);
});

test("the tests of vault run each file of the folders of the keys and of the codes", () => {
  const roots = targetsOfThePackages.filter(
    (target) => target.package === "vault" && target.kind.includes("test"),
  );
  const filesThatRun = roots.flatMap(({ src_path: root }) => {
    const modules = readFileSync(root, "utf8").matchAll(
      /(?:#\[path = "([^"]+)"\]\s*)?\bmod (\w+);/gu,
    );
    return [
      root,
      ...[...modules].map(([, place, name]) =>
        path.resolve(path.dirname(root), place ?? `${name}.rs`),
      ),
    ];
  });

  assert.ok(roots.every((target) => target.test));
  assert.deepEqual(
    roots.flatMap((target) => target["required-features"]),
    [],
  );
  assert.deepEqual(
    [testsOfTheKeys, testsOfTheCodes]
      .flatMap(filesOfRustUnder)
      .filter(
        (file) => !filesThatRun.includes(path.join(repositoryFolder, file)),
      ),
    [],
  );
});

const stepOnABundleNamed = (start: string) =>
  stepsOf(jobNamed("bundle-macos")).find((step) =>
    step.startsWith(`name: ${start}`),
  ) ?? "";

const stepOnTheHelper = stepOnABundleNamed(
  "Fail when the vault of a bundle starts a program",
);
const stepOnTheVariables = stepOnABundleNamed(
  "Fail when the vault of a bundle holds a variable of the tests of the codes",
);

test("the steps on the vault of a bundle follow the one that makes the bundles, and hide no failure", () => {
  const steps = stepsOf(jobNamed("bundle-macos"));
  const thatMakesThem = steps.findIndex((step) =>
    step.includes("run: scripts/bundle-macos.sh build"),
  );

  assert.ok(thatMakesThem >= 0);
  for (const step of [stepOnTheHelper, stepOnTheVariables]) {
    assert.ok(steps.indexOf(step) > thatMakesThem);
    assert.doesNotMatch(step, /continue-on-error|\n {8}if:/u);
  }
});

const statusOnABundle = (step: string, putVaultAt: (file: string) => void) => {
  const place = mkdtempSync(path.join(os.tmpdir(), "vault-bundle-"));
  try {
    const bundled = path.join(place, "bundled");
    mkdirSync(path.join(bundled, "extension"), { recursive: true });
    mkdirSync(path.join(place, "build"));
    putVaultAt(path.join(bundled, "vault"));
    execFileSync("tar", [
      "-czf",
      path.join(place, "build", "vault-1.1.1-darwin-arm64.tar.gz"),
      "-C",
      bundled,
      "vault",
      "extension",
    ]);
    const [, commands = ""] = step.split("\n        run: |\n");
    return spawnSync("bash", ["-e", "-c", commands], {
      cwd: place,
      env: { ...process.env, VAULT_FILE: undefined, RUNNER_TEMP: place },
      stdio: "ignore",
    }).status;
  } finally {
    rmSync(place, { recursive: true, force: true });
  }
};

const statusOfTheStepWith = (vault: string) =>
  statusOnABundle(stepOnTheHelper, (file) =>
    writeFileSync(file, `#!/bin/sh\n${vault}\n`, { mode: 0o755 }),
  );

const statusWithTheVaultBuiltWith = (options: string[], step: string) =>
  statusOnABundle(step, (file) => {
    const target = path.join(repositoryFolder, "target/vault-of-a-bundle");
    execFileSync(
      "cargo",
      ["build", "--quiet", "--locked", "--package", "vault", ...options],
      {
        cwd: repositoryFolder,
        env: { ...process.env, CARGO_TARGET_DIR: target },
      },
    );
    cpSync(path.join(target, "debug/vault"), file);
  });

const startsTheProgramBesideIt = '"$(dirname "$0")/vault-key-presence"';
const refusesAnActThatIsNone =
  'echo "usage: make | agree | make-asking-keys | sign | open" >&2; exit 2';

const vaultThat = (does: {
  adds: string;
  makesTheKeysOfAConnection: string;
  isGivenNoAct: string;
}) => `case "$*" in
  "key add records --scheme variable") ${does.adds} ;;
  "part asking-device keys") ${does.makesTheKeysOfAConnection} ;;
  "part presence") ${does.isGivenNoAct} ;;
esac`;

const vaultThatMakesNoKey = {
  adds: "exit 1",
  makesTheKeysOfAConnection: "exit 1",
  isGivenNoAct: refusesAnActThatIsNone,
};

test("the step on the program beside the vault of a bundle passes a vault that makes no key", () => {
  assert.equal(statusOfTheStepWith(vaultThat(vaultThatMakesNoKey)), 0);
});

for (const [name, fault] of [
  ["starts that program for an add", { adds: startsTheProgramBesideIt }],
  [
    "starts that program for the keys of a connection",
    { makesTheKeysOfAConnection: startsTheProgramBesideIt },
  ],
  [
    "starts that program without an act",
    {
      isGivenNoAct: `${startsTheProgramBesideIt}; ${refusesAnActThatIsNone}`,
    },
  ],
  [
    "ends with another status without an act",
    { isGivenNoAct: refusesAnActThatIsNone.replace("exit 2", "exit 64") },
  ],
  ["names no act of the helper", { isGivenNoAct: "exit 2" }],
] as const)
  test(`the step on the program beside the vault of a bundle fails for a vault that ${name}`, () => {
    assert.notEqual(
      statusOfTheStepWith(vaultThat({ ...vaultThatMakesNoKey, ...fault })),
      0,
    );
  });

for (const [name, step] of [
  ["the program beside the vault", stepOnTheHelper],
  ["the variables in the vault", stepOnTheVariables],
] as const)
  test(
    `the step on ${name} of a bundle fails for the vault that is built with the feature of the tests, and passes the one without it`,
    { skip: process.platform !== "darwin" },
    () => {
      assert.notEqual(
        statusWithTheVaultBuiltWith(["--features", "stand-ins"], step),
        0,
      );
      assert.equal(statusWithTheVaultBuiltWith([], step), 0);
    },
  );

test("the files of a release are built and installed on a runner of their platform", () => {
  const [windows, macOS] = [jobNamed("installer"), jobNamed("bundle-macos")];

  assert.match(windows, /runs-on: windows-latest/u);
  assert.match(windows, /build-installer\.ps1[^]*Start-Process \$setup/u);
  assert.match(macOS, /runs-on: macos-latest/u);
  assert.match(
    macOS,
    /bundle-macos\.sh[^]*VAULT_TEST_BUNDLE=[^]*sudo installer -pkg/u,
  );
});

test("each job that builds the extension checks out the submodule", () => {
  const commandsThatBuild = [
    ["test", "npm test"],
    ["key-change", "npm run test:change-of-a-key"],
    ["installer", "scripts\\build-installer.ps1"],
    ["bundle-macos", "scripts/bundle-macos.sh"],
  ] as const;
  for (const [name, command] of commandsThatBuild) {
    const [checkout] = stepsOf(jobNamed(name));

    assert.ok(jobNamed(name).includes(command), name);
    assert.match(checkout ?? "", /^uses: actions\/checkout@/u, name);
    assert.match(checkout ?? "", /\n {10}submodules: true(?:\n|$)/u, name);
  }
});

test("the job that tests each crate installs the packages of the extension before", () => {
  const steps = stepsOf(jobNamed("test"));
  const install = steps.findIndex(
    (step) =>
      step.startsWith("run: npm ci\n") &&
      step.includes("working-directory: extension"),
  );
  const tests = steps.findIndex((step) => step.includes("run: cargo test"));

  assert.ok(install >= 0);
  assert.ok(tests > install);
});

test("the job installs the packages of code-checks on macOS alone", () => {
  const install = stepsOf(jobNamed("test")).find((step) =>
    step.includes("working-directory: code-checks"),
  );

  assert.match(install ?? "", /\n {8}if: runner\.os == 'macOS'\n/u);
  assert.match(install ?? "", /\n {10}pnpm install --frozen-lockfile /u);
});

test("the steps of the lint and of the format check run that command alone, on macOS, and stop the job when it fails", () => {
  for (const command of ["npm run lint", "npm run format:check"]) {
    const step = stepThatRuns(command);

    assert.match(step, /\n {8}if: runner\.os == 'macOS'\n/u, command);
    assert.match(step, /\n {8}working-directory: extension(?:\n|$)/u, command);
    assert.doesNotMatch(step, /continue-on-error/u, command);
  }
});

test("each run of the comment check in the workflow names one root, and one names the extension", () => {
  const roots = workflow
    .split("\n")
    .filter((line) => line.includes("find-comments.ts"))
    .map((line) => line.split("find-comments.ts")[1]);

  assert.ok(roots.includes(" --root extension"), roots.join());
  for (const root of roots) {
    assert.match(root ?? "", /^ --root [\w/-]+$/u);
  }
});

test("the comment check names a comment in a JSON file and in a Markdown file of the extension", () => {
  const samples = [
    ["sample-with-a-comment.json", '// trial\n{ "trial": 1 }\n', 1],
    ["sample-with-a-comment.md", "# trial\n\n<!-- trial -->\n", 3],
  ] as const;
  for (const [sample, text, line] of samples) {
    const check = commentCheckWith(sample, text);

    assert.equal(check.status, 1, sample);
    assert.ok(check.stdout.split("\n").includes(`${sample}:${line}`), sample);
  }
});

test("the comment check passes the files of the extension on the branch", () => {
  const check = commentCheckOf("extension");

  assert.equal(check.status, 0, check.stdout);
});
