import { HOST_NAME } from "chrome-vault/src/host";
import type { HostRequest } from "chrome-vault/src/host";
import { z } from "chrome-vault/src/schemas";

const wait = z.object({
  event: z.enum(["login-waits-for-its-turn", "login-waits-for-an-approval"]),
});

const login = z.object({
  ok: z.literal(true),
  username: z.string().nullable(),
  password: z.string(),
});

const refusal = z.object({
  ok: z.literal(false),
  error: z.string(),
  message: z.string(),
});

const saidByTheHost = z.union([wait, login, refusal]);

export type WaitOfAnAsking = z.infer<typeof wait>["event"];

export type LoginOfAnotherDevice = z.infer<typeof login>;

export type RefusalOfALogin = z.infer<typeof refusal>;

export interface ListenerToAnAsking {
  waits: (event: WaitOfAnAsking) => void;
  gets: (login: LoginOfAnotherDevice) => void;
  isRefused: (refusal: RefusalOfALogin) => void;
  getsNoAnswer: () => void;
}

export function askTheHostForALogin(
  page: string,
  listener: ListenerToAnAsking,
) {
  const port = chrome.runtime.connectNative(HOST_NAME);
  port.onMessage.addListener((message: unknown) => {
    const { data: said } = saidByTheHost.safeParse(message);
    if (said === undefined) listener.getsNoAnswer();
    else if ("event" in said) listener.waits(said.event);
    else if (said.ok) listener.gets(said);
    else listener.isRefused(said);
  });
  port.onDisconnect.addListener(() => {
    console.warn(chrome.runtime.lastError?.message);
    listener.getsNoAnswer();
  });
  port.postMessage({ type: "login-ask", page } satisfies HostRequest);
  return { withdraw: () => port.disconnect() };
}

export type AskingOfTheHost = ReturnType<typeof askTheHostForALogin>;
