import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";

import {
  changeTheGithub,
  githubIn,
  tell,
  variableOfTheGithub,
} from "chrome-vault/test/checks/github-of-a-release";
import type { Github } from "chrome-vault/test/checks/github-of-a-release";

const folder = process.env[variableOfTheGithub] ?? "";
const token = process.env["GH_TOKEN"] ?? "";

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    repo: { type: "string" },
    limit: { type: "string" },
    json: { type: "string" },
    pattern: { type: "string" },
    output: { type: "string" },
    dir: { type: "string" },
    target: { type: "string", default: "" },
    title: { type: "string" },
    notes: { type: "string" },
    draft: { type: "string" },
    latest: { type: "boolean", default: false },
    yes: { type: "boolean", default: false },
  },
  args: process.argv
    .slice(2)
    .map((word) => (word === "--draft" ? "--draft=true" : word)),
});

function need(permission: string) {
  if (!token.split(" ").includes(permission))
    throw new Error(`HTTP 403: the token lacks ${permission}`);
}

const releaseIn = (github: Github, tag: string) => {
  const found = github.releases.find((release) => release.tag === tag);
  if (found === undefined) throw new Error("release not found");
  if (found.isADraft) need("contents:write");
  return found;
};

const answers = [
  [
    /^git\/ref\/heads\/main$/u,
    () => ({
      object: {
        sha: execFileSync("git", ["rev-parse", "main"], {
          cwd: path.join(folder, "repository"),
          encoding: "utf8",
        }).trim(),
      },
    }),
  ],
  [
    /^actions\/workflows\/ci\.yml\/runs\?branch=main&event=push&head_sha=(.+)$/u,
    (commit: string) => {
      need("actions:read");
      const runs = Object.entries(githubIn(folder).checks);
      return {
        workflow_runs: runs.flatMap(([checked, checks], id) =>
          checked === commit
            ? {
                id,
                status: checks.some(({ state }) => state === "in_progress")
                  ? "in_progress"
                  : "completed",
              }
            : [],
        ),
      };
    },
  ],
  [
    /^actions\/runs\/(\d+)\/jobs\?per_page=100$/u,
    (id: string) => {
      need("actions:read");
      const checks = Object.values(githubIn(folder).checks)[Number(id)] ?? [];
      return {
        jobs: checks.map(({ name, state }) =>
          state === "in_progress"
            ? { name, status: state, conclusion: null }
            : { name, status: "completed", conclusion: state },
        ),
      };
    },
  ],
  [
    /^git\/matching-refs\/tags\/(.+)$/u,
    (start: string) =>
      Object.entries(githubIn(folder).tags)
        .filter(([tag]) => tag.startsWith(start))
        .map(
          ([tag, sha]) =>
            ({ ref: `refs/tags/${tag}`, object: { sha } }) as const,
        ),
  ],
] as const;

function answerTo(address: string) {
  const asked = address.replace("repos/example/vault/", "");
  for (const [form, answer] of answers) {
    const found = form.exec(asked);
    if (found) return answer(found[1] ?? "");
  }
  throw new Error(`HTTP 404: ${address}`);
}

const release = {
  list: () =>
    githubIn(folder)
      .releases.filter(
        ({ isADraft }) =>
          !isADraft || token.split(" ").includes("contents:write"),
      )
      .map(({ tag, isADraft, isTheLatest }) => ({
        tagName: tag,
        isDraft: isADraft,
        isLatest: isTheLatest,
      })),
  download(tag: string) {
    const { files } = releaseIn(githubIn(folder), tag);
    if (options.output === "-") {
      const file = files[options.pattern ?? ""];
      if (file === undefined)
        throw new Error("no assets match the file pattern");
      process.stdout.write(readFileSync(file));
      return;
    }
    for (const [name, file] of Object.entries(files))
      cpSync(file, path.join(options.dir ?? "", name));
  },
  create(tag: string, files: string[]) {
    need("contents:write");
    if (options.draft !== "true") throw new Error("not a draft");
    changeTheGithub(folder, (github) =>
      github.releases.push({
        tag,
        commit: options.target,
        isADraft: true,
        isTheLatest: false,
        files: {},
      }),
    );
    tell(folder, `drafted ${tag}`);
    const kept = mkdtempSync(path.join(folder, "files-"));
    mkdirSync(kept, { recursive: true });
    for (const file of files) {
      const name = path.basename(file);
      const { notUploaded, changedAtTheUpload } = githubIn(folder);
      if (notUploaded !== undefined && name.endsWith(notUploaded))
        throw new Error(`HTTP 502: ${name} was not uploaded`);
      cpSync(changedAtTheUpload[name] ?? file, path.join(kept, name));
      changeTheGithub(folder, (github) => {
        releaseIn(github, tag).files[name] = path.join(kept, name);
      });
    }
  },
  edit(tag: string) {
    need("contents:write");
    changeTheGithub(folder, (github) => {
      const draft = releaseIn(github, tag);
      if (options.draft === "false") draft.isADraft = false;
      if (options.latest)
        for (const each of github.releases) each.isTheLatest = each.tag === tag;
      github.tags[tag] ??= draft.commit;
    });
    tell(folder, `published ${tag}`);
  },
  delete(tag: string) {
    need("contents:write");
    if (!options.yes) throw new Error("--yes required when not interactive");
    changeTheGithub(folder, (github) => {
      github.releases.splice(
        github.releases.indexOf(releaseIn(github, tag)),
        1,
      );
    });
  },
};

const print = (answer: unknown) => console.log(JSON.stringify(answer));

const [group = "", command = "", ...words] = positionals;
const [tag = "", ...files] = words;
if (group === "api") print(answerTo(command));
else if (command === "list") print(release.list());
else if (command === "download") release.download(tag);
else if (command === "create") release.create(tag, files);
else if (command === "edit") release.edit(tag);
else if (command === "delete") release.delete(tag);
else throw new Error(`unknown command: ${group} ${command}`);
