import assert from "node:assert/strict";
import { test } from "node:test";

import { newKeyPairs } from "chrome-vault/src/device-keys";
import { withAFailure } from "chrome-vault/src/fields-of-a-change";
import {
  generation,
  minutesUntilTheLock,
  moment,
  secondSince1970,
  step,
  version,
} from "chrome-vault/src/kinds-of-numbers";
import type { Server } from "chrome-vault/src/server";
import { putAnEntryOfTheCompany } from "chrome-vault/src/server-of-companies";
import { DEFAULT_SETTINGS, saveSettings } from "chrome-vault/src/store";
import { serverOfTheTests } from "chrome-vault/test/fake-server";
import { storageArea } from "chrome-vault/test/fakes";
import { entryOf } from "chrome-vault/test/match-devices";

const at = "2026-12-22T03:00:00.000Z";

for (const { count, next } of [
  { count: 1, next: 2 },
  { count: 0, next: 1 },
])
  test(`a failure after one with the count ${count} stands in an entry with the bare numbers ${next} and 3`, () => {
    const { changeFailure } = withAFailure(
      { ...entryOf("entry", "password"), changeFailure: { at, count } },
      { at: new Date(at), step: step.of(3) },
    );

    assert.equal(
      JSON.stringify(changeFailure),
      `{"at":"${at}","count":${next},"step":3}`,
    );
  });

test("the minutes until the lock stand in the storage as a bare number", async () => {
  const local = storageArea();
  Object.assign(globalThis, {
    chrome: { storage: { local, session: storageArea() } },
  });

  await saveSettings({
    ...DEFAULT_SETTINGS,
    autoLockMinutes: minutesUntilTheLock.of(15),
  });

  assert.equal(
    JSON.stringify(local.data.get("settings")),
    '{"autoLockMinutes":15,"deviceName":""}',
  );
});

test("a written entry of a company holds its version and its generation as bare numbers, and its header the second as digits", async () => {
  const sent = new Array<RequestInit | undefined>();
  const server = {
    settings: serverOfTheTests().settings,
    fetch: async (_, letter) => {
      sent.push(letter);
      return Response.json({});
    },
    now: () => moment.of(1_800_000_000_000),
  } satisfies Server;

  await putAnEntryOfTheCompany(
    server,
    {
      by: "device",
      person: "person-1",
      device: "device-1",
      keyPairs: await newKeyPairs(),
      signedAt: secondSince1970.of(1_800_000_000),
    },
    {
      company: "company-1",
      id: "entry-1",
      version: version.of(8),
      deleted: false,
      generation: generation.of(2),
      ciphertext: "AQ",
    },
  );

  assert.equal(
    sent[0]?.body,
    '{"version":8,"deleted":false,"generation":2,"ciphertext":"AQ"}',
  );
  assert.equal(new Headers(sent[0]?.headers).get("vault-time"), "1800000000");
});
