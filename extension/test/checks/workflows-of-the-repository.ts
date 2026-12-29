import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

import { extensionFolder } from "chrome-vault/test/copied-extension";
import * as z from "zod";

export const repositoryFolder = path.dirname(extensionFolder);

const folderOfTheWorkflows = path.join(repositoryFolder, ".github/workflows");

const readerForm = z.object({
  parse: z.custom<(text: string) => unknown>(
    (value) => typeof value === "function",
  ),
});

const { parse } = readerForm.parse(
  createRequire(path.join(repositoryFolder, "code-checks/package.json"))(
    "yaml",
  ),
);

const values = z.record(z.string(), z.coerce.string());

const stepForm = z.strictObject({
  id: z.string().optional(),
  name: z.string().optional(),
  uses: z.string().optional(),
  with: values.default({}),
  shell: z.string().default("bash"),
  env: values.default({}),
  run: z.string().optional(),
});

const jobForm = z.strictObject({
  needs: z
    .union([z.string().transform((name) => [name]), z.array(z.string())])
    .default([]),
  if: z.string().optional(),
  "runs-on": z.string(),
  environment: z.string().optional(),
  permissions: values,
  outputs: values.default({}),
  steps: z.array(stepForm),
});

const workflowForm = z.strictObject({
  name: z.literal("release"),
  on: z.record(z.string(), z.unknown()),
  concurrency: z.unknown(),
  permissions: values,
  defaults: z.strictObject({
    run: z.strictObject({ shell: z.literal("bash") }),
  }),
  jobs: z.record(z.string(), jobForm),
});

export type Step = z.infer<typeof stepForm>;
export type Job = z.infer<typeof jobForm>;

export const textOfTheWorkflow = (name: string) =>
  readFileSync(path.join(folderOfTheWorkflows, name), "utf8");

export const namesOfTheWorkflows = () => readdirSync(folderOfTheWorkflows);

export const workflowOfARelease = workflowForm.parse(
  parse(textOfTheWorkflow("release.yml")),
);

const anyWorkflowForm = z.looseObject({
  jobs: z.record(
    z.string(),
    z.looseObject({ steps: z.array(z.record(z.string(), z.unknown())) }),
  ),
});

export const workflowNamed = (name: string) =>
  anyWorkflowForm.parse(parse(textOfTheWorkflow(name)));
