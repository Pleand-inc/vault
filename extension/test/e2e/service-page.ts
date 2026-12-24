export type KindOfACall = "create" | "get";

export interface GivenByACall {
  value?: unknown;
  isOfTheBrowser?: boolean;
  error?: string;
  message?: string;
  isTheReason?: boolean;
}

export interface CallOfTheBrowser {
  kind: KindOfACall;
  isTheAskOfThePage: boolean;
  focused: string;
  elements: unknown;
}

export interface BeforeTheExtension {
  isAvailable: () => Promise<boolean>;
  capabilities:
    | (() => Promise<PublicKeyCredentialClientCapabilities>)
    | undefined;
  functions: Record<string, unknown>;
}

interface KindOfCredentials {
  isUserVerifyingPlatformAuthenticatorAvailable: () => Promise<boolean>;
  getClientCapabilities?: () => Promise<PublicKeyCredentialClientCapabilities>;
}

export interface ServiceInThePage {
  isTheBrowserWaiting?: boolean;
  before: BeforeTheExtension;
  answers: unknown[];
  outcomes: (GivenByACall | null)[];
  asks: unknown[];
  callsOfTheBrowser: CallOfTheBrowser[];
  controllers: AbortController[];
  messages: string[];
  start: (kind: KindOfACall, asked: string) => unknown;
}

declare global {
  interface Window {
    service: ServiceInThePage;
  }
}

export function putTheServiceIn(isWithoutTheBrowser: boolean) {
  const service = {
    answers: new Array<unknown>(),
    outcomes: new Array<GivenByACall | null>(),
    asks: new Array<unknown>(),
    callsOfTheBrowser: new Array<CallOfTheBrowser>(),
    controllers: new Array<AbortController>(),
    messages: new Array<string>(),
  } satisfies Omit<ServiceInThePage, "start" | "before">;
  putIn(isSecureContext ? PublicKeyCredential : undefined);
  addEventListener("message", ({ data }) =>
    service.messages.push(JSON.stringify(data)),
  );

  function putIn(kind?: KindOfCredentials) {
    window.service = {
      ...service,
      start,
      before: {
        isAvailable:
          kind?.isUserVerifyingPlatformAuthenticatorAvailable ??
          (async () => false),
        capabilities: kind?.getClientCapabilities,
        functions: Object.fromEntries(
          Object.getOwnPropertyNames(kind ?? {})
            .map((name) => [name, Reflect.get(kind ?? {}, name)] as const)
            .filter(([, member]) => typeof member === "function"),
        ),
      },
    };
  }

  function keepTheAsk(given: unknown) {
    const controller = new AbortController();
    const options =
      typeof given === "object" && given !== null
        ? { signal: controller.signal, ...given }
        : undefined;
    service.outcomes.push(null);
    service.asks.push(options);
    service.controllers.push(controller);
    return { controller, options };
  }

  function start(kind: KindOfACall, asked: string) {
    const number = service.outcomes.length;
    const { controller, options } = keepTheAsk(
      JSON.parse(asked, (_, value: unknown) =>
        typeof value === "object" && value !== null && "bytes" in value
          ? Uint8Array.from(atob(String(value.bytes)), (letter) =>
              letter.charCodeAt(0),
            ).buffer
          : value,
      ),
    );
    navigator.credentials[kind](options).then(
      (value) => {
        service.answers[number] = value;
        service.outcomes[number] =
          value !== null && "isOfTheBrowser" in value
            ? { isOfTheBrowser: true }
            : {
                value:
                  value instanceof PublicKeyCredential ? value.toJSON() : value,
              };
      },
      (error: unknown) => {
        service.outcomes[number] = {
          error: error instanceof Error ? error.name : String(error),
          message: error instanceof Error ? error.message : "",
          isTheReason: error === controller.signal.reason,
        };
      },
    );
    return number;
  }

  if (!isSecureContext) return;
  for (const kind of ["create", "get"] as const) {
    const ofTheBrowser = navigator.credentials[kind].bind(
      navigator.credentials,
    );
    Object.defineProperty(navigator.credentials, kind, {
      configurable: true,
      writable: true,
      value: async (options: CredentialCreationOptions) => {
        service.callsOfTheBrowser.push({
          kind,
          isTheAskOfThePage: service.asks.includes(options),
          focused: document.activeElement?.id ?? "",
          elements: document.querySelectorAll("vault-passkey-question").length,
        });
        if (window.service.isTheBrowserWaiting)
          await new Promise(() => undefined);
        return isWithoutTheBrowser
          ? { isOfTheBrowser: true }
          : ofTheBrowser(options);
      },
    });
  }
}
