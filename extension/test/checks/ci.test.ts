import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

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
  const step = stepThatRuns(".\\vault-key-presence\\main.test.ps1");

  assert.match(step, /\n {8}if: runner\.os == 'Windows'\n/u);
  assert.match(step, /\n {8}shell: powershell\n/u);
  assert.doesNotMatch(step, /continue-on-error/u);
});

test("a job on Linux tests vault and the two key programs, the one of the codes with a folder that the runner alone can write, and no step hides a failure", () => {
  const job = jobNamed("key-programs-on-linux");
  const steps = stepsOf(job).filter((step) => /cargo test\b/u.test(step));

  assert.match(job, /\n {4}runs-on: ubuntu-latest\n/u);
  assert.deepEqual(
    steps.map((step) => /run: (.*)/u.exec(step)?.[1]),
    [
      "cargo test --locked -p vault-key",
      'mkdir -m 700 "$HOME/temporary" && TMPDIR="$HOME/temporary" cargo test --locked -p vault-key-code',
      "cargo test --locked -p vault",
    ],
  );
  assert.doesNotMatch(job, /continue-on-error|\|\||; /u);
});

test("no test of the two key programs is left out on a system or marked as ignored", () => {
  const left = ["vault-key/tests", "vault-key-code/tests"].flatMap((folder) =>
    readdirSync(path.join(repositoryFolder, folder), {
      recursive: true,
      encoding: "utf8",
    })
      .filter((file) => file.endsWith(".rs"))
      .filter((file) =>
        /#!?\[(?:ignore|cfg(?:_attr)?\((?!test\)))/u.test(
          readFileSync(path.join(repositoryFolder, folder, file), "utf8"),
        ),
      ),
  );

  assert.deepEqual(left, []);
});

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
