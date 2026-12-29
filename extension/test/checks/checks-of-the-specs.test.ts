import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";

import { textOfTheFile } from "chrome-vault/test/checks/files-of-the-repository";
import {
  namesOfTheWorkflows,
  repositoryFolder,
  workflowNamed,
} from "chrome-vault/test/checks/workflows-of-the-repository";
import * as z from "zod";

const checksum = z.string().regex(/^[0-9a-f]{64}$/u);

const releasedToolsForm = z.looseObject({
  "spec-units": z.strictObject({
    repository: z.literal("Pleand-inc/spec-units"),
    version: z.string().regex(/^\d+\.\d+\.\d+$/u),
    sha256: z.strictObject({
      "darwin-arm64": checksum,
      "darwin-amd64": checksum,
      "linux-arm64": checksum,
      "linux-amd64": checksum,
    }),
  }),
});

const git = (folder: string, line: string[]) =>
  execFileSync("git", line, {
    cwd: folder,
    encoding: "utf8",
    env: { ...process.env, GIT_CONFIG_GLOBAL: os.devNull },
  });

const statusOfACheckoutWith = (file: string) => {
  const checkout = mkdtempSync(path.join(os.tmpdir(), "vault-checkout-"));
  const write = (name: string) => {
    mkdirSync(path.dirname(path.join(checkout, name)), { recursive: true });
    writeFileSync(path.join(checkout, name), "");
  };
  try {
    cpSync(
      path.join(repositoryFolder, ".gitignore"),
      path.join(checkout, ".gitignore"),
    );
    write("specs/uses-of-keys/spec.md");
    git(checkout, ["init", "--quiet"]);
    git(checkout, ["add", "--all"]);
    write(file);
    return git(checkout, ["status", "--short"])
      .split("\n")
      .filter((line) => line !== "" && !line.startsWith("A "));
  } finally {
    rmSync(checkout, { recursive: true, force: true });
  }
};

const jobs = namesOfTheWorkflows().flatMap((workflow) =>
  Object.entries(workflowNamed(workflow).jobs).map(([job, { steps }]) => ({
    workflow,
    job,
    steps,
  })),
);

const stepsWithTheTool = jobs.flatMap(({ workflow, job, steps }) =>
  steps
    .filter((step) => JSON.stringify(step).includes("spec-units"))
    .map((step) => ({ workflow, job, step, place: steps.indexOf(step) })),
);

const keysOf = (held: object, names: string[]) =>
  Object.keys(held).filter((name) => names.includes(name));

test("released-tools.json names a release of spec-units with a checksum for each system", () => {
  const read = releasedToolsForm.safeParse(
    JSON.parse(textOfTheFile("released-tools.json")),
  );

  assert.ok(read.success, read.error?.message);
});

test("git holds no submodule spec-units and no file under that name", () => {
  assert.doesNotMatch(textOfTheFile(".gitmodules"), /spec-units/u);
  assert.equal(git(repositoryFolder, ["ls-files", "spec-units"]), "");
});

test("git leaves out the folder spec-units that a checkout kept at its root", () => {
  assert.deepEqual(statusOfACheckoutWith("spec-units/Cargo.toml"), []);
});

test("git names a new folder spec-units below the root", () => {
  assert.deepEqual(statusOfACheckoutWith("specs/spec-units/spec.md"), [
    "?? specs/spec-units/",
  ]);
});

test("one step alone names spec-units, and it checks the specs in the job vault-key after the packages of code-checks", () => {
  assert.deepEqual(
    stepsWithTheTool.map(({ workflow, job, step }) => ({
      workflow,
      job,
      run: step["run"],
    })),
    [
      {
        workflow: "ci.yml",
        job: "vault-key",
        run: "node code-checks/scripts/run-a-released-tool.ts spec-units check",
      },
    ],
  );

  const install = workflowNamed("ci.yml").jobs["vault-key"]?.steps.findIndex(
    (step) =>
      step["working-directory"] === "code-checks" &&
      /^pnpm install /mu.test(String(step["run"])),
  );
  const [check] = stepsWithTheTool;
  assert.ok(install !== undefined && install >= 0);
  assert.ok(check !== undefined && check.place > install);
});

test("nothing keeps the step that checks the specs from running at the root or from failing the run", () => {
  const workflow = workflowNamed("ci.yml");
  const job = workflow.jobs["vault-key"];
  const [check] = stepsWithTheTool;
  assert.ok(job !== undefined && check !== undefined);

  assert.deepEqual(
    {
      step: keysOf(check.step, [
        "if",
        "continue-on-error",
        "working-directory",
        "shell",
      ]),
      job: keysOf(job, ["if", "continue-on-error", "defaults"]),
      workflow: keysOf(workflow, ["defaults"]),
    },
    { step: [], job: [], workflow: [] },
  );
});
