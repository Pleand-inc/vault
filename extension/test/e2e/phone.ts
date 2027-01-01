import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { once } from "node:events";
import path from "node:path";
import { promisify } from "node:util";

import { ServerOfAPhone } from "chrome-vault/test/e2e/server-of-a-phone";

const folderOfTheApp = path.join(import.meta.dirname, "../../../ios");
const folderOfTheBuild = path.join(folderOfTheApp, "build");
const nameOfTheApp = "example.vault";
const faceIsKnown = "com.apple.BiometricKit.enrollmentChanged";
const faceMatches = "com.apple.BiometricKit_Sim.pearl.match";
const mostBytesOfAnOutput = 256 * 1024 * 1024;

const second = 1_000;
const longestAct = 170 * second;
const longestRun = 24 * 60 * second;
const longestRemoval = 2 * 60 * second;

const run = promisify(execFile);

async function named<Ended>(command: string, ended: Promise<Ended>) {
  try {
    return await ended;
  } catch (cause) {
    throw new Error(`failed or did not end in time: ${command}`, { cause });
  }
}

async function simctl(limit: AbortSignal, ...given: string[]) {
  const { stdout } = await named(
    `simctl ${given.join(" ")}`,
    run("xcrun", ["simctl", ...given], {
      maxBuffer: mostBytesOfAnOutput,
      signal: limit,
      killSignal: "SIGKILL",
    }),
  );
  return stdout.trim();
}

const endOfTheRun = AbortSignal.timeout(longestRun);
const phone = await simctl(
  endOfTheRun,
  "create",
  "phone-of-the-test",
  "iPhone 17",
);

const inThePhone = (limit: AbortSignal, ...given: string[]) =>
  simctl(limit, "spawn", phone, ...given);

const server = new ServerOfAPhone({
  async showAFace() {
    const endOfTheAct = AbortSignal.timeout(longestAct);
    await inThePhone(endOfTheAct, "notifyutil", "-p", faceMatches);
  },
  keepsNone,
});

async function startThePhone() {
  await simctl(endOfTheRun, "bootstatus", phone, "-b");
  await inThePhone(endOfTheRun, "notifyutil", "-s", faceIsKnown, "1");
  await inThePhone(endOfTheRun, "notifyutil", "-p", faceIsKnown);
}

async function removeThePhone() {
  const endOfTheRemoval = AbortSignal.timeout(longestRemoval);
  try {
    await simctl(endOfTheRemoval, "shutdown", phone);
    await simctl(endOfTheRemoval, "delete", phone);
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  }
}

async function statusOf(command: string, program: ChildProcess) {
  await named(command, once(program, "exit"));
  return program.exitCode;
}

async function xcodebuild(action: string, ...given: string[]) {
  const build = spawn(
    "xcodebuild",
    [
      action,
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
      signal: endOfTheRun,
    },
  );
  const command = `xcodebuild ${action}` as const;
  assert.equal(await statusOf(command, build), 0, `${command} failed`);
}

async function isInAFileOf(folder: string, text: string, limit: AbortSignal) {
  const status = await statusOf(
    "grep in the folder of the app",
    spawn("grep", ["-rqF", "-e", text, folder], { signal: limit }),
  );
  assert.ok(status === 0 || status === 1, "the folder of the app was not read");
  return status === 0;
}

async function keepsNone(secrets: string[], person: string) {
  const endOfTheAct = AbortSignal.timeout(longestAct);
  const [log, folder] = await Promise.all([
    inThePhone(
      endOfTheAct,
      "log",
      "show",
      "--last",
      "15m",
      "--info",
      "--debug",
      "--predicate",
      'process == "Vault" AND subsystem != "com.apple.dt.xctest"',
    ),
    simctl(endOfTheAct, "get_app_container", phone, nameOfTheApp, "data"),
  ]);
  assert.ok(
    await isInAFileOf(folder, person, endOfTheAct),
    "the app kept no connection",
  );
  for (const secret of secrets) {
    assert.ok(
      !(await isInAFileOf(folder, secret, endOfTheAct)),
      "a file of the app has a secret",
    );
    assert.ok(!log.includes(secret), "the log of the app has a secret");
  }
}

try {
  await server.listen();
  await Promise.all([
    startThePhone(),
    xcodebuild(
      "build-for-testing",
      "-quiet",
      "-destination",
      "generic/platform=iOS Simulator",
      "ARCHS=arm64",
    ),
  ]);
  await xcodebuild("test-without-building", "-destination", `id=${phone}`);
  const version = await simctl(
    endOfTheRun,
    "getenv",
    phone,
    "SIMULATOR_RUNTIME_VERSION",
  );
  console.log(`아이폰 앱: iOS ${version}에서 통과` as const);
} finally {
  server.close();
  await removeThePhone();
}
