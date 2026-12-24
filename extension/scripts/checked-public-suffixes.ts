import { existsSync, readFileSync } from "node:fs";

import {
  fileOfThePublicSuffixes,
  partsOfTheList,
  rulesIn,
} from "chrome-vault/src/public-suffixes";

const startOfTheNotice =
  "// This Source Code Form is subject to the terms of the Mozilla Public";

export function problemOfTheList(text: string) {
  if (!text.startsWith(startOfTheNotice))
    return "라이선스 고지로 시작하지 않습니다";
  const empty = partsOfTheList.find((part) => rulesIn(text, part).length === 0);
  return empty === undefined
    ? null
    : (`${empty} 부분에 규칙이 없습니다` as const);
}

export function checkTheListAt(file: string) {
  const problem = existsSync(file)
    ? problemOfTheList(readFileSync(file, "utf8"))
    : "파일이 없습니다";
  if (problem !== null)
    throw new Error(
      `빌드할 수 없습니다: ${fileOfThePublicSuffixes}: ${problem}`,
    );
}
