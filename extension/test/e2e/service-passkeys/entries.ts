import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import type { PasskeyOfAService } from "chrome-vault/src/passkey-of-a-service";
import { z } from "chrome-vault/src/schemas";
import type { Entry } from "chrome-vault/src/vault";
import { entryWith, passkeyOf } from "chrome-vault/test/asks-of-a-service";
import {
  comeToAndPress,
  sleep,
  waitUntil,
} from "chrome-vault/test/e2e/changing-browser";
import {
  documentOf,
  pageWith,
  passwordOfTheVault,
  recordTheUses,
  textsKeptIn,
} from "chrome-vault/test/e2e/signing-browser";
import type { SigningBrowser } from "chrome-vault/test/e2e/signing-browser";
import {
  holdAPasskey,
  passkeysIn,
  registeredWith,
  visitTo,
} from "chrome-vault/test/e2e/visit";
import type { Scenario } from "chrome-vault/test/e2e/visit";
import { writingsOf } from "chrome-vault/test/service-of-the-tests";
import { milliseconds } from "code-checks/values/time";
import type { Page } from "puppeteer-core";

const theSentence =
  "이 항목을 삭제할까요? 패스키도 함께 삭제돼서 이 패스키로 로그인할 수 없고, 되돌릴 수 없어요";
const since = "2026-12-05T09:10:11.012Z";

const popupOf = (browser: SigningBrowser) =>
  browser.pageOfTheExtension("popup/popup.html");

const marksOf = (popup: Page, id: string) =>
  popup.$$eval(`.entry[data-id="${id}"] .entry-marks span`, (marks) =>
    marks.map((mark) => mark.textContent),
  );

async function edit(popup: Page, id: string) {
  await popup.waitForSelector("#screen-list:not([hidden])");
  await popup.locator(`.entry[data-id="${id}"] .entry-main`).click();
  await popup.waitForSelector("#screen-edit:not([hidden])");
}

const shownText = (popup: Page) =>
  popup.evaluate(() => document.body.innerText);

const listIsShown = (popup: Page) =>
  popup.waitForSelector("#screen-list:not([hidden])");

const formOfALogin = `<form><input id="user" type="text" autocomplete="username"><input id="password" type="password" value="typed"></form>`;

const valuesIn = (page: Page) =>
  page.evaluate(() =>
    ["#user", "#password"].map(
      (id) => document.querySelector<HTMLInputElement>(id)?.value,
    ),
  );

const recordingPageAt = (browser: SigningBrowser, file: string) =>
  browser.pageOfTheExtension(file, recordTheUses);

const isABackup = (name: string) =>
  /^chrome-vault-backup-.*\.json$/u.test(name);

async function backupSavedOn(options: Page, folder: string) {
  const downloads = fs.mkdtempSync(path.join(folder, "downloads-"));
  const session = await options.browser().target().createCDPSession();
  await session.send("Browser.setDownloadBehavior", {
    behavior: "allow",
    downloadPath: downloads,
  });
  await options.locator("#btn-export").click();
  await waitUntil("the backup is saved", () =>
    fs.readdirSync(downloads).some(isABackup),
  );
  return path.join(downloads, fs.readdirSync(downloads).find(isABackup) ?? "");
}

const storagesOf = async (browser: SigningBrowser) => {
  const script = await browser.script();
  return z.record(z.string(), z.record(z.string(), z.unknown())).parse(
    await script.evaluate(async () => ({
      local: await chrome.storage.local.get(null),
      session: await chrome.storage.session.get(null),
      sync: await chrome.storage.sync.get(null),
    })),
  );
};

const storagesOfADeviceInUse = z.looseObject({
  local: z.looseObject({ "marks-of-keys-seen": z.array(z.string()) }),
  session: z.looseObject({ share: z.looseObject({ id: z.string() }) }),
});

const partOfAShape = (_: string, value: unknown) =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? Object.fromEntries(
        Object.entries(value).toSorted(([one], [other]) =>
          one < other ? -1 : 1,
        ),
      )
    : typeof value;

const sha256Of = (hashed: string | Buffer) =>
  createHash("sha256").update(hashed).digest();

const formsOf = (value: string | Buffer) => {
  const bytes = Buffer.from(value);
  return [bytes, sha256Of(bytes)].flatMap((each) => [
    each.toString("base64").replace(/=+$/u, ""),
    each.toString("base64url"),
    each.toString("hex"),
  ]);
};

const tracesOf = ({
  credential,
  privateKey,
  userHandle,
  ...texts
}: PasskeyOfAService) => [
  ...[texts.userName, texts.addedAt, texts.rpId].flatMap((text) => [
    `"${text}"` as const,
    ...formsOf(text),
  ]),
  ...[credential, privateKey, userHandle].flatMap((bytes) =>
    formsOf(Buffer.from(bytes, "base64")),
  ),
];

async function shapesWhile(
  browser: SigningBrowser,
  steps: (() => Promise<unknown>)[],
) {
  const shapes = new Array<unknown>();
  const texts = new Array<string>();
  await browser.unlock();
  const popup = await popupOf(browser);
  await listIsShown(popup);
  await waitUntil(
    "the device has its identity for sharing and its popup was opened",
    async () =>
      storagesOfADeviceInUse.safeParse(await storagesOf(browser)).success,
  );
  await popup.close();
  const read = async () => {
    await sleep(milliseconds.of(300));
    const storages = await storagesOf(browser);
    shapes.push(JSON.stringify(storages, partOfAShape));
    texts.push(JSON.stringify(storages));
  };
  for (const step of steps) {
    await browser.unlock();
    await step();
    await read();
    await browser.lock();
    await read();
  }
  return { shapes, texts };
}

async function saveAnEntry(browser: SigningBrowser, title: string) {
  const popup = await popupOf(browser);
  await popup.locator("#btn-add").click();
  await popup.type("#edit-name", title);
  await popup.type("#edit-url", "localhost.example.com");
  await popup.type("#edit-username", "carol");
  await popup.type("#edit-password", "pw-of-carol");
  await popup.click("#btn-save");
  await listIsShown(popup);
  await popup.close();
}

async function deleteTheFirst(browser: SigningBrowser, hasAPasskey: boolean) {
  const [first] = await browser.entries();
  assert.ok(first);
  const popup = await popupOf(browser);
  await edit(popup, first.id);
  if (hasAPasskey) {
    await comeToAndPress(popup, "#btn-delete-with-its-passkey");
    await popup.click("#question-confirm");
  } else {
    await comeToAndPress(popup, "#btn-delete");
    await popup.click("#btn-delete");
  }
  await listIsShown(popup);
  await popup.close();
}

export const scenariosOfTheEntries = {
  "Two entries": async (browser) => {
    const threeMinutesAgo = new Date(Date.now() - 3 * 60_000 - 5000);
    const passkey = await passkeyOf({
      rpId: "example.com",
      addedAt: threeMinutesAgo,
    });
    const first = entryWith(passkey, { title: "가" });
    const second = entryWith(undefined, { title: "나" });
    await browser.hold([first, second]);
    const popup = await popupOf(browser);
    await listIsShown(popup);
    assert.deepEqual(await marksOf(popup, first.id), ["패스키"]);
    assert.deepEqual(await marksOf(popup, second.id), []);

    await edit(popup, first.id);
    assert.deepEqual(
      await popup.$eval("#edit-passkey", (field) => [
        ...[...field.children].map((part) => part.textContent),
        field.querySelectorAll("button").length,
      ]),
      ["패스키", "example.com", "3분 전 추가", 0],
    );
    await popup.click("#btn-cancel");
    await edit(popup, second.id);
    assert.equal((await shownText(popup)).includes("패스키"), false);
  },

  "A passkey to change, and both": async (browser) => {
    const company = await browser.knowTheCompany("플리앤드");
    const passkey = await passkeyOf();
    const [one, both, neither] = [
      { passkeyToChangeSince: since },
      { passkeyToChangeSince: since, passwordToChangeSince: since },
      {},
    ].map((more, at) =>
      entryWith(passkey, {
        title: `항목 ${at}` as const,
        company,
        ...more,
      }),
    );
    assert.ok(one && both && neither);
    await browser.hold([one, both, neither]);
    const popup = await popupOf(browser);
    await listIsShown(popup);
    const toChange = "패스키를 바꿔 주세요";
    const named = ["플리앤드", "패스키"];
    assert.deepEqual(await marksOf(popup, one.id), [...named, toChange]);
    assert.deepEqual(await marksOf(popup, both.id), [
      ...named,
      "비밀번호를 바꿔 주세요",
      toChange,
    ]);
    assert.deepEqual(await marksOf(popup, neither.id), named);
    for (const { id } of [one, both, neither]) {
      await edit(popup, id);
      assert.equal((await shownText(popup)).includes(toChange), false);
      await popup.click("#btn-cancel");
    }
  },

  "`삭제` and its question, and `취소` and Escape": async (browser) => {
    await holdAPasskey(browser);
    const before = browser.bytes();
    const [entry] = await browser.entries();
    assert.ok(entry);
    const popup = await popupOf(browser);
    await edit(popup, entry.id);
    const asked = async () => {
      await comeToAndPress(popup, "#btn-delete-with-its-passkey");
      assert.deepEqual(
        await popup.$eval("#question", (dialog) => [
          dialog.matches(":modal"),
          dialog.querySelector("#question-text")?.textContent,
          [...dialog.querySelectorAll("button")].map((each) => each.innerText),
          dialog.contains(document.activeElement),
        ]),
        [true, theSentence, ["삭제", "취소"], true],
      );
    };
    await asked();
    await popup.click("#question-cancel");
    await asked();
    await popup.keyboard.press("Escape");
    await popup.waitForSelector("#question:not([open])");
    assert.equal(browser.bytes(), before);

    await asked();
    await popup.click("#question-confirm");
    await listIsShown(popup);
    assert.deepEqual(await browser.entries(), []);
  },

  "A deletion that is confirmed in the question after the entry left the file or moved":
    async (browser) => {
      for (const awayFrom of [
        () => [],
        (held: Entry) => [
          { ...held, movedTo: "new" },
          { ...held, id: "new" },
        ],
      ]) {
        await holdAPasskey(browser);
        const [entry] = await browser.entries();
        assert.ok(entry);
        const popup = await popupOf(browser);
        await edit(popup, entry.id);
        await popup.locator("#edit-notes").fill("새 메모");
        await browser.hold(awayFrom(entry));
        const before = browser.bytes();
        await comeToAndPress(popup, "#btn-delete-with-its-passkey");
        await popup.click("#question-confirm");
        await popup.waitForFunction(
          () => document.querySelector("#edit-msg")?.textContent !== "",
        );
        assert.deepEqual(
          await popup.evaluate(() => [
            document.querySelector<HTMLElement>("#screen-edit")?.hidden,
            document.querySelector("#edit-msg")?.textContent,
            document.querySelector<HTMLTextAreaElement>("#edit-notes")?.value,
            document.querySelector(".toast.show"),
          ]),
          [
            false,
            "그 사이 금고가 바뀌어서 삭제하지 못했어요. 목록에서 다시 확인해 주세요",
            "새 메모",
            null,
          ],
        );
        assert.equal(browser.bytes(), before);
        await popup.close();
      }
    },

  "An entry without a passkey": async (browser) => {
    const entry = entryWith(undefined);
    await browser.hold([entry]);
    const popup = await popupOf(browser);
    await edit(popup, entry.id);
    await comeToAndPress(popup, "#btn-delete");
    assert.equal(
      await popup.$eval("#btn-delete", (button) => button.textContent?.trim()),
      "한 번 더 누르면 삭제",
    );
    assert.equal(
      await popup.evaluate(() => document.querySelector("dialog[open]")),
      null,
    );
  },

  "A fill": async (browser) => {
    const entry = entryWith(await passkeyOf(), {
      url: browser.site,
      password: "",
    });
    await browser.hold([entry]);
    const parts = { answer: () => ({ body: pageWith(formOfALogin) }) };
    const byThePopup = await visitTo(browser, `${browser.site}/`, parts);
    const popup = await browser.popupOver(byThePopup.page);
    await popup.waitForSelector(".entry.match");
    await popup.click('.entry.match [data-action="fill"]');
    await waitUntil(
      "the user name is filled by the popup",
      async () => (await valuesIn(byThePopup.page))[0] === "alice@example.com",
    );
    assert.equal((await valuesIn(byThePopup.page))[1], "typed");

    const { page } = await visitTo(browser, `${browser.site}/`, parts);
    const icon = await page.waitForSelector("vault-inline-icon");
    const box = await icon?.boundingBox();
    assert.ok(box);
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await waitUntil(
      "the user name is filled by the icon",
      async () => (await valuesIn(page))[0] === "alice@example.com",
    );
    assert.equal((await valuesIn(page))[1], "typed");
  },

  "The screen of the entry": async (browser) => {
    const passkey = await passkeyOf();
    const entry = entryWith(passkey, { password: "" });
    await browser.hold([entry]);
    const popup = await popupOf(browser);
    await edit(popup, entry.id);
    assert.equal((await shownText(popup)).includes("저장된 비밀번호"), false);
    await popup.$eval("#edit-name", (field) => {
      if (field instanceof HTMLInputElement) field.value = "";
    });
    await popup.type("#edit-name", "새 이름");
    await popup.click("#btn-save");
    await listIsShown(popup);
    await edit(popup, entry.id);
    await popup.type("#edit-password", "pw-typed-later");
    await popup.click("#btn-save");
    await listIsShown(popup);

    const [saved] = await browser.entries();
    assert.deepEqual(
      [saved?.title, saved?.password, saved?.passkey],
      ["새 이름", "pw-typed-later", passkey],
    );
    await edit(popup, entry.id);
    assert.equal((await shownText(popup)).includes("저장된 비밀번호"), true);
  },

  "The way from the locked vault to the service": async (browser) => {
    const passkey = await holdAPasskey(browser);
    await browser.lock();
    const visit = await visitTo(browser);
    const call = await visit.get();
    const question = await visit.question();
    const popup = await browser.popupThatOpens(() =>
      question.press("금고 열기"),
    );
    await popup.waitForSelector("#screen-locked:not([hidden])");
    assert.equal((await question.text()).includes("alice@example.com"), false);
    await popup.type("#unlock-password", passwordOfTheVault);
    await popup.click("#btn-unlock");
    await question.waitForTheText("alice@example.com");
    await question.pressWhenSeen("alice@example.com");
    await call.signedInBy(registeredWith(passkey));
  },

  "The vault program writes the file": async (browser) => {
    const passkey = { ...(await passkeyOf()), ofNoProgram: ["kept"] };
    await browser.hold([entryWith(passkey, { title: "mail" })]);
    const visit = await visitTo(browser);
    const call = await visit.get();
    await (await visit.question()).pressWhenSeen("alice@example.com");
    await call.signedInBy(registeredWith(passkey));
    assert.deepEqual(await passkeysIn(browser), [passkey]);
  },

  "A backup": async (browser) => {
    const passkey = await holdAPasskey(browser);
    const options = await recordingPageAt(browser, "options/options.html");
    const backup = await backupSavedOn(options, browser.folder);
    await browser.hold([]);
    const file = await options.waitForSelector("#restore-file");
    assert.ok(file);
    await options.$eval("#restore-file", (field) => field.scrollIntoView());
    const input = await options.$("input#restore-file");
    await input?.uploadFile(backup);
    await waitUntil("the backup is read", async () =>
      Boolean(await options.$eval("#restore-meta", (meta) => meta.textContent)),
    );
    await options.type("#restore-secret", passwordOfTheVault);
    await options.click("#restore-overwrite");
    await options.click("#btn-restore");
    await waitUntil(
      "the backup is restored",
      async () => (await browser.entries()).length === 1,
    );
    const writings = writingsOf(passkey.privateKey);
    const told = [
      ...(await textsKeptIn(options, "toldOfTheTests")),
      await documentOf(options),
    ].join("\n");
    assert.deepEqual(
      writings.filter((written) => told.includes(written)),
      [],
    );
    assert.deepEqual(await textsKeptIn(options, "usesOfTheTests"), []);

    await browser.unlock();
    const visit = await visitTo(browser);
    const call = await visit.get();
    await (await visit.question()).pressWhenSeen("alice@example.com");
    await call.signedInBy(registeredWith(passkey));
  },

  "Who signs, and the messages and the screens of the other parts": async (
    browser,
  ) => {
    const script = await browser.script();
    await script.evaluate(recordTheUses);
    const visit = await visitTo(browser, `${browser.site}/`, {
      recorder: recordTheUses,
    });
    const usesOfTheQuestion = new Array<string>();
    const read = async () => {
      const question = await visit.question();
      usesOfTheQuestion.push(
        ...(await textsKeptIn(question.frame, "usesOfTheTests")),
      );
      return question;
    };
    const made = await visit.create();
    await (await read()).pressWhenSeen("금고에 보관");
    const registered = await made.registered();
    const signing = await visit.get();
    await (await read()).pressWhenSeen("alice@example.com");
    await signing.signedInBy(registered);

    const [passkey] = await passkeysIn(browser);
    const [entry] = await browser.entries();
    assert.ok(passkey && entry);
    const popup = await recordingPageAt(browser, "popup/popup.html");
    await edit(popup, entry.id);
    const screens = [await documentOf(popup)];
    await popup.type("#edit-notes", "a note");
    await popup.click("#btn-save");
    await listIsShown(popup);
    screens.push(await documentOf(popup));

    const told = [...(await textsKeptIn(popup, "toldOfTheTests")), ...screens];
    assert.deepEqual(
      writingsOf(passkey.privateKey).filter((written) =>
        told.join("\n").includes(written),
      ),
      [],
    );
    assert.deepEqual(await passkeysIn(browser), [passkey]);
    assert.deepEqual(await textsKeptIn(popup, "usesOfTheTests"), []);
    assert.deepEqual(await textsKeptIn(visit.page, "usesOfTheTests"), []);
    assert.deepEqual(usesOfTheQuestion, []);
    assert.deepEqual(await textsKeptIn(script, "usesOfTheTests"), [
      "generateKey",
      "sign",
    ]);
  },

  "The storages with and without a passkey": async (browser) => {
    const keep = async (rpId: string) => {
      const address =
        rpId === "localhost"
          ? (`${browser.site}/` as const)
          : (`https://${rpId}/` as const);
      const visit = await visitTo(browser, address);
      const call = await visit.create();
      await (await visit.question()).pressWhenSeen("금고에 보관");
      await call.registered();
      await visit.page.close();
    };
    const signIn = async () => {
      const visit = await visitTo(browser);
      const call = await visit.get();
      await (await visit.question()).pressWhenSeen("alice@example.com");
      assert.ok((await call.settled()).value);
      await visit.page.close();
    };
    await browser.beginOnANewProfile();
    const held = new Array<PasskeyOfAService>();
    const withPasskeys = await shapesWhile(browser, [
      () => keep("localhost"),
      () => keep("login.example.com"),
      signIn,
      async () => {
        held.push(...(await passkeysIn(browser)));
        await deleteTheFirst(browser, true);
      },
    ]);
    assert.equal(held.length, 2);
    const written = withPasskeys.texts.join("\n");
    assert.deepEqual(
      held.flatMap(tracesOf).filter((trace) => written.includes(trace)),
      [],
    );

    await browser.beginOnANewProfile();
    const fill = async () => {
      await browser.hold(
        (await browser.entries()).map((entry) => ({
          ...entry,
          url: browser.site,
        })),
      );
      const { page } = await visitTo(browser, `${browser.site}/`, {
        answer: () => ({ body: pageWith(formOfALogin) }),
      });
      const popup = await browser.popupOver(page);
      await popup.waitForSelector(".entry.match");
      await popup.click('.entry.match [data-action="fill"]');
      await waitUntil(
        "the entry is filled",
        async () => (await valuesIn(page))[0] === "carol",
      );
      await page.close();
    };
    const without = await shapesWhile(browser, [
      () => saveAnEntry(browser, "가"),
      () => saveAnEntry(browser, "나"),
      fill,
      () => deleteTheFirst(browser, false),
    ]);
    assert.deepEqual(withPasskeys.shapes, without.shapes);
  },
} satisfies Record<string, Scenario>;
