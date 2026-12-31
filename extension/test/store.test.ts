import assert from "node:assert/strict";
import { test } from "node:test";

import {
  ConflictError,
  HostError,
  HostUnavailableError,
} from "chrome-vault/src/host";
import type { HostRequest, HostResponse } from "chrome-vault/src/host";
import {
  LOCK_ALARM,
  MARK_OF_A_WRITE,
  STATE_OF_THE_COMPANIES,
  STATE_OF_THE_MATCH,
  forgetTheAgreementsOf,
  loadSettings,
  lock,
  nameInTheSessionOf,
  onLockStateChange,
  readVaultFile,
  touch,
  updateTheVaultOf,
  updateVault,
} from "chrome-vault/src/store";
import {
  InvalidVaultError,
  VAULT_FORMAT,
  VAULT_VERSION,
  validateVault,
} from "chrome-vault/src/vault";
import type { Vault } from "chrome-vault/src/vault";
import { storageArea } from "chrome-vault/test/fakes";

const vaultNamed = (id: string) =>
  validateVault({
    format: VAULT_FORMAT,
    version: VAULT_VERSION,
    id,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    password: {
      kdf: "PBKDF2-SHA256",
      iterations: 600_000,
      salt: "",
      wrapped: { iv: "", ct: "" },
    },
    recovery: { kdf: "HKDF-SHA256", salt: "", wrapped: { iv: "", ct: "" } },
  });

const useFakeChrome = (chrome: object) => {
  Object.assign(globalThis, { chrome });
};

const unchanged = (vault: Vault | null) => {
  assert.ok(vault);
  return vault;
};

const copied = (vault: Vault | null) => ({ ...unchanged(vault) });

interface FakeHost {
  vault: Vault;
  revision: string;
  writes: Vault[];
  marked: string[][];
}

function fakeHost({
  onWrite,
}: { onWrite?: (host: FakeHost, msg: HostRequest) => void } = {}) {
  const host = {
    vault: vaultNamed("first"),
    revision: "r1",
    writes: new Array<Vault>(),
    marked: new Array<string[]>(),
  } satisfies FakeHost;
  useFakeChrome({
    storage: {
      session: {
        async set(items: Record<string, unknown>) {
          host.marked.push(Object.keys(items));
        },
      },
    },
    runtime: {
      async sendNativeMessage(name: string, msg: HostRequest) {
        assert.equal(name, "com.pleand.vault");
        if (msg.type === "read") {
          return {
            ok: true,
            vault: host.vault,
            revision: host.revision,
            location: "/tmp/v.json",
          } satisfies HostResponse;
        }
        if (msg.type === "write") {
          onWrite?.(host, msg);
          if (msg.baseRevision !== host.revision) {
            return {
              ok: false,
              error: "conflict",
              revision: host.revision,
            } satisfies HostResponse;
          }
          host.writes.push(msg.vault);
          host.vault = msg.vault;
          host.revision = `r${host.writes.length + 10}`;
          return { ok: true, revision: host.revision } satisfies HostResponse;
        }
        return { ok: false, error: "unknown-type" } satisfies HostResponse;
      },
    },
  });
  return host;
}

test("updateVault: 그 사이 파일이 바뀌면(충돌) 최신 파일을 다시 읽어 변경을 다시 적용한다", async () => {
  let cliWroteFirst = false;
  const host = fakeHost({
    onWrite(h) {
      if (!cliWroteFirst) {
        cliWroteFirst = true;
        h.vault = vaultNamed("from-cli");
        h.revision = "r-cli";
      }
    },
  });
  const seen = new Array<string>();
  const result = await updateVault((vault) => {
    const latest = unchanged(vault);
    seen.push(latest.id);
    return { ...latest, updatedAt: "changed by the extension" };
  });
  assert.deepEqual(
    seen,
    ["first", "from-cli"],
    "두 번째 시도는 CLI 가 바꾼 최신 파일 위에서",
  );
  assert.deepEqual(
    result,
    { ...vaultNamed("from-cli"), updatedAt: "changed by the extension" },
    "CLI 쪽 변경을 덮어쓰지 않는다",
  );
  assert.equal(host.writes.length, 1);
  assert.deepEqual(host.marked, [[MARK_OF_A_WRITE]]);
});

test("updateVault: 계속 충돌하면 세 번 뒤 ConflictError", async () => {
  const host = fakeHost({
    onWrite(h) {
      h.revision = `moved-${Math.random()}`;
    },
  });
  await assert.rejects(updateVault(copied), ConflictError);
  assert.deepEqual(host.marked, []);
});

test("updateVault: 읽은 금고를 그대로 돌려주면 파일을 쓰지 않는다", async () => {
  const host = fakeHost();
  const latest = await updateVault(unchanged);
  assert.deepEqual(latest, vaultNamed("first"));
  assert.deepEqual(host.writes, []);
  assert.deepEqual(host.marked, []);
});

test("lock 은 세션의 금고 키와 계정마다의 맞추기 상태를 지우고 자동 잠금 타이머를 지운다", async () => {
  const session = storageArea();
  const states = [STATE_OF_THE_MATCH, STATE_OF_THE_COMPANIES];
  for (const name of [
    "dek",
    ...states,
    ...states.map((state) => nameInTheSessionOf("further", state)),
    MARK_OF_A_WRITE,
  ])
    session.data.set(name, name);
  const cleared = new Array<string>();
  useFakeChrome({
    storage: { session },
    alarms: {
      async clear(name: string) {
        cleared.push(name);
        return true;
      },
    },
  });

  await lock();

  assert.deepEqual([...session.data.keys()], [MARK_OF_A_WRITE]);
  assert.deepEqual(cleared, [LOCK_ALARM]);
});

test("forgetTheAgreementsOf 는 그 금고의 계정 합의와 회사 합의만 지운다", async () => {
  const removed = new Array<string>();
  useFakeChrome({
    storage: {
      local: {
        async remove(name: string) {
          removed.push(name);
        },
      },
    },
  });

  await forgetTheAgreementsOf("vault-1");

  assert.deepEqual(removed, [
    "account-agreements/vault-1",
    "account-companies-agreements/vault-1",
  ]);
});

test("앱이 연결되지 않았으면 HostUnavailableError (원인 메시지 보존)", async () => {
  useFakeChrome({
    runtime: {
      async sendNativeMessage() {
        throw new Error("Specified native messaging host not found.");
      },
    },
  });
  const err = await updateVault(unchanged).catch((e: unknown) => e);
  assert.ok(err instanceof HostUnavailableError);
  assert.match(err.detail ?? "", /not found/);
});

test("충돌이 아닌 호스트 오류는 다시 시도하지 않는다", async () => {
  let writes = 0;
  useFakeChrome({
    runtime: {
      async sendNativeMessage(_: string, msg: HostRequest) {
        if (msg.type === "read")
          return {
            ok: true,
            vault: vaultNamed("first"),
            revision: "r1",
          } satisfies HostResponse;
        writes++;
        return {
          ok: false,
          error: "invalid",
          message: "금고 파일 형식이 올바르지 않습니다",
        } satisfies HostResponse;
      },
    },
  });
  const err = await updateVault(copied).catch((e: unknown) => e);
  assert.ok(err instanceof HostError);
  assert.equal(err.code, "invalid");
  assert.equal(writes, 1);
});

test("a file that has not the form of a vault is not read and not written", async () => {
  const withoutAPassword = { ...vaultNamed("first"), password: undefined };
  let writes = 0;
  useFakeChrome({
    runtime: {
      async sendNativeMessage(_: string, msg: HostRequest) {
        if (msg.type === "write") writes++;
        return { ok: true, vault: withoutAPassword, revision: "r1" };
      },
    },
  });

  await assert.rejects(readVaultFile(), InvalidVaultError);
  await assert.rejects(updateVault(unchanged), InvalidVaultError);
  assert.equal(writes, 0);
});

const changed = (vault: Vault) =>
  ({ ...vault, updatedAt: "changed" }) satisfies Vault;

test("a change of one vault is not written into the file of another", async () => {
  const host = fakeHost();

  await assert.rejects(updateTheVaultOf("another", changed), /바뀌었어요/u);
  assert.equal(host.writes.length, 0);
  await updateTheVaultOf("first", changed);
  assert.equal(host.vault.updatedAt, "changed");
});

const useStoredSettings = (settings: unknown, alarmCalls: unknown[][]) => {
  useFakeChrome({
    storage: {
      local: {
        async get() {
          return { settings };
        },
      },
    },
    alarms: {
      async create(name: string, info: unknown) {
        alarmCalls.push(["create", name, info]);
      },
      async clear(name: string) {
        alarmCalls.push(["clear", name]);
        return true;
      },
    },
  });
};

test("loadSettings 는 저장된 다른 키를 남기고, 타입이 틀린 값은 기본값으로 둔다", async () => {
  useStoredSettings(
    { autoLockMinutes: "5", deviceName: "집 PC", addedLater: 1 },
    [],
  );
  assert.deepEqual(await loadSettings(), {
    autoLockMinutes: 1440,
    deviceName: "집 PC",
    addedLater: 1,
  });
  useStoredSettings(undefined, []);
  assert.deepEqual(await loadSettings(), {
    autoLockMinutes: 1440,
    deviceName: "",
  });
});

test("touch 는 자동 잠금 타이머를 최소 30초로 다시 걸고, 0 분이면 타이머를 지운다", async () => {
  const alarmCalls = new Array<unknown[]>();
  useStoredSettings({ autoLockMinutes: 0.2, deviceName: "" }, alarmCalls);
  await touch();
  useStoredSettings({ autoLockMinutes: 0, deviceName: "" }, alarmCalls);
  await touch();
  assert.deepEqual(alarmCalls, [
    ["create", LOCK_ALARM, { delayInMinutes: 0.5 }],
    ["clear", LOCK_ALARM],
  ]);
});

test("onLockStateChange 는 세션의 DEK 가 바뀔 때만 잠금 해제 여부를 알린다", () => {
  const listeners = new Array<
    (changes: Record<string, { newValue?: unknown }>, area: string) => void
  >();
  useFakeChrome({
    storage: { onChanged: { addListener: listeners.push.bind(listeners) } },
  });
  const reported = new Array<boolean>();
  onLockStateChange((unlocked) => reported.push(unlocked));
  const [listener] = listeners;
  assert.ok(listener);
  listener({ dek: { newValue: "a2V5" } }, "session");
  listener({ dek: {} }, "session");
  listener({ dek: { newValue: "a2V5" } }, "local");
  listener({ settings: { newValue: {} } }, "session");
  assert.deepEqual(reported, [true, false]);
});
