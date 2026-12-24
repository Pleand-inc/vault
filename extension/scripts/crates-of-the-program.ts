import { execFileSync } from "node:child_process";
import path from "node:path";

import {
  licenseThatItsTextAloneNames,
  textsIn,
  textsUnder,
} from "chrome-vault/scripts/texts-of-a-library";
import type { Library } from "chrome-vault/scripts/texts-of-a-library";
import * as z from "zod";

const program = "vault";
const mostBytesOfAnAnswer = 256 * 1024 * 1024;

const crate = z.object({
  id: z.string(),
  name: z.string(),
  version: z.string(),
  license: z.string().nullable(),
  manifest_path: z.string(),
});

const metadata = z.object({
  packages: z.array(crate),
  workspace_members: z.array(z.string()),
  workspace_root: z.string(),
});

type Crate = z.infer<typeof crate>;

type CommandOfRust = "cargo" | "rustc";

const answerOf = (command: CommandOfRust, line: string[], cwd: string) =>
  execFileSync(command, line, {
    cwd,
    encoding: "utf8",
    maxBuffer: mostBytesOfAnAnswer,
    stdio: ["ignore", "pipe", "inherit"],
  });

const titleOf = ({ name, version }: Pick<Crate, "name" | "version">) =>
  `${name} v${version}` as const;

const titlesOfTheLinkedCrates = (repository: string, target: string) =>
  new Set(
    answerOf(
      "cargo",
      [
        "tree",
        "--locked",
        "--package",
        program,
        "--edges",
        "normal",
        "--target",
        target,
        "--prefix",
        "none",
        "--format",
        "{p}",
      ],
      repository,
    )
      .split("\n")
      .map((line) => line.split(" ", 2).join(" ")),
  );

const cratesFor = (repository: string, target: string) =>
  metadata.parse(
    JSON.parse(
      answerOf(
        "cargo",
        [
          "metadata",
          "--locked",
          "--format-version",
          "1",
          "--filter-platform",
          target,
        ],
        repository,
      ),
    ),
  );

function librariesFor(repository: string, target: string) {
  const linked = titlesOfTheLinkedCrates(repository, target);
  const { packages, ...workspace } = cratesFor(repository, target);
  const ownCrates = new Set(workspace.workspace_members);
  return packages
    .filter((each) => each.name !== program && linked.has(titleOf(each)))
    .map((each) => {
      const texts = ownCrates.has(each.id)
        ? textsIn(workspace.workspace_root)
        : textsUnder(path.dirname(each.manifest_path));
      return {
        name: each.name,
        version: each.version,
        license: each.license ?? licenseThatItsTextAloneNames,
        texts,
      } satisfies Library;
    });
}

export const librariesOfTheProgram = (
  repository: string,
  targets: string[],
) => [
  ...new Map(
    targets
      .flatMap((target) => librariesFor(repository, target))
      .map((library) => [titleOf(library), library]),
  ).values(),
];

export function standardLibrary(repository: string, folderOfItsTexts: string) {
  const [, version = ""] = answerOf("rustc", ["--version"], repository).split(
    " ",
  );
  return {
    name: "Rust 표준 라이브러리",
    version,
    license: "MIT OR Apache-2.0",
    texts: textsIn(folderOfItsTexts),
  } satisfies Library;
}
