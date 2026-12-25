import {
  appendFileSync,
  existsSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import path from "node:path";

import * as z from "zod";

export const variableOfTheGithub = "GITHUB_OF_THE_TESTS";

const releaseForm = z.object({
  tag: z.string(),
  commit: z.string(),
  isADraft: z.boolean(),
  isTheLatest: z.boolean(),
  files: z.record(z.string(), z.string()),
});

const checkForm = z.object({ name: z.string(), state: z.string() });

const githubForm = z.object({
  releases: z.array(releaseForm),
  tags: z.record(z.string(), z.string()),
  checks: z.record(z.string(), z.array(checkForm)),
  notUploaded: z.string().optional(),
  changedAtTheUpload: z.record(z.string(), z.string()),
});

export type Github = z.infer<typeof githubForm>;

const fileIn = (folder: string) => path.join(folder, "github.json");
const eventsIn = (folder: string) => path.join(folder, "events");

export const githubIn = (folder: string) =>
  githubForm.parse(JSON.parse(readFileSync(fileIn(folder), "utf8")));

export const writeTheGithub = (folder: string, github: Github) =>
  writeFileSync(fileIn(folder), JSON.stringify(github));

export function changeTheGithub(
  folder: string,
  change: (github: Github) => void,
) {
  const github = githubIn(folder);
  change(github);
  writeTheGithub(folder, github);
}

export const tell = (folder: string, event: string) =>
  appendFileSync(eventsIn(folder), `${event}\n`);

export const eventsOf = (folder: string) =>
  existsSync(eventsIn(folder))
    ? readFileSync(eventsIn(folder), "utf8").trim().split("\n")
    : [];
