import assert from "node:assert/strict";
import { test } from "node:test";

import { randomBytes } from "chrome-vault/src/crypto";
import type { Box } from "chrome-vault/src/crypto";
import {
  clearDeviceState,
  ensureDeviceState,
  loadDeviceState,
  saveDeviceState,
  updateDevices,
  upsertDevice,
} from "chrome-vault/src/devices";
import { countOfBytes } from "chrome-vault/src/kinds-of-numbers";
import { storageArea } from "chrome-vault/test/fakes";

function fakeChromeStorageLocal() {
  const local = storageArea();
  Object.assign(globalThis, { chrome: { storage: { local } } });
  return local.data;
}

const isBox = (value: unknown): value is Box =>
  typeof value === "object" &&
  value !== null &&
  "iv" in value &&
  typeof value.iv === "string" &&
  "ct" in value &&
  typeof value.ct === "string";

function storedBoxOf(data: Map<string, unknown>) {
  const record = data.get("devices");
  assert.ok(
    typeof record === "object" &&
      record !== null &&
      "box" in record &&
      isBox(record.box),
  );
  return record.box;
}

const storedText = (data: Map<string, unknown>) =>
  JSON.stringify(Object.fromEntries(data));

test("기기 목록: 신원을 만들어 DEK 로 봉인해 두고, 같은 DEK·금고로만 열린다", async () => {
  const raw = fakeChromeStorageLocal();
  const dek = randomBytes(countOfBytes.of(32));
  assert.equal(
    await loadDeviceState(dek, "vault-A"),
    null,
    "저장된 것이 없으면 없다",
  );
  const first = await ensureDeviceState(dek, "vault-A");
  assert.ok(first.identity.spki && first.identity.pkcs8);
  assert.deepEqual(first.devices, []);
  assert.equal(
    storedText(raw).includes(first.identity.pkcs8),
    false,
    "저장된 모양에 비밀키 평문이 없다",
  );

  const again = await ensureDeviceState(dek, "vault-A");
  assert.equal(
    again.identity.spki,
    first.identity.spki,
    "두 번째는 만든 것을 다시 쓴다",
  );

  assert.equal(
    await loadDeviceState(randomBytes(countOfBytes.of(32)), "vault-A"),
    null,
    "다른 DEK 로는 열리지 않는다",
  );
  assert.equal(
    await loadDeviceState(dek, "vault-B"),
    null,
    "다른 금고의 것은 쓰지 않는다",
  );

  const updated = await updateDevices(dek, "vault-A", (devices) =>
    upsertDevice(devices, {
      id: "fp-1",
      name: "동료 PC",
      spki: "AAAA",
      pairedAt: "2026-10-26T00:00:00.000Z",
    }),
  );
  assert.equal(updated.devices.length, 1);
  const renamed = await updateDevices(dek, "vault-A", (devices) =>
    upsertDevice(devices, {
      id: "fp-1",
      name: "동료 노트북",
      spki: "AAAA",
      pairedAt: "x",
    }),
  );
  assert.deepEqual(
    renamed.devices.map((d) => d.name),
    ["동료 노트북"],
    "같은 id 는 갱신",
  );
  assert.equal(
    storedText(raw).includes("동료"),
    false,
    "기기 이름도 평문으로 남지 않는다",
  );
});

test("신원이 없을 때 기기 목록을 바꾸면 신원을 만들고 바꾼 목록을 저장한다", async () => {
  fakeChromeStorageLocal();
  const dek = randomBytes(countOfBytes.of(32));
  const device = { id: "fp", name: "x", spki: "s", pairedAt: "t" };
  const changed = await updateDevices(dek, "v", (devices) =>
    upsertDevice(devices, device),
  );
  assert.ok(changed.identity.spki && changed.identity.pkcs8);
  assert.deepEqual(await loadDeviceState(dek, "v"), changed);
});

test("봉인된 기록을 고치면(바꿔치기) 전체가 없는 것으로 취급된다", async () => {
  const raw = fakeChromeStorageLocal();
  const dek = randomBytes(countOfBytes.of(32));
  await saveDeviceState(dek, "v", {
    identity: { spki: "a", pkcs8: "b" },
    devices: [{ id: "fp", name: "x", spki: "s", pairedAt: "t" }],
  });
  const box = storedBoxOf(raw);
  const ct = Buffer.from(box.ct, "base64");
  ct[0] = (ct[0] ?? 0) ^ 1;
  box.ct = ct.toString("base64");
  assert.equal(await loadDeviceState(dek, "v"), null);
  await clearDeviceState();
  assert.equal(raw.has("devices"), false);
});
