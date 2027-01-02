import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import type { HostResponse } from "chrome-vault/src/host";
import { takeTheTabOfThePress } from "chrome-vault/src/press-that-opened-the-popup";
import {
  TabOfTheTests,
  closeEachTab,
  computer,
  connected,
  connection,
  hostThatEnded,
  local,
  notConnected,
  openTheVault,
  quiet,
  session,
  shop,
} from "chrome-vault/test/background-that-asks";

const login = { ok: true, username: "main", password: "password of 본점" };
const waitsForItsTurn = { event: "login-waits-for-its-turn", ok: true };
const waitsForAnApproval = { event: "login-waits-for-an-approval", ok: true };
const refusal = {
  ok: false,
  error: "device-refused",
  message: "승인이 거절됐어요",
};

const textBeforeAnEvent = "계정을 가져오고 있어요";
const textOfAnApproval =
  "승인을 기다리고 있어요. 금고가 열린 기기에서 10분 안에 승인해 주세요";
const textOfAnEarlierVersion =
  "이 컴퓨터에 설치된 vault가 이전 버전이에요. 새 버전을 설치하거나 금고를 잠금 해제해 주세요";
const textWithoutALogin = "계정을 받지 못했어요. 다시 눌러 주세요";

const waiting = (text: string) => ({ text, isWaiting: true });
const ended = (text: string) => ({ text, isWaiting: false });

beforeEach(async () => {
  await closeEachTab();
  session.data.clear();
  computer.popupsOpened = 0;
  computer.opensNoPopup = false;
  connection.startAgain();
});

async function tabThatWaitsForAnApproval(address = `${shop}/login`) {
  const tab = new TabOfTheTests(address);
  await tab.presses();
  await computer.says(waitsForAnApproval);
  assert.deepEqual(tab.box, waiting(textOfAnApproval));
  return { tab, port: computer.lastAsking() };
}

const ofALockedVault = (state: VaultInlineState) => ({
  ok: true,
  state,
  candidates: [],
});

test("잠긴 금고의 아이콘은 명령이 연결된 컴퓨터에서만 다른 기기에 청한다고 하고, 그 밖에는 잠금 해제라고 한다", async () => {
  const tab = new TabOfTheTests(`${shop}/login`);
  const answers = [
    [connected, "asks-a-device"],
    [{ ok: true, installed: false, device: null }, "locked"],
    [notConnected, "locked"],
    [hostThatEnded, "locked"],
  ] satisfies [HostResponse, VaultInlineState][];
  for (const [answer, state] of answers) {
    connection.answer = answer;
    assert.deepEqual(
      await tab.sends({ type: "inline-status" }),
      ofALockedVault(state),
    );
  }
});

test("명령이 다른 계정에만 연결된 컴퓨터의 잠긴 금고도 아이콘이 다른 기기에 청한다고 하고, 누름은 한 번 묻는다", async () => {
  const tab = new TabOfTheTests(`${shop}/login`);
  const before = computer.askings.length;
  connection.answer = notConnected;
  connection.ofFurtherAccounts.set("집", notConnected);
  connection.ofFurtherAccounts.set("가게", connected);

  const shown = await tab.sends({ type: "inline-status" });
  await tab.presses();

  assert.deepEqual(shown, ofALockedVault("asks-a-device"));
  assert.equal(computer.askings.length, before + 1);
});

test("명령이 어느 계정에도 연결되지 않았거나 호스트가 다른 계정의 파일을 모르면 아이콘은 잠금 해제라고 한다", async () => {
  const tab = new TabOfTheTests(`${shop}/login`);
  connection.answer = notConnected;
  connection.ofFurtherAccounts.set("집", notConnected);
  const withoutAConnection = await tab.sends({ type: "inline-status" });
  connection.knowsFurtherFiles = false;
  const atAnEarlierHost = await tab.sends({ type: "inline-status" });

  assert.deepEqual(withoutAConnection, ofALockedVault("locked"));
  assert.deepEqual(atAnEarlierHost, ofALockedVault("locked"));
});

test("누름은 메시지가 대는 출처가 아니라 Chrome 이 말하는 주소의 출처를 묻고, 서버에는 아무것도 보내지 않는다", async () => {
  const tab = new TabOfTheTests(`${shop}/login?next=/orders`);

  await tab.presses({ page: "https://bank.example.com" });

  assert.deepEqual(computer.lastAsking().posted, [
    { type: "login-ask", page: shop },
  ]);
  assert.deepEqual(computer.requestsToServers, []);
});

test("열린 금고에서는 아무것도 묻지 않는다", async () => {
  const before = computer.askings.length;
  const tab = new TabOfTheTests(`${shop}/login`);
  session.data.set("dek", "a2V5");

  assert.deepEqual(await tab.presses(), { ok: false, state: "ready" });

  assert.equal(computer.askings.length, before);
});

test("상자는 기다리는 것이 바뀔 때마다 그 글을 받는다", async () => {
  const tab = new TabOfTheTests(`${shop}/login`);

  await tab.presses();
  await computer.says(waitsForItsTurn);
  await computer.says(waitsForAnApproval);

  assert.deepEqual(tab.boxes, [
    waiting(textBeforeAnEvent),
    waiting(
      "이 컴퓨터의 다른 요청이 승인을 기다리고 있어요. 그 요청이 끝나면 이어서 청할게요",
    ),
    waiting(textOfAnApproval),
  ]);
});

test("탭마다 제 포트로 묻고, 취소는 그 탭의 포트만 끊는다", async () => {
  const first = await tabThatWaitsForAnApproval();
  const second = await tabThatWaitsForAnApproval();

  await first.tab.sends({ type: "inline-withdraw" });

  assert.notEqual(first.port, second.port);
  assert.ok(first.port.disconnected);
  assert.ok(!second.port.disconnected);
  assert.equal(first.tab.box, null);
  assert.deepEqual(first.tab.filledWith, []);
});

test("묻고 있는 탭의 누름은 다시 묻지 않고 상자를 그대로 보인다", async () => {
  const { tab, port } = await tabThatWaitsForAnApproval();

  await tab.presses();

  assert.equal(computer.lastAsking(), port);
  assert.equal(port.posted.length, 1);
  assert.deepEqual(tab.box, waiting(textOfAnApproval));
});

test("받은 계정은 채우는 코드에 물은 출처와 함께 넘어가고, 저장소와 메시지에는 없으며, 금고는 잠긴 채다", async () => {
  const { tab, port } = await tabThatWaitsForAnApproval();

  await computer.says(login);

  assert.deepEqual(tab.filledWith, [
    [
      shop,
      { username: "main", password: "password of 본점", kind: "kept" },
      "another-device",
    ],
  ]);
  assert.equal(tab.box, null);
  assert.ok(port.disconnected);
  assert.ok(!session.data.has("dek"));
  const kept = JSON.stringify([
    [...session.data],
    [...local.data],
    computer.messagesToThePages,
  ]);
  for (const secret of ["main", "password of 본점"])
    assert.ok(!kept.includes(secret));
});

test("아이디가 없는 계정은 빈 아이디로 넘어간다", async () => {
  const { tab } = await tabThatWaitsForAnApproval();

  await computer.says({ ...login, username: null });

  assert.deepEqual(tab.filledWith, [
    [
      shop,
      { username: "", password: "password of 본점", kind: "kept" },
      "another-device",
    ],
  ]);
});

test("채우는 순간에 다른 출처를 보이는 탭에서는 물음이 상자 없이 끝난다", async () => {
  const { tab, port } = await tabThatWaitsForAnApproval();
  tab.resultOfTheFill = { ok: false, reason: "origin-changed" };

  await computer.says(login);

  assert.equal(tab.box, null);
  assert.ok(port.disconnected);
});

test("채울 입력창이 없으면 상자가 그렇다고 말하고, 다음 누름은 다시 묻는다", async () => {
  for (const reason of [
    "no-fields",
    "no-password-field",
    "new-password-alone",
  ] as const) {
    const { tab, port } = await tabThatWaitsForAnApproval();
    tab.resultOfTheFill = { ok: false, reason };

    await computer.says(login);

    assert.deepEqual(
      tab.box,
      ended(
        "이 페이지에 채울 입력창이 없어요. 로그인 화면에서 다시 눌러 주세요",
      ),
    );
    await tab.presses();
    assert.notEqual(computer.lastAsking(), port);
  }
});

test("같은 출처의 로그인 화면으로 넘어가면 다 읽은 뒤에 그 페이지에 상자가 서고, 물음은 이어진다", async () => {
  const { tab, port } = await tabThatWaitsForAnApproval();
  tab.boxes.length = 0;

  await tab.beginsToLoad(`${shop}/member/login`);
  assert.deepEqual(tab.boxes, []);
  await tab.hasLoaded();

  assert.deepEqual(tab.box, waiting(textOfAnApproval));
  assert.ok(!port.disconnected);
});

test("탭이 닫히거나 떠나거나 로그인 화면이 없는 페이지를 다 읽으면 물음은 끝난다", async () => {
  const ways = [
    (tab: TabOfTheTests) => tab.closes(),
    (tab: TabOfTheTests) => tab.beginsToLoad("https://other.example.com/"),
    (tab: TabOfTheTests) => tab.beginsToLoad(`${shop}:8443/login`),
    (tab: TabOfTheTests) => tab.beginsToLoad(undefined),
    async (tab: TabOfTheTests) => {
      tab.holdsAForm = false;
      await tab.opens(`${shop}/orders`);
    },
  ];
  for (const leaves of ways) {
    const { tab, port } = await tabThatWaitsForAnApproval();

    await leaves(tab);

    assert.ok(port.disconnected, leaves.toString());
    assert.deepEqual(tab.filledWith, []);
  }
});

test("다시 보인 페이지는 이어지는 물음의 상자만 받는다", async () => {
  const { tab } = await tabThatWaitsForAnApproval();
  await tab.sends({ type: "inline-shown-again" });
  assert.deepEqual(tab.boxes.slice(-2), [
    waiting(textOfAnApproval),
    waiting(textOfAnApproval),
  ]);

  await computer.says(refusal);
  const before = tab.boxes.length;
  await tab.sends({ type: "inline-shown-again" });

  assert.equal(tab.boxes.length, before);
});

test("끝난 이유는 10분 동안 그대로 보이고, 같은 출처의 다음 로그인 화면에는 상자가 없다", async (t) => {
  const { tab } = await tabThatWaitsForAnApproval();
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"] });
  await computer.says(refusal);
  const before = tab.boxes.length;

  t.mock.timers.tick(10 * 60 * 1000);
  await quiet();

  assert.equal(tab.boxes.length, before);
  assert.deepEqual(tab.box, ended(refusal.message));

  await tab.opens(`${shop}/member/login`);

  assert.equal(tab.boxes.length, before);
});

test("금고가 열리면 모든 탭의 물음이 끝나고 상자가 없어진다", async () => {
  const first = await tabThatWaitsForAnApproval();
  const second = await tabThatWaitsForAnApproval();

  await openTheVault();

  for (const { tab, port } of [first, second]) {
    assert.ok(port.disconnected);
    assert.equal(tab.box, null);
  }
});

const endsThatOpenThePopup = [
  [
    "not-connected",
    "이 컴퓨터의 명령 연결이 끊겼어요. 금고를 잠금 해제해 채워 주세요",
  ],
  [
    "server-not-reached",
    "승인을 청할 서버에 연결하지 못했어요. 금고를 잠금 해제해 채워 주세요",
  ],
  ["unknown-type", textOfAnEarlierVersion],
  ["bad-request", textOfAnEarlierVersion],
] as const;

test("사람이 이 컴퓨터에서 풀어야 하는 끝에서는 상자가 이유를 말하고 팝업이 열린다", async () => {
  for (const [error, text] of endsThatOpenThePopup) {
    computer.popupsOpened = 0;
    const { tab } = await tabThatWaitsForAnApproval();

    await computer.says({
      ok: false,
      error,
      message: text === textOfAnEarlierVersion ? "요청의 형식이 달라요" : text,
    });

    assert.deepEqual(tab.box, ended(text), error);
    assert.equal(computer.popupsOpened, 1, error);
  }
});

const pressesThatOpenThePopup = {
  "잠긴 금고의 아이콘": async () => {
    const tab = new TabOfTheTests(`${shop}/login`);
    await tab.sends({ type: "inline-unlock" });
    return tab;
  },
  "팝업을 여는 끝으로 끝난 물음": async () => {
    const { tab } = await tabThatWaitsForAnApproval();
    const [, [error, message]] = endsThatOpenThePopup;
    await computer.says({ ok: false, error, message });
    return tab;
  },
};

test("누름이 연 팝업은 누른 탭을 한 번만 가져간다", async () => {
  for (const [name, press] of Object.entries(pressesThatOpenThePopup)) {
    const { id } = await press();

    assert.equal(await takeTheTabOfThePress(), id, name);
    assert.equal(await takeTheTabOfThePress(), null, name);
  }
});

test("누름과 팝업 사이에 남는 것은 누른 탭의 번호뿐이고, 페이지의 주소와 로그인은 없다", async () => {
  for (const [name, press] of Object.entries(pressesThatOpenThePopup)) {
    session.data.clear();

    const { id } = await press();

    assert.deepEqual([...session.data.values()], [id], name);
  }
});

test("팝업이 열리지 않은 누름은 다음 팝업에 탭을 남기지 않는다", async () => {
  computer.opensNoPopup = true;
  for (const [name, press] of Object.entries(pressesThatOpenThePopup)) {
    await press();

    assert.equal(await takeTheTabOfThePress(), null, name);
  }
});

test("그 밖의 끝에서는 상자가 호스트의 글을 보이고 팝업은 열리지 않는다", async () => {
  const errors = [
    "device-refused",
    "device-did-not-answer",
    "device-cannot-give",
    "answer-not-opened",
    "device-not-asked",
    "connection-ended",
    "screen-locked",
    "minutes-out-of-range",
    "older-process",
    "not-recorded",
    "failed",
  ];
  for (const error of errors) {
    const { tab, port } = await tabThatWaitsForAnApproval();

    await computer.says({ ok: false, error, message: `글 ${error}` });

    assert.deepEqual(tab.box, ended(`글 ${error}`));
    assert.ok(port.disconnected);
    assert.deepEqual(tab.filledWith, []);
  }
  assert.equal(computer.popupsOpened, 0);
});

test("명령이 다른 계정에만 연결된 컴퓨터에서 어느 기기에도 계정이 없으면, 아직 묻지 않은 이 컴퓨터의 금고를 열도록 팝업이 열린다", async () => {
  const text = "답한 기기의 금고에 이 사이트의 계정이 없어요";
  connection.answer = notConnected;
  connection.ofFurtherAccounts.set("집", connected);
  const { tab } = await tabThatWaitsForAnApproval();

  await computer.says({
    ok: false,
    error: "device-cannot-give",
    message: text,
  });

  assert.deepEqual(tab.box, ended(text));
  assert.equal(computer.popupsOpened, 1);
});

test("호스트가 답 없이 끝나면 상자가 계정을 받지 못했다고 하고 팝업은 열리지 않는다", async () => {
  const { tab, port } = await tabThatWaitsForAnApproval();

  port.drop();
  await quiet();

  assert.deepEqual(tab.box, ended(textWithoutALogin));
  assert.equal(computer.popupsOpened, 0);
});

test("이유를 보인 뒤의 누름은 새로 묻고 상자는 기다리는 글로 바뀐다", async () => {
  const { tab, port } = await tabThatWaitsForAnApproval();
  await computer.says({ ...refusal, error: "device-did-not-answer" });

  await tab.presses();

  assert.notEqual(computer.lastAsking(), port);
  assert.deepEqual(tab.box, waiting(textBeforeAnEvent));
});

test("페이지를 읽는 동안 끝난 이유는 다 읽은 뒤에 그 페이지에 보인다", async () => {
  const { tab } = await tabThatWaitsForAnApproval();
  await tab.beginsToLoad(`${shop}/login`);
  await computer.says(refusal);

  await tab.hasLoaded();

  assert.deepEqual(tab.box, ended(refusal.message));
});

test("묻는 동안에는 설치된 업데이트로 다시 로드하지 않고, 끝난 뒤의 첫 확인에서 다시 로드한다", async () => {
  const { tab } = await tabThatWaitsForAnApproval();
  const another = new TabOfTheTests("https://mail.example.com/");
  computer.installedVersion = "1.2.0";
  const reloads = computer.reloads;

  await another.sends({ type: "inline-status" });
  assert.equal(computer.reloads, reloads);
  await tab.sends({ type: "inline-withdraw" });
  await another.sends({ type: "inline-status" });

  assert.equal(computer.reloads, reloads + 1);
});
