import { z } from "chrome-vault/src/schemas";
import { waitUntil } from "chrome-vault/test/e2e/changing-browser";
import type { KeyInput, Page } from "puppeteer-core";

const elementsThatListen = "html,#dialog,input,button,a,p";

const textsOfTheEvents = z.array(z.string());

const countsAfterTheFirstPress = { double: [2], triple: [2, 3] } as const;

export type MultiplePress = keyof typeof countsAfterTheFirstPress;

export const recordTheEvents = (page: Page) =>
  page.evaluate((elements: string) => {
    const heard = new Array<string>();
    Object.assign(globalThis, { eventsHeard: heard });
    const listenOn = (name: string, target: EventTarget) => {
      for (const type of ["mousedown", "mouseup", "click", "dblclick"])
        target.addEventListener(
          type,
          (event) => {
            if (event instanceof MouseEvent)
              heard.push(`${name} ${type} ${event.detail}`);
          },
          { capture: true },
        );
      target.addEventListener(
        "keydown",
        (event) => {
          if (event instanceof KeyboardEvent)
            heard.push(`${name} ${event.key}${event.repeat ? " repeats" : ""}`);
        },
        { capture: true },
      );
    };
    listenOn("document", document);
    document.addEventListener("mousedown", ({ clientX, clientY }) => {
      document.documentElement.dataset.press = `${clientX} ${clientY}` as const;
    });
    for (const element of document.querySelectorAll(elements))
      listenOn(element.id || element.localName, element);
  }, elementsThatListen);

export const eventsHeard = async (page: Page) =>
  textsOfTheEvents.parse(
    JSON.parse(
      await page.evaluate(() =>
        JSON.stringify(Reflect.get(globalThis, "eventsHeard")),
      ),
    ),
  );

export const idUnderTheLastPress = (page: Page) =>
  page.$eval("html", (root) => {
    const [x = 0, y = 0] = (root.dataset.press ?? "").split(" ").map(Number);
    return document.elementFromPoint(x, y)?.id ?? "";
  });

export const idOfTheFocus = (page: Page) =>
  page.evaluate(() => document.activeElement?.id ?? "");

export const untilTheFocusIsIn = (page: Page, id: string) =>
  waitUntil(
    `the focus is in ${id}`,
    async () => (await idOfTheFocus(page)) === id,
  );

export const valueOf = (page: Page, field: string) =>
  page.$eval(field, (each) =>
    each instanceof HTMLInputElement ? each.value : "",
  );

export async function pressAgain(page: Page, press: MultiplePress) {
  for (const clickCount of countsAfterTheFirstPress[press]) {
    await page.mouse.down({ clickCount });
    await page.mouse.up({ clickCount });
  }
}

export async function repeatThreeTimes(page: Page, key: KeyInput) {
  await page.keyboard.down(key);
  await page.keyboard.down(key);
  await page.keyboard.down(key);
}
