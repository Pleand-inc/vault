import { appendFileSync } from "node:fs";

import { runTheStep, variable } from "steps-of-a-release/commands";
import {
  newestCommitOfMain,
  runsOfTheChecks,
  versionOfTheLatestRelease,
} from "steps-of-a-release/github";
import {
  isToBeReleased,
  versionOfTheCommit,
} from "steps-of-a-release/versions";

const main = "refs/heads/main";

function failOutsideOfMain(repository: string, commit: string) {
  const ref = variable("GITHUB_REF");
  if (ref !== main)
    throw new Error(`a release is started from ${main}, and not from ${ref}`);
  const newest = newestCommitOfMain(repository);
  if (newest !== commit)
    throw new Error(
      `${commit} is not the newest commit of main, which is ${newest}. Start a new run`,
    );
}

function failWithoutTheChecks(repository: string, commit: string) {
  const runs = runsOfTheChecks(repository, commit);
  if (runs.length === 0)
    throw new Error(`ci.yml has no run for the commit ${commit} on main`);
  const succeeded = runs.some(
    ({ hasEnded, jobs }) =>
      hasEnded &&
      jobs.length > 0 &&
      jobs.every(({ state }) => state === "success"),
  );
  if (succeeded) return;
  const others = runs
    .flatMap(({ jobs }) => jobs)
    .filter(({ state }) => state !== "success")
    .map(({ name, state }) => `${name} (${state})` as const);
  throw new Error(
    `the checks of the commit ${commit} did not all succeed: ${others.join(", ")}`,
  );
}

await runTheStep(() => {
  const repository = variable("GITHUB_REPOSITORY");
  const commit = variable("GITHUB_SHA");
  failOutsideOfMain(repository, commit);
  failWithoutTheChecks(repository, commit);
  const version = versionOfTheCommit();
  const release = isToBeReleased(
    version,
    versionOfTheLatestRelease(repository),
  );
  appendFileSync(
    variable("GITHUB_OUTPUT"),
    `version=${version}\nrelease=${release}\n`,
  );
});
