import assert from "node:assert/strict";

import { countOfEntries } from "chrome-vault/src/kinds-of-numbers";
import type { CountOfEntries } from "chrome-vault/src/kinds-of-numbers";
import { documentOfTheQuestion } from "chrome-vault/src/messages-of-a-question";
import type { Entry } from "chrome-vault/src/vault";
import {
  creationOf,
  entryWith,
  passkeyOf,
} from "chrome-vault/test/asks-of-a-service";
import { sleep } from "chrome-vault/test/e2e/changing-browser";
import type { PixelsOfAPage } from "chrome-vault/test/e2e/changing-browser";
import type { KindOfACall } from "chrome-vault/test/e2e/service-page";
import {
  nameOfTheElement,
  pageWith,
  pressTheKey,
  questionIn,
  settledOutcomeOf,
} from "chrome-vault/test/e2e/signing-browser";
import type { SigningBrowser } from "chrome-vault/test/e2e/signing-browser";
import {
  holdAPasskey,
  registeredWith,
  visitTo,
} from "chrome-vault/test/e2e/visit";
import type { Scenario } from "chrome-vault/test/e2e/visit";
import { plain } from "code-checks/values/kind";
import { place } from "code-checks/values/places";
import type { Place } from "code-checks/values/places";
import { milliseconds } from "code-checks/values/time";
import type { Page } from "puppeteer-core";

const boxIn = (page: Page) =>
  page.evaluate((name: string) => {
    const box = document.querySelector(name)?.getBoundingClientRect();
    return box && [box.x, box.y, box.width, box.height];
  }, nameOfTheElement);

const nameAt = (at: Place) =>
  `항목 ${String(plain(at)).padStart(2, "0")}` as const;

const accounts = async (count: CountOfEntries) =>
  Promise.all(
    Array.from({ length: plain(count) }, async (_, at) =>
      entryWith(await passkeyOf(), { title: nameAt(place.of(at)) }),
    ),
  );

function sendThroughTheScripts(messages: object[]) {
  const { port1: own, port2: given } = new MessageChannel();
  own.addEventListener("message", ({ data }: MessageEvent<unknown>) =>
    window.service.messages.push(JSON.stringify(data)),
  );
  own.start();
  dispatchEvent(
    new MessageEvent("vault-passkeys", { ports: [given], cancelable: true }),
  );
  for (const message of messages) {
    own.postMessage(message);
    window.postMessage(message, "*");
    for (const frame of document.querySelectorAll("iframe"))
      frame.contentWindow?.postMessage(message, "*");
  }
}

const messagesWith = (call: object, press: object) => [
  { type: "call", number: 900, call, origin: "https://example.com" },
  { type: "begin", token: "a", call, isShown: true, isStanding: true },
  { type: "begin", token: "a", shown: "sign-in" },
  { type: "press", press },
  { type: "drawn" },
  { type: "can-answer", number: 901 },
  { type: "settled", outcome: { kind: "browser" } },
  { type: "outcome", number: 1, outcome: { kind: "browser" } },
];

async function measuresEachQuestion(browser: SigningBrowser) {
  const visit = await visitTo(browser);
  const boxes = new Array<unknown>();
  const measured = async (
    entries: Entry[],
    kind: KindOfACall,
    asked: object = {},
  ) => {
    await browser.hold(entries);
    await (kind === "create" ? visit.create(asked) : visit.get(asked));
    const question = await visit.question();
    boxes.push(await boxIn(visit.page));
    return question;
  };

  const passkey = await passkeyOf();
  const one = await measured([entryWith(passkey)], "get");
  await browser.whileTheProgramDoesNotAnswer(async () => {
    await one.pressWhenSeen("alice@example.com");
    await one.waitForTheText("금고를 읽지 못했어요");
    boxes.push(await boxIn(visit.page));
  });
  await one.press("닫기");
  const creation = await measured([], "create");
  await creation.press("닫기");
  const fits = entryWith(undefined, { url: browser.site });
  await (await measured([fits], "create")).press("닫기");
  const excluded = [passkey.credential];
  await (
    await measured([entryWith(passkey)], "create", { excluded })
  ).press("닫기");
  await browser.lock();
  const locked = await measured([entryWith(passkey)], "get");
  await browser.unlock();
  await locked.waitForTheText("alice@example.com");
  boxes.push(await boxIn(visit.page));
  await locked.press("닫기");
  const many = await measured(await accounts(countOfEntries.of(12)), "get");
  return { visit, boxes, many };
}

export const scenariosOfThePage = {
  "What a page sees": async (browser) => {
    await holdAPasskey(browser);
    const visit = await visitTo(browser);
    await visit.get();
    await (await visit.question()).waitForTheText("alice@example.com");
    await sleep(milliseconds.of(300));

    assert.deepEqual(
      await visit.page.evaluate((name: string) => {
        const text = document.documentElement.outerHTML;
        return {
          windows: window.length,
          frames: document.querySelectorAll("iframe, frame, object, embed")
            .length,
          roots: [...document.querySelectorAll("*")].filter(
            (element) => element.shadowRoot,
          ).length,
          entries: performance
            .getEntries()
            .filter((entry) => entry.name.includes("chrome-extension")).length,
          messages: window.service.messages.length,
          elements: document.querySelectorAll(name).length,
          names: ["alice@example.com", "메일"].filter((each) =>
            text.includes(each),
          ),
        };
      }, nameOfTheElement),
      {
        windows: 0,
        frames: 0,
        roots: 0,
        entries: 0,
        messages: 0,
        elements: 1,
        names: [],
      },
    );
  },

  "Presses and keys that a script makes": async (browser) => {
    await holdAPasskey(browser);
    const visit = await visitTo(browser);
    const call = await visit.get();
    const question = await visit.question();
    const at = await question.pointOf("alice@example.com");
    await sleep(milliseconds.of(900));
    await visit.page.evaluate(
      (name: string, x: PixelsOfAPage, y: PixelsOfAPage) => {
        const clientX = Number(x);
        const clientY = Number(y);
        const targets = [
          document.querySelector(name),
          document.elementFromPoint(clientX, clientY),
          document,
        ];
        const where = { bubbles: true, composed: true, clientX, clientY };
        for (const target of targets) {
          for (const type of ["pointerdown", "mousedown", "mouseup", "click"])
            target?.dispatchEvent(new MouseEvent(type, where));
          for (const key of ["Enter", " ", "Escape"])
            for (const type of ["keydown", "keyup"])
              target?.dispatchEvent(
                new KeyboardEvent(type, { key, bubbles: true, composed: true }),
              );
          target?.dispatchEvent(new Event("cancel", { cancelable: true }));
        }
      },
      nameOfTheElement,
      at.x,
      at.y,
    );
    await call.waits();
    assert.equal(await visit.elements(), 1);
  },

  "A page with a strict policy": async (browser) => {
    const visit = await visitTo(browser, `${browser.site}/`, {
      answer: () => ({
        body: pageWith(""),
        headers: { "content-security-policy": "default-src 'none'" },
      }),
    });
    const call = await visit.create();
    await (await visit.question()).pressWhenSeen("금고에 보관");
    await call.registered();
    assert.equal((await browser.entries()).length, 1);
  },

  "A call of a small frame": async (browser) => {
    const { page } = await visitTo(browser, `${browser.site}/`, {
      answer: (path) => ({
        body: pageWith(
          path === "/"
            ? '<iframe src="/small" width="100" height="50"></iframe>'
            : `<script>window.service.start("create", ${JSON.stringify(
                JSON.stringify(creationOf()),
              )})</script>`,
        ),
      }),
    });
    await questionIn(page);
    const small = page.frames().find((frame) => frame.url().endsWith("/small"));
    assert.ok(small);
    assert.equal(
      await small.evaluate(
        (name: string) => document.querySelectorAll(name).length,
        nameOfTheElement,
      ),
      0,
    );
    const [x = -1, y = -1, width = 0, height = 0] = (await boxIn(page)) ?? [];
    const window = await page.evaluate(() => [innerWidth, innerHeight]);
    const [widest = 0, highest = 0] = window;
    assert.ok(x >= 0 && x + width <= widest && width >= 400);
    assert.ok(y >= 0 && y + height <= highest && height >= 400);
    await pressTheKey(page, "Escape");
    const { error } = await settledOutcomeOf(small, place.of(0));
    assert.equal(error, "NotAllowedError");
  },

  "A page with a dialog of its own": async (browser) => {
    const passkey = await holdAPasskey(browser);
    const visit = await visitTo(browser);
    await visit.page.evaluate(() => {
      const dialog = document.createElement("dialog");
      dialog.textContent = "a dialog of the page";
      const over = document.createElement("div");
      over.style.cssText =
        "position:fixed;inset:0;z-index:2147483647;background:white";
      document.body.append(dialog, over);
      dialog.showModal();
    });
    const call = await visit.get();
    await (await visit.question()).pressWhenSeen("alice@example.com");
    await call.signedInBy(registeredWith(passkey));
  },

  "Questions of each kind": async (browser) => {
    const { visit, boxes, many } = await measuresEachQuestion(browser);
    assert.equal(boxes.length, 8);
    assert.equal(new Set(boxes.map((box) => JSON.stringify(box))).size, 1);

    await sleep(milliseconds.of(900));
    for (let at = 0; at < 12; at++) {
      const point = await many.pointOf(nameAt(place.of(at)));
      const x = plain(point.x);
      const y = plain(point.y);
      const [left = 0, top = 0, width = 0, height = 0] =
        (await boxIn(visit.page)) ?? [];
      assert.ok(x > left && x < left + width && y > top && y < top + height);
    }
    await many.press(nameAt(place.of(11)));
    const answered = await settledOutcomeOf(visit.page, place.of(5));
    assert.ok(answered.value);
  },

  "A message that names another page": async (browser) => {
    const passkey = await passkeyOf({ rpId: "example.com" });
    const entry = entryWith(passkey);
    await browser.hold([entry]);
    const before = browser.bytes();
    const visit = await visitTo(browser);
    const asked = {
      kind: "sign-in",
      rpId: "example.com",
      challenge: "AAAA",
      extensions: {
        credProps: false,
        prf: false,
        appid: false,
        payment: false,
      },
    };
    const press = {
      kind: "sign-in",
      entry: entry.id,
      credential: passkey.credential,
    };
    await visit.page.evaluate(
      sendThroughTheScripts,
      messagesWith(asked, press),
    );
    await sleep(milliseconds.of(1000));

    await visit.hasNoQuestion();
    const said = await visit.page.evaluate(() => window.service.messages);
    assert.ok(
      said.includes(
        '{"type":"outcome","number":900,"outcome":{"kind":"browser"}}',
      ),
    );
    assert.equal(
      said.some((message) => message.includes("signature")),
      false,
    );
    assert.equal(browser.bytes(), before);
  },

  "A message that says that the person pressed": async (browser) => {
    const passkey = await passkeyOf();
    const entry = entryWith(passkey);
    await browser.hold([entry]);
    const visit = await visitTo(browser);
    const call = await visit.get();
    await visit.question();
    await sleep(milliseconds.of(900));
    await visit.page.evaluate(
      sendThroughTheScripts,
      messagesWith(
        { kind: "sign-in", challenge: "AAAA" },
        { kind: "sign-in", entry: entry.id, credential: passkey.credential },
      ),
    );
    await call.waits();
    assert.equal(await visit.elements(), 1);
    assert.equal(
      (await visit.page.evaluate(() => window.service.messages)).some((said) =>
        said.includes("signature"),
      ),
      false,
    );
  },

  "A page that shows the document of the question itself": async (browser) => {
    await holdAPasskey(browser);
    const visit = await visitTo(browser);
    const script = await browser.script();
    const address = await script.evaluate(
      (file: string) => chrome.runtime.getURL(file),
      documentOfTheQuestion,
    );
    const showsNothing = async () => {
      await visit.page.evaluate((src: string) => {
        const frame = document.createElement("iframe");
        frame.className = "of-the-page";
        frame.src = src;
        frame.addEventListener("load", () =>
          frame.contentWindow?.postMessage(
            { token: "a token of the page", pixelRatio: 1 },
            "*",
          ),
        );
        document.body.append(frame);
      }, address);
      await sleep(milliseconds.of(700));
      const handles = await visit.page.$$("iframe.of-the-page");
      const frame = await handles.at(-1)?.contentFrame();
      assert.ok(frame);
      assert.deepEqual(
        await frame.evaluate(() => [
          document.body.innerText.trim(),
          document.querySelectorAll("button").length,
        ]),
        ["", 0],
      );
    };
    await showsNothing();
    await visit.get();
    await showsNothing();
  },
} satisfies Record<string, Scenario>;
