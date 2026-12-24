import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import path from "node:path";

import { newFolder } from "steps-of-a-release/built-vault";
import { outputOf, runTheStep, variable } from "steps-of-a-release/commands";
import {
  failWhenAnotherFileIsIn,
  filesByPlatform,
  filesToSignOf,
  installerForMacOS,
  nameOfTheManifest,
} from "steps-of-a-release/files-of-a-release";
import {
  commitsOfTheTag,
  releasesOf,
  versionOfTheLatestRelease,
} from "steps-of-a-release/github";
import { textAt, valueIn } from "steps-of-a-release/values-from-outside";
import { isToBeReleased } from "steps-of-a-release/versions";

const folder = "files";
const toolOfARelease = path.resolve("tool", "release");

const sumOf = (file: string) =>
  createHash("sha256").update(readFileSync(file)).digest("hex");

function proveTheFilesIn(draft: string, version: string) {
  failWhenAnotherFileIsIn(draft, [
    ...filesToSignOf(version),
    nameOfTheManifest,
  ]);
  const manifest = valueIn(
    outputOf(toolOfARelease, ["verify", path.join(draft, nameOfTheManifest)]),
  );
  if (textAt(manifest, "version") !== version)
    throw new Error(`latest.json of the draft is not that of ${version}`);
  const installer = installerForMacOS(version);
  const sums = [
    ...Object.entries(filesByPlatform(version)).map(
      ([platform, name]) =>
        [name, textAt(manifest, "assets", platform, "sha256")] as const,
    ),
    [installer, sumOf(path.join(folder, installer))] as const,
  ];
  for (const [name, sum] of sums)
    if (sumOf(path.join(draft, name)) !== sum)
      throw new Error(`${name} of the draft is not the file that was built`);
}

function clearTheWayFor(tag: string, commit: string) {
  const repository = variable("GITHUB_REPOSITORY");
  const earlier = releasesOf(repository).filter(
    (release) => release.tag === tag,
  );
  if (earlier.some(({ isADraft }) => !isADraft))
    throw new Error(`${tag} is published, and is not the latest release`);
  if (commitsOfTheTag(repository, tag).some((tagged) => tagged !== commit))
    throw new Error(`the tag ${tag} names another commit than ${commit}`);
  for (const draft of earlier)
    outputOf("gh", [
      "release",
      "delete",
      draft.tag,
      "--repo",
      repository,
      "--yes",
    ]);
}

function publish(version: string, commit: string) {
  const repository = variable("GITHUB_REPOSITORY");
  const tag = `v${version}` as const;
  const of = [tag, "--repo", repository];
  clearTheWayFor(tag, commit);
  outputOf("gh", [
    "release",
    "create",
    ...of,
    "--draft",
    "--target",
    commit,
    "--title",
    `vault ${version}`,
    "--notes",
    `https://github.com/${repository}/commit/${commit}`,
    ...[...filesToSignOf(version), nameOfTheManifest].map((name) =>
      path.join(folder, name),
    ),
  ]);
  const draft = newFolder("draft");
  outputOf("gh", ["release", "download", ...of, "--dir", draft]);
  proveTheFilesIn(draft, version);
  outputOf("gh", ["release", "edit", ...of, "--draft=false", "--latest"]);
}

await runTheStep(() => {
  const version = variable("VERSION");
  const latest = versionOfTheLatestRelease(variable("GITHUB_REPOSITORY"));
  if (isToBeReleased(version, latest)) publish(version, variable("GITHUB_SHA"));
});
