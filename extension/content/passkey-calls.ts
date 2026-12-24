import { numberOfACall, pixelRatio } from "chrome-vault/src/kinds-of-numbers";

(() => {
  const nameOfThePort = "vault-passkeys";
  const second = 1000;
  const minute = 60 * second;
  const shortestWait = 5 * minute;
  const longestWait = 10 * minute;
  const longestDrawing = 2 * second;
  const timeBetweenLooks = second / 4;
  const styleOfTheElement =
    "all: initial !important; display: block !important; position: fixed !important; inset: 0 !important; margin: auto !important; width: 400px !important; max-width: 100% !important; height: 440px !important; max-height: 100% !important; box-sizing: border-box !important;";
  const styleOfTheDialog =
    `${styleOfTheElement} overflow: hidden !important; border-radius: 12px !important; box-shadow: 0 8px 40px rgb(0 0 0 / 0.35) !important;` as const;
  const styleOfTheFrame =
    "all: initial !important; display: block !important; width: 100% !important; height: 100% !important; border: 0 !important;";

  type Reply = (outcome: VaultPasskeyOutcome) => void;

  interface ElementOfTheQuestion {
    isWhole: () => boolean;
    remove: () => void;
  }

  const toTheBrowser = { kind: "browser" } satisfies VaultPasskeyOutcome;

  function isAlive() {
    try {
      return Boolean(chrome.runtime?.id);
    } catch {
      return false;
    }
  }

  function isShown() {
    return document.visibilityState === "visible";
  }

  function isOfOneOrigin() {
    return Array.from(location.ancestorOrigins).every(
      (origin) => origin === location.origin,
    );
  }

  function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
  }

  function timeOf(timeout: unknown) {
    return typeof timeout === "number" && Number.isFinite(timeout)
      ? Math.min(Math.max(timeout, shortestWait), longestWait)
      : shortestWait;
  }

  function elementOver(page: Document, token: string, onEscape: () => void) {
    const view = page.defaultView ?? window;
    const element = page.createElement("vault-passkey-question");
    const root = element.attachShadow({ mode: "closed" });
    const dialog = page.createElement("dialog");
    const frame = page.createElement("iframe");
    element.style.cssText = styleOfTheElement;
    dialog.style.cssText = styleOfTheDialog;
    frame.style.cssText = styleOfTheFrame;
    dialog.ariaLabel = "Chrome Vault";
    frame.title = "Chrome Vault";
    frame.src = chrome.runtime.getURL("popup/passkey-question.html");
    const tellTheQuestion = () => {
      const { devicePixelRatio: ratio } = view;
      if (!pixelRatio.is(ratio)) return;
      frame.contentWindow?.postMessage(
        { token, pixelRatio: ratio } satisfies VaultMessageToTheQuestion,
        "*",
      );
    };
    frame.addEventListener("load", () => {
      tellTheQuestion();
      frame.focus();
    });
    view.addEventListener("resize", tellTheQuestion);
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      onEscape();
    });
    dialog.append(frame);
    root.append(dialog);
    page.documentElement.append(element);
    dialog.showModal();
    return {
      isWhole: () => element.isConnected && dialog.matches(":modal"),
      remove: () => {
        view.removeEventListener("resize", tellTheQuestion);
        dialog.close();
        element.remove();
      },
    } satisfies ElementOfTheQuestion;
  }

  function waitForThePerson(call: unknown, timeout: unknown, reply: Reply) {
    const token = crypto.randomUUID();
    let background: chrome.runtime.Port | undefined;
    let element: ElementOfTheQuestion | undefined;
    let isOver = false;

    function say(message: VaultMessageOfTheCaller) {
      try {
        background?.postMessage(message);
      } catch {
        return;
      }
    }

    const tellTheVisibility = () =>
      say({ type: "visibility", isShown: isShown() });
    const tellTheEscape = () => say({ type: "end", by: "escape" });
    const leave = () => finish({ kind: "error", error: "NotAllowedError" });

    const looks = setInterval(() => {
      if (!isAlive()) finish(toTheBrowser);
      else if (element?.isWhole() === false)
        say({ type: "end", by: "removal" });
    }, timeBetweenLooks);
    const drawing = setTimeout(() => finish(toTheBrowser), longestDrawing);
    const wait = setTimeout(
      () => say({ type: "end", by: "time" }),
      timeOf(timeout),
    );
    document.addEventListener("visibilitychange", tellTheVisibility);
    addEventListener("pagehide", leave);

    function finish(outcome: VaultPasskeyOutcome) {
      if (isOver) return;
      isOver = true;
      clearInterval(looks);
      clearTimeout(drawing);
      clearTimeout(wait);
      document.removeEventListener("visibilitychange", tellTheVisibility);
      removeEventListener("pagehide", leave);
      element?.remove();
      reply(outcome);
      if (isAlive()) background?.disconnect();
    }

    function take(message: VaultMessageToTheCaller) {
      if (isOver) return;
      if (message.type === "drawn") clearTimeout(drawing);
      else if (message.type === "settled") finish(message.outcome);
      else if (window.top)
        element ??= elementOver(window.top.document, token, tellTheEscape);
    }

    function connect() {
      try {
        background = chrome.runtime.connect({ name: "passkey-call" });
      } catch {
        finish(toTheBrowser);
        return;
      }
      background.onMessage.addListener(take);
      background.onDisconnect.addListener(() => {
        const hasNoBackground = chrome.runtime.lastError !== undefined;
        if (isOver) return;
        if (hasNoBackground) finish(toTheBrowser);
        else connect();
      });
      say({
        type: "begin",
        token,
        call,
        isShown: isShown(),
        isStanding: element !== undefined,
      });
    }

    connect();
    return { takeBack: () => say({ type: "end", by: "abort" }) };
  }

  async function canAnswer() {
    if (!isOfOneOrigin()) return false;
    try {
      return (
        true ===
        (await chrome.runtime.sendMessage({ type: "passkey-can-answer" }))
      );
    } catch {
      return false;
    }
  }

  function listenToThePage(port: MessagePort) {
    const calls = new Map<
      VaultNumberOfACall,
      ReturnType<typeof waitForThePerson>
    >();
    const tell = (message: VaultMessageToThePage) => port.postMessage(message);
    port.addEventListener("message", ({ data }: MessageEvent<unknown>) => {
      if (!isRecord(data) || !numberOfACall.is(data.number)) return;
      const { type, number, call, timeout } = data;
      if (type === "abort") calls.get(number)?.takeBack();
      if (type === "can-answer")
        void canAnswer().then((answer) =>
          tell({ type: "can-answer", number, canAnswer: answer }),
        );
      if (type !== "call") return;
      const reply = (outcome: VaultPasskeyOutcome) => {
        calls.delete(number);
        tell({ type: "outcome", number, outcome });
      };
      if (isOfOneOrigin())
        calls.set(number, waitForThePerson(call, timeout, reply));
      else reply(toTheBrowser);
    });
    port.start();
  }

  addEventListener(nameOfThePort, (event) => {
    if (!isAlive() || !(event instanceof MessageEvent)) return;
    const [port] = event.ports;
    if (!port) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    listenToThePage(port);
  });
})();
