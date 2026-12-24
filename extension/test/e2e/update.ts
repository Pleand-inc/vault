import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";
import type { Milliseconds } from "code-checks/values/time";
import puppeteer from "puppeteer-core";
import type { EvaluateFunc, Page } from "puppeteer-core";

const REPO = path.resolve(fileURLToPath(import.meta.url), "../../../..");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "vault-update-"));
const BIN_DIR = path.join(tmp, "bin");
const EXT_DIR = path.join(tmp, "Application Support", "vault", "extension");
const PROFILE = path.join(tmp, "profile");
const VAULT_FILE = path.join(tmp, "vault.json");
const env = {
  ...process.env,
  VAULT_SUDO: "",
  VAULT_BIN_DIR: BIN_DIR,
  VAULT_EXT_DIR: EXT_DIR,
  VAULT_CODE_DIR: path.join(tmp, "Application Support", "vault", "code"),
  VAULT_HOST_DIR: path.join(PROFILE, "NativeMessagingHosts"),
  VAULT_FILE,
};
const UPDATE_CHECK_INTERVAL_MS = 10_000;

let step = 0;
const log = (msg: string) =>
  console.log(`  ${String(++step).padStart(2)}. ${msg}`);
const sleep = (length: Milliseconds) =>
  new Promise<void>((r) => setTimeout(r, plain(length)));
const install = (versionName: string) =>
  execFileSync(path.join(REPO, "scripts", "install.sh"), {
    env: { ...env, VAULT_VERSION_NAME: versionName },
    encoding: "utf8",
  });

function installedManifestOf(manifest: unknown) {
  if (
    typeof manifest === "object" &&
    manifest !== null &&
    "version" in manifest &&
    typeof manifest.version === "string" &&
    "version_name" in manifest &&
    typeof manifest.version_name === "string" &&
    "key" in manifest &&
    typeof manifest.key === "string"
  )
    return {
      version: manifest.version,
      version_name: manifest.version_name,
      key: manifest.key,
    };
  throw new TypeError(
    "설치된 manifest.json 에 version, version_name, key 가 없다",
  );
}
const installedManifest = () =>
  installedManifestOf(
    JSON.parse(fs.readFileSync(path.join(EXT_DIR, "manifest.json"), "utf8")),
  );
const keyOf = (manifest: unknown) =>
  typeof manifest === "object" && manifest !== null && "key" in manifest
    ? manifest.key
    : undefined;
const pathOf = (manifest: unknown) =>
  typeof manifest === "object" && manifest !== null && "path" in manifest
    ? manifest.path
    : undefined;
const until = (
  page: Page,
  fn: EvaluateFunc<[]>,
  { timeout }: { timeout?: Milliseconds } = {},
) =>
  page.waitForFunction(fn, {
    polling: 100,
    ...(timeout !== undefined && { timeout: plain(timeout) }),
  });
const markIconOld = (page: Page) =>
  page.evaluate(() => {
    const icon = document.querySelector<HTMLElement>("vault-inline-icon");
    if (icon === null) throw new Error("vault-inline-icon 이 없다");
    icon.dataset.generation = "old";
  });

function findChrome() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const root = path.join(os.homedir(), ".cache/puppeteer/chrome");
  for (const build of fs.existsSync(root)
    ? fs.readdirSync(root).toSorted().toReversed()
    : []) {
    const p = path.join(
      root,
      build,
      "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing",
    );
    if (fs.existsSync(p)) return p;
  }
  throw new Error(
    "Chrome for Testing 을 찾지 못했습니다. CHROME_PATH 를 지정하세요.",
  );
}

function portOf(address: ReturnType<http.Server["address"]>) {
  if (typeof address === "object" && address !== null) return address.port;
  throw new Error(`서버 주소에 포트가 없다: ${address}`);
}

const PW_HTML = `<!doctype html><meta charset="utf-8"><div style="padding:40px"><div>alice@example.com</div>
<input type="password" name="Passwd" style="width:320px;height:40px"></div>`;
const server = http
  .createServer((_, res) =>
    res
      .writeHead(200, { "content-type": "text/html; charset=utf-8" })
      .end(PW_HTML),
  )
  .listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const SITE = `http://localhost:${portOf(server.address())}` as const;

const out = install("build-1");
assert.equal(installedManifest().version_name, "build-1");
assert.match(
  installedManifest().version,
  /^1\.1\.\d+$/,
  "version 은 1.1.<커밋 수>",
);
assert.equal(
  installedManifest().key,
  keyOf(
    JSON.parse(
      fs.readFileSync(path.join(REPO, "extension", "manifest.json"), "utf8"),
    ),
  ),
  "확장 ID(key)는 그대로",
);
for (const f of [
  "manifest.json",
  "content/inline.js",
  "src/background.js",
  "popup/popup.html",
])
  assert.ok(fs.existsSync(path.join(EXT_DIR, f)), f);
for (const f of [
  "test",
  "node_modules/rolldown",
  "node_modules/typescript",
  "package.json",
])
  assert.ok(
    !fs.existsSync(path.join(EXT_DIR, f)),
    `설치본에 ${f} 가 있으면 안 됨`,
  );
const hostManifestPath = pathOf(
  JSON.parse(
    fs.readFileSync(
      path.join(env.VAULT_HOST_DIR, "com.pleand.vault.json"),
      "utf8",
    ),
  ),
);
assert.equal(hostManifestPath, fs.realpathSync(path.join(BIN_DIR, "vault")));
assert.match(out, /처음 한 번만 Chrome 에서/);
log(
  "install.sh: 바이너리·확장(테스트·node_modules 제외)·Chrome 연결 설치, manifest 에 버전(1.1.<커밋 수>) 매김",
);

const browser = await puppeteer.launch({
  executablePath: findChrome(),
  headless: !process.env.HEADFUL,
  pipe: true,
  userDataDir: PROFILE,
  enableExtensions: true,
  args: [
    `--load-extension=${EXT_DIR}`,
    `--disable-extensions-except=${EXT_DIR}`,
    "--no-first-run",
  ],
  env,
});

try {
  const dev = await browser.newPage();
  await dev.goto("chrome://extensions");
  await dev.evaluate(async () => {
    const configuration = { inDeveloperMode: true };
    async function updateProfileConfiguration(developerPrivate: unknown) {
      if (
        typeof developerPrivate !== "object" ||
        developerPrivate === null ||
        !("updateProfileConfiguration" in developerPrivate) ||
        typeof developerPrivate.updateProfileConfiguration !== "function"
      )
        throw new TypeError(
          "chrome.developerPrivate.updateProfileConfiguration 이 없다",
        );
      await Reflect.apply(
        developerPrivate.updateProfileConfiguration,
        developerPrivate,
        [configuration],
      );
    }
    await updateProfileConfiguration(Reflect.get(chrome, "developerPrivate"));
  });
  const extState = async () => {
    await dev.goto("chrome://extensions");
    const handle = await dev.waitForFunction(
      () => {
        const list = document
          .querySelector("extensions-manager")
          ?.shadowRoot?.querySelector("extensions-item-list");
        const item = list?.shadowRoot?.querySelector("extensions-item");
        const data = item && "data" in item ? item.data : undefined;
        if (!data) return null;
        if (
          typeof data !== "object" ||
          !("state" in data) ||
          typeof data.state !== "string" ||
          !("id" in data) ||
          typeof data.id !== "string" ||
          !("version" in data) ||
          typeof data.version !== "string"
        )
          throw new TypeError(
            "extensions-item 의 data 에 state, id, version 이 없다",
          );
        return { state: data.state, id: data.id, version: data.version };
      },
      { polling: 100 },
    );
    const state = await handle.jsonValue();
    assert.ok(state);
    return state;
  };
  const { id } = await extState();
  const extUrl = (p: string) => `chrome-extension://${id}/${p}` as const;

  const options = await browser.newPage();
  await options.goto(extUrl("options/options.html"));
  await options.evaluate(async (site: string) => {
    const vaultPath = "/src/vault.js";
    const storePath = "/src/store.js";
    function assertVaultModule(
      loaded: unknown,
    ): asserts loaded is typeof import("chrome-vault/src/vault") {
      if (
        typeof loaded !== "object" ||
        loaded === null ||
        !("createVault" in loaded) ||
        typeof loaded.createVault !== "function"
      )
        throw new TypeError(`${vaultPath} 에 createVault 가 없다`);
    }
    function assertStoreModule(
      loaded: unknown,
    ): asserts loaded is typeof import("chrome-vault/src/store") {
      if (
        typeof loaded !== "object" ||
        loaded === null ||
        !("writeVaultFile" in loaded) ||
        typeof loaded.writeVaultFile !== "function" ||
        !("unlockSession" in loaded) ||
        typeof loaded.unlockSession !== "function"
      )
        throw new TypeError(
          `${storePath} 에 writeVaultFile, unlockSession 이 없다`,
        );
    }
    const { createVault } = await import(vaultPath).then((loaded: unknown) => {
      assertVaultModule(loaded);
      return loaded;
    });
    const { writeVaultFile, unlockSession } = await import(storePath).then(
      (loaded: unknown) => {
        assertStoreModule(loaded);
        return loaded;
      },
    );
    const { vault, dek } = await createVault("update test master", [
      {
        id: "e1",
        title: "site",
        url: site,
        username: "alice@example.com",
        password: "pw-1",
        notes: "",
      },
    ]);
    await writeVaultFile(vault, null);
    await unlockSession(dek);
  }, SITE);
  assert.equal(
    await options.evaluate(() => chrome.runtime.getManifest().version_name),
    "build-1",
  );

  const page = await browser.newPage();
  await page.goto(`${SITE}/pw`);
  await page.waitForSelector("vault-inline-icon");
  await markIconOld(page);
  log("설치 폴더에서 로드 (로드된 버전 build-1), 로그인 페이지에 아이콘");

  install("build-2");
  await sleep(milliseconds.of(1500));
  assert.ok(
    await page.$('vault-inline-icon[data-generation="old"]'),
    "쓰이기 전에는 다시 로드하지 않는다 (타이머 없음)",
  );
  log("다시 설치해도, 확장이 쓰이기 전에는 아무 일도 없음 (폴링 없음)");

  const popup = await browser.newPage();
  await popup.goto(extUrl("popup/popup.html")).catch(() => undefined);
  await page.bringToFront();
  await until(
    page,
    () =>
      !document.querySelector('vault-inline-icon[data-generation="old"]') &&
      document.querySelectorAll("vault-inline-icon").length === 1,
    { timeout: milliseconds.of(15000) },
  );
  assert.equal((await extState()).state, "ENABLED");
  const check = await browser.newPage();
  await check.goto(extUrl("options/options.html"));
  const after = await check.evaluate(async () => ({
    versionName: chrome.runtime.getManifest().version_name,
    unlocked: Boolean((await chrome.storage.session.get("dek")).dek),
  }));
  assert.deepEqual(after, { versionName: "build-2", unlocked: false });
  assert.equal(
    (await extState()).version,
    installedManifest().version_name,
    "확장 카드에 설치된 버전 이름(version_name)이 보인다",
  );
  log(
    "팝업을 여는 순간 새 버전(build-2)으로 스스로 다시 로드, 금고는 잠김, 확장은 켜진 채, 카드에 새 버전",
  );
  log(
    "이미 열려 있던 탭: 새로고침 없이 옛 아이콘이 치워지고 새 스크립트의 아이콘 하나만 남음",
  );

  assert.equal(
    await check.evaluate(() =>
      chrome.runtime.sendMessage({ type: "update-check" }),
    ),
    "none",
  );
  await sleep(milliseconds.of(1500));
  assert.equal((await extState()).state, "ENABLED");
  assert.ok(
    !check.isClosed() &&
      (await check.evaluate(() => typeof chrome.runtime.id)) === "string",
    "같은 빌드면 다시 로드하지 않는다",
  );
  log("다시 로드된 뒤 같은 버전으로는 또 다시 로드하지 않음 (반복 없음)");

  await page.waitForSelector("vault-inline-icon");
  await markIconOld(page);
  install("build-3");
  await sleep(milliseconds.of(UPDATE_CHECK_INTERVAL_MS + 500));
  const another = await browser.newPage();
  await another.goto(`${SITE}/pw?again`);
  await page.bringToFront();
  await until(
    page,
    () =>
      !document.querySelector('vault-inline-icon[data-generation="old"]') &&
      document.querySelectorAll("vault-inline-icon").length === 1,
    { timeout: milliseconds.of(15000) },
  );
  const last = await browser.newPage();
  await last.goto(extUrl("options/options.html"));
  assert.equal(
    await last.evaluate(() => chrome.runtime.getManifest().version_name),
    "build-3",
  );
  log(
    "새 버전(build-3) 설치 뒤 로그인 페이지를 여는 순간 다시 로드, 다른 탭 아이콘도 새것으로",
  );

  console.log(`\n통과: ${step}개 단계`);
} finally {
  await browser.close();
  server.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}
