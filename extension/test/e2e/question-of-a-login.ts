import assert from "node:assert/strict";

import { z } from "chrome-vault/src/schemas";
import { sleep, waitUntil } from "chrome-vault/test/e2e/changing-browser";
import {
  pixels,
  readInTheRootsOf,
} from "chrome-vault/test/e2e/parts-in-a-page";
import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";
import type { MouseClickOptions, Page } from "puppeteer-core";

const longerThanTheTimeBeforeAQuestion = milliseconds.of(1_900);
const longerThanTheTimeBeforeAPress = milliseconds.of(700);

const questionShown = z.object({
  sentence: z.string(),
  whose: z.string(),
  focused: z.string(),
  text: z.string(),
  fromTheTop: pixels,
  fromTheRight: pixels,
  buttons: z.array(z.object({ name: z.string(), x: pixels, y: pixels })),
});

type QuestionShown = z.infer<typeof questionShown>;

function shownIn(root: ShadowRoot) {
  const textOf = (selector: string) =>
    root.querySelector(selector)?.textContent ?? "";
  const { top, right } = root.host.getBoundingClientRect();
  return {
    sentence: textOf(".sentence"),
    whose: textOf(".whose"),
    focused: root.activeElement?.textContent ?? "",
    text: textOf(".question"),
    fromTheTop: top,
    fromTheRight: document.documentElement.clientWidth - right,
    buttons: [...root.querySelectorAll("button")]
      .filter((button) => button.getClientRects().length > 0)
      .map((button) => {
        const { x, y, width, height } = button.getBoundingClientRect();
        return {
          name: button.textContent,
          x: x + width / 2,
          y: y + height / 2,
        };
      }),
  };
}

export async function questionOn(page: Page) {
  const questions = questionShown
    .array()
    .parse(await readInTheRootsOf(page, "vault-login-question", shownIn));
  assert.ok(questions.length <= 1, `${questions.length} questions`);
  return questions[0] ?? null;
}

export async function untilTheQuestion(
  page: Page,
  holds: (question: QuestionShown | null) => boolean = (question) =>
    question !== null,
) {
  await waitUntil(`the question of ${page.url()}`, () =>
    questionOn(page).then(holds, () => false),
  );
  return questionOn(page);
}

export async function whoseLoginIsAsked(page: Page) {
  await sleep(longerThanTheTimeBeforeAQuestion);
  return (await questionOn(page))?.whose ?? null;
}

export async function placeOf(page: Page, name: string) {
  const question = await questionOn(page);
  const button = question?.buttons.find((each) => each.name === name);
  assert.ok(button, `no ${name}`);
  return { x: plain(button.x), y: plain(button.y) };
}

export async function pressInTheQuestion(
  page: Page,
  name: string,
  press: MouseClickOptions = {},
) {
  await sleep(longerThanTheTimeBeforeAPress);
  const { x, y } = await placeOf(page, name);
  await page.mouse.click(x, y, press);
}

export async function comeTo(page: Page, name: string) {
  await sleep(longerThanTheTimeBeforeAPress);
  for (let pressed = 0; pressed < 20; pressed += 1) {
    if ((await questionOn(page))?.focused === name) return;
    await page.keyboard.press("Tab");
  }
  throw new Error(`the Tab key does not come to ${name}`);
}
