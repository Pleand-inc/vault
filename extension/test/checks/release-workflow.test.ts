import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { test } from "node:test";

import {
  namesOfTheWorkflows,
  repositoryFolder,
  textOfTheWorkflow,
  workflowOfARelease,
} from "chrome-vault/test/checks/workflows-of-the-repository";
import { extensionFolder } from "chrome-vault/test/copied-extension";

const jobs = Object.entries(workflowOfARelease.jobs);
const steps = jobs.flatMap(([job, { steps: held }]) =>
  held.map((step) => ({ job, ...step })),
);

test("a person who starts the workflow is the one thing that starts it", () => {
  assert.deepEqual(Object.keys(workflowOfARelease.on), ["workflow_dispatch"]);
});

test("the key goes to the step of the job sign that runs the tool of a release and nothing else, and no other workflow names it or an environment", () => {
  const holders = jobs.filter(([, { environment }]) => environment);
  assert.deepEqual(
    holders.map(([name, { environment }]) => [name, environment]),
    [["sign", "release"]],
  );

  const signing = steps.filter((step) =>
    JSON.stringify(step).includes("secrets."),
  );
  assert.equal(signing.length, 1);
  assert.equal(signing[0]?.job, "sign");
  assert.equal(
    signing[0]?.env["VAULT_UPDATE_SIGNING_KEY"],
    "${{ secrets.VAULT_UPDATE_SIGNING_KEY }}",
  );
  assert.match(
    signing[0]?.run ?? "",
    /^tool\/release manifest [^;&|`()\n]+ > files\/latest\.json$/u,
  );

  for (const name of namesOfTheWorkflows())
    if (name !== "release.yml")
      assert.doesNotMatch(
        textOfTheWorkflow(name),
        /environment:|VAULT_UPDATE_SIGNING_KEY/u,
        name,
      );
});

test("each action of a release is one of GitHub itself at one commit", () => {
  for (const { job, uses } of steps)
    if (uses !== undefined)
      assert.match(uses, /^actions\/[a-z-]+@[0-9a-f]{40}$/u, job);
});

test("the builds of a release get the source of the repository that the workflow runs in, and no other variable of a build", () => {
  const variables = steps.flatMap(({ job, env }) =>
    Object.entries(env)
      .filter(([name]) => name.startsWith("VAULT_") && job !== "sign")
      .map(([name, value]) => [job, name, value]),
  );

  const source = "github:${{ github.repository }}";
  assert.deepEqual(variables, [
    ["macos", "VAULT_UPDATE_SOURCE", source],
    ["windows", "VAULT_UPDATE_SOURCE", source],
  ]);
});

test("a build of a release has the whole history and the submodule, and takes nothing from a cache", () => {
  for (const name of ["macos", "windows"]) {
    const [checkout] = workflowOfARelease.jobs[name]?.steps ?? [];

    assert.match(checkout?.uses ?? "", /^actions\/checkout@/u);
    assert.equal(checkout?.with["fetch-depth"], "0", name);
    assert.equal(checkout?.with["submodules"], "true", name);
  }
  for (const { uses, with: given } of steps)
    if (uses?.startsWith("actions/setup-node@"))
      assert.equal(given["package-manager-cache"], "false");
});

test("the job that publishes may write alone, waits for each other job, and keeps no token in a checkout", () => {
  const writers = jobs.filter(([, { permissions }]) =>
    Object.values(permissions).includes("write"),
  );

  assert.deepEqual(workflowOfARelease.permissions, {});
  assert.deepEqual(
    writers.map(([name, { permissions }]) => [name, permissions]),
    [["publish", { contents: "write" }]],
  );
  assert.deepEqual(
    [
      ...(workflowOfARelease.jobs["publish"]?.needs ?? []),
      "publish",
    ].toSorted(),
    jobs.map(([name]) => name).toSorted(),
  );
  for (const { uses, with: given } of steps)
    if (uses?.startsWith("actions/checkout@"))
      assert.equal(given["persist-credentials"], "false");
});

test("the steps of a release pass the type check, the lint, the format check and the comment check", () => {
  const programs = path.join(extensionFolder, "node_modules/.bin");
  const folder = "scripts/release";
  for (const [program, ...words] of [
    ["tsc", "-p", folder],
    [
      "oxlint",
      "--deny-warnings",
      "--config",
      "code-checks/oxlintrc.json",
      folder,
    ],
    [
      "oxfmt",
      "--check",
      "--config",
      "code-checks/oxfmtrc.json",
      folder,
      ".github/workflows/release.yml",
    ],
    ["node", "code-checks/scripts/find-comments.ts", "--root", folder],
    ["node", "code-checks/scripts/find-comments.ts", "--root", ".github"],
  ] as const) {
    const { status, stdout, stderr } = spawnSync(program, words, {
      cwd: repositoryFolder,
      encoding: "utf8",
      env: {
        ...process.env,
        PATH: [programs, process.env["PATH"]].join(path.delimiter),
      },
    });

    assert.equal(status, 0, `${program}: ${stdout}${stderr}`);
  }
});
