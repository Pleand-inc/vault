import { outputOf } from "steps-of-a-release/commands";
import {
  holdsTrueAt,
  listAt,
  numberAt,
  textAt,
} from "steps-of-a-release/values-from-outside";
import { checkedVersion } from "steps-of-a-release/versions";

const mostReleases = "1000";

const answerOf = (repository: string, path: string) =>
  outputOf("gh", ["api", `repos/${repository}/${path}`]);

export const newestCommitOfMain = (repository: string) =>
  textAt(
    JSON.parse(answerOf(repository, "git/ref/heads/main")),
    "object",
    "sha",
  );

export function runsOfTheChecks(repository: string, commit: string) {
  const runs = answerOf(
    repository,
    `actions/workflows/ci.yml/runs?branch=main&event=push&head_sha=${commit}`,
  );
  return listAt(JSON.parse(runs), "workflow_runs").map((run) => {
    const jobs = answerOf(
      repository,
      `actions/runs/${numberAt(run, "id")}/jobs?per_page=100`,
    );
    return {
      hasEnded: textAt(run, "status") === "completed",
      jobs: listAt(JSON.parse(jobs), "jobs").map((job) => ({
        name: textAt(job, "name"),
        state:
          textAt(job, "status") === "completed"
            ? textAt(job, "conclusion")
            : textAt(job, "status"),
      })),
    };
  });
}

export const releasesOf = (repository: string) =>
  listAt(
    JSON.parse(
      outputOf("gh", [
        "release",
        "list",
        "--repo",
        repository,
        "--limit",
        mostReleases,
        "--json",
        "tagName,isDraft,isLatest",
      ]),
    ),
  ).map((release) => ({
    tag: textAt(release, "tagName"),
    isADraft: holdsTrueAt(release, "isDraft"),
    isTheLatest: holdsTrueAt(release, "isLatest"),
  }));

export function versionOfTheLatestRelease(repository: string) {
  const latest = releasesOf(repository).find(({ isTheLatest }) => isTheLatest);
  if (latest === undefined) return undefined;
  const envelope = outputOf("gh", [
    "release",
    "download",
    latest.tag,
    "--repo",
    repository,
    "--pattern",
    "latest.json",
    "--output",
    "-",
  ]);
  const manifest = Buffer.from(
    textAt(JSON.parse(envelope), "manifest"),
    "base64",
  ).toString();
  return checkedVersion(textAt(JSON.parse(manifest), "version"));
}

export const commitsOfTheTag = (repository: string, tag: string) =>
  listAt(JSON.parse(answerOf(repository, `git/matching-refs/tags/${tag}`)))
    .filter((found) => textAt(found, "ref") === `refs/tags/${tag}`)
    .map((found) => textAt(found, "object", "sha"));
