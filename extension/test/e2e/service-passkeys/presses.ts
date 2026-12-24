import assert from "node:assert/strict";

import {
  pixelsOfAPage,
  sleep,
  waitUntil,
} from "chrome-vault/test/e2e/changing-browser";
import type { PixelsOfAPage } from "chrome-vault/test/e2e/changing-browser";
import {
  nameOfTheElement,
  outcomeOf,
  pressAt,
  pressTheKey,
  showsAQuestion,
} from "chrome-vault/test/e2e/signing-browser";
import type { ShownQuestion } from "chrome-vault/test/e2e/signing-browser";
import {
  holdAPasskey,
  registeredWith,
  visitTo,
} from "chrome-vault/test/e2e/visit";
import type { Scenario, Visit } from "chrome-vault/test/e2e/visit";
import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";

const notSeen =
  "질문이 다 보일 때만 누를 수 있어요. 잠시 뒤에 다시 눌러 주세요";

const timeInSight = 500;

interface PartOfThePage {
  x: PixelsOfAPage;
  y: PixelsOfAPage;
  width: PixelsOfAPage;
  height: PixelsOfAPage;
}

async function cover(visit: Visit, part: PartOfThePage) {
  await visit.page.evaluate(({ x, y, width, height }) => {
    const over = document.createElement("div");
    over.id = "cover";
    over.popover = "manual";
    over.style.cssText = `all: unset; position: fixed; left: ${Number(x)}px; top: ${Number(y)}px; width: ${Number(width)}px; height: ${Number(height)}px; background: white; pointer-events: none`;
    document.body.append(over);
    over.showPopover();
  }, part);
  await sleep(milliseconds.of(900));
}

const uncover = (visit: Visit) =>
  visit.page.evaluate(() => document.querySelector("#cover")?.remove());

const wholeWindow = {
  x: pixelsOfAPage.of(0),
  y: pixelsOfAPage.of(0),
  width: pixelsOfAPage.of(2000),
  height: pixelsOfAPage.of(2000),
} satisfies PartOfThePage;

async function partOf(question: ShownQuestion, name: string) {
  const { x, y } = await question.pointOf(name);
  return {
    x: pixelsOfAPage.of(plain(x) - 40),
    y: pixelsOfAPage.of(plain(y) - 10),
    width: pixelsOfAPage.of(80),
    height: pixelsOfAPage.of(20),
  } satisfies PartOfThePage;
}

async function partOfTheService(visit: Visit, question: ShownQuestion) {
  const inside = await question.frame.evaluate(() => {
    const { x, y, width, height } =
      document.querySelector("dd")?.getBoundingClientRect() ?? new DOMRect();
    return { x, y, width, height };
  });
  const box = await visit.page.evaluate((name: string) => {
    const { x, y } =
      document.querySelector(name)?.getBoundingClientRect() ?? new DOMRect();
    return { x, y };
  }, nameOfTheElement);
  return {
    x: pixelsOfAPage.of(box.x + inside.x),
    y: pixelsOfAPage.of(box.y + inside.y),
    width: pixelsOfAPage.of(inside.width),
    height: pixelsOfAPage.of(inside.height),
  } satisfies PartOfThePage;
}

async function pressTheAccountByTheKeyboard(
  visit: Visit,
  question: ShownQuestion,
) {
  await question.frame.evaluate(() =>
    document.querySelector<HTMLElement>(".account")?.focus(),
  );
  await pressTheKey(visit.page, "Enter");
}

const widthOfTheRoundedEdge = pixelsOfAPage.of(20);

const isOfOneColor = (visit: Visit, shot: string) =>
  visit.page.evaluate(async (written: string) => {
    const bytes = Uint8Array.from(atob(written), (letter) =>
      letter.charCodeAt(0),
    );
    const picture = await createImageBitmap(new Blob([bytes]));
    const { width, height } = picture;
    const drawing = new OffscreenCanvas(width, height).getContext("2d");
    if (!drawing) throw new Error("no canvas");
    drawing.drawImage(picture, 0, 0);
    const points = new Uint32Array(
      drawing.getImageData(0, 0, width, height).data.buffer,
    );
    return points.every((point) => point === points[0]);
  }, shot);

async function shotsOfTheQuestion(visit: Visit) {
  const clip = await visit.page.evaluate(
    (name: string, widthOfTheEdge: PixelsOfAPage) => {
      const edge = Number(widthOfTheEdge);
      const { x, y, width, height } =
        document.querySelector(name)?.getBoundingClientRect() ?? new DOMRect();
      return {
        x: x + edge,
        y: y + edge,
        width: width - 2 * edge,
        height: height - 2 * edge,
      };
    },
    nameOfTheElement,
    widthOfTheRoundedEdge,
  );
  const shot = () =>
    visit.page.screenshot({
      clip,
      encoding: "base64",
      captureBeyondViewport: false,
    }) satisfies Promise<string>;
  return {
    oneThatShowsSomething: async () => {
      let taken = "";
      await waitUntil("two shots show the question alike", async () => {
        const last = taken;
        taken = await shot();
        return taken === last && !(await isOfOneColor(visit, taken));
      });
      return taken;
    },
    showAgain: (before: string) =>
      waitUntil(
        "a shot shows the question as before",
        async () => (await shot()) === before,
        5_000,
      ).then(
        () => true,
        () => false,
      ),
  };
}

export const scenariosOfThePresses = {
  "A page that covers the question": async (browser) => {
    const passkey = await holdAPasskey(browser);
    const visit = await visitTo(browser);
    for (const isOverTheButton of [true, false]) {
      const call = await visit.get();
      const question = await visit.question();
      await cover(
        visit,
        isOverTheButton
          ? await partOf(question, "alice@example.com")
          : await partOfTheService(visit, question),
      );
      await question.press("alice@example.com");
      await question.waitForTheText(notSeen);
      await call.waits();

      await uncover(visit);
      await sleep(milliseconds.of(1000));
      await question.press("alice@example.com");
      await call.signedInBy(registeredWith(passkey));
    }
  },

  "A cover at a creation and at a replacement": async (browser) => {
    const visit = await visitTo(browser);
    for (const button of ["금고에 보관", "패스키 바꾸기"]) {
      const before = browser.bytes();
      const call = await visit.create();
      const question = await visit.question();
      await cover(visit, wholeWindow);
      await question.press(button);
      await question.waitForTheText(notSeen);
      await call.waits();
      assert.equal(browser.bytes(), before);

      await question.press("닫기");
      await call.settled();
      await uncover(visit);
      await holdAPasskey(browser);
    }
  },

  "The other buttons under a cover": async (browser) => {
    await holdAPasskey(browser);
    const before = browser.bytes();
    const visit = await visitTo(browser);
    for (const [kind, button, isOfTheBrowser] of [
      ["get", "다른 방법 사용", true],
      ["create", "기기에 저장", true],
      ["get", "닫기", false],
      ["create", "닫기", false],
    ] as const) {
      const call = await (kind === "get" ? visit.get() : visit.create());
      const question = await visit.question();
      await cover(visit, wholeWindow);
      await question.press(button);
      if (isOfTheBrowser) await call.goesToTheBrowser();
      else await call.failsWith("NotAllowedError");
      await uncover(visit);
    }

    await browser.lock();
    const call = await visit.get();
    const question = await visit.question();
    await cover(visit, wholeWindow);
    const popup = await browser.popupThatOpens(() =>
      question.press("금고 열기"),
    );
    await popup.waitForSelector("#screen-locked:not([hidden])");
    await call.waits();
    assert.equal(browser.bytes(), before);
  },

  "A page that shrinks the question": async (browser) => {
    await holdAPasskey(browser);
    const visit = await visitTo(browser);
    await visit.page.evaluate(() => {
      document.documentElement.style.setProperty("zoom", "0.05");
    });
    const call = await visit.get();
    const question = await visit.question();
    await sleep(milliseconds.of(900));
    await pressTheAccountByTheKeyboard(visit, question);
    await question.waitForTheText(notSeen);
    await call.waits();
  },

  "A page that hides the question": async (browser) => {
    const passkey = await holdAPasskey(browser);
    const visit = await visitTo(browser);
    const call = await visit.get();
    const question = await visit.question();
    const shots = await shotsOfTheQuestion(visit);
    const before = await shots.oneThatShowsSomething();
    await visit.page.evaluate((name: string) => {
      for (const element of [
        document.documentElement,
        document.querySelector<HTMLElement>(name),
      ])
        for (const [property, value] of [
          ["opacity", "0.01"],
          ["filter", "blur(30px)"],
          ["clip-path", "inset(50%)"],
        ] as const)
          element?.style.setProperty(property, value, "important");
    }, nameOfTheElement);
    if (await shots.showAgain(before)) {
      await question.pressWhenSeen("alice@example.com");
      await call.signedInBy(registeredWith(passkey));
    } else {
      await pressTheAccountByTheKeyboard(visit, question);
      await call.waits();
    }
  },

  "A press that was meant for the page": async (browser) => {
    const passkey = await holdAPasskey(browser);
    const visit = await visitTo(browser);
    const first = await visit.get();
    const question = await visit.question();
    const point = await question.pointOf("alice@example.com");
    await question.press("닫기");
    await first.settled();
    await visit.hasNoQuestion();

    const call = await visit.get();
    let notDrawnAt = Date.now();
    let isDrawn = false;
    await waitUntil("a press counts", async () => {
      const now = Date.now();
      isDrawn ||= await showsAQuestion(visit.page);
      if (!isDrawn) notDrawnAt = now;
      await pressAt(visit.page, point);
      return (await outcomeOf(visit.page, call.number)) !== null;
    });
    assert.ok(Date.now() - notDrawnAt >= timeInSight);
    await call.signedInBy(registeredWith(passkey));
  },
} satisfies Record<string, Scenario>;
