import assert from "node:assert/strict";

import { z } from "chrome-vault/src/schemas";
import {
  pixels,
  readInTheRootsOf,
} from "chrome-vault/test/e2e/parts-in-a-page";
import type { KeyInput, Page } from "puppeteer-core";

export const looks = ["light", "dark"] as const;

export type Look = (typeof looks)[number];

const mostPresses = 20;

const thingShown = z.object({
  name: z.string(),
  isAText: z.boolean(),
  hasTheFocus: z.boolean(),
  x: pixels,
  y: pixels,
  standsOn: z.string(),
  shadow: z.string(),
  mark: z.string(),
  colors: z.object({
    text: z.string(),
    background: z.string(),
    border: z.string(),
    ring: z.string(),
    mark: z.string(),
    glyph: z.string(),
  }),
});

export type ThingShown = z.infer<typeof thingShown>;

export type ColorOfAThing = keyof ThingShown["colors"];

function thingsIn(root: ShadowRoot) {
  const parts = [...root.querySelectorAll("*")].filter(
    (part) => part.getClientRects().length > 0,
  );
  const withABackground = parts.filter(
    (part) => getComputedStyle(part).backgroundColor !== "rgba(0, 0, 0, 0)",
  );
  return parts.map((part) => {
    const name = part.getAttribute("class") ?? part.localName;
    const isInTheFields = part.closest("[aria-checked=true]") !== null;
    const { x, y, width, height } = part.getBoundingClientRect();
    const style = getComputedStyle(part);
    const mark = getComputedStyle(part, "::after");
    const under = withABackground.findLast((each) => each.contains(part));
    return {
      name: isInTheFields ? (`${name} in the fields` as const) : name,
      isAText: part.childElementCount === 0 && part.textContent !== "",
      hasTheFocus: root.activeElement === part,
      x: x + width / 2,
      y: y + height / 2,
      standsOn: under ? getComputedStyle(under).backgroundColor : "",
      shadow: style.boxShadow,
      mark: mark.content,
      colors: {
        text: style.color,
        background: style.backgroundColor,
        border: style.borderTopColor,
        ring: style.outlineStyle === "none" ? "" : style.outlineColor,
        mark: mark.color,
        glyph: style.fill,
      },
    };
  });
}

export const askForTheLook = (page: Page, look: Look) =>
  page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: look }]);

export const partsShown = async (page: Page, element: string) =>
  thingShown
    .array()
    .array()
    .parse(await readInTheRootsOf(page, element, thingsIn));

export function thingNamed(things: ThingShown[], name: string) {
  const thing = things.find((each) => each.name === name);
  assert.ok(thing, `no ${name}`);
  return thing;
}

export async function pressUntil(
  page: Page,
  key: KeyInput,
  holds: () => Promise<boolean>,
) {
  for (let presses = 0; presses < mostPresses; presses += 1) {
    await page.keyboard.press(key);
    if (await holds()) return;
  }
  throw new Error(`the key ${key} does not bring the focus there`);
}
