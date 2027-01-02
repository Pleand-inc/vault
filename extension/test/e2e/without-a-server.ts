import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

import { nameOfTheConnectionOf } from "chrome-vault/src/connection";
import { bytesToB64 } from "chrome-vault/src/crypto";
import type { Bytes } from "chrome-vault/src/crypto";
import { MATCH_ALARM } from "chrome-vault/src/matches";
import { z } from "chrome-vault/src/schemas";
import {
  nameOfTheCompaniesOf,
  namesOfEachAgreementOf,
} from "chrome-vault/src/store";
import {
  createVault,
  readEntries,
  unlockWithPassword,
  validateVault,
  withoutTheMasterPassword,
  writeEntries,
} from "chrome-vault/src/vault";
import type { Entry, Vault } from "chrome-vault/src/vault";
import { addressOfTheTests } from "chrome-vault/test/account-pages";
import { entryWith } from "chrome-vault/test/asks-of-a-service";
import { CredentialOfTheTests } from "chrome-vault/test/authenticators";
import { setMember } from "chrome-vault/test/company-devices";
import { takeTheServerOutOfTheConnection } from "chrome-vault/test/connections-of-an-earlier-version";
import { serverOfABuild } from "chrome-vault/test/copied-extension";
import { sleep, waitUntil } from "chrome-vault/test/e2e/changing-browser";
import {
  SigningBrowser,
  textsKeptIn,
} from "chrome-vault/test/e2e/signing-browser";
import { passkeysIn, visitTo } from "chrome-vault/test/e2e/visit";
import { entryIn } from "chrome-vault/test/entries-in-a-company";
import { serverOfTheTests } from "chrome-vault/test/fake-server";
import { entryOf, twoDevices } from "chrome-vault/test/match-devices";
import { milliseconds } from "code-checks/values/time";
import type { Page } from "puppeteer-core";

const password = "pw of a vault without a server";
const sentenceOfAMadeVault =
  "금고를 만들었어요. 금고를 연 채 사이트에 로그인하면 저장할지 물어요. 그 사이트에서 도구 모음의 Chrome Vault 아이콘을 눌러 직접 추가할 수도 있어요";
const nextPassword = "next pw of a vault without a server";
const passwordOfAnEntry = "S3cret!pw#42";
const domainOfAnotherBuild = "vault.company.example";
const offersOfAPasskey = {
  open: "패스키로 열기",
  makeAVault: "패스키로 금고 만들기",
  add: "패스키 추가",
  removeThePassword: "마스터 비밀번호 없애기",
};
type OfferOfAPasskey = keyof typeof offersOfAPasskey;
const opensByAFinger = "지문이나 얼굴, 기기 암호로 금고를 열 수 있어요";
const iconInThePage = '<link rel="icon" href="data:,">';
const loginForm =
  `<!doctype html><html lang="ko"><meta charset="utf-8"><title>서비스</title>${iconInThePage}<form><input type="email" name="email"><input type="password" name="password"></form>` as const;

const browser = new SigningBrowser();

const { vault: plainVault, dek, recoveryKey } = await createVault(password);

const slotOfAnotherBuild = () =>
  new CredentialOfTheTests().slotIn(plainVault, dek, domainOfAnotherBuild);

const vaultWithAPasskey = {
  ...plainVault,
  passkeys: [await slotOfAnotherBuild()],
} satisfies Vault;

const vaultWithoutAPassword = withoutTheMasterPassword(vaultWithAPasskey);

const vaultOfTheFile = () => validateVault(JSON.parse(browser.bytes()));

interface StateOfTheVault {
  vault: Vault | null;
  key?: Bytes | null;
  storage?: Record<string, unknown>;
}

async function beginWith({ vault, key = null, storage = {} }: StateOfTheVault) {
  await browser.begin();
  browser.takeTheVaultAway();
  if (vault) fs.writeFileSync(browser.file, JSON.stringify(vault));
  const script = await browser.script();
  await script.evaluate(
    async (items: Record<string, unknown>, keyOfTheFile: string | null) => {
      await chrome.storage.local.clear();
      await chrome.storage.session.clear();
      await chrome.storage.local.set(items);
      if (keyOfTheFile !== null)
        await chrome.storage.session.set({ dek: keyOfTheFile });
    },
    storage,
    key && bytesToB64(key),
  );
  browser.requestsOverTheNetwork.length = 0;
}

function recordTheAsksForAPasskey() {
  const asked = new Array<string>();
  Object.assign(globalThis, { asksForAPasskey: asked });
  const { credentials } = navigator;
  const create = credentials.create.bind(credentials);
  const get = credentials.get.bind(credentials);
  Object.assign(credentials, {
    create: (...given: Parameters<typeof create>) => {
      asked.push("create");
      return create(...given);
    },
    get: (...given: Parameters<typeof get>) => {
      asked.push("get");
      return get(...given);
    },
  });
}

const textOf = (page: Page) =>
  page.evaluate(() => document.body.innerText.replaceAll(/\s+/gu, " "));

const headingsOf = (page: Page) =>
  page.$$eval("h2", (headings) =>
    headings
      .filter((heading) => heading.checkVisibility())
      .map((heading) => heading.textContent),
  );

const shows = (page: Page, selector: string) =>
  page.$$eval(selector, (parts) =>
    parts.some((part) => part.checkVisibility()),
  );

const rowsOf = (page: Page) =>
  page.$$eval("#passkeys-list li", (rows) =>
    rows.map((row) => [
      ...[...(row.querySelector(".device-main")?.childNodes ?? [])].map(
        (part) => part.textContent,
      ),
      row.querySelector("button")?.textContent,
    ]),
  );

const untilShown = (page: Page, selector: string) =>
  waitUntil(`${selector} is shown`, () => shows(page, selector));

const untilTheTextIs = (page: Page, selector: string, text: string) =>
  waitUntil(
    `${selector} says ${text}`,
    async () =>
      (await page.$eval(selector, (part) => part.textContent)) === text,
  );

const untilItOffers = (page: Page, offers: OfferOfAPasskey[]) =>
  waitUntil(`the page offers ${offers.join() || "nothing"}`, async () => {
    const text = await textOf(page);
    return Object.entries(offersOfAPasskey).every(
      ([name, offer]) =>
        text.includes(offer) === offers.some((expected) => expected === name),
    );
  });

type StateOfTheOptions = "none" | "locked" | "unlocked";
type ScreenOfThePopup = "locked" | "list";

async function optionsAt(
  state: StateOfTheOptions,
  offers: OfferOfAPasskey[] = [],
) {
  const page = await browser.pageOfTheExtension(
    "options/options.html",
    recordTheAsksForAPasskey,
  );
  await untilShown(page, `#status[data-state="${state}"]`);
  await untilItOffers(page, offers);
  await untilShown(page, "#way-to-the-account a");
  assert.deepEqual(
    await page.$$eval("a", (links) =>
      links
        .filter(
          (link) => link.checkVisibility() && link.textContent === "회사 계정",
        )
        .map((link) => link.href),
    ),
    [browser.address("account/account.html")],
  );
  return page;
}

async function popupAt(
  screen: ScreenOfThePopup,
  offers: OfferOfAPasskey[] = [],
) {
  const page = await browser.pageOfTheExtension(
    "popup/popup.html",
    recordTheAsksForAPasskey,
  );
  await untilShown(page, `#screen-${screen}`);
  await untilItOffers(page, offers);
  return page;
}

const optionsWithoutAVault = () => optionsAt("none", ["makeAVault"]);

const untilTheOptionsAre = (page: Page, state: StateOfTheOptions) =>
  page.waitForSelector(`#status[data-state="${state}"]`);

async function confirmTheRecoveryKey(options: Page) {
  await untilShown(options, "#card-pending");
  await options.click("#pending-ack");
  await options.click("#btn-pending-confirm");
  await options.waitForSelector("#card-pending", { hidden: true });
}

async function makeAPasswordWithTheRecoveryKey(options: Page) {
  await options.type("#recover-key", recoveryKey);
  await options.type("#recover-pw", nextPassword);
  await options.type("#recover-pw2", nextPassword);
  await options.click("#btn-recover");
  await confirmTheRecoveryKey(options);
  await untilTheOptionsAre(options, "unlocked");
  assert.deepEqual(
    await unlockWithPassword(vaultOfTheFile(), nextPassword),
    dek,
  );
}

interface RestoreOfTheTests {
  backup: Vault;
  label: string;
  secret: string;
}

async function restoreIn(
  options: Page,
  { backup, label, secret }: RestoreOfTheTests,
) {
  const file = path.join(browser.folder, "backup.json");
  fs.writeFileSync(file, JSON.stringify(backup));
  const field = await options.$("input#restore-file");
  assert.ok(field);
  await field.uploadFile(file);
  await untilShown(options, label);
  await options.type("#restore-secret", secret);
  await options.click("#btn-restore");
  await untilTheOptionsAre(options, "locked");
}

async function ringTheMatch() {
  const script = await browser.script();
  await script.evaluate(async (name: string) => {
    const rung = new Promise<void>((resolve) => {
      chrome.alarms.onAlarm.addListener((alarm) => {
        if (alarm.name === name) resolve();
      });
    });
    await chrome.alarms.create(name, { when: Date.now() });
    await rung;
  }, MATCH_ALARM);
  await sleep(milliseconds.of(1000));
}

async function addAnEntry(popup: Page, title: string) {
  await popup.click("#btn-add");
  await untilShown(popup, "#screen-edit");
  assert.equal(await shows(popup, "#edit-place-field"), false);
  await popup.type("#edit-name", title);
  await popup.type("#edit-username", "name@example.com");
  await popup.type("#edit-password", passwordOfAnEntry);
  await popup.click("#btn-save");
  await untilShown(popup, "#screen-list");
}

async function deviceOfAnEarlierVersion() {
  const fake = serverOfTheTests();
  const { one: device, two: other } = await twoDevices(fake);
  const company = fake.companies.add("보기 회사", randomUUID());
  setMember(fake, company, { address: addressOfTheTests, mayManage: true });
  await device.match();
  await device.match();
  await other.add(
    entryOf("of the person", "a"),
    entryIn(company, "of the company", "b"),
  );
  await other.match();
  await device.match();
  await takeTheServerOutOfTheConnection(device.holder());
  const vault = device.file();
  const names = [
    nameOfTheConnectionOf(vault.id),
    nameOfTheCompaniesOf(vault.id),
    ...namesOfEachAgreementOf(vault.id),
  ];
  const storage = z
    .record(z.string(), z.unknown())
    .parse(
      JSON.parse(JSON.stringify(Object.fromEntries(device.pages.storage.data))),
    );
  for (const name of names) assert.ok(name in storage, name);
  return { vault, key: device.dek, storage };
}

const storageOfTheBrowser = async (names: string[]) => {
  const script = await browser.script();
  return script.evaluate(
    (asked: string[]) =>
      chrome.storage.local.get<Record<string, unknown>>(asked),
    names,
  );
};

async function noRequestWasSentIn(run: () => Promise<void>) {
  const requestsOfTheScript = await browser.recordTheRequests();
  await run();
  const asked = await requestsOfTheScript();
  assert.deepEqual(
    asked.filter((address) => !address.startsWith(browser.address(""))),
    [],
  );
}

async function requestsOfAPageWithALoginForm() {
  browser.requestsOverTheNetwork.length = 0;
  const page = await browser.pageAt(`${browser.site}/login`, {
    answer: () => ({ body: loginForm }),
  });
  return { page, requests: () => browser.requestsOverTheNetwork.slice() };
}

const scenarios = {
  "A vault on one device, in a build with an address and in one without":
    async () => {
      for (const variables of [serverOfABuild, {}]) {
        browser.putTheBuild(variables);
        await browser.restart();
        await beginWith({ vault: null });
        await noRequestWasSentIn(async () => {
          const options = await optionsWithoutAVault();
          await options.type("#setup-pw", password);
          await options.type("#setup-pw2", password);
          await options.click("#btn-setup");
          await confirmTheRecoveryKey(options);
          await untilTheOptionsAre(options, "unlocked");
          const popup = await popupAt("list");
          await popup.click("#btn-lock");
          await untilShown(popup, "#screen-locked");
          await popup.type("#unlock-password", password);
          await popup.click("#btn-unlock");
          await untilShown(popup, "#screen-list");
          await addAnEntry(popup, "한 기기의 항목");
          const key = await unlockWithPassword(vaultOfTheFile(), password);
          const [entry] = await readEntries(vaultOfTheFile(), key);
          assert.ok(entry);
          await ringTheMatch();
        });
        assert.deepEqual(browser.requestsOverTheNetwork, []);
      }
    },

  "A fill of a form": async () => {
    await browser.begin();
    await browser.hold([
      entryWith(undefined, { url: browser.site, password: passwordOfAnEntry }),
    ]);
    await noRequestWasSentIn(async () => {
      const { page, requests } = await requestsOfAPageWithALoginForm();
      const popup = await browser.popupOver(page);
      browser.recordTheRequestsOf(popup);
      const fill = '.entry.match [data-action="fill"]';
      await popup.waitForSelector(fill);
      await popup.click(fill);
      await waitUntil(
        "the password stands in the form",
        async () =>
          (await page.$eval("input[type=password]", (field) => field.value)) ===
          passwordOfAnEntry,
      );
      assert.deepEqual(requests(), [`${browser.site}/login`]);
    });
  },

  "A page with a login form": async () => {
    const vaultWithoutAConnection = {
      vault: plainVault,
      key: dek,
      storage: {},
    };
    const vaults = [vaultWithoutAConnection, await deviceOfAnEarlierVersion()];
    const login = entryWith(undefined, {
      url: browser.site,
      password: passwordOfAnEntry,
    });
    await browser.beginOnANewProfile({ isWithoutTheExtension: true });
    const alone = await requestsOfAPageWithALoginForm();
    await sleep(milliseconds.of(1000));
    const requestsOfThePage = alone.requests();
    await browser.beginOnANewProfile();
    for (const { vault, key, storage } of vaults) {
      const entries = [...(await readEntries(vault, key)), login];
      await beginWith({
        vault: await writeEntries(vault, key, entries),
        key,
        storage,
      });
      await noRequestWasSentIn(async () => {
        const { page, requests } = await requestsOfAPageWithALoginForm();
        await page.waitForSelector("vault-inline-icon");
        await sleep(milliseconds.of(1000));
        assert.deepEqual(requests(), requestsOfThePage);
      });
    }
  },

  "A connection of an earlier build, and entries while there is no server":
    async () => {
      const { vault, key, storage } = await deviceOfAnEarlierVersion();
      const before = await readEntries(vault, key);
      await beginWith({ vault, storage });
      await browser.restart();
      await noRequestWasSentIn(async () => {
        const script = await browser.script();
        await script.evaluate(
          (kept: string) => chrome.storage.session.set({ dek: kept }),
          bytesToB64(key),
        );
        await optionsAt("unlocked");
        await ringTheMatch();
        await addAnEntry(await popupAt("list"), "서버가 없을 때의 항목");
        await ringTheMatch();
      });
      assert.deepEqual(browser.requestsOverTheNetwork, []);
      const after = await readEntries(vaultOfTheFile(), key);
      const added = after.filter(
        (entry) => !before.some(({ id }) => id === entry.id),
      );
      assert.deepEqual(
        after.filter((entry) => !added.includes(entry)),
        before,
      );
      assert.deepEqual(
        added.map(({ title, company }) => [title, company]),
        [["서버가 없을 때의 항목", undefined]],
      );
      assert.deepEqual(
        await storageOfTheBrowser(Object.keys(storage)),
        storage,
      );
    },

  "There is no vault": async () => {
    await beginWith({ vault: null });
    const options = await optionsWithoutAVault();
    assert.ok((await headingsOf(options)).includes("새 금고 만들기"));
    await options.type("#setup-pw", password);
    await options.type("#setup-pw2", password);
    await options.click("#btn-setup");
    await confirmTheRecoveryKey(options);
    await untilTheOptionsAre(options, "unlocked");
    assert.deepEqual(await textsKeptIn(options, "asksForAPasskey"), []);
    assert.equal("passkeys" in vaultOfTheFile(), false);
    assert.deepEqual(
      await readEntries(
        vaultOfTheFile(),
        await unlockWithPassword(vaultOfTheFile(), password),
      ),
      [] satisfies Entry[],
    );
    await untilTheTextIs(options, "#page-msg", sentenceOfAMadeVault);
    assert.equal(await shows(options, "#card-pending"), false);
    await sleep(milliseconds.of(2000));
    assert.equal(
      await options.$eval("#page-msg", (message) => message.textContent),
      sentenceOfAMadeVault,
    );
  },

  "A file that was made while the recovery key of a master password was shown":
    async () => {
      await beginWith({ vault: null });
      const options = await optionsWithoutAVault();
      await options.type("#setup-pw", password);
      await options.type("#setup-pw2", password);
      await options.click("#btn-setup");
      await untilShown(options, "#card-pending");
      fs.writeFileSync(browser.file, JSON.stringify(plainVault));
      await options.click("#pending-ack");
      await options.click("#btn-pending-confirm");
      await untilTheTextIs(
        options,
        "#pending-msg",
        "그 사이 다른 곳에서 금고 파일을 만들었어요. 화면을 새로고침해 주세요",
      );
      assert.deepEqual(vaultOfTheFile(), plainVault);
      assert.doesNotMatch(
        await options.$eval("body", (body) => body.textContent),
        /금고를 만들었어요/,
      );
    },

  "The popup of a vault without a passkey": async () => {
    await beginWith({ vault: plainVault });
    const popup = await popupAt("locked");
    const options = await optionsAt("locked");
    for (const [page, field, open] of [
      [popup, "#unlock-password", "#btn-unlock"],
      [options, "#unlock-pw", "#btn-unlock"],
    ] as const) {
      await sleep(milliseconds.of(300));
      assert.equal(await shows(page, field), true);
      assert.equal(
        await page.$eval(open, (button) => button.textContent?.trim()),
        "잠금 해제",
      );
      assert.deepEqual(await textsKeptIn(page, "asksForAPasskey"), []);
    }
    await options.type("#unlock-pw", password);
    await options.click("#btn-unlock");
    await untilTheOptionsAre(options, "unlocked");
    await browser.lock();
    await popup.bringToFront();
    await popup.reload();
    await untilShown(popup, "#screen-locked");
    await popup.type("#unlock-password", password);
    await popup.click("#btn-unlock");
    await untilShown(popup, "#screen-list");
  },

  "A locked vault without a master password": async () => {
    await beginWith({ vault: vaultWithoutAPassword });
    const popup = await popupAt("locked", ["open"]);
    const options = await optionsAt("locked", ["open"]);
    for (const [page, field] of [
      [popup, "#unlock-password"],
      [options, "#unlock-pw"],
    ] as const)
      for (const part of [field, "#btn-unlock"])
        assert.equal(await shows(page, part), false, part);
    await untilTheTextIs(
      popup,
      "#btn-recover",
      "복구 키로 마스터 비밀번호 만들기",
    );
    await makeAPasswordWithTheRecoveryKey(options);
  },

  "An open vault without a passkey": async () => {
    await beginWith({ vault: plainVault, key: dek });
    const headings = await headingsOf(await optionsAt("unlocked"));
    assert.equal(headings.includes("패스키"), false);
    for (const card of ["마스터 비밀번호 변경", "복구 키 재발급"])
      assert.ok(headings.includes(card), card);
  },

  "Passkeys of another build": async () => {
    const passkeys = await Promise.all([
      slotOfAnotherBuild(),
      slotOfAnotherBuild(),
    ]);
    await beginWith({ vault: { ...plainVault, passkeys }, key: dek });
    const options = await optionsAt("unlocked", ["removeThePassword"]);
    assert.ok((await headingsOf(options)).includes("패스키"));
    assert.deepEqual(
      await rowsOf(options),
      passkeys.map(() => ["방금 추가", "지우기"]),
    );
    assert.ok((await textOf(options)).includes(opensByAFinger));
  },

  "An open vault with a passkey": async () => {
    const earlier = await deviceOfAnEarlierVersion();
    const slot = await new CredentialOfTheTests().slotIn(
      earlier.vault,
      earlier.key,
      domainOfAnotherBuild,
    );
    for (const state of [
      { vault: vaultWithAPasskey, key: dek },
      { ...earlier, vault: { ...earlier.vault, passkeys: [slot] } },
    ]) {
      await beginWith(state);
      const options = await optionsAt("unlocked", ["removeThePassword"]);
      assert.equal((await rowsOf(options)).length, 1);
    }
  },

  "The last passkey is taken out": async () => {
    await beginWith({ vault: vaultWithAPasskey, key: dek });
    const options = await optionsAt("unlocked", ["removeThePassword"]);
    await options.click("#passkeys-list li button");
    await untilShown(options, "#question-confirm");
    await options.click("#question-confirm");
    await untilTheTextIs(options, "#page-msg", "패스키를 지웠어요");
    assert.equal("passkeys" in vaultOfTheFile(), false);
    assert.equal((await headingsOf(options)).includes("패스키"), false);
    await waitUntil("the button that locks has the focus", () =>
      options.evaluate(() => document.activeElement?.id === "btn-lock-now"),
    );
  },

  "A device without a connection": async () => {
    await beginWith({ vault: null });
    const options = await optionsWithoutAVault();
    await restoreIn(options, {
      backup: vaultWithoutAPassword,
      label: "#restore-secret-of-recovery",
      secret: recoveryKey,
    });
    await untilTheTextIs(
      options,
      "#page-msg",
      "백업을 복원했어요. 패스키나 복구 키로 금고를 열어 주세요",
    );
    assert.deepEqual(vaultOfTheFile(), vaultWithoutAPassword);
    await untilItOffers(options, ["open"]);
    await makeAPasswordWithTheRecoveryKey(options);
  },

  "The agreements after a restore": async () => {
    const { vault, storage } = await deviceOfAnEarlierVersion();
    const renamed = Object.fromEntries(
      Object.entries(storage).map(([name, kept]) => [
        name.replace(vault.id, plainVault.id),
        kept,
      ]),
    );
    await beginWith({ vault: null, storage: renamed });
    await restoreIn(await optionsWithoutAVault(), {
      backup: plainVault,
      label: "#restore-secret-of-either",
      secret: password,
    });
    const agreements = namesOfEachAgreementOf(plainVault.id);
    assert.deepEqual(
      await storageOfTheBrowser(Object.keys(renamed)),
      Object.fromEntries(
        Object.entries(renamed).filter(
          ([name]) => !agreements.some((agreement) => agreement === name),
        ),
      ),
    );
  },

  "A passkey of a service": async () => {
    await browser.begin();
    const visit = await visitTo(browser);
    const creation = await visit.create();
    await (await visit.question()).pressWhenSeen("금고에 보관");
    const registered = await creation.registered();
    assert.equal((await passkeysIn(browser)).length, 1);
    const signIn = await visit.get();
    await (await visit.question()).pressWhenSeen("alice@example.com");
    await signIn.signedInBy(registered);
  },
} satisfies Record<string, () => Promise<void>>;

const failed = new Array<string>();
await browser.prepare({});
try {
  await browser.start();
  for (const [name, scenario] of Object.entries(scenarios))
    try {
      await scenario();
      assert.deepEqual(browser.errors, []);
      console.log(`  통과: ${name}`);
    } catch (error) {
      failed.push(name);
      console.error(`  실패: ${name}\n`, error);
    }
} finally {
  await browser.remove();
}
const count = Object.keys(scenarios).length;
console.log(`\n${count}개 중 ${count - failed.length}개 통과`);
if (failed.length > 0) process.exitCode = 1;
