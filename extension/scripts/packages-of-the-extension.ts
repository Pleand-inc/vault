import { execFileSync } from "node:child_process";
import { readFileSync, realpathSync } from "node:fs";
import path from "node:path";

import {
  licenseThatItsTextAloneNames,
  textsUnder,
} from "chrome-vault/scripts/texts-of-a-library";
import type { Library } from "chrome-vault/scripts/texts-of-a-library";
import { fileOfThePublicSuffixes } from "chrome-vault/src/public-suffixes";
import * as z from "zod";

const sourceOfThePublicSuffixes =
  "https://publicsuffix.org/list/public_suffix_list.dat";

const packageWithDependencies = z.object({
  dependencies: z.record(z.string(), z.string()),
});

const packageOfALibrary = z.object({
  version: z.string().optional(),
  license: z.string().default(licenseThatItsTextAloneNames),
});

const textOfThePackageIn = (folder: string) =>
  readFileSync(path.join(folder, "package.json"), "utf8");

const commitOf = (folder: string) =>
  execFileSync("git", ["rev-parse", "HEAD"], {
    cwd: folder,
    encoding: "utf8",
  }).trim();

export const librariesOfTheExtension = (extension: string) =>
  Object.keys(
    packageWithDependencies.parse(JSON.parse(textOfThePackageIn(extension)))
      .dependencies,
  ).map((name) => {
    const folder = realpathSync(path.join(extension, "node_modules", name));
    const { version, license } = packageOfALibrary.parse(
      JSON.parse(textOfThePackageIn(folder)),
    );
    return {
      name,
      version: version ?? commitOf(folder),
      license,
      texts: textsUnder(folder),
    } satisfies Library;
  });

function noticeAtTheStartOf(text: string) {
  const [notice = ""] = text.split(/\r?\n\r?\n/u, 1);
  return notice.replaceAll(/^\/\/ ?/gmu, "");
}

export function listOfPublicSuffixes(extension: string) {
  const text = readFileSync(
    path.join(extension, fileOfThePublicSuffixes),
    "utf8",
  );
  return {
    name: fileOfThePublicSuffixes,
    version: /^\/\/ VERSION: (\S+)/mu.exec(text)?.[1] ?? "",
    license: "Mozilla Public License 2.0",
    texts: [
      { file: sourceOfThePublicSuffixes, text: noticeAtTheStartOf(text) },
    ],
  } satisfies Library;
}
