import { callHost, isAppUpdateStatus } from "chrome-vault/src/host";
import type { AppUpdateStatus } from "chrome-vault/src/host";
import { moment } from "chrome-vault/src/kinds-of-numbers";
import type { Moment } from "chrome-vault/src/kinds-of-numbers";

export type { AppUpdateStatus };

export interface AppUpdateApply {
  at: Moment;
  ok: boolean;
  message: string;
}

export const APPLY_KEY = "appUpdateApply";

export async function fetchStatus(refresh: boolean) {
  const r = await callHost({ type: "update-status", refresh });
  if (!r.update)
    throw new Error(
      "vault 앱이 업데이트 상태를 보내지 않았어요. 앱이 옛 버전일 수 있어요",
    );
  return r.update;
}

export async function apply() {
  let result: AppUpdateApply;
  try {
    const r = await callHost({ type: "update-apply" });
    result = {
      at: moment.of(Date.now()),
      ok: true,
      message:
        `${r.update?.latest ?? "새 버전"} 설치를 시작했어요. 관리자 확인 창이 열리면 허용해 주세요. 설치가 끝나면 확장은 다음에 쓸 때 스스로 새 버전으로 바뀌어요` as const,
    };
  } catch (err) {
    result = {
      at: moment.of(Date.now()),
      ok: false,
      message: err instanceof Error ? err.message : String(err),
    };
  }
  await chrome.storage.session.set({ [APPLY_KEY]: result });
  return result;
}

export type AppUpdateMessage =
  | { type: "app-update-status"; refresh?: boolean }
  | { type: "app-update-apply" };

const isAppUpdateType = (type: unknown) =>
  type === "app-update-status" || type === "app-update-apply";

export const isAppUpdateMessage = (m: unknown): m is AppUpdateMessage =>
  typeof m === "object" && m !== null && "type" in m && isAppUpdateType(m.type);

export async function handleAppUpdateMessage(m: AppUpdateMessage) {
  if (m.type === "app-update-status")
    return { ok: true, update: await fetchStatus(Boolean(m.refresh)) };
  return { ok: true, result: await apply() };
}

const NO_REPLY = "확장이 응답하지 않아요. 화면을 닫고 다시 열어 주세요";

const textOf = (value: unknown) =>
  typeof value === "string" ? value : undefined;

const isAppUpdateApply = (value: unknown): value is AppUpdateApply =>
  typeof value === "object" &&
  value !== null &&
  "at" in value &&
  moment.is(value.at) &&
  "ok" in value &&
  typeof value.ok === "boolean" &&
  "message" in value &&
  typeof value.message === "string";

async function call(message: AppUpdateMessage) {
  const reply = await chrome.runtime.sendMessage<AppUpdateMessage, unknown>(
    message,
  );
  if (!reply) throw new Error(NO_REPLY);
  if (typeof reply !== "object" || !("ok" in reply) || !reply.ok) {
    throw new Error(
      typeof reply === "object" && "error" in reply
        ? textOf(reply.error)
        : undefined,
    );
  }
  return reply;
}

function updateOf(reply: object) {
  if ("update" in reply && isAppUpdateStatus(reply.update)) return reply.update;
  throw new Error(NO_REPLY);
}

function resultOf(reply: object) {
  if ("result" in reply && isAppUpdateApply(reply.result)) return reply.result;
  throw new Error(NO_REPLY);
}

export const requestStatus = (refresh = false) =>
  call({ type: "app-update-status", refresh }).then(updateOf);

export const requestApply = () =>
  call({ type: "app-update-apply" }).then(resultOf);

export async function lastApply() {
  const stored = await chrome.storage.session.get(APPLY_KEY);
  const recent = stored[APPLY_KEY];
  return isAppUpdateApply(recent) ? recent : null;
}

export function bannerText(s: AppUpdateStatus | null) {
  if (!s || !s.available || s.error) return null;
  return `새 버전이 있어요 (${s.latest}, 지금 ${s.current})` as const;
}

export function summary(s: AppUpdateStatus) {
  if (s.error) return s.error;
  const news = bannerText(s);
  if (news !== null) return news;
  return `최신 버전이에요 (${s.current})` as const;
}

export const needsToken = (s: AppUpdateStatus) =>
  /vault update source --token/.test(s.error);
