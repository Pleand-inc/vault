import assert from "node:assert/strict";

import { entryWith, passkeyOf } from "chrome-vault/test/asks-of-a-service";
import { sleep, waitUntil } from "chrome-vault/test/e2e/changing-browser";
import {
  authenticatorOf,
  madeToBeFound,
  nameOfTheElement,
  pageWith,
  pressTheKey,
} from "chrome-vault/test/e2e/signing-browser";
import { Visit, holdAPasskey, visitTo } from "chrome-vault/test/e2e/visit";
import type { Scenario } from "chrome-vault/test/e2e/visit";
import { plain } from "code-checks/values/kind";
import type { Place } from "code-checks/values/places";
import { milliseconds } from "code-checks/values/time";
import type { Page } from "puppeteer-core";

const handleOfBob = Buffer.from("bob of the service");

const abort = (page: Page, number: Place, reason: string | null) =>
  page.evaluate(
    (at: Place, given: string | null) => {
      const controller = window.service.controllers[Number(at)];
      if (given === null) controller?.abort();
      else controller?.abort(new Error(given));
    },
    number,
    reason,
  );

const removeTheElement = (page: Page) =>
  page.evaluate(
    (name: string) => document.querySelector(name)?.remove(),
    nameOfTheElement,
  );

export const scenariosOfTheEnds = {
  "The ways of a question that ends": async (browser) => {
    await holdAPasskey(browser);
    const before = browser.bytes();
    const visit = await visitTo(browser);
    const messages = new Set<string | undefined>();
    const ends = {
      close: async () => (await visit.question()).press("닫기"),
      escape: () => pressTheKey(visit.page, "Escape"),
      removal: () => removeTheElement(visit.page),
    };
    for (const change of [() => undefined, () => browser.lock()]) {
      await change();
      for (const end of Object.values(ends))
        for (const kind of ["create", "get"] as const) {
          const call = await (kind === "create"
            ? visit.create({ handle: handleOfBob })
            : visit.get());
          await visit.question();
          await end();
          messages.add(await call.failsWith("NotAllowedError"));
          await visit.hasNoQuestion();
        }
    }
    assert.equal(messages.size, 1);
    assert.equal(browser.bytes(), before);
  },

  "Another way at each question": async (browser) => {
    await holdAPasskey(browser);
    const before = browser.bytes();
    const visit = await visitTo(browser, `${browser.site}/`, {
      hasItsOwnAuthenticator: true,
    });
    await authenticatorOf(visit.page);
    await visit.page.focus("#field");
    for (const [change, kind, button] of [
      [() => undefined, "create", "기기에 저장"],
      [() => undefined, "get", "다른 방법 사용"],
      [() => browser.lock(), "get", "다른 방법 사용"],
    ] as const) {
      await change();
      const call = await (kind === "create"
        ? visit.create({ more: madeToBeFound })
        : visit.get());
      await (await visit.question()).press(button);
      const { value } = await call.settled();
      assert.ok(value);
      const { focused, elements, isTheAskOfThePage } =
        await visit.lastCallOfTheBrowser();
      assert.deepEqual(
        [focused, elements, isTheAskOfThePage],
        ["field", 0, true],
      );
    }
    assert.equal(browser.bytes(), before);
  },

  "A signal while the question stands": async (browser) => {
    await holdAPasskey(browser);
    const before = browser.bytes();
    const visit = await visitTo(browser);
    for (const kind of ["create", "get"] as const)
      for (const reason of ["a reason of the page", null]) {
        const call = await (kind === "create" ? visit.create() : visit.get());
        await visit.question();
        await abort(visit.page, call.number, reason);
        const outcome = await call.settled();
        assert.equal(outcome.isTheReason, true);
        assert.equal(outcome.error, reason === null ? "AbortError" : "Error");
        await visit.hasNoQuestion();
      }
    assert.equal(browser.bytes(), before);
  },

  "A signal that was aborted before": async (browser) => {
    const { page } = await visitTo(browser, `${browser.site}/`, {
      hasItsOwnAuthenticator: true,
    });
    assert.equal(
      await page.evaluate(async () => {
        const reason = new Error("before");
        try {
          await navigator.credentials.create({
            signal: AbortSignal.abort(reason),
            publicKey: {
              challenge: new Uint8Array(32),
              rp: { name: "service" },
              user: {
                id: new Uint8Array(8),
                name: "alice",
                displayName: "alice",
              },
              pubKeyCredParams: [{ type: "public-key", alg: -7 }],
            },
          });
          return false;
        } catch (error) {
          return error === reason;
        }
      }),
      true,
    );
  },

  "A signal after the press": async (browser) => {
    const visit = await visitTo(browser);
    const call = await visit.create();
    const question = await visit.question();
    await sleep(milliseconds.of(900));
    const { x, y } = await question.pointOf("금고에 보관");
    await browser.whileTheWriteIsHeldBack(async () => {
      await visit.page.mouse.click(plain(x), plain(y));
      await sleep(milliseconds.of(500));
      await abort(visit.page, call.number, null);
      await call.waits();
    });
    await call.registered();
    assert.equal((await browser.entries()).length, 1);
  },

  "A second call": async (browser) => {
    const visit = await visitTo(browser, `${browser.site}/`, {
      answer: (path) => ({
        body: pageWith(path === "/" ? '<iframe src="/frame"></iframe>' : ""),
      }),
    });
    const first = await visit.create();
    const question = await visit.question();
    const shown = await question.text();
    const frame = visit.page
      .frames()
      .find((each) => each.url().endsWith("/frame"));
    assert.ok(frame);
    for (const from of [visit, new Visit(visit.page, frame)]) {
      await (await from.get()).failsWith("OperationError");
      await (await from.create()).failsWith("OperationError");
    }
    assert.equal(await question.text(), shown);
    await question.pressWhenSeen("금고에 보관");
    await first.registered();
  },

  "A list in a field while a question stands": async (browser) => {
    await holdAPasskey(browser);
    const visit = await visitTo(browser);
    await visit.page.evaluate(() => {
      window.service.isTheBrowserWaiting = true;
    });
    const waiting = await visit.get({ beside: { mediation: "conditional" } });
    const call = await visit.create();
    const question = await visit.question();
    await waiting.waits();
    await question.press("닫기");
    await call.failsWith("NotAllowedError");
    await waiting.waits();
    assert.equal((await visit.callsOfTheBrowser()).length, 1);
  },

  "Calls that the extension leaves while a question stands": async (
    browser,
  ) => {
    const other = `${browser.otherSite}/frame` as const;
    const visit = await visitTo(browser, `${browser.site}/`, {
      answer: (path) => ({
        body: pageWith(
          path === "/"
            ? `<iframe src="${other}" allow="publickey-credentials-get"></iframe>`
            : "",
        ),
      }),
    });
    await visit.create();
    const question = await visit.question();
    const shown = await question.text();
    for (const beside of [
      { mediation: "conditional" },
      { password: true, publicKey: undefined },
    ])
      await (await visit.get({ beside })).goesToTheBrowser();
    const frame = visit.page.frames().find((each) => each.url() === other);
    assert.ok(frame);
    await (await new Visit(visit.page, frame).get()).goesToTheBrowser();
    assert.equal(await question.text(), shown);
  },

  "A page that is left, and a frame that is removed": async (browser) => {
    await holdAPasskey(browser);
    const before = browser.bytes();
    const visit = await visitTo(browser, `${browser.site}/`, {
      answer: (path) => ({
        body: pageWith(path === "/" ? '<iframe src="/frame"></iframe>' : ""),
      }),
    });
    for (const kind of ["create", "get"] as const) {
      await (kind === "create" ? visit.create() : visit.get());
      await visit.question();
      await visit.page.goto(`${browser.site}/`);
      await visit.hasNoQuestion();

      const frame = visit.page
        .frames()
        .find((each) => each.url().endsWith("/frame"));
      assert.ok(frame);
      const inside = new Visit(visit.page, frame);
      await (kind === "create" ? inside.create() : inside.get());
      await visit.question();
      await visit.page.evaluate(() =>
        document.querySelector("iframe")?.remove(),
      );
      await waitUntil(
        "the question is gone",
        async () => (await visit.elements()) === 0,
      );
      await visit.page.goto(`${browser.site}/`);
    }
    const further = await visit.create();
    await visit.question();
    await further.waits();
    assert.equal(browser.bytes(), before);
  },

  "A page that lets no frame in": async (browser) => {
    const visit = await visitTo(browser, `${browser.site}/`, {
      answer: () => ({
        body: pageWith(""),
        headers: {
          "cross-origin-embedder-policy": "require-corp",
          "cross-origin-opener-policy": "same-origin",
        },
      }),
    });
    const started = Date.now();
    await (await visit.create()).goesToTheBrowser();
    assert.ok(Date.now() - started < 3000);
    assert.equal(await visit.elements(), 0);
  },

  "A background script that was stopped": async (browser) => {
    const visit = await visitTo(browser);
    const call = await visit.create();
    const question = await visit.question();
    await browser.stopTheScript();
    await question.pressWhenSeen("금고에 보관");
    await call.registered();
    assert.equal((await browser.entries()).length, 1);
    await browser.restart();
  },

  "A page in the background while the vault is opened": async (browser) => {
    await browser.hold([entryWith(await passkeyOf({ rpId: "example.com" }))]);
    await browser.lock();
    const visit = await visitTo(browser);
    const call = await visit.get();
    await visit.question();
    const other = await browser.browser.newPage();
    await other.bringToFront();
    await waitUntil("the page is hidden", () =>
      visit.page.evaluate(() => document.visibilityState === "hidden"),
    );
    await sleep(milliseconds.of(300));
    await browser.unlock();
    await sleep(milliseconds.of(2000));
    await call.waits();
    assert.deepEqual(await visit.callsOfTheBrowser(), []);

    await visit.page.bringToFront();
    await call.goesToTheBrowser();
  },
} satisfies Record<string, Scenario>;
