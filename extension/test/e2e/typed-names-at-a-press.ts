import assert from "node:assert/strict";

import { z } from "chrome-vault/src/schemas";
import type { Entry } from "chrome-vault/src/vault";
import { waitUntil } from "chrome-vault/test/e2e/changing-browser";
import type { ChangingBrowser } from "chrome-vault/test/e2e/changing-browser";
import { idOfTheFocus } from "chrome-vault/test/e2e/events-of-a-page";
import {
  openTheListIn,
  pressTheIconIn,
  rowsOn,
} from "chrome-vault/test/e2e/list-at-a-field";
import { loginsMadeFor } from "chrome-vault/test/e2e/making-a-password";
import {
  formOfALogin,
  formWith,
  site,
} from "chrome-vault/test/e2e/pages-that-sign-in";
import { signUp } from "chrome-vault/test/e2e/pages-that-sign-up";
import {
  capture,
  loginsOf,
  noFormIsSent,
  passwordOf,
  untilTheFormHolds,
  valuesIn,
} from "chrome-vault/test/e2e/pages-under-the-parts";
import {
  twoPairsInNoForm,
  twoSignIns,
  twoSignInsBesideATextField,
  userNameAloneAboveAPasswordAlone,
} from "chrome-vault/test/e2e/pages-with-several-forms";
import { readInTheRootsOf } from "chrome-vault/test/e2e/parts-in-a-page";
import { siteOfTheLogin } from "chrome-vault/test/e2e/sites-of-a-tab";
import type { SitesOfATab } from "chrome-vault/test/e2e/sites-of-a-tab";
import type { Page } from "puppeteer-core";

const longerThanAChangeTakes = 20 * 60_000;

const rowOfAMenu = z.object({
  title: z.string(),
  hasTheFocus: z.boolean(),
  hasTheMark: z.boolean(),
});

type RowOfAMenu = z.infer<typeof rowOfAMenu>;

const formWithoutAPassword = formWith(
  '<input id="user" type="text" autocomplete="username">',
);

const loginOf = (name: string, fields: Partial<Entry> = {}) =>
  loginsOf([name]).map((login) => ({ ...login, ...fields }) satisfies Entry);

export const unsureLoginOf = (name: string) =>
  loginOf(name, {
    passwordBeingSet: {
      password: "password being set",
      since: new Date(Date.now() - longerThanAChangeTakes).toISOString(),
    },
  });

const rowsIn = (root: ShadowRoot) =>
  [...root.querySelectorAll("button")].map((row) => {
    const title = row.querySelector(".title");
    return {
      title: title?.textContent ?? "",
      hasTheFocus: root.activeElement === row,
      hasTheMark:
        title !== null &&
        getComputedStyle(title, "::after").content.includes("✓ 현재"),
    };
  });

export async function theRowsAre(page: Page, ...wanted: RowOfAMenu[]) {
  const menus = rowOfAMenu
    .array()
    .array()
    .parse(await readInTheRootsOf(page, "vault-inline-menu", rowsIn));
  assert.deepEqual(menus, [wanted]);
}

export const plainRow = (title: string) =>
  ({ title, hasTheFocus: false, hasTheMark: false }) satisfies RowOfAMenu;

const rowWithTheFocusAlone = (title: string) =>
  ({ title, hasTheFocus: true, hasTheMark: false }) satisfies RowOfAMenu;

export const rowOfTheTypedName = (title: string) =>
  ({ title, hasTheFocus: true, hasTheMark: true }) satisfies RowOfAMenu;

export const rowsOfAnUnsureLogin = (title: string) => [
  rowWithTheFocusAlone(title),
  plainRow(`${title} (새 비밀번호)`),
];

interface FormToPress {
  logins?: Entry[];
  body?: string;
  typed: Record<string, string>;
}

export class TypedNamesAtAPress {
  private readonly chromium: ChangingBrowser;
  private readonly sites: SitesOfATab;

  constructor(chromium: ChangingBrowser, sites: SitesOfATab) {
    this.chromium = chromium;
    this.sites = sites;
  }

  private async pageWith({
    logins = loginsOf(["kim", "lee"]),
    body = formOfALogin,
    typed,
  }: FormToPress) {
    await this.chromium.hold(logins);
    this.sites.give("/typed", body);
    const page = await this.sites.tabAt(`${siteOfTheLogin}/typed`);
    for (const [field, text] of Object.entries(typed))
      await page.type(field, text);
    return page;
  }

  private async menuOver(form: FormToPress, field = "#user") {
    const page = await this.pageWith(form);
    const before = await valuesIn(page);
    await openTheListIn(page, field);
    assert.deepEqual(await valuesIn(page), before);
    return page;
  }

  private async returnKeyFillsLee(page: Page) {
    await page.keyboard.press("Enter");
    await waitUntil(
      "the menu is gone",
      async () => (await rowsOn(page)) === null,
    );
    await untilTheFormHolds(page, "lee", passwordOf("lee"));
  }

  async fillTheLoginOfTheTypedName() {
    const runs = [
      { typed: "lee", field: "#user", username: "lee" },
      { typed: "lee", field: "#password", username: "lee" },
      { typed: " LEE ", field: "#user", username: "lee" },
      { typed: "lee", field: "#user", username: "Lee " },
    ];
    for (const { typed, field, username } of runs) {
      const page = await this.pageWith({
        logins: [...loginOf("kim"), ...loginOf("lee", { username })],
        typed: { "#user": typed },
      });
      await pressTheIconIn(page, field);
      await untilTheFormHolds(page, username, passwordOf("lee"));
      await noFormIsSent(page);
      assert.equal(await rowsOn(page), null);
      assert.ok(["user", "password"].includes(await idOfTheFocus(page)));
      await capture(page, "after-a-press-with-a-typed-name");
      await page.close();
    }
  }

  async goBeforeANameThatThePageShows() {
    const page = await this.pageWith({
      body: `<p>kim</p>${formOfALogin}` as const,
      typed: { "#user": "lee" },
    });
    await pressTheIconIn(page, "#user");
    await untilTheFormHolds(page, "lee", passwordOf("lee"));
    assert.equal(await rowsOn(page), null);
    await page.close();
  }

  async openTheMenuOverAPassword() {
    const filled = await this.pageWith({ typed: { "#user": "lee" } });
    await pressTheIconIn(filled, "#user");
    await untilTheFormHolds(filled, "lee", passwordOf("lee"));
    await openTheListIn(filled, "#user");
    assert.deepEqual(await valuesIn(filled), ["lee", passwordOf("lee")]);
    await theRowsAre(filled, plainRow("kim"), rowOfTheTypedName("lee"));
    await capture(filled, "the-menu-of-a-form-that-holds-a-login");
    await this.returnKeyFillsLee(filled);
    await filled.close();

    const typed = await this.menuOver({
      typed: { "#user": "lee", "#password": "x" },
    });
    await theRowsAre(typed, plainRow("kim"), rowOfTheTypedName("lee"));
    await this.returnKeyFillsLee(typed);
    await typed.close();

    for (const name of ["le", ""]) {
      const page = await this.menuOver({
        typed: { "#user": name, "#password": "x" },
      });
      await theRowsAre(page, rowWithTheFocusAlone("kim"), plainRow("lee"));
      await page.close();
    }
  }

  async openTheMenuWhereNoFillFollows() {
    const ofNoLogin = await this.menuOver({ typed: { "#user": "le" } });
    await theRowsAre(ofNoLogin, rowWithTheFocusAlone("kim"), plainRow("lee"));
    await ofNoLogin.close();

    const ofTwoLogins = await this.menuOver({
      logins: [
        ...loginsOf(["kim", "lee"]),
        ...loginOf("lee", { title: "lee 2" }),
      ],
      typed: { "#user": "lee" },
    });
    await theRowsAre(
      ofTwoLogins,
      plainRow("kim"),
      rowWithTheFocusAlone("lee"),
      plainRow("lee 2"),
    );
    await ofTwoLogins.close();

    const withoutAPassword = await this.menuOver({
      body: formWithoutAPassword,
      typed: { "#user": "lee" },
    });
    await theRowsAre(
      withoutAPassword,
      plainRow("kim"),
      rowOfTheTypedName("lee"),
    );
    await withoutAPassword.close();
  }

  async followThePageWhereNoNameIsTyped() {
    const named = await this.pageWith({
      body: `<p>kim</p>${formOfALogin}` as const,
      typed: {},
    });
    await pressTheIconIn(named, "#user");
    await untilTheFormHolds(named, "kim", passwordOf("kim"));
    assert.equal(await rowsOn(named), null);
    await named.close();

    for (const [shown, typed] of [
      ["", ""],
      ["<p>kim</p><p>lee</p>", ""],
      ["<p>kim</p>", " "],
    ] as const) {
      const page = await this.menuOver({
        body: shown + formOfALogin,
        typed: { "#user": typed },
      });
      await theRowsAre(page, rowWithTheFocusAlone("kim"), plainRow("lee"));
      await page.close();
    }

    for (const [field, text] of [
      ["#user", " "],
      ["#password", "x"],
    ] as const) {
      const page = await this.menuOver({
        logins: [
          ...loginOf("kim"),
          ...loginOf("without a user name", { username: undefined }),
        ],
        typed: { [field]: text },
      });
      await theRowsAre(
        page,
        rowWithTheFocusAlone("kim"),
        plainRow("without a user name"),
      );
      await page.close();
    }
  }

  async openTheMenuOfAnUnsureLogin() {
    const rowsOfLee = rowsOfAnUnsureLogin("lee");
    const besideKim = [...loginOf("kim"), ...unsureLoginOf("lee")];
    const besideAnother = await this.menuOver({
      logins: besideKim,
      typed: { "#user": "lee" },
    });
    await theRowsAre(besideAnother, plainRow("kim"), ...rowsOfLee);
    await besideAnother.close();

    for (const typed of ["lee", ""]) {
      const alone = await this.menuOver({
        logins: unsureLoginOf("lee"),
        typed: { "#user": typed },
      });
      await theRowsAre(alone, ...rowsOfLee);
      await alone.close();
    }

    const shownByThePage = await this.menuOver({
      logins: besideKim,
      body: `<p>lee</p>${formOfALogin}` as const,
      typed: {},
    });
    await theRowsAre(
      shownByThePage,
      rowWithTheFocusAlone("kim"),
      ...rowsOfLee.map(({ title }) => plainRow(title)),
    );
    await shownByThePage.close();
  }

  async fillTheOneLoginOverAnotherName() {
    const page = await this.pageWith({
      logins: loginOf("kim"),
      typed: { "#user": "lee" },
    });
    await pressTheIconIn(page, "#user");
    await untilTheFormHolds(page, "kim", passwordOf("kim"));
    assert.equal(await rowsOn(page), null);
    await page.close();
  }

  private async pressLeaves(
    form: FormToPress,
    field: string,
    values: string[],
  ) {
    const page = await this.pageWith(form);
    await pressTheIconIn(page, field);
    await untilTheFormHolds(page, ...values);
    assert.equal(await rowsOn(page), null);
    await page.close();
  }

  async readTheFormOfThePressedFieldAlone() {
    const login = ["lee", passwordOf("lee")];
    for (const body of [twoSignIns, twoPairsInNoForm])
      for (const field of ["#second-user", "#second-password"])
        await this.pressLeaves(
          { body, typed: { "#user": "kim", "#second-user": "lee" } },
          field,
          ["kim", "", ...login],
        );
    await this.pressLeaves(
      {
        body: twoSignInsBesideATextField,
        typed: { "#password": "x", "#after": "y", "#second-user": "lee" },
      },
      "#second-user",
      ["", "x", ...login, "y"],
    );
  }

  async leaveANameOfAnotherFormOutOfAnEmptyOne() {
    await this.pressLeaves(
      { body: `<p>kim</p>${twoSignIns}` as const, typed: { "#user": "lee" } },
      "#second-user",
      ["lee", "", "kim", passwordOf("kim")],
    );

    for (const [form, field] of [
      [{ body: twoSignIns, typed: { "#user": "lee" } }, "#second-password"],
      [
        {
          body: userNameAloneAboveAPasswordAlone,
          typed: { "#first-user": "lee" },
        },
        "#password",
      ],
    ] as const) {
      const page = await this.menuOver(form, field);
      await theRowsAre(page, rowWithTheFocusAlone("kim"), plainRow("lee"));
      await page.close();
    }
  }

  async openTheMenuOverAPasswordForANewAccount() {
    const logins = await loginsMadeFor(
      ["kim", "lee"],
      this.chromium,
      this.sites,
    );
    const rowsOfLee = [plainRow(site), rowOfTheTypedName(site)];
    const rowsOfNoName = [rowWithTheFocusAlone(site), plainRow(site)];
    for (const [user, password, rows] of [
      ["lee", "x", rowsOfLee],
      ["lee", "", rowsOfLee],
      ["", "", rowsOfNoName],
    ] as const) {
      const page = await this.menuOver({
        logins,
        body: signUp,
        typed: { "#user": user, "#password": password, "#again": "x" },
      });
      await theRowsAre(page, ...rows);
      await page.close();
    }
  }
}
