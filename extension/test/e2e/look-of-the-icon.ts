import assert from "node:assert/strict";

import {
  askForTheLook,
  looks,
  partsShown,
  pressUntil,
  thingNamed,
} from "chrome-vault/test/e2e/colors-of-a-part";
import type { Page } from "puppeteer-core";

const white = "rgb(255, 255, 255)";

export const backgrounds = {
  fills: "rgb(79, 70, 229)",
  "is locked": "rgb(139, 139, 153)",
  "asks a device": "rgb(139, 139, 153)",
} as const;

const iconsOn = (page: Page) => partsShown(page, "vault-inline-icon");

export async function theIconHasOneLook(
  page: Page,
  state: keyof typeof backgrounds,
) {
  await page.bringToFront();
  for (const look of looks) {
    await askForTheLook(page, look);
    const icons = await iconsOn(page);
    assert.ok(icons.length > 0);
    for (const icon of icons)
      assert.deepEqual(
        [
          thingNamed(icon, "button").colors.background,
          thingNamed(icon, "path").colors.glyph,
        ],
        [backgrounds[state], white],
        `${state}, ${look}`,
      );
  }

  const withTheFocus = async () =>
    (await iconsOn(page))
      .map((icon) => thingNamed(icon, "button"))
      .find(({ hasTheFocus }) => hasTheFocus);
  await page.focus("#password");
  await pressUntil(
    page,
    "Tab",
    async () => (await withTheFocus()) !== undefined,
  );
  for (const look of looks) {
    await askForTheLook(page, look);
    assert.equal(
      (await withTheFocus())?.colors.ring,
      backgrounds.fills,
      `${state}, ${look}`,
    );
  }
}
