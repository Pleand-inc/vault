import assert from "node:assert/strict";

import { z } from "chrome-vault/src/schemas";
import { sleep, waitUntil } from "chrome-vault/test/e2e/changing-browser";
import { pressUntil } from "chrome-vault/test/e2e/colors-of-a-part";
import {
  iconsOf,
  pixels,
  readInTheRootsOf,
} from "chrome-vault/test/e2e/parts-in-a-page";
import type { PartShown } from "chrome-vault/test/e2e/parts-in-a-page";
import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";
import type { Page } from "puppeteer-core";

const untilTheIconsStand = milliseconds.of(1_000);

const listShown = z.array(z.object({ name: z.string(), x: pixels, y: pixels }));

const rowsIn = (root: ShadowRoot) =>
  [...root.querySelectorAll("button")].map((row) => {
    const { x, y, width, height } = row.getBoundingClientRect();
    return {
      name: (row.querySelector(".title") ?? row).textContent,
      x: x + width / 2,
      y: y + height / 2,
    };
  });

async function listOn(page: Page) {
  const lists = listShown
    .array()
    .parse(await readInTheRootsOf(page, "vault-inline-menu", rowsIn));
  assert.ok(lists.length <= 1, `${lists.length} lists`);
  return lists[0] ?? null;
}

export const rowsOn = async (page: Page) =>
  (await listOn(page))?.map(({ name }) => name) ?? null;

async function boxOfTheField(page: Page, field: string) {
  const found = await page.$(field);
  return (await found?.boundingBox()) ?? null;
}

async function iconIn(page: Page, field: string) {
  const box = await boxOfTheField(page, field);
  if (box === null) return null;
  const isInTheField = ({ place }: PartShown) =>
    plain(place.x) > box.x &&
    plain(place.x) < box.x + box.width &&
    plain(place.y) >= box.y &&
    plain(place.y) < box.y + box.height;
  return (await iconsOf(page)).find(isInTheField) ?? null;
}

export async function namesOfTheIcons(page: Page) {
  await sleep(untilTheIconsStand);
  const fields = await page.$$eval("input", (inputs) =>
    inputs.map(({ id }) => id),
  );
  const names = new Map<string, string>();
  for (const field of fields) {
    const icon = await iconIn(page, `#${field}` as const);
    if (icon !== null) names.set(field, icon.title);
  }
  return Object.fromEntries(names);
}

export async function pressTheIconIn(page: Page, field: string) {
  await page.bringToFront();
  await waitUntil(
    `the icon in ${field}`,
    async () => (await iconIn(page, field)) !== null,
  );
  const icon = await iconIn(page, field);
  assert.ok(icon);
  const { x, y, width, height } = icon.place;
  await page.mouse.click(
    plain(x) + plain(width) / 2,
    plain(y) + plain(height) / 2,
  );
}

const untilTheListIn = (page: Page, field: string) =>
  waitUntil(`the list in ${field}`, async () => (await listOn(page)) !== null);

export async function openTheListIn(page: Page, field: string) {
  await pressTheIconIn(page, field);
  await untilTheListIn(page, field);
}

export async function openTheListWithTheKeyboard(page: Page, field: string) {
  await page.focus(field);
  await pressUntil(
    page,
    "Tab",
    async () => (await iconIn(page, field))?.hasTheFocus === true,
  );
  await page.keyboard.press("Enter");
  await untilTheListIn(page, field);
}

export async function pressInTheList(page: Page, name: string) {
  const row = (await listOn(page))?.find((each) => each.name === name);
  assert.ok(row, `the list has no ${name}`);
  await page.mouse.click(plain(row.x), plain(row.y));
}

export async function isUnderTheField(
  page: Page,
  { box: { y } }: PartShown,
  field: string,
) {
  const place = await boxOfTheField(page, field);
  assert.ok(place);
  const under = plain(y) - (place.y + place.height);
  return under >= 0 && under < place.height;
}
