import assert from "node:assert/strict";
import { setTimeout } from "node:timers/promises";

import { scenariosOfTheAnswers } from "chrome-vault/test/e2e/service-passkeys/answers";
import { scenariosOfTheCalls } from "chrome-vault/test/e2e/service-passkeys/calls";
import { scenariosOfTheEnds } from "chrome-vault/test/e2e/service-passkeys/ends";
import { scenariosOfTheEntries } from "chrome-vault/test/e2e/service-passkeys/entries";
import { scenariosOfTheExtension } from "chrome-vault/test/e2e/service-passkeys/extension";
import { scenariosOfTheKeyboard } from "chrome-vault/test/e2e/service-passkeys/keyboard";
import { scenariosOfThePage } from "chrome-vault/test/e2e/service-passkeys/page";
import { scenariosOfThePresses } from "chrome-vault/test/e2e/service-passkeys/presses";
import { scenariosOfTheQuestions } from "chrome-vault/test/e2e/service-passkeys/questions";
import { SigningBrowser } from "chrome-vault/test/e2e/signing-browser";
import type { Scenario } from "chrome-vault/test/e2e/visit";

const longestScenario = 120_000;
const asked = process.argv.slice(2);

const scenarios = Object.entries({
  ...scenariosOfTheCalls,
  ...scenariosOfTheAnswers,
  ...scenariosOfTheQuestions,
  ...scenariosOfThePage,
  ...scenariosOfThePresses,
  ...scenariosOfTheEnds,
  ...scenariosOfTheKeyboard,
  ...scenariosOfTheEntries,
  ...scenariosOfTheExtension,
}).filter(
  ([name]) => asked.length === 0 || asked.some((part) => name.includes(part)),
);

const browser = new SigningBrowser();

async function runInTime(scenario: Scenario) {
  const stop = new AbortController();
  const late = setTimeout(longestScenario, undefined, stop).then(() => {
    throw new Error("the scenario did not end in time");
  });
  try {
    await Promise.race([scenario(browser), late]);
  } finally {
    late.catch(() => undefined);
    stop.abort();
  }
}

async function passes([name, scenario]: [string, Scenario], triesLeft = 3) {
  try {
    await browser.begin();
    await runInTime(scenario);
    assert.deepEqual(browser.errors, []);
    console.log(`  통과: ${name}`);
    return true;
  } catch (error) {
    const isEndedByChrome = browser.hasEndedAProcessForItsMessage();
    await browser.restart();
    if (isEndedByChrome && triesLeft > 1) {
      console.log(`  Chrome이 프로세스를 끝내서 다시 실행: ${name}`);
      return passes([name, scenario], triesLeft - 1);
    }
    console.error(`  실패: ${name}\n`, error);
    return false;
  }
}

const failed = new Array<string>();
await browser.prepare();
try {
  await browser.start();
  for (const each of scenarios) if (!(await passes(each))) failed.push(each[0]);
} finally {
  await browser.remove();
}
console.log(
  `\n${scenarios.length}개 중 ${scenarios.length - failed.length}개 통과`,
);
if (failed.length > 0) process.exitCode = 1;
