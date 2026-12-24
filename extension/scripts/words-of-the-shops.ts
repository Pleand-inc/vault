import { readFileSync } from "node:fs";

export const variableOfTheWords = "VAULT_WORDS_FILE";

const wordsIn = (text: string) =>
  text
    .split(/[\r\n]+/u)
    .map((line) => line.trim())
    .filter(Boolean);

function textAt(file: string) {
  try {
    return readFileSync(file, "utf8");
  } catch (error) {
    throw new Error(
      `빌드할 수 없습니다: ${variableOfTheWords}: 파일을 읽지 못했습니다`,
      { cause: error },
    );
  }
}

export function wordsOfTheShopsIn(file: string) {
  const words = wordsIn(textAt(file));
  if (words.length === 0)
    throw new Error(
      `빌드할 수 없습니다: ${variableOfTheWords}: 단어가 없습니다`,
    );
  return words;
}
