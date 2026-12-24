import { writeFileSync } from "node:fs";
import path from "node:path";

import { problemOfTheList } from "chrome-vault/scripts/checked-public-suffixes";
import { fileOfThePublicSuffixes } from "chrome-vault/src/public-suffixes";

const longestWait = 60_000;

const address =
  process.argv[2] ?? "https://publicsuffix.org/list/public_suffix_list.dat";

async function answerOf(asked: string) {
  const answer = await fetch(asked, {
    redirect: "error",
    signal: AbortSignal.timeout(longestWait),
  });
  if (answer.status !== 200)
    throw new Error(`${asked} 가 ${answer.status} 로 답했습니다`);
  const bytes = new Uint8Array(await answer.arrayBuffer());
  const problem = problemOfTheList(new TextDecoder().decode(bytes));
  if (problem !== null) throw new Error(`${asked} 의 답: ${problem}`);
  return bytes;
}

const file = path.resolve(import.meta.dirname, "..", fileOfThePublicSuffixes);
writeFileSync(file, await answerOf(address));
console.log(`목록: ${file}`);
