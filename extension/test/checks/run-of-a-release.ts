import { execFileSync, spawnSync } from "node:child_process";
import {
  chmodSync,
  cpSync,
  existsSync,
  globSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
} from "node:fs";
import path from "node:path";

import { variableOfTheGithub } from "chrome-vault/test/checks/github-of-a-release";
import { workflowOfARelease } from "chrome-vault/test/checks/workflows-of-the-repository";
import type {
  Job,
  Step,
} from "chrome-vault/test/checks/workflows-of-the-repository";

type Variables = Partial<Record<string, string>>;

type Values = Map<string, string>;

export interface Start {
  github: string;
  programs: string;
  ref: string;
  commit: string;
  key: string;
  variables: Variables;
  beforeTheJob: Partial<Record<string, () => void>>;
}

interface Runner {
  repository: string;
  workspace: string;
  temporary: string;
  artifacts: string;
  values: Values;
  environment: Variables;
  variables: Variables;
}

interface EndOfAStep {
  succeeded: boolean;
  log: string;
  outputs: Values;
}

const modeOfADownloadedFile = 0o644;
const nothingToTell = { succeeded: true, log: "" } as const;

const runsByItsName = (file: string) => file.endsWith(".exe");

const filled = (text: string, values: Values) =>
  text.replaceAll(
    /\$\{\{ (.+?) \}\}/gu,
    (_expression, name: string) => values.get(name) ?? "",
  );

const allFilled = (texts: Step["env"], values: Values) =>
  new Map(
    Object.entries(texts).map(
      ([name, text]) => [name, filled(text, values)] as const,
    ),
  );

const inputOf = (inputs: Values, name: string) => {
  const input = inputs.get(name);
  if (!input) throw new Error(`the step got no ${name}`);
  return input;
};

function checkOut(runner: Runner, inputs: Values) {
  const git = (...line: string[]) =>
    execFileSync("git", line, { cwd: runner.workspace, stdio: "ignore" });
  git("init", "--quiet");
  git(
    "fetch",
    ...(inputs.get("fetch-depth") === "0" ? [] : ["--depth=1"]),
    `file://${runner.repository}`,
    inputOf(runner.values, "github.sha"),
  );
  git("checkout", "--quiet", "FETCH_HEAD");
  return new Map<string, string>();
}

function upload(runner: Runner, inputs: Values) {
  const place = inputOf(inputs, "path");
  const files = place
    .split("\n")
    .filter((line) => line !== "")
    .flatMap((line) => globSync(line, { cwd: runner.workspace }));
  if (files.length === 0) throw new Error(`no file is at ${place}`);
  const kept = mkdtempSync(
    path.join(runner.artifacts, `${inputOf(inputs, "name")}-`),
  );
  for (const file of files) {
    const copy = path.join(kept, path.basename(file));
    cpSync(path.join(runner.workspace, file), copy);
    if (!runsByItsName(file)) chmodSync(copy, modeOfADownloadedFile);
  }
  return new Map([["artifact-id", path.basename(kept)]]);
}

function download(runner: Runner, inputs: Values) {
  const folder = path.join(runner.workspace, inputOf(inputs, "path"));
  for (const id of inputOf(inputs, "artifact-ids").split(","))
    cpSync(path.join(runner.artifacts, id), folder, { recursive: true });
  return new Map<string, string>();
}

const actions = new Map([
  ["actions/checkout", checkOut],
  ["actions/setup-node", () => new Map<string, string>()],
  ["actions/upload-artifact", upload],
  ["actions/download-artifact", download],
]);

function outputsIn(file: string) {
  const lines = existsSync(file) ? readFileSync(file, "utf8").split("\n") : [];
  return new Map(
    lines
      .filter((line) => line !== "")
      .map((line) => {
        const [name = "", value = ""] = line.split("=");
        return [name, value] as const;
      }),
  );
}

function endOfTheCommand(runner: Runner, step: Step, command: string) {
  const output = path.join(
    mkdtempSync(path.join(runner.temporary, "output-")),
    "output",
  );
  const line = filled(command, runner.values);
  const [program, words] =
    step.shell === "bash"
      ? ["bash", ["--noprofile", "--norc", "-eo", "pipefail", "-c", line]]
      : [step.shell, [line]];
  const { status, stdout, stderr } = spawnSync(program, words, {
    cwd: runner.workspace,
    encoding: "utf8",
    env: {
      ...runner.environment,
      GITHUB_OUTPUT: output,
      ...Object.fromEntries(allFilled(step.env, runner.values)),
      ...runner.variables,
    },
  });
  return {
    succeeded: status === 0,
    log: stdout + stderr,
    outputs: outputsIn(output),
  } satisfies EndOfAStep;
}

function endOfTheStep(runner: Runner, step: Step) {
  if (step.run !== undefined) return endOfTheCommand(runner, step, step.run);
  const name = step.uses?.split("@")[0] ?? "";
  const action = actions.get(name);
  if (action === undefined) throw new Error(`no stand-in for ${name}`);
  return {
    ...nothingToTell,
    outputs: action(runner, allFilled(step.with, runner.values)),
  } satisfies EndOfAStep;
}

function takeTheOutputs(values: Values, start: string, outputs: Values) {
  for (const [name, value] of outputs)
    values.set(`${start}.outputs.${name}`, value);
}

function endOfTheJob(runner: Runner, job: Job) {
  let log = "";
  for (const step of job.steps) {
    const end = endOfTheStep(runner, step);
    log += end.log;
    if (!end.succeeded) return { state: "failure", log } as const;
    takeTheOutputs(runner.values, `steps.${step.id ?? ""}`, end.outputs);
  }
  return { state: "success", log } as const;
}

function isToRun(job: Job, values: Values) {
  if (
    job.needs.some((name) => values.get(`needs.${name}.result`) !== "success")
  )
    return false;
  if (job.if === undefined) return true;
  const [name = "", wanted] = job.if.split(" == ");
  return `'${values.get(name) ?? ""}'` === wanted;
}

const tokenOf = ({ permissions }: Job) =>
  Object.entries(permissions)
    .map(([name, right]) => `${name}:${right}` as const)
    .join(" ");

function runnerFor(start: Start, job: Job, folder: string) {
  const [workspace, temporary, programFiles] = [
    path.join(folder, "work"),
    path.join(folder, "temporary"),
    path.join(folder, "Program Files"),
  ];
  for (const made of [workspace, temporary, programFiles])
    mkdirSync(made, { recursive: true });
  const secret = job.environment === "release" ? start.key : "";
  return {
    repository: path.join(start.github, "repository"),
    workspace,
    temporary,
    artifacts: path.join(start.github, "artifacts"),
    values: new Map([
      ["github.repository", "example/vault"],
      ["github.sha", start.commit],
      ["github.token", tokenOf(job)],
      ["secrets.VAULT_UPDATE_SIGNING_KEY", secret],
    ]),
    environment: {
      PATH: [
        start.programs,
        path.dirname(process.execPath),
        "/usr/bin",
        "/bin",
        "/usr/sbin",
        "/sbin",
      ].join(":"),
      HOME: temporary,
      TMPDIR: temporary,
      RUNNER_TEMP: temporary,
      ProgramFiles: programFiles,
      GITHUB_REPOSITORY: "example/vault",
      GITHUB_REF: start.ref,
      GITHUB_SHA: start.commit,
      [variableOfTheGithub]: start.github,
    },
    variables: start.variables,
  } satisfies Runner;
}

export function endOfTheWorkflow(start: Start) {
  const folder = mkdtempSync(path.join(start.github, "run-"));
  const needed = new Map<string, string>();
  const states = new Map<string, "success" | "failure" | "skipped">();
  const logs = new Map<string, string>();
  for (const [name, job] of Object.entries(workflowOfARelease.jobs)) {
    if (!isToRun(job, needed)) {
      states.set(name, "skipped");
      continue;
    }
    start.beforeTheJob[name]?.();
    const runner = runnerFor(start, job, path.join(folder, name));
    for (const [key, value] of needed) runner.values.set(key, value);
    const { state, log } = endOfTheJob(runner, job);
    states.set(name, state);
    logs.set(name, log);
    needed.set(`needs.${name}.result`, state);
    takeTheOutputs(
      needed,
      `needs.${name}`,
      allFilled(job.outputs, runner.values),
    );
  }
  return { folder, states: Object.fromEntries(states), logs };
}
