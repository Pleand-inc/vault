import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import puppeteer, { TargetType } from "puppeteer-core";

const windows = process.platform === "win32";
const EXT_DIR =
  process.env.EXT_DIR ??
  (windows
    ? path.join(
        process.env.ProgramFiles ?? "C:\\Program Files",
        "vault",
        "extension",
      )
    : "/Library/Application Support/vault/extension");
const CHROME =
  process.env.CHROME_PATH ??
  (windows
    ? [
        path.join(
          process.env.ProgramFiles ?? "",
          "Google",
          "Chrome",
          "Application",
          "chrome.exe",
        ),
        path.join(
          process.env["ProgramFiles(x86)"] ?? "",
          "Google",
          "Chrome",
          "Application",
          "chrome.exe",
        ),
        path.join(
          process.env.LOCALAPPDATA ?? "",
          "Google",
          "Chrome",
          "Application",
          "chrome.exe",
        ),
      ]
    : ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"]
  ).find((p) => fs.existsSync(p));
assert.ok(
  CHROME,
  "Google Chrome 을 찾지 못했습니다. CHROME_PATH 를 지정하세요.",
);
assert.ok(
  fs.existsSync(path.join(EXT_DIR, "manifest.json")),
  `확장이 없습니다: ${EXT_DIR}`,
);
const defaultVaultFile = windows
  ? path.join(process.env.APPDATA ?? "", "vault", "vault.json")
  : path.join(
      os.homedir(),
      "Library",
      "Application Support",
      "vault",
      "vault.json",
    );
const registration = windows
  ? "레지스트리 등록(HKLM)"
  : "/Library/Google/Chrome/NativeMessagingHosts 의 호스트 설정";

let step = 0;
const log = (msg: string) =>
  console.log(`  ${String(++step).padStart(2)}. ${msg}`);

const profile = fs.mkdtempSync(path.join(os.tmpdir(), "vault-installed-host-"));
const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  pipe: true,
  userDataDir: profile,
  enableExtensions: [EXT_DIR],
  args: ["--no-first-run", "--no-default-browser-check"],
});
try {
  const swTarget = await browser.waitForTarget(
    (t) =>
      t.type() === TargetType.SERVICE_WORKER &&
      t.url().endsWith("/src/background.js"),
    {
      timeout: 15_000,
    },
  );
  const extId = new URL(swTarget.url()).host;
  assert.equal(
    extId,
    "edabhbnanfaficofdkiibfopdoodgjhc",
    "manifest key 로 고정한 확장 ID 와 다르다",
  );
  log(
    `Chrome ${(await browser.version()).split("/")[1]} 이 ${EXT_DIR} 의 확장을 로드 (ID ${extId})`,
  );

  const errors = new Array<string>();
  const page = await browser.newPage();
  page.on("pageerror", (e: unknown) =>
    errors.push(e instanceof Error ? e.message : String(e)),
  );
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto(`chrome-extension://${extId}/options/options.html`);
  await page.waitForFunction(
    () =>
      ["disconnected", "none", "locked", "unlocked"].includes(
        document.querySelector<HTMLElement>("#status")?.dataset.state ?? "",
      ),
    { polling: 100, timeout: 15_000 },
  );
  const state = await page.$eval("#status", (e) =>
    e instanceof HTMLElement ? e.dataset.state : undefined,
  );
  const detail = await page.$eval(
    "#connect-detail",
    (e) => e.textContent ?? "",
  );
  assert.equal(
    state,
    "none",
    `설정 페이지가 호스트와 연결되지 못함 (${detail})`,
  );
  log(
    `설정 페이지가 열리며 호스트에 금고 파일을 요청 → ${registration}을 찾아 vault 가 응답 (상태: 금고 없음)`,
  );

  const location = await page.$eval("#location", (e) => e.textContent ?? "");
  assert.ok(
    location.toLowerCase().includes(defaultVaultFile.toLowerCase()),
    `금고 위치 표시 "${location}" 에 ${defaultVaultFile} 가 없다`,
  );
  log(
    `호스트가 알려 준 금고 위치: ${defaultVaultFile} (이 사용자의 설정 폴더)`,
  );

  assert.deepEqual(errors, [], "설정 페이지 오류");
  console.log(`\n통과: ${step}개 단계`);
} finally {
  await browser.close();
  fs.rmSync(profile, { recursive: true, force: true });
}
