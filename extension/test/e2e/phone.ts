import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { once } from "node:events";
import path from "node:path";
import { promisify } from "node:util";

import { ServerOfAPhone } from "chrome-vault/test/e2e/server-of-a-phone";

const folderOfTheApp = path.join(import.meta.dirname, "../../../ios");
const folderOfTheBuild = path.join(folderOfTheApp, "build");
const folderOfTheScreens = process.env.SHOTS_DIR;
const nameOfTheApp = "example.vault";
const faceIsKnown = "com.apple.BiometricKit.enrollmentChanged";
const faceMatches = "com.apple.BiometricKit_Sim.pearl.match";
const mostBytesOfAnOutput = 256 * 1024 * 1024;

const run = promisify(execFile);

async function simctl(...given: string[]) {
  const { stdout } = await run("xcrun", ["simctl", ...given], {
    maxBuffer: mostBytesOfAnOutput,
  });
  return stdout.trim();
}

const phone = await simctl("create", "phone-of-the-test", "iPhone 17");

const inThePhone = (...given: string[]) => simctl("spawn", phone, ...given);

const server = new ServerOfAPhone({
  async showAFace() {
    await inThePhone("notifyutil", "-p", faceMatches);
  },
  async takeAPicture(name) {
    if (folderOfTheScreens === undefined) return;
    const picture = path.join(folderOfTheScreens, `${name}.png`);
    await simctl("io", phone, "screenshot", picture);
  },
  keepsNone,
});

async function startThePhone() {
  await simctl("bootstatus", phone, "-b");
  await inThePhone("notifyutil", "-s", faceIsKnown, "1");
  await inThePhone("notifyutil", "-p", faceIsKnown);
}

async function statusOf(program: ChildProcess) {
  await once(program, "exit");
  return program.exitCode;
}

async function xcodebuild(action: string, ...given: string[]) {
  const build = spawn(
    "xcodebuild",
    [
      action,
      "-quiet",
      "-project",
      path.join(folderOfTheApp, "Vault.xcodeproj"),
      "-scheme",
      "Vault",
      "-derivedDataPath",
      folderOfTheBuild,
      ...given,
    ],
    {
      stdio: "inherit",
      env: { ...process.env, TEST_RUNNER_SERVER_OF_THE_TEST: server.origin },
    },
  );
  assert.equal(await statusOf(build), 0, `xcodebuild ${action} failed`);
}

async function filesWith(text: string) {
  const folder = await simctl("get_app_container", phone, nameOfTheApp, "data");
  const status = await statusOf(spawn("grep", ["-rqF", "-e", text, folder]));
  assert.ok(status === 0 || status === 1, "the folder of the app was not read");
  return status === 0;
}

async function keepsNone(secrets: string[], person: string) {
  const log = await inThePhone(
    "log",
    "show",
    "--last",
    "15m",
    "--info",
    "--debug",
    "--predicate",
    'process == "Vault" AND subsystem != "com.apple.dt.xctest"',
  );
  assert.ok(await filesWith(person), "the app kept no connection");
  for (const secret of secrets) {
    assert.ok(!(await filesWith(secret)), "a file of the app has a secret");
    assert.ok(!log.includes(secret), "the log of the app has a secret");
  }
}

try {
  await server.listen();
  await Promise.all([
    startThePhone(),
    xcodebuild(
      "build-for-testing",
      "-destination",
      "generic/platform=iOS Simulator",
      "ARCHS=arm64",
    ),
  ]);
  await xcodebuild("test-without-building", "-destination", `id=${phone}`);
  console.log("아이폰 앱: 통과");
} finally {
  server.close();
  await simctl("shutdown", phone);
  await simctl("delete", phone);
}
