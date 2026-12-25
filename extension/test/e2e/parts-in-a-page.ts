import assert from "node:assert/strict";

import { z } from "chrome-vault/src/schemas";
import {
  pixelsOfAPage,
  waitUntil,
} from "chrome-vault/test/e2e/changing-browser";
import { plain } from "code-checks/values/kind";
import type { Page, Protocol } from "puppeteer-core";

const pixels = z.unknown().refine(pixelsOfAPage.is);

const place = z.object({
  x: pixels,
  y: pixels,
  width: pixels,
  height: pixels,
});

const partShown = z.object({
  text: z.string(),
  role: z.string(),
  button: z.string(),
  title: z.string(),
  hasTheFocus: z.boolean(),
  box: place,
  place,
  colors: z.object({ text: z.string(), button: z.string(), box: z.string() }),
});

export type PartShown = z.infer<typeof partShown>;

function shownIn(root: ShadowRoot) {
  const button = root.querySelector("button");
  const sentence = root.querySelector("p");
  const whole = root.querySelector(".box") ?? button;
  if (button === null || whole === null) return null;
  const [placeOfTheWhole, placeOfTheButton] = [whole, button].map((part) => {
    const { x, y, width, height } = part.getBoundingClientRect();
    return { x, y, width, height };
  });
  return {
    text: sentence?.textContent ?? "",
    role: sentence?.getAttribute("role") ?? "",
    button: button.textContent,
    title: button.title,
    hasTheFocus: root.activeElement === button,
    box: placeOfTheWhole,
    place: placeOfTheButton,
    colors: {
      text: getComputedStyle(sentence ?? button).color,
      button: getComputedStyle(button).color,
      box: getComputedStyle(whole).backgroundColor,
    },
  };
}

const whatIsShownInThis =
  `function () { return (${shownIn.toString()})(this); }` as const;

function rootsUnder(document: Protocol.DOM.Node, tag: string) {
  const roots = new Array<Protocol.DOM.Node>();
  const nodes = [document];
  for (const node of nodes) {
    if (node.localName === tag) roots.push(...(node.shadowRoots ?? []));
    nodes.push(...(node.children ?? []));
  }
  return roots;
}

async function partsNamed(page: Page, tag: string) {
  const session = await page.createCDPSession();
  try {
    const { root } = await session.send("DOM.getDocument", {
      depth: -1,
      pierce: true,
    });
    const parts = new Array<PartShown>();
    for (const { backendNodeId } of rootsUnder(root, tag)) {
      const { object } = await session.send("DOM.resolveNode", {
        backendNodeId,
      });
      const { result } = await session.send("Runtime.callFunctionOn", {
        objectId: object.objectId,
        functionDeclaration: whatIsShownInThis,
        returnByValue: true,
      });
      parts.push(partShown.parse(result.value));
    }
    return parts;
  } finally {
    await session.detach();
  }
}

export const iconsOf = (page: Page) => partsNamed(page, "vault-inline-icon");

export async function boxOf(page: Page) {
  const boxes = await partsNamed(page, "vault-inline-box");
  assert.ok(boxes.length <= 1, `${boxes.length} boxes`);
  return boxes[0] ?? null;
}

export const untilTheIconSays = (page: Page, title: string) =>
  waitUntil(`the icon says ${title}`, async () =>
    (await iconsOf(page)).some((icon) => icon.title === title),
  );

export const untilTheBoxSays = (page: Page, text: string) =>
  waitUntil(
    `the box says ${text}`,
    async () => (await boxOf(page))?.text === text,
  );

export const untilTheBoxIsGone = (page: Page) =>
  waitUntil("the box is gone", async () => (await boxOf(page)) === null);

const pressInTheMiddleOf = (
  page: Page,
  { x, y, width, height }: PartShown["place"],
) =>
  page.mouse.click(plain(x) + plain(width) / 2, plain(y) + plain(height) / 2);

export async function pressTheIcon(page: Page) {
  await page.bringToFront();
  await waitUntil(
    "the page has an icon",
    async () => (await iconsOf(page)).length > 0,
  );
  const icon = (await iconsOf(page)).at(-1);
  assert.ok(icon);
  await pressInTheMiddleOf(page, icon.place);
}

export async function pressInTheBox(page: Page, button: string) {
  await page.bringToFront();
  const box = await boxOf(page);
  assert.ok(box?.button === button, `the box has no ${button}`);
  await pressInTheMiddleOf(page, box.place);
}
