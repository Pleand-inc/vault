import { readFileSync } from "node:fs";

import { outputOf } from "steps-of-a-release/commands";
import { textAt } from "steps-of-a-release/values-from-outside";

const lastVersionOfTheEarlierSource = "1.0.45";
const formOfAVersion = /^\d{1,9}(?:\.\d{1,9}){2}$/u;
const inTheOrderOfNumbers = new Intl.Collator("en", { numeric: true });

export function checkedVersion(text: string) {
  if (!formOfAVersion.test(text)) throw new Error(`${text} is no version`);
  return text;
}

export function versionOfTheCommit() {
  if (
    outputOf("git", ["rev-parse", "--is-shallow-repository"]).trim() !== "false"
  )
    throw new Error("the checkout lacks the history that the version counts");
  const manifest = readFileSync("extension/manifest.json", "utf8");
  const [major, minor] = textAt(JSON.parse(manifest), "version").split(".");
  const commits = outputOf("git", ["rev-list", "--count", "HEAD"]).trim();
  return checkedVersion([major, minor, commits].join("."));
}

export function isToBeReleased(version: string, latest: string | undefined) {
  const before = latest ?? lastVersionOfTheEarlierSource;
  if (inTheOrderOfNumbers.compare(version, before) > 0) return true;
  console.log(
    `::notice title=release::nothing is published: ${version} is not newer than ${before}`,
  );
  return false;
}
