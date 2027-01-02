import assert from "node:assert/strict";
import path from "node:path";

import { z } from "chrome-vault/src/schemas";
import { pixelsOfAPage } from "chrome-vault/test/e2e/changing-browser";
import type { ChangingBrowser } from "chrome-vault/test/e2e/changing-browser";
import {
  askForTheLook,
  looks,
  partsShown,
  pressUntil,
  thingNamed,
} from "chrome-vault/test/e2e/colors-of-a-part";
import type {
  ColorOfAThing,
  Look,
  ThingShown,
} from "chrome-vault/test/e2e/colors-of-a-part";
import { contrastOf } from "chrome-vault/test/e2e/contrast";
import { PartsOverAPage } from "chrome-vault/test/e2e/parts-over-a-page";
import type { PartOverAPage } from "chrome-vault/test/e2e/parts-over-a-page";
import type { SitesOfATab } from "chrome-vault/test/e2e/sites-of-a-tab";
import { plain } from "code-checks/values/kind";
import type { Page } from "puppeteer-core";

const variables = [
  "--surface",
  "--surface-2",
  "--text",
  "--muted",
  "--border",
  "--accent",
  "--accent-hover",
  "--accent-text",
  "--accent-soft",
] as const;

const colorsOfThePopup = z.record(z.enum(variables), z.string());

type ColorsOfThePopup = z.infer<typeof colorsOfThePopup>;

type Treatment = [
  thing: string,
  color: ColorOfAThing,
  variable: (typeof variables)[number],
];

interface TreatmentsOfAPart {
  element: string;
  whole: string;
  keyToTheNext: "ArrowDown" | "Tab";
  keepsTheFocus: string;
  atRest: Treatment[];
  underThePointer: Treatment[];
  withTheFocus: Treatment[];
}

const folderOfTheScreens = process.env.SHOTS_DIR;
const widthOfThePopup = 360;
const mark = '" ✓ 현재"';
const blackAt18Percent = "rgba(0, 0, 0, 0.18)";
const leastContrast = 4.5;

const rowsOfTheMenu = [
  ["button", "background", "--accent-soft"],
  ["button in the fields", "background", "--accent-soft"],
  ["make", "background", "--accent-soft"],
] satisfies Treatment[];

const questionThatChanges = {
  element: "vault-login-question",
  whole: "question",
  keyToTheNext: "Tab",
  keepsTheFocus: "no",
  atRest: [
    ["question", "background", "--surface"],
    ["question", "border", "--border"],
    ["head", "text", "--muted"],
    ["sentence", "text", "--text"],
    ["whose", "text", "--muted"],
    ["no", "text", "--accent"],
    ["yes", "text", "--accent-text"],
    ["yes", "background", "--accent"],
  ],
  underThePointer: [
    ["no", "background", "--accent-soft"],
    ["yes", "text", "--accent-text"],
    ["yes", "background", "--accent-hover"],
  ],
  withTheFocus: [
    ["no", "ring", "--accent"],
    ["yes", "ring", "--accent"],
  ],
} satisfies TreatmentsOfAPart;

const treatments = {
  menu: {
    element: "vault-inline-menu",
    whole: "menu",
    keyToTheNext: "ArrowDown",
    keepsTheFocus: "button",
    atRest: [
      ["menu", "background", "--surface"],
      ["menu", "border", "--border"],
      ["head", "text", "--muted"],
      ["title", "text", "--text"],
      ["user", "text", "--muted"],
      ["title in the fields", "text", "--text"],
      ["title in the fields", "mark", "--accent"],
      ["user in the fields", "text", "--muted"],
      ["button in the fields", "background", "--surface-2"],
      ["make", "text", "--accent"],
    ],
    underThePointer: rowsOfTheMenu,
    withTheFocus: rowsOfTheMenu,
  },
  box: {
    element: "vault-inline-box",
    whole: "box",
    keyToTheNext: "Tab",
    keepsTheFocus: "button",
    atRest: [
      ["box", "background", "--surface"],
      ["box", "border", "--border"],
      ["head", "text", "--muted"],
      ["p", "text", "--text"],
      ["button", "text", "--accent"],
    ],
    underThePointer: [["button", "background", "--accent-soft"]],
    withTheFocus: [["button", "ring", "--accent"]],
  },
  "question-that-keeps": {
    ...questionThatChanges,
    atRest: [
      ...questionThatChanges.atRest,
      ["not-at-this-site", "text", "--muted"],
    ],
    underThePointer: [
      ...questionThatChanges.underThePointer,
      ["not-at-this-site", "background", "--accent-soft"],
    ],
    withTheFocus: [
      ...questionThatChanges.withTheFocus,
      ["not-at-this-site", "ring", "--accent"],
    ],
  },
  "question-that-changes": questionThatChanges,
} satisfies Record<PartOverAPage, TreatmentsOfAPart>;

const everyPart = [
  "menu",
  "box",
  "question-that-keeps",
  "question-that-changes",
] as const satisfies PartOverAPage[];

const partsOfDifferentKinds = [
  "menu",
  "box",
  "question-that-keeps",
] as const satisfies PartOverAPage[];

const pagesOfTheOtherLook = {
  light:
    "<style>:root{color-scheme:dark}*{color:#fff}body{background:#000}</style>",
  dark: "<style>:root{color-scheme:light}*{color:#000}body{background:#fff}</style>",
} as const satisfies Record<Look, string>;

const stylesThatSetTheVariables = (element: string) =>
  (
    [
      ["*", ""],
      ["*", "!important"],
      [element, "!important"],
    ] as const
  ).map(
    ([where, priority]) =>
      `<style>${where}{${variables
        .map((variable) => `${variable}:red ${priority}` as const)
        .join(";")}}</style>` as const,
  );

const thingsIn = (given: Treatment[]) => new Set(given.map(([thing]) => thing));

const only = (wanted: string, given: Treatment[]) =>
  given.filter(([thing]) => thing === wanted);

function isReadOnWhatItStandsOn(things: ThingShown[]) {
  const texts = things.filter(({ isAText }) => isAText);
  assert.ok(texts.length > 0);
  for (const { name, colors, standsOn, ...thing } of texts) {
    const inks =
      thing.mark === mark ? [colors.text, colors.mark] : [colors.text];
    for (const ink of inks)
      assert.ok(
        contrastOf(ink, standsOn) >= leastContrast,
        `${name}: ${ink} on ${standsOn}`,
      );
  }
}

const showsItsMark = (things: ThingShown[]) =>
  assert.equal(thingNamed(things, "title in the fields").mark, mark);

export class LooksOfTheParts {
  private readonly chromium: ChangingBrowser;
  private readonly sites: SitesOfATab;
  private readonly parts: PartsOverAPage;
  private readonly popup = new Map<Look, ColorsOfThePopup>();

  constructor(chromium: ChangingBrowser, sites: SitesOfATab) {
    this.chromium = chromium;
    this.sites = sites;
    this.parts = new PartsOverAPage(chromium, sites);
  }

  async prepare() {
    await this.readThePopup();
    await this.parts.makeTheLoginsOfTheMenu();
  }

  private async readThePopup() {
    const beside = await this.sites.tab();
    const page = await this.chromium.popupInATabBeside(
      beside,
      pixelsOfAPage.of(widthOfThePopup),
    );
    for (const look of looks) {
      await askForTheLook(page, look);
      const read = await page.evaluate((names) => {
        const probe = document.body.appendChild(document.createElement("i"));
        const colors = names.map((name) => {
          probe.style.color = `var(${name})`;
          return [name, getComputedStyle(probe).color];
        });
        probe.remove();
        return colors;
      }, variables);
      this.popup.set(look, colorsOfThePopup.parse(Object.fromEntries(read)));
    }
    await page.close();
    await beside.close();
    for (const variable of variables)
      assert.notEqual(
        this.popup.get("light")?.[variable],
        this.popup.get("dark")?.[variable],
        variable,
      );
  }

  private async opened(part: PartOverAPage, look: Look) {
    const page = await this.parts.pageWithThe(part);
    await askForTheLook(page, look);
    await page.mouse.move(1, 1);
    return page;
  }

  private async thingsOf(page: Page, part: PartOverAPage) {
    const [things, ...more] = await partsShown(page, treatments[part].element);
    assert.ok(things, `no ${part}`);
    assert.equal(more.length, 0);
    return things;
  }

  private haveTheColors(things: ThingShown[], given: Treatment[], look: Look) {
    const popup = this.popup.get(look);
    assert.ok(popup);
    assert.deepEqual(
      given.map(([thing, color]) => [
        thing,
        color,
        thingNamed(things, thing).colors[color],
      ]),
      given.map(([thing, color, variable]) => [thing, color, popup[variable]]),
      look,
    );
  }

  private comeTo(page: Page, part: PartOverAPage, thing: string) {
    return pressUntil(
      page,
      treatments[part].keyToTheNext,
      async () =>
        thingNamed(await this.thingsOf(page, part), thing).hasTheFocus,
    );
  }

  async areThoseOfThePopupAtRest() {
    for (const part of everyPart)
      for (const look of looks) {
        const page = await this.opened(part, look);
        const things = await this.thingsOf(page, part);
        const { whole, atRest } = treatments[part];
        this.haveTheColors(things, atRest, look);
        const { shadow } = thingNamed(things, whole);
        assert.ok(shadow.startsWith(blackAt18Percent), shadow);
        if (part === "menu") showsItsMark(things);
        isReadOnWhatItStandsOn(things);
        if (folderOfTheScreens !== undefined)
          await page.screenshot({
            path: path.join(folderOfTheScreens, `${part}-${look}.png`),
          });
        await page.close();
      }
  }

  async showThePointerAndTheFocus() {
    for (const part of everyPart)
      for (const look of looks) {
        const page = await this.opened(part, look);
        const { underThePointer, withTheFocus } = treatments[part];
        for (const thing of thingsIn(underThePointer)) {
          const { x, y } = thingNamed(await this.thingsOf(page, part), thing);
          await page.mouse.move(plain(x), plain(y));
          const things = await this.thingsOf(page, part);
          this.haveTheColors(things, only(thing, underThePointer), look);
          if (part === "menu") {
            assert.equal(thingNamed(things, thing).hasTheFocus, true);
            showsItsMark(things);
          }
          isReadOnWhatItStandsOn(things);
        }
        await page.mouse.move(1, 1);
        for (const thing of thingsIn(withTheFocus)) {
          await this.comeTo(page, part, thing);
          const things = await this.thingsOf(page, part);
          this.haveTheColors(things, only(thing, withTheFocus), look);
          if (part === "menu") showsItsMark(things);
        }
        await page.close();
      }
  }

  async followTheDeviceWhileOpen() {
    for (const part of partsOfDifferentKinds) {
      const { keepsTheFocus, atRest, withTheFocus } = treatments[part];
      const page = await this.opened(part, "light");
      await this.comeTo(page, part, keepsTheFocus);
      for (const look of ["light", "dark", "light"] as const) {
        await askForTheLook(page, look);
        const things = await this.thingsOf(page, part);
        assert.equal(thingNamed(things, keepsTheFocus).hasTheFocus, true);
        this.haveTheColors(things, atRest, look);
        this.haveTheColors(things, only(keepsTheFocus, withTheFocus), look);
      }
      await page.close();
    }
  }

  async areNotThoseOfThePage() {
    for (const part of partsOfDifferentKinds) {
      const { element, atRest } = treatments[part];
      for (const look of looks) {
        const page = await this.parts.pageWithThe(
          part,
          pagesOfTheOtherLook[look],
        );
        await askForTheLook(page, look);
        this.haveTheColors(await this.thingsOf(page, part), atRest, look);
        await page.close();
      }
      for (const style of stylesThatSetTheVariables(element)) {
        const page = await this.parts.pageWithThe(part, style);
        assert.equal(
          await page.$eval(element, (host) =>
            getComputedStyle(host).getPropertyValue("--surface"),
          ),
          "red",
        );
        for (const look of looks) {
          await askForTheLook(page, look);
          this.haveTheColors(await this.thingsOf(page, part), atRest, look);
        }
        await page.close();
      }
    }
  }
}
