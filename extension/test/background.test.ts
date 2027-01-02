import assert from "node:assert/strict";
import { test } from "node:test";

import type { fillCredentials } from "chrome-vault/src/autofill";
import { bytesToB64 } from "chrome-vault/src/crypto";
import type { Bytes } from "chrome-vault/src/crypto";
import type { HostRequest } from "chrome-vault/src/host";
import { tab } from "chrome-vault/src/kinds-of-numbers";
import type { Tab } from "chrome-vault/src/kinds-of-numbers";
import { LOCK_ALARM } from "chrome-vault/src/store";
import { createVault } from "chrome-vault/src/vault";
import type { Entry, Vault } from "chrome-vault/src/vault";
import { storageArea } from "chrome-vault/test/fakes";
import {
  FurtherFilesOfTheHost,
  isAFurtherRequest,
} from "chrome-vault/test/further-files-of-the-host";
import { furtherVaultWith } from "chrome-vault/test/further-vaults";
import { plain } from "code-checks/values/kind";
import { millisecondsOfMinutes, minutes } from "code-checks/values/time";
import type { Minutes } from "code-checks/values/time";

interface Sender extends Pick<
  chrome.runtime.MessageSender,
  "id" | "url" | "frameId"
> {
  tab?: { id: Tab | undefined };
}

type MessageListener = (
  message: unknown,
  sender: Sender,
  reply: (response?: unknown) => void,
) => boolean;

type IdleListener = (state: `${chrome.idle.IdleState}`) => void;

const EXTENSION_ID = "vault-extension";
const PAGE = "https://mail.example.com/login";

const { vault: vaultOfTwo, dek } = await createVault("correct horse battery", [
  {
    id: "work",
    title: "회사 메일",
    url: "https://mail.example.com",
    username: "alice@example.com",
    password: "W0rk!secret",
  },
  {
    id: "other-site",
    title: "다른 사이트",
    url: "https://bank.example.org",
    username: "alice",
    password: "B4nk!secret",
  },
]);

class FakeHost {
  readonly further = new FurtherFilesOfTheHost();
  vault: Vault | null = null;
  unavailable = false;
  reads = 0;
}

const session = storageArea();
const host = new FakeHost();
const alarmsCleared = new Array<string>();
const messageListeners = new Array<MessageListener>();
const idleListeners = new Array<IdleListener>();
const filled = new Array<unknown>();
const filledBoth = { ok: true, filledUsername: true, filledPassword: true };

Object.assign(globalThis, {
  chrome: {
    storage: {
      session: { ...session, async setAccessLevel() {} },
      local: storageArea(),
      onChanged: { addListener() {} },
    },
    alarms: {
      onAlarm: { addListener() {} },
      async create() {},
      async clear(name: string) {
        alarmsCleared.push(name);
        return true;
      },
    },
    idle: {
      onStateChanged: {
        addListener: (listener: IdleListener) => idleListeners.push(listener),
      },
    },
    tabs: { onCreated: { addListener() {} } },
    scripting: {
      async executeScript({
        args: [, { password }],
      }: {
        args: Parameters<typeof fillCredentials>;
      }) {
        filled.push(password);
        return [{ result: filledBoth }];
      },
    },
    runtime: {
      id: EXTENSION_ID,
      getURL: (path: string) => `chrome-extension://${EXTENSION_ID}/${path}`,
      getManifest: () => ({ version: "1.1.0" }),
      onConnect: { addListener() {} },
      onInstalled: { addListener() {} },
      onMessage: {
        addListener: (listener: MessageListener) =>
          messageListeners.push(listener),
      },
      async sendNativeMessage(_: string, message: HostRequest) {
        if (host.unavailable)
          throw new Error("Specified native messaging host not found.");
        if (isAFurtherRequest(message)) return host.further.answer(message);
        if (message.type === "read") host.reads++;
        return { ok: true, vault: host.vault, revision: "r1", location: "" };
      },
    },
  },
});

await import("chrome-vault/src/background");

function useVault(vault: Vault | null, sessionDek: Bytes | null) {
  host.vault = vault;
  host.unavailable = false;
  host.reads = 0;
  if (sessionDek) session.data.set("dek", bytesToB64(sessionDek));
  else session.data.delete("dek");
}

function ask(message: unknown, sender: Sender) {
  const [listener] = messageListeners;
  assert.ok(listener, "background 가 메시지를 듣는다");
  return new Promise<unknown>((resolve) => {
    assert.equal(listener(message, sender, resolve), true, "답을 보낸다");
  });
}

const aTab = tab.of(7);

const fromTab = (url: string, tabId?: Tab) =>
  ({ id: EXTENSION_ID, url, tab: { id: tabId } }) satisfies Sender;

test("inline-status 의 후보는 id, 제목, 아이디만 담고 비밀번호는 담지 않는다", async () => {
  useVault(vaultOfTwo, dek);
  const reply = await ask({ type: "inline-status" }, fromTab(PAGE, aTab));
  assert.deepEqual(reply, {
    ok: true,
    state: "ready",
    candidates: [
      { id: "work", title: "회사 메일", username: "alice@example.com" },
    ],
  });
  assert.equal(JSON.stringify(reply).includes("secret"), false);
});

test("inline-status 의 후보에는 회사의 항목이 개인의 항목처럼 들어 있고, 옮겨 간 항목은 새 항목 하나로 있다", async () => {
  const login = {
    title: "회사 메일",
    url: "https://mail.example.com",
    username: "alice@example.com",
    password: "W0rk!secret",
  } as const;
  const { vault, dek: dekOfTheVault } = await createVault(
    "correct horse battery",
    [
      { ...login, id: "of-a-company", company: "company-1" },
      { ...login, id: "old", company: "company-1", movedTo: "new" },
      { ...login, id: "new", password: "N3w!secret" },
    ],
  );
  useVault(vault, dekOfTheVault);

  const reply = await ask({ type: "inline-status" }, fromTab(PAGE, aTab));

  assert.deepEqual(reply, {
    ok: true,
    state: "ready",
    candidates: ["of-a-company", "new"].map((id) => ({
      id,
      title: "회사 메일",
      username: "alice@example.com",
    })),
  });
});

test("서로를 가리키는 두 로그인은 후보에 둘 다 있고 채워지며, 그 둘로 이어지는 옛 항목은 후보에 없고 채워지지 않는다", async () => {
  const login = {
    title: "회사 메일",
    url: "https://mail.example.com",
    username: "alice@example.com",
  } as const;
  const { vault, dek: dekOfTheVault } = await createVault(
    "correct horse battery",
    [
      { ...login, id: "old", password: "0ld!secret", movedTo: "a" },
      { ...login, id: "a", password: "A!secret", movedTo: "b" },
      { ...login, id: "b", password: "B!secret", movedTo: "a" },
    ],
  );
  useVault(vault, dekOfTheVault);
  filled.length = 0;

  const reply = await ask({ type: "inline-status" }, fromTab(PAGE, aTab));
  const fills = [];
  for (const entryId of ["old", "a", "b"])
    fills.push(
      await ask({ type: "inline-fill", entryId }, fromTab(PAGE, aTab)),
    );

  assert.deepEqual(reply, {
    ok: true,
    state: "ready",
    candidates: ["a", "b"].map((id) => ({
      id,
      title: "회사 메일",
      username: "alice@example.com",
    })),
  });
  assert.deepEqual(fills, [
    { ok: false, reason: "no-match" },
    filledBoth,
    filledBoth,
  ]);
  assert.deepEqual(filled, ["A!secret", "B!secret"]);
});

test("the entries of a further file are offered beside those of the first one, and each choice fills the password of its own file", async () => {
  const { own, vault } = await furtherVaultWith(
    [
      {
        id: "work",
        title: "집 메일",
        url: "https://mail.example.com",
        username: "alice@home.example",
        password: "H0me!secret",
      },
    ],
    { vault: vaultOfTwo.id, keyOfTheFile: dek },
  );
  useVault(vaultOfTwo, dek);
  host.further.put(vault);
  filled.length = 0;
  const atHome = `${own.vault}/work`;

  const reply = await ask({ type: "inline-status" }, fromTab(PAGE, aTab));
  for (const entryId of ["work", atHome])
    await ask({ type: "inline-fill", entryId }, fromTab(PAGE, aTab));
  host.further.takeAway(own.vault);

  assert.deepEqual(reply, {
    ok: true,
    state: "ready",
    candidates: [
      { id: atHome, title: "집 메일", username: "alice@home.example" },
      { id: "work", title: "회사 메일", username: "alice@example.com" },
    ],
  });
  assert.deepEqual(filled, ["W0rk!secret", "H0me!secret"]);
});

const loginSettingAPassword = (ago: Minutes) =>
  ({
    id: "x",
    title: "시험 사이트",
    url: "https://mail.example.com",
    username: "alice@example.com",
    password: "0ld!secret",
    passwordBeingSet: {
      password: "N3w!secret",
      since: new Date(
        Date.now() - plain(millisecondsOfMinutes(ago)),
      ).toISOString(),
    },
  }) satisfies Entry;

async function askAboutA(login: Entry) {
  const { vault, dek: dekOfTheVault } = await createVault(
    "correct horse battery",
    [{ ...login, id: "other", title: "시험 사이트 2" }, login],
  );
  useVault(vault, dekOfTheVault);
  filled.length = 0;
  const reply = await ask({ type: "inline-status" }, fromTab(PAGE, aTab));
  for (const more of [{}, { withTheNewPassword: true }])
    await ask(
      { type: "inline-fill", entryId: "x", ...more },
      fromTab(PAGE, aTab),
    );
  return reply;
}

test("비밀번호가 확실하지 않은 로그인은 두 줄로 이어 답하고, 고른 줄의 비밀번호를 채우며, 답에는 두 비밀번호가 없다", async () => {
  const x = loginSettingAPassword(minutes.of(15));
  const row = { id: "x", title: x.title, username: x.username };

  const { passwordBeingSet: _set, ...settled } = x;
  const reply = await askAboutA(x);

  assert.equal(JSON.stringify(reply).includes("secret"), false);
  assert.deepEqual(reply, {
    ok: true,
    state: "ready",
    candidates: [
      row,
      {
        ...row,
        title: "시험 사이트 (새 비밀번호)",
        fillsTheNewPassword: true,
      },
      { ...row, id: "other", title: "시험 사이트 2" },
      {
        ...row,
        id: "other",
        title: "시험 사이트 2 (새 비밀번호)",
        fillsTheNewPassword: true,
      },
    ],
  });
  assert.deepEqual(filled, ["0ld!secret", "N3w!secret"]);
  await askAboutA(settled);
  assert.deepEqual(filled, ["0ld!secret"]);
});

test("비밀번호를 바꾸고 있는 로그인은 한 줄로 답하고 저장된 비밀번호를 채운다", async () => {
  const x = loginSettingAPassword(minutes.of(5));

  const reply = await askAboutA(x);

  assert.deepEqual(reply, {
    ok: true,
    state: "ready",
    candidates: [
      { id: "x", title: x.title, username: x.username },
      { id: "other", title: "시험 사이트 2", username: x.username },
    ],
  });
  assert.equal(filled[0], "0ld!secret");
});

test("잠겨 있으면 inline-status 는 금고 파일을 읽지 않고 locked 를 답한다", async () => {
  useVault(vaultOfTwo, null);
  const reply = await ask({ type: "inline-status" }, fromTab(PAGE, aTab));
  assert.deepEqual(reply, { ok: true, state: "locked", candidates: [] });
  assert.equal(host.reads, 0);
});

test("inline-fill 이 채우지 못하면 ok 는 false 이고 state 나 reason 하나로 까닭을 준다", async () => {
  const cases = [
    {
      name: "잠김",
      vault: vaultOfTwo,
      dek: null,
      entryId: "work",
      sender: fromTab(PAGE, aTab),
      want: { ok: false, state: "locked" },
    },
    {
      name: "금고 파일 없음",
      vault: null,
      dek,
      entryId: "work",
      sender: fromTab(PAGE, aTab),
      want: { ok: false, state: "none" },
    },
    {
      name: "이 사이트의 항목이 아님",
      vault: vaultOfTwo,
      dek,
      entryId: "other-site",
      sender: fromTab(PAGE, aTab),
      want: { ok: false, reason: "no-match" },
    },
    {
      name: "탭을 모름",
      vault: vaultOfTwo,
      dek,
      entryId: "work",
      sender: fromTab(PAGE),
      want: { ok: false, reason: "no-tab" },
    },
    {
      name: "채울 수 없는 페이지",
      vault: vaultOfTwo,
      dek,
      entryId: "work",
      sender: fromTab("chrome://settings", aTab),
      want: { ok: false, state: "unsupported" },
    },
  ] as const;
  for (const c of cases) {
    useVault(c.vault, c.dek);
    assert.deepEqual(
      await ask({ type: "inline-fill", entryId: c.entryId }, c.sender),
      c.want,
      c.name,
    );
  }
});

test("앱과 연결되지 않으면 inline-fill 은 state disconnected 를 답한다", async () => {
  useVault(vaultOfTwo, dek);
  host.unavailable = true;
  assert.deepEqual(
    await ask({ type: "inline-fill", entryId: "work" }, fromTab(PAGE, aTab)),
    { ok: false, state: "disconnected" },
  );
});

test("화면이 잠기면 금고를 잠그고, 자리를 비운 것만으로는 잠그지 않는다", async () => {
  const [onIdle] = idleListeners;
  assert.ok(onIdle, "background 가 화면 잠금을 듣는다");
  useVault(vaultOfTwo, dek);
  onIdle("idle");
  onIdle("active");
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(session.data.has("dek"), true);
  onIdle("locked");
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(session.data.has("dek"), false);
  assert.ok(alarmsCleared.includes(LOCK_ALARM));
});
