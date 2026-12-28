import assert from "node:assert/strict";
import { test } from "node:test";

import {
  apply,
  bannerText,
  fetchStatus,
  isAppUpdateMessage,
  lastApply,
  needsToken,
  summary,
} from "chrome-vault/src/app-update";
import type { AppUpdateStatus } from "chrome-vault/src/app-update";

const base = {
  current: "1.1.22",
  latest: "1.1.22",
  available: false,
  checkedAt: "2026-10-26T09:00:00Z",
  source: "github:Pleand-inc/vault",
  error: "",
} satisfies AppUpdateStatus;

test("팝업 띠: 서명된 새 버전이 있을 때만 보인다", () => {
  const cases = [
    {
      name: "새 버전",
      s: { ...base, latest: "1.1.25", available: true },
      want: "새 버전이 있어요 (1.1.25, 지금 1.1.22)",
    },
    { name: "최신", s: base, want: null },
    {
      name: "확인 실패는 팝업에 띄우지 않는다",
      s: { ...base, error: "연결할 수 없습니다" },
      want: null,
    },
    {
      name: "오류가 있으면 available 이 잘못 와도 띄우지 않는다",
      s: { ...base, available: true, latest: "1.1.25", error: "x" },
      want: null,
    },
    { name: "호스트가 답하지 않음", s: null, want: null },
  ];
  for (const c of cases) assert.equal(bannerText(c.s), c.want, c.name);
});

test("설정 요약과 토큰 안내", () => {
  assert.equal(summary(base), "최신 버전이에요 (1.1.22)");
  assert.equal(
    summary({ ...base, latest: "1.1.25", available: true }),
    "새 버전이 있어요 (1.1.25, 지금 1.1.22)",
  );
  assert.equal(
    summary({ ...base, error: "이 빌드에는 업데이트 서명 공개키가 없습니다" }),
    "이 빌드에는 업데이트 서명 공개키가 없습니다",
  );
  assert.equal(
    needsToken({
      ...base,
      error:
        "… 비공개 저장소라면 읽기 토큰이 필요합니다: vault update source --token",
    }),
    true,
    "crates/vault-update/src/github.rs 가 비공개 저장소에서 토큰이 없을 때 내는 문구의 끝부분",
  );
  assert.equal(needsToken({ ...base, error: "연결할 수 없습니다" }), false);
});

test("서비스 워커가 받는 메시지는 두 가지뿐이다", () => {
  assert.equal(isAppUpdateMessage({ type: "app-update-status" }), true);
  assert.equal(isAppUpdateMessage({ type: "app-update-apply" }), true);
  assert.equal(
    isAppUpdateMessage({ type: "update-check" }),
    false,
    "확장 다시 로드 확인과 섞이지 않는다",
  );
  assert.equal(isAppUpdateMessage({ type: "share-send" }), false);
  assert.equal(isAppUpdateMessage(null), false);
});

function fakeServiceWorker(hostReply: () => Promise<object>) {
  const session = new Map<string, unknown>();
  Object.assign(globalThis, {
    chrome: {
      runtime: { sendNativeMessage: hostReply },
      storage: {
        session: {
          set: async (items: Record<string, unknown>) => {
            for (const [key, value] of Object.entries(items))
              session.set(key, value);
          },
          get: async (key: string) =>
            session.has(key) ? { [key]: session.get(key) } : {},
        },
      },
    },
  });
}

const tokenIsNeededAfter = async (error: string) => {
  fakeServiceWorker(async () => ({ ok: true, update: { ...base, error } }));
  return needsToken(await fetchStatus(false));
};

test("토큰 안내: 접근이 막혔다는 호스트의 오류가 vault update source --token 을 대면 토큰이 필요하다고 보고, 토큰을 대지 않는 오류에는 그러지 않는다", async () => {
  assert.equal(
    await tokenIsNeededAfter(
      "업데이트 저장소(https://updates.example.com/)가 접근을 막았습니다. 인증 토큰이 없거나 틀렸거나 만료되었습니다. 설치 파일로 새 버전을 한 번 설치하거나, 관리자에게 받은 토큰을 넣으세요: vault update source --token",
    ),
    true,
  );
  assert.equal(
    await tokenIsNeededAfter(
      "이 빌드에는 업데이트 출처가 없습니다. 출처를 정하려면: vault update source <출처>",
    ),
    false,
  );
});

test("apply: 설치를 요청한 결과를 남겨, 팝업이 다시 열려도 lastApply 로 읽는다", async () => {
  fakeServiceWorker(async () => ({
    ok: true,
    update: { ...base, latest: "1.1.25", available: true, stage: "launched" },
  }));
  assert.equal(await lastApply(), null);
  const result = await apply();
  assert.equal(result.ok, true);
  assert.match(result.message, /^1\.1\.25 설치를 시작했어요/);
  assert.deepEqual(await lastApply(), result);
});

test("apply: 호스트가 거절하면 그 문구를 결과로 남긴다", async () => {
  fakeServiceWorker(async () => ({
    ok: false,
    error: "update-failed",
    message: "서명이 맞지 않습니다",
  }));
  const result = await apply();
  assert.deepEqual(
    { ok: result.ok, message: result.message },
    { ok: false, message: "서명이 맞지 않습니다" },
  );
  assert.deepEqual(await lastApply(), result);
});

test("fetchStatus: 업데이트 상태를 보내지 않는 옛 호스트면 오류", async () => {
  fakeServiceWorker(async () => ({ ok: true }));
  await assert.rejects(fetchStatus(false), /앱이 옛 버전일 수 있어요/);
});
