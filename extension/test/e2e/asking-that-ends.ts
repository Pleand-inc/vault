import type {
  LoginOfAnotherDevice,
  RefusalOfALogin,
} from "chrome-vault/src/asking-of-a-login";
import type { HostRequest } from "chrome-vault/src/host";
import type { ChangingBrowser } from "chrome-vault/test/e2e/changing-browser";

export interface EndOfAnAsking {
  said: LoginOfAnotherDevice | RefusalOfALogin;
  furtherVaults: string[];
}

export const titleThatAsks = "vault: 눌러서 다른 기기의 계정으로 채우기";
export const textBeforeAnEvent = "계정을 가져오고 있어요";

export async function connectCommandsWhoseAskingEndsWith(
  end: EndOfAnAsking,
  chromium: ChangingBrowser,
) {
  const script = await chromium.script();
  await script.evaluate(({ said, furtherVaults }) => {
    const { sendNativeMessage } = chrome.runtime;
    const [connectedVault] = furtherVaults;
    Object.assign(chrome.runtime, {
      sendNativeMessage: async (host: string, sent: HostRequest) => {
        if (sent.type === "further-list") return { ok: true, furtherVaults };
        if (sent.type !== "asking-device-status")
          return Promise.resolve<unknown>(sendNativeMessage(host, sent));
        const device =
          sent.furtherVault === connectedVault ? "the asking device" : null;
        return { ok: true, installed: true, device };
      },
      connectNative: () => {
        const listeners = new Array<(message: unknown) => void>();
        return {
          onMessage: { addListener: listeners.push.bind(listeners) },
          onDisconnect: { addListener: () => undefined },
          disconnect: () => undefined,
          postMessage: ({ type }: HostRequest) => {
            if (type !== "login-ask") return;
            addEventListener(
              "end-of-the-asking",
              () => {
                for (const listen of listeners) listen(said);
              },
              { once: true },
            );
          },
        };
      },
    });
  }, end);
}

export async function endTheAskingIn(chromium: ChangingBrowser) {
  const script = await chromium.script();
  await script.evaluate(() => dispatchEvent(new Event("end-of-the-asking")));
}
