import { writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  librariesOfTheProgram,
  standardLibrary,
} from "chrome-vault/scripts/crates-of-the-program";
import {
  librariesOfTheExtension,
  listOfPublicSuffixes,
} from "chrome-vault/scripts/packages-of-the-extension";
import {
  holdsNoLicense,
  withTheKeptLicense,
} from "chrome-vault/scripts/texts-of-a-library";
import type { Library } from "chrome-vault/scripts/texts-of-a-library";

const scripts = path.dirname(fileURLToPath(import.meta.url));
const extension = path.dirname(scripts);
const repository = path.dirname(extension);

const lineBetweenLibraries = "#".repeat(80);

const titleOf = ({ name, version }: Library) => `${name} ${version}` as const;

const noticeOf = (library: Library) =>
  [
    lineBetweenLibraries,
    titleOf(library),
    `라이선스: ${library.license}`,
    ...library.texts.flatMap(({ file, text }) => [
      "",
      `--- ${file} ---`,
      "",
      text.trimEnd(),
    ]),
    "",
  ].join("\n");

function stopWithoutALicense(libraries: Library[]) {
  const named = libraries.filter(holdsNoLicense).map(titleOf);
  if (named.length > 0)
    throw new Error(
      `설치 파일을 만들 수 없습니다: 라이선스 파일이 없는 라이브러리: ${named.join(", ")}`,
    );
}

const [file, ...targets] = process.argv.slice(2);
if (file === undefined || targets.length === 0)
  throw new Error(
    "사용법: node scripts/notices-of-the-libraries.ts <쓸 파일> <Rust 의 플랫폼 이름>…",
  );

const libraries = [
  ...librariesOfTheExtension(extension),
  standardLibrary(
    repository,
    path.join(scripts, "licenses-of-the-standard-library"),
  ),
  ...librariesOfTheProgram(repository, targets),
].map((library) =>
  withTheKeptLicense(library, path.join(scripts, "licenses-of-libraries")),
);
stopWithoutALicense(libraries);

writeFileSync(
  file,
  [
    "vault 에 들어 있는 라이브러리와 그 라이선스입니다.\n",
    ...[listOfPublicSuffixes(extension), ...libraries].map(noticeOf),
  ].join("\n"),
);
console.log(`라이브러리의 고지: ${file}`);
