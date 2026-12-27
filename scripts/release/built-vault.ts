import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

import { variable } from "steps-of-a-release/commands";

const startOfTheSource = "업데이트 출처: ";
const noSource = "없음";
const noToken = "토큰: 없음";

export const newFolder = (name: string) =>
  mkdtempSync(path.join(process.env["RUNNER_TEMP"] ?? os.tmpdir(), `${name}-`));

export function sayingOf(program: string[], words: string[]) {
  const [command = "", ...before] = program;
  const home = newFolder("home");
  return execFileSync(command, [...before, ...words], {
    encoding: "utf8",
    env: { ...process.env, HOME: home, APPDATA: home },
    stdio: ["ignore", "pipe", "inherit"],
  }).trim();
}

export function failWhenItHasAnotherVersion(program: string[], place: string) {
  const [version, built] = [
    variable("VERSION"),
    sayingOf(program, ["version"]),
  ];
  if (built !== version)
    throw new Error(`${place} has the version ${built}, and not ${version}`);
}

function failWhenItHasAnotherSource(program: string[], place: string) {
  const [source = "", token = ""] = sayingOf(program, ["update", "source"])
    .split("\n")
    .map((line) => line.trim());
  const wanted = `github:${variable("GITHUB_REPOSITORY")}` as const;
  if (source === `${startOfTheSource}${noSource}`)
    throw new Error(
      `${place} names no default source. Its build lacked VAULT_UPDATE_SOURCE`,
    );
  if (source !== `${startOfTheSource}${wanted} (기본값)`)
    throw new Error(
      `${place} names another source than ${wanted}: ${source.replace(startOfTheSource, "")}`,
    );
  if (!token.startsWith(noToken))
    throw new Error(`${place} holds a token of the updates`);
}

export function failWhenItNamesAServer(extension: string, place: string) {
  const server = readFileSync(path.join(extension, "server.json"), "utf8");
  if (server.trim() !== "null")
    throw new Error(
      `server.json of ${place} holds a server. Its build got VAULT_SERVER_ADDRESS, which a release does not take`,
    );
}

export function failWhenItIsNoneOfARelease(program: string[], place: string) {
  failWhenItHasAnotherVersion(program, place);
  failWhenItHasAnotherSource(program, place);
}
