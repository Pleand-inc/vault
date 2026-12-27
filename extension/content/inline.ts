(() => {
  if (globalThis.vaultInlineStarted) return;
  globalThis.vaultInlineStarted = true;

  function removeLeftoversOfEarlierInstance() {
    for (const el of document.querySelectorAll(
      "vault-inline-icon, vault-inline-menu, vault-inline-box",
    ))
      el.remove();
  }
  removeLeftoversOfEarlierInstance();

  function alive() {
    try {
      return Boolean(chrome.runtime?.id);
    } catch {
      return false;
    }
  }

  function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === "object" && value !== null;
  }

  function isInlineState(value: unknown): value is VaultInlineState {
    const states = {
      locked: true,
      "asks-a-device": true,
      ready: true,
      none: true,
      disconnected: true,
      unsupported: true,
      reloading: true,
      error: true,
    } satisfies Record<VaultInlineState, true>;
    return typeof value === "string" && Object.hasOwn(states, value);
  }

  function isCandidate(value: unknown): value is VaultCandidate {
    return (
      isRecord(value) &&
      typeof value.id === "string" &&
      typeof value.title === "string" &&
      typeof value.username === "string" &&
      (value.fillsTheNewPassword === undefined ||
        value.fillsTheNewPassword === true)
    );
  }

  function isOptionalText(value: unknown) {
    return value === undefined || typeof value === "string";
  }

  function isInlineStatus(answer: unknown): answer is VaultInlineStatus {
    return (
      isRecord(answer) &&
      typeof answer.ok === "boolean" &&
      isInlineState(answer.state) &&
      (answer.candidates === undefined ||
        (Array.isArray(answer.candidates) &&
          answer.candidates.every(isCandidate)))
    );
  }

  function isInlineResult(answer: unknown): answer is VaultInlineResult {
    return (
      isRecord(answer) &&
      typeof answer.ok === "boolean" &&
      (answer.state === undefined || isInlineState(answer.state)) &&
      isOptionalText(answer.reason) &&
      isOptionalText(answer.error)
    );
  }

  function isBox(value: unknown): value is VaultBox {
    return (
      isRecord(value) &&
      typeof value.text === "string" &&
      typeof value.isWaiting === "boolean"
    );
  }

  function isMessageToTheIcon(
    message: unknown,
  ): message is VaultMessageToTheIcon {
    return (
      isRecord(message) &&
      message.type === "asking-box" &&
      (message.box === null || isBox(message.box))
    );
  }

  async function send<Answer>(
    message: VaultInlineMessage,
    isAnswer: (answer: unknown) => answer is Answer,
  ) {
    const answer = await chrome.runtime
      .sendMessage<VaultInlineMessage, unknown>(message)
      .catch(() => undefined);
    return isAnswer(answer) ? answer : ({ ok: false, state: "error" } as const);
  }

  type FieldKind = "password" | "username";
  interface Icon {
    host: HTMLElement;
    kind: FieldKind;
    button: HTMLButtonElement;
  }

  const ICON = 20;
  const icons = new Map<HTMLInputElement, Icon>();
  let menu: { host: HTMLElement; input: HTMLInputElement } | undefined;
  let box: ReturnType<typeof makeBox> | undefined;
  let fieldOfTheBox: HTMLInputElement | undefined;
  let nextBoxTakesTheFocus = false;
  let hasTakenTheAsking = false;
  let status: VaultInlineStatus | undefined;
  let statusAt = 0;

  async function getStatus(force = false) {
    if (force || !status || Date.now() - statusAt > 5000) {
      status = await send({ type: "inline-status" }, isInlineStatus);
      statusAt = Date.now();
    }
    return status;
  }

  function forgetStatus() {
    status = undefined;
  }

  const textLike = new Set(["text", "email", "tel"]);

  function visible(el: HTMLInputElement) {
    if (el.disabled || el.readOnly) return false;
    const rect = el.getBoundingClientRect();
    if (rect.width < 40 || rect.height < 16) return false;
    const style = getComputedStyle(el);
    return style.visibility !== "hidden" && style.display !== "none";
  }

  function follows(a: Node, b: Node) {
    return Boolean(
      a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING,
    );
  }

  function loginFields() {
    const inputs = [...document.querySelectorAll("input")].filter(visible);
    const passwords = inputs.filter((el) => el.type === "password");
    const fields = passwords.map<[HTMLInputElement, FieldKind]>((el) => [
      el,
      "password",
    ]);
    for (const el of inputs) {
      if (!textLike.has(el.type)) continue;
      const declared = /\busername\b/.test(el.autocomplete);
      const textFieldJustBeforePasswordOfItsForm = passwords.some(
        (pw) =>
          (pw.form ?? document) === (el.form ?? document) &&
          follows(el, pw) &&
          !inputs.some(
            (other) =>
              other !== el &&
              textLike.has(other.type) &&
              follows(el, other) &&
              follows(other, pw),
          ),
      );
      if (declared || textFieldJustBeforePasswordOfItsForm)
        fields.push([el, "username"]);
    }
    return fields;
  }

  function ownOpacity(el: HTMLElement) {
    return Number(getComputedStyle(el).opacity || 1);
  }

  function opaque(host: HTMLElement) {
    let opacity = ownOpacity(host);
    for (let el = host.parentElement; el; el = el.parentElement)
      opacity *= ownOpacity(el);
    return opacity >= 0.9;
  }

  function pressedByKeyboard(event: MouseEvent) {
    return event.detail === 0;
  }

  function trustworthyClick(host: HTMLElement, event: MouseEvent) {
    if (!event.isTrusted || !opaque(host)) return false;
    if (pressedByKeyboard(event)) return true;
    const topmostAtClick = document.elementFromPoint(
      event.clientX,
      event.clientY,
    );
    return topmostAtClick === host;
  }

  function keepFocusInField(event: MouseEvent) {
    event.preventDefault();
  }

  const LOCK_SVG = `<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor"
    d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5Zm-3 8V7a3 3 0 1 1 6 0v3H9Zm3 4a1.6 1.6 0 0 1 .8 3v1.5h-1.6V17a1.6 1.6 0 0 1 .8-3Z"/></svg>`;

  function makeIcon(input: HTMLInputElement, kind: FieldKind) {
    const host = document.createElement("vault-inline-icon");
    host.style.cssText = `all:initial;position:absolute;z-index:2147483646;width:${ICON}px;height:${ICON}px;`;
    const root = host.attachShadow({ mode: "closed" });
    root.innerHTML = `<style>
      button{all:unset;box-sizing:border-box;width:${ICON}px;height:${ICON}px;border-radius:6px;display:grid;place-items:center;
        cursor:pointer;background:#4f46e5;color:#fff;box-shadow:0 1px 2px rgb(0 0 0/.25)}
      button[data-state=locked],button[data-state=asks-a-device]{background:#8b8b99}
      button:focus-visible{outline:2px solid #4f46e5;outline-offset:2px}
    </style>`;
    const button = document.createElement("button");
    button.type = "button";
    button.innerHTML = LOCK_SVG;
    root.append(button);
    button.addEventListener("mousedown", keepFocusInField);
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (!trustworthyClick(host, event)) return;
      nextBoxTakesTheFocus = pressedByKeyboard(event);
      void onIconClick(input);
    });
    document.documentElement.append(host);
    return { host, kind, button } satisfies Icon;
  }

  function whatAPressDoes(state: VaultInlineState) {
    if (state === "locked") return "vault: 눌러서 잠금 해제";
    if (state === "asks-a-device")
      return "vault: 눌러서 다른 기기의 계정으로 채우기";
    return "vault: 눌러서 채우기";
  }

  function setIconState(icon: Icon, state: VaultInlineState) {
    icon.button.dataset.state = state;
    icon.button.title = whatAPressDoes(state);
    icon.button.setAttribute("aria-label", icon.button.title);
  }

  function place(input: HTMLInputElement, host: HTMLElement) {
    const rect = input.getBoundingClientRect();
    host.style.left = `${rect.right + window.scrollX - ICON - 8}px`;
    host.style.top = `${rect.top + window.scrollY + (rect.height - ICON) / 2}px`;
  }

  function placeAll() {
    for (const [input, icon] of icons) place(input, icon.host);
    if (menu) placeMenu();
    if (box) placeBox();
  }

  async function scan() {
    const fields = loginFields();
    const present = new Set(fields.map(([el]) => el));
    for (const [input, icon] of icons) {
      if (!present.has(input) || !input.isConnected) {
        icon.host.remove();
        icons.delete(input);
      }
    }
    if (box) placeBox();
    if (!fields.length) return;

    const s = await getStatus();
    const show =
      s.state === "locked" ||
      s.state === "asks-a-device" ||
      (s.state === "ready" && (s.candidates?.length ?? 0) > 0);
    for (const [input, kind] of fields) {
      let icon = icons.get(input);
      if (!show) {
        icon?.host.remove();
        icons.delete(input);
        continue;
      }
      if (!icon) {
        icon = makeIcon(input, kind);
        icons.set(input, icon);
      }
      setIconState(icon, s.state);
      place(input, icon.host);
    }
  }

  function pageText() {
    const typed = [...icons.keys()]
      .filter((el) => el.type !== "password")
      .map((el) => el.value);
    return `${document.body?.innerText.slice(0, 20000) ?? ""}\n${typed.join("\n")}` as const;
  }

  const anyFieldFilled = () => [...icons.keys()].some((el) => el.value !== "");

  const candidateTypedInAField = (candidates: VaultCandidate[]) => {
    const typed = [...icons.keys()]
      .filter((el) => el.type !== "password")
      .map((el) => el.value.trim().toLowerCase());
    const found = candidates.find(
      (c) => c.username && typed.includes(c.username.toLowerCase()),
    );
    const isOfferedTwice =
      candidates.filter((c) => c.id === found?.id).length > 1;
    return isOfferedTwice ? undefined : found;
  };

  async function onIconClick(input: HTMLInputElement) {
    closeMenu();
    const s = await getStatus(true);
    if (s.state === "locked") {
      await send({ type: "inline-unlock" }, isInlineResult);
      return;
    }
    if (s.state === "asks-a-device") {
      fieldOfTheBox = input;
      hasTakenTheAsking = true;
      const result = await send({ type: "inline-ask" }, isInlineResult);
      if (!result.ok) forgetStatus();
      return;
    }
    const candidates = s.candidates ?? [];
    if (s.state !== "ready" || !candidates.length) {
      await scan();
      return;
    }
    const switchingAccount = candidates.length > 1 && anyFieldFilled();
    if (switchingAccount) {
      openMenu(input, candidates, candidateTypedInAField(candidates)?.id);
      return;
    }
    const chosen = vaultChooseCandidate(candidates, pageText());
    if (chosen) {
      await fill(chosen);
      return;
    }
    openMenu(input, candidates);
  }

  async function fill({ id, fillsTheNewPassword }: VaultCandidate) {
    closeMenu();
    const result = await send(
      {
        type: "inline-fill",
        entryId: id,
        ...(fillsTheNewPassword && { withTheNewPassword: true }),
      },
      isInlineResult,
    );
    if (!result.ok) forgetStatus();
  }

  function openMenu(
    input: HTMLInputElement,
    candidates: VaultCandidate[],
    currentId?: string,
  ) {
    const host = document.createElement("vault-inline-menu");
    host.style.cssText = "all:initial;position:absolute;z-index:2147483647;";
    const root = host.attachShadow({ mode: "closed" });
    root.innerHTML = `<style>
      .menu{font:13px/1.4 system-ui,-apple-system,'Apple SD Gothic Neo',sans-serif;background:#fff;color:#17171f;
        border:1px solid #e2e2ea;border-radius:10px;box-shadow:0 6px 24px rgb(0 0 0/.18);padding:4px;min-width:220px}
      .head{font-size:11px;color:#676779;padding:6px 8px 4px}
      button{all:unset;box-sizing:border-box;display:block;width:100%;padding:7px 8px;border-radius:6px;cursor:pointer}
      button:hover,button:focus-visible{background:#eef0ff;outline:none}
      button[aria-checked=true]{background:#f4f4f8}
      button[aria-checked=true] .title::after{content:" ✓ 현재";color:#4f46e5;font-weight:500;font-size:11px}
      .title{font-weight:600}.user{color:#676779;font-size:12px}
    </style>`;
    const list = document.createElement("div");
    list.className = "menu";
    list.setAttribute("role", "menu");
    const head = document.createElement("div");
    head.className = "head";
    head.textContent = "vault";
    list.append(head);
    root.append(list);
    for (const c of candidates) {
      const item = document.createElement("button");
      item.type = "button";
      item.setAttribute("role", "menuitemradio");
      item.setAttribute("aria-checked", String(c.id === currentId));
      const title = document.createElement("div");
      title.className = "title";
      title.textContent = c.title || c.username || "(이름 없음)";
      const user = document.createElement("div");
      user.className = "user";
      user.textContent = c.username || "";
      item.append(title, user);
      item.addEventListener("mousedown", keepFocusInField);
      item.addEventListener("click", (event) => {
        if (trustworthyClick(host, event)) void fill(c);
      });
      list.append(item);
    }
    list.addEventListener("keydown", (event) => {
      const items = [...list.querySelectorAll("button")];
      const at = items.findIndex((item) => item === root.activeElement);
      if (event.key === "ArrowDown") items[(at + 1) % items.length]?.focus();
      else if (event.key === "ArrowUp")
        items[(at - 1 + items.length) % items.length]?.focus();
      else if (event.key === "Escape") closeMenu();
      else return;
      event.preventDefault();
    });
    document.documentElement.append(host);
    menu = { host, input };
    placeMenu();
    const firstOtherAccount =
      list.querySelector<HTMLButtonElement>("button[aria-checked=false]") ??
      list.querySelector("button");
    firstOtherAccount?.focus();
  }

  function placeMenu() {
    if (!menu) return;
    const rect = menu.input.getBoundingClientRect();
    menu.host.style.left = `${rect.left + window.scrollX}px`;
    menu.host.style.top = `${rect.bottom + window.scrollY + 4}px`;
  }

  function closeMenu() {
    menu?.host.remove();
    menu = undefined;
  }

  function closeMenuOnPressOutside(event: MouseEvent) {
    if (menu && !event.composedPath().includes(menu.host)) closeMenu();
  }
  document.addEventListener("mousedown", closeMenuOnPressOutside, true);

  function makeBox() {
    const host = document.createElement("vault-inline-box");
    host.style.cssText = "all:initial;position:fixed;z-index:2147483647;";
    const root = host.attachShadow({ mode: "closed" });
    root.innerHTML = `<style>
      .box{box-sizing:border-box;width:max-content;max-width:min(320px,calc(100vw - 16px));font:13px/1.4 system-ui,-apple-system,'Apple SD Gothic Neo',sans-serif;
        background:#fff;color:#17171f;border:1px solid #e2e2ea;border-radius:10px;box-shadow:0 6px 24px rgb(0 0 0/.18);padding:4px;word-break:keep-all}
      .head{font-size:11px;color:#676779;padding:6px 8px 4px}
      p{margin:0;padding:4px 8px 8px}
      button{all:unset;box-sizing:border-box;display:block;width:100%;padding:7px 8px;border-radius:6px;cursor:pointer;color:#4f46e5;font-weight:500}
      button:hover{background:#eef0ff}
      button:focus-visible{outline:2px solid #4f46e5;outline-offset:-2px}
    </style>`;
    const whole = document.createElement("div");
    whole.className = "box";
    const head = document.createElement("div");
    head.className = "head";
    head.textContent = "vault";
    const text = document.createElement("p");
    text.setAttribute("role", "status");
    const button = document.createElement("button");
    button.type = "button";
    whole.append(head, text, button);
    root.append(whole);
    whole.addEventListener("mousedown", keepFocusInField);
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (!trustworthyClick(host, event)) return;
      const isWaiting = box?.isWaiting === true;
      closeBox();
      if (isWaiting) void send({ type: "inline-withdraw" }, isInlineResult);
    });
    document.documentElement.append(host);
    return {
      host,
      text,
      button,
      isWaiting: true,
      hasTheFocus: () => root.activeElement === button,
    };
  }

  function showBox({ text, isWaiting }: VaultBox) {
    box ??= makeBox();
    box.isWaiting = isWaiting;
    if (box.text.textContent !== text) box.text.textContent = text;
    box.button.textContent = isWaiting ? "취소" : "닫기";
    placeBox();
    if (nextBoxTakesTheFocus) box.button.focus();
    nextBoxTakesTheFocus = false;
  }

  function placeBox() {
    if (!box) return;
    const { style, offsetWidth } = box.host;
    const field = fieldOfTheBox?.getBoundingClientRect();
    if (!field?.width) {
      style.position = "fixed";
      style.left = "auto";
      style.right = "8px";
      style.top = "8px";
      return;
    }
    const page = document.documentElement.clientWidth;
    const left = Math.min(field.left, page - offsetWidth - 8);
    style.position = "absolute";
    style.left = `${Math.max(left, 8) + window.scrollX}px`;
    style.right = "auto";
    style.top = `${field.bottom + window.scrollY + 4}px`;
  }

  function closeBox() {
    if (!box) return;
    const givesTheFocusBack = box.hasTheFocus();
    box.host.remove();
    box = undefined;
    if (givesTheFocusBack) fieldOfTheBox?.focus();
  }

  function takeTheBox(shown: VaultBox | null) {
    if (shown === null) {
      closeBox();
      return true;
    }
    hasTakenTheAsking ||= loginFields().length > 0;
    if (hasTakenTheAsking) showBox(shown);
    return hasTakenTheAsking;
  }

  chrome.runtime.onMessage.addListener(
    (message: unknown, _sender, reply: (stands: boolean) => void) => {
      if (isMessageToTheIcon(message)) reply(takeTheBox(message.box));
    },
  );
  addEventListener("pagehide", () => {
    closeBox();
    hasTakenTheAsking = false;
  });
  addEventListener("pageshow", ({ persisted }) => {
    if (persisted) void send({ type: "inline-shown-again" }, isInlineResult);
  });

  let scheduled: ReturnType<typeof setTimeout> | undefined;
  function scheduleScan() {
    if (!alive()) {
      teardown();
      return;
    }
    clearTimeout(scheduled);
    scheduled = setTimeout(scan, 150);
  }

  function teardown() {
    observer.disconnect();
    removeEventListener("scroll", placeAll, { capture: true });
    removeEventListener("resize", placeAll);
    for (const icon of icons.values()) icon.host.remove();
    icons.clear();
    closeMenu();
    closeBox();
  }

  const observer = new MutationObserver(scheduleScan);
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["type", "style", "class", "hidden", "disabled"],
  });
  addEventListener("scroll", placeAll, { capture: true, passive: true });
  addEventListener("resize", placeAll, { passive: true });
  addEventListener("focus", () => {
    forgetStatus();
    scheduleScan();
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      forgetStatus();
      scheduleScan();
    }
  });
  void scan();
})();
