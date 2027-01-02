import { colorsOfThePart } from "chrome-vault/src/colors-in-a-page";
import { FieldsOfAFill } from "chrome-vault/src/fields-of-a-fill";
import { FieldsOfThePage } from "chrome-vault/src/login-in-the-fields";
import {
  placeOfTheIconIn,
  sizeOfTheIcon,
} from "chrome-vault/src/place-in-a-field";
import {
  hearThePressesFirst,
  isInSight,
  keepFromThePage,
  keepTheFocusInThePage,
  keepTheRepeatsOfAReturnKeyPressedElsewhere,
  keepTheRepeatsOfItsKey,
  keepWhatFollowsThePress,
  pressedByKeyboard,
  trustworthyClick,
} from "chrome-vault/src/presses-in-a-page";
import { lengthThatFits } from "chrome-vault/src/rules-of-a-made-password";
import { isOneUserName } from "chrome-vault/src/user-names";

(() => {
  if (globalThis.vaultInlineStarted) return;
  globalThis.vaultInlineStarted = true;
  globalThis.vaultFillTheNewPassword = fillTheNewPassword;
  globalThis.vaultFieldsOfAFill = fieldsForALogin;
  globalThis.vaultCloseTheBoxOfAMadePassword = closeTheBoxOfAMadePassword;
  hearThePressesFirst();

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
        value.fillsTheNewPassword === true) &&
      (value.isMade === undefined || value.isMade === true)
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
          answer.candidates.every(isCandidate))) &&
      (answer.makesAPassword === undefined || answer.makesAPassword === true)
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

  function isMessageToGoOn(message: unknown): message is VaultMessageToGoOn {
    return isRecord(message) && message.type === "go-on-after-the-unlock";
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
  interface Offer {
    fields: HTMLInputElement[];
    form: VaultFormForANewPassword;
  }
  interface BoxOnThePage extends VaultBox {
    isOfAMadePassword?: boolean;
  }
  interface MenuOfAField {
    host: HTMLElement;
    root: ShadowRoot;
    input: HTMLInputElement;
  }
  interface Choices {
    candidates: VaultCandidate[];
    typed: VaultCandidate[];
    offer?: Offer;
  }

  const timeOfTheBoxAfterAPassword = 4000;
  const fieldsOfThePage = new FieldsOfThePage();
  const fieldsOfAFill = new FieldsOfAFill(fieldsOfThePage);
  const fieldsThatAsked = new Map<
    Exclude<VaultAskerOfAFill, "popup">,
    HTMLInputElement
  >();
  let fieldsToFill = new Array<HTMLInputElement>();
  let endOfTheBox: ReturnType<typeof setTimeout> | undefined;

  const icons = new Map<HTMLInputElement, Icon>();
  let menu: MenuOfAField | undefined;
  let box: ReturnType<typeof makeBox> | undefined;
  let fieldOfTheBox: HTMLInputElement | undefined;
  let fieldToPressAgain: HTMLInputElement | undefined;
  let fieldPressedWhileLocked: HTMLInputElement | undefined;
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
    return !el.disabled && !el.readOnly && isInSight(el);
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

  function offerAt(
    input: HTMLInputElement,
    { candidates = [], makesAPassword }: VaultInlineStatus,
  ) {
    if (makesAPassword !== true) return undefined;
    const { fields, isAChange } = fieldsOfThePage.forANewPassword(input);
    const [first] = fields;
    const length = lengthThatFits(fields);
    if (first === undefined || length === null || !fields.includes(input))
      return undefined;
    if (isAChange && candidates.length > 0) return undefined;
    const username = fieldsOfThePage.userNameBeside(first);
    return { fields, form: { username, length, isAChange } } satisfies Offer;
  }

  function candidatesAt(
    input: HTMLInputElement,
    { candidates = [] }: VaultInlineStatus,
  ) {
    return fieldsOfThePage.takesNoKeptLogin(input)
      ? candidates.filter(({ isMade }) => isMade)
      : candidates;
  }

  const withholdsALogin = (input: HTMLInputElement, s: VaultInlineStatus) =>
    candidatesAt(input, s).length === 0 && (s.candidates ?? []).length > 0;

  const LOCK_SVG = `<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor"
    d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5Zm-3 8V7a3 3 0 1 1 6 0v3H9Zm3 4a1.6 1.6 0 0 1 .8 3v1.5h-1.6V17a1.6 1.6 0 0 1 .8-3Z"/></svg>`;

  function makeIcon(input: HTMLInputElement, kind: FieldKind) {
    const host = document.createElement("vault-inline-icon");
    host.style.cssText = `all:initial;position:absolute;z-index:2147483646;width:${sizeOfTheIcon}px;height:${sizeOfTheIcon}px;`;
    const root = host.attachShadow({ mode: "closed" });
    root.innerHTML = `<style>
      button{all:unset;box-sizing:border-box;width:100%;height:100%;border-radius:6px;display:grid;place-items:center;
        cursor:pointer;background:#4f46e5;color:#fff;box-shadow:0 1px 2px rgb(0 0 0/.25)}
      button[data-state=locked],button[data-state=asks-a-device]{background:#8b8b99}
      button:focus-visible{outline:2px solid #4f46e5;outline-offset:2px}
    </style>`;
    const button = document.createElement("button");
    button.type = "button";
    button.innerHTML = LOCK_SVG;
    root.append(button);
    button.addEventListener("mousedown", keepTheFocusInThePage);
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

  function whatAPressDoes(input: HTMLInputElement, s: VaultInlineStatus) {
    if (s.state === "locked") return "vault: 눌러서 잠금 해제";
    if (s.state === "asks-a-device")
      return "vault: 눌러서 다른 기기의 계정으로 채우기";
    return candidatesAt(input, s).length > 0
      ? "vault: 눌러서 채우기"
      : "vault: 눌러서 새 비밀번호 만들기";
  }

  function setIconState(
    { button }: Icon,
    input: HTMLInputElement,
    s: VaultInlineStatus,
  ) {
    button.dataset.state = s.state;
    button.title = whatAPressDoes(input, s);
    button.setAttribute("aria-label", button.title);
  }

  function place(input: HTMLInputElement, host: HTMLElement) {
    const { left, top } = placeOfTheIconIn(input);
    host.style.left = `${left + window.scrollX}px`;
    host.style.top = `${top + window.scrollY}px`;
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
    const standsInEachField =
      s.state === "locked" || s.state === "asks-a-device";
    for (const [input, kind] of fields) {
      let icon = icons.get(input);
      if (
        !standsInEachField &&
        (s.state !== "ready" || candidatesAt(input, s).length === 0) &&
        offerAt(input, s) === undefined &&
        input !== fieldToPressAgain
      ) {
        icon?.host.remove();
        icons.delete(input);
        continue;
      }
      if (!icon) {
        icon = makeIcon(input, kind);
        icons.set(input, icon);
      }
      setIconState(icon, input, s);
      place(input, icon.host);
    }
  }

  function pageText() {
    const typed = [...icons.keys()]
      .filter((el) => el.type !== "password")
      .map((el) => el.value);
    return `${document.body?.innerText.slice(0, 20000) ?? ""}\n${typed.join("\n")}` as const;
  }

  function fieldsForALogin(
    kind: VaultKindOfALogin,
    askedBy: VaultAskerOfAFill,
  ) {
    return fieldsOfAFill.of(
      kind,
      askedBy === "popup" ? undefined : fieldsThatAsked.get(askedBy),
    );
  }

  function valuesOfThePress(
    input: HTMLInputElement,
    candidates: VaultCandidate[],
  ) {
    const areMade = candidates.every(({ isMade }) => isMade);
    const fields = fieldsOfAFill.of(areMade ? "made" : "kept", input);
    return fields === "new-password-alone"
      ? {}
      : { username: fields.username?.value, password: fields.password?.value };
  }

  function candidatesNamed(typed: string, candidates: VaultCandidate[]) {
    return typed.trim() === ""
      ? []
      : candidates.filter(({ username }) => isOneUserName(username, typed));
  }

  async function onIconClick(input: HTMLInputElement) {
    closeMenu();
    const s = await getStatus(true);
    if (s.state === "locked") {
      fieldPressedWhileLocked = input;
      await send({ type: "inline-unlock" }, isInlineResult);
      return;
    }
    if (s.state === "asks-a-device") {
      fieldPressedWhileLocked = input;
      fieldOfTheBox = input;
      fieldsThatAsked.set("another-device", input);
      hasTakenTheAsking = true;
      const result = await send({ type: "inline-ask" }, isInlineResult);
      if (!result.ok) forgetStatus();
      return;
    }
    const hasDoneIt = await fillOrOpenTheMenu(input, s);
    if (!hasDoneIt && s.state === "ready") await askForNoFurtherPress();
  }

  async function askForNoFurtherPress() {
    if (fieldToPressAgain === undefined) return;
    closeBox();
    await scan();
  }

  async function goOnAfterTheUnlock() {
    const input = fieldPressedWhileLocked;
    fieldPressedWhileLocked = undefined;
    if (input === undefined) return false;
    const s = await getStatus(true);
    if (!loginFields().some(([field]) => field === input)) return false;
    keepTheRepeatsOfAReturnKeyPressedElsewhere();
    await scan();
    const field = fieldToGoOnIn(input, s);
    if (await fillOrOpenTheMenu(field, s)) return true;
    return withholdsALogin(field, s) ? "takes-a-new-password" : false;
  }

  function fieldToGoOnIn(input: HTMLInputElement, s: VaultInlineStatus) {
    const { fields } = fieldsOfThePage.forANewPassword(input);
    return fields.includes(input) && offerAt(input, s) === undefined
      ? (fieldsOfThePage.forThePresentBeside(input) ?? input)
      : input;
  }

  async function fillOrOpenTheMenu(
    input: HTMLInputElement,
    s: VaultInlineStatus,
  ) {
    const candidates = candidatesAt(input, s);
    const { username = "", password } = valuesOfThePress(input, candidates);
    const typed = candidatesNamed(username, candidates);
    const offer = offerAt(input, s);
    if (offer !== undefined) {
      openMenu(input, { candidates, typed, offer });
      return true;
    }
    if (s.state !== "ready" || !candidates.length) {
      await scan();
      return false;
    }
    const [onlyTyped, ...furtherTyped] = typed;
    if (candidates.length > 1 && `${username}${password ?? ""}` !== "") {
      if (
        onlyTyped !== undefined &&
        furtherTyped.length === 0 &&
        password === ""
      )
        return fill(onlyTyped, input);
      openMenu(input, { candidates, typed });
      return true;
    }
    const chosen = vaultChooseCandidate(candidates, pageText());
    if (chosen) return fill(chosen, input);
    openMenu(input, { candidates, typed });
    return true;
  }

  function writeAsTyped(field: HTMLInputElement, value: string) {
    field.focus();
    field.value = value;
    field.dispatchEvent(new Event("input", { bubbles: true }));
    field.dispatchEvent(new Event("change", { bubbles: true }));
  }

  function fillTheNewPassword(password: string) {
    const fields = fieldsToFill;
    fieldsToFill = [];
    if (fields.length === 0 || !fields.every((field) => field.isConnected))
      return false;
    for (const field of fields) writeAsTyped(field, password);
    return true;
  }

  async function makeAPassword(
    input: HTMLInputElement,
    { fields, form }: Offer,
  ) {
    closeMenu();
    fieldOfTheBox = input;
    fieldsToFill = fields;
    const { ok } = await send({ type: "inline-make", ...form }, isInlineResult);
    fieldsToFill = [];
    forgetStatus();
    showBox({
      text: ok
        ? "새 비밀번호를 만들어 금고에 저장했어요"
        : "비밀번호를 만들지 못했어요. 다시 눌러 주세요",
      isWaiting: false,
      isOfAMadePassword: ok,
    });
    if (ok) endOfTheBox = setTimeout(closeBox, timeOfTheBoxAfterAPassword);
    else fieldToPressAgain = input;
    await scan();
  }

  function closeTheBoxThatWaitsForNothing() {
    if (box?.isWaiting === false) closeBox();
  }

  function closeTheBoxOfAMadePassword() {
    if (box?.isOfAMadePassword === true) closeBox();
  }

  async function fill(
    { id, fillsTheNewPassword }: VaultCandidate,
    input: HTMLInputElement,
  ) {
    closeMenu();
    closeTheBoxThatWaitsForNothing();
    fieldsThatAsked.set("icon", input);
    const result = await send(
      {
        type: "inline-fill",
        entryId: id,
        ...(fillsTheNewPassword && { withTheNewPassword: true }),
      },
      isInlineResult,
    );
    if (!result.ok) forgetStatus();
    return result.ok;
  }

  function hasMoved({ movementX, movementY }: MouseEvent) {
    return movementX !== 0 || movementY !== 0;
  }

  function bringTheFocusToTheRowUnder(event: MouseEvent) {
    if (!hasMoved(event) || !(event.target instanceof Element)) return;
    event.target.closest("button")?.focus({ preventScroll: true });
  }

  function openMenu(
    input: HTMLInputElement,
    { candidates, typed: [firstTyped, ...furtherTyped], offer }: Choices,
  ) {
    closeTheBoxThatWaitsForNothing();
    const theOneTyped = furtherTyped.length === 0 ? firstTyped : undefined;
    const host = document.createElement("vault-inline-menu");
    host.style.cssText = "all:initial;position:absolute;z-index:2147483647;";
    const root = host.attachShadow({ mode: "closed" });
    root.innerHTML = `<style>
      ${colorsOfThePart("menu")}
      .menu{font:13px/1.4 system-ui,-apple-system,'Apple SD Gothic Neo',sans-serif;background:var(--surface);color:var(--text);
        border:1px solid var(--border);border-radius:10px;box-shadow:0 6px 24px rgb(0 0 0/.18);padding:4px;min-width:220px}
      .head{font-size:11px;color:var(--muted);padding:6px 8px 4px}
      button{all:unset;box-sizing:border-box;display:block;width:100%;padding:7px 8px;border-radius:6px;cursor:pointer}
      button[aria-checked=true]{background:var(--surface-2)}
      button:focus{background:var(--accent-soft);outline:none}
      button[aria-checked=true] .title::after{content:" ✓ 현재";color:var(--accent);font-weight:500;font-size:11px}
      .title{font-weight:600}.user{color:var(--muted);font-size:12px}
      .make{color:var(--accent);font-weight:500}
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
      item.setAttribute("aria-checked", String(c === theOneTyped));
      const title = document.createElement("div");
      title.className = "title";
      title.textContent = c.title || c.username || "(이름 없음)";
      const user = document.createElement("div");
      user.className = "user";
      user.textContent = c.username || "";
      item.append(title, user);
      item.addEventListener("mousedown", keepTheFocusInThePage);
      item.addEventListener("click", (event) => {
        keepWhatFollowsThePress(event);
        if (trustworthyClick(host, event)) void fill(c, input);
      });
      list.append(item);
    }
    if (offer !== undefined) {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "make";
      item.setAttribute("role", "menuitem");
      item.textContent = "새 비밀번호 만들기";
      item.addEventListener("mousedown", keepTheFocusInThePage);
      item.addEventListener("click", (event) => {
        keepWhatFollowsThePress(event);
        if (!trustworthyClick(host, event)) return;
        nextBoxTakesTheFocus = pressedByKeyboard(event);
        void makeAPassword(input, offer);
      });
      list.append(item);
    }
    list.addEventListener("keydown", (event) => {
      const items = [...list.querySelectorAll("button")];
      const at = items.findIndex((item) => item === root.activeElement);
      if (event.key === "ArrowDown") items[(at + 1) % items.length]?.focus();
      else if (event.key === "ArrowUp")
        items[(at - 1 + items.length) % items.length]?.focus();
      else return;
      event.preventDefault();
    });
    list.addEventListener("mousemove", bringTheFocusToTheRowUnder);
    document.documentElement.append(host);
    menu = { host, root, input };
    placeMenu();
    const rowToStartOn =
      firstTyped === undefined ? 0 : candidates.indexOf(firstTyped);
    list.querySelectorAll("button")[rowToStartOn]?.focus();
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

  function closeMenuAtTheKey(
    event: KeyboardEvent,
    { root, input }: MenuOfAField,
  ) {
    const hadTheFocus = root.activeElement !== null;
    keepTheRepeatsOfItsKey(event);
    keepFromThePage(event);
    closeMenu();
    if (hadTheFocus) input.focus();
  }

  function takeTheTabKey(event: KeyboardEvent, opened: MenuOfAField) {
    const rows = [...opened.root.querySelectorAll("button")];
    const at = rows.findIndex((row) => row === opened.root.activeElement);
    if (at === -1) {
      keepTheRepeatsOfItsKey(event);
      closeMenu();
      return;
    }
    const next = rows[event.shiftKey ? at - 1 : at + 1];
    if (next === undefined) {
      closeMenuAtTheKey(event, opened);
      return;
    }
    keepFromThePage(event);
    next.focus();
  }

  function takeAKeyOfTheMenu(event: KeyboardEvent) {
    if (menu === undefined || !event.isTrusted) return;
    if (event.key === "Escape") closeMenuAtTheKey(event, menu);
    if (event.key === "Tab") takeTheTabKey(event, menu);
  }
  addEventListener("keydown", takeAKeyOfTheMenu, { capture: true });

  function makeBox() {
    const host = document.createElement("vault-inline-box");
    host.style.cssText = "all:initial;position:fixed;z-index:2147483647;";
    const root = host.attachShadow({ mode: "closed" });
    root.innerHTML = `<style>
      ${colorsOfThePart("box")}
      .box{box-sizing:border-box;width:max-content;max-width:min(320px,calc(100vw - 16px));font:13px/1.4 system-ui,-apple-system,'Apple SD Gothic Neo',sans-serif;
        background:var(--surface);color:var(--text);border:1px solid var(--border);border-radius:10px;box-shadow:0 6px 24px rgb(0 0 0/.18);padding:4px;word-break:keep-all}
      .head{font-size:11px;color:var(--muted);padding:6px 8px 4px}
      p{margin:0;padding:4px 8px 8px}
      button{all:unset;box-sizing:border-box;display:block;width:100%;padding:7px 8px;border-radius:6px;cursor:pointer;color:var(--accent);font-weight:500}
      button:hover{background:var(--accent-soft)}
      button:focus-visible{outline:2px solid var(--accent);outline-offset:-2px}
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
    whole.addEventListener("mousedown", keepTheFocusInThePage);
    button.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      keepWhatFollowsThePress(event);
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
      isOfAMadePassword: false,
      hasTheFocus: () => root.activeElement === button,
    };
  }

  function showBox({
    text,
    isWaiting,
    isOfAMadePassword = false,
  }: BoxOnThePage) {
    clearTimeout(endOfTheBox);
    box ??= makeBox();
    box.isWaiting = isWaiting;
    box.isOfAMadePassword = isOfAMadePassword;
    if (box.text.textContent !== text) box.text.textContent = text;
    box.button.textContent = isWaiting ? "취소" : "닫기";
    placeBox();
    if (nextBoxTakesTheFocus && !isOfAMadePassword) box.button.focus();
    nextBoxTakesTheFocus = false;
  }

  function placeBox() {
    if (!box) return;
    const { style, offsetWidth } = box.host;
    const field = box.isOfAMadePassword
      ? undefined
      : fieldOfTheBox?.getBoundingClientRect();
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
    clearTimeout(endOfTheBox);
    fieldToPressAgain = undefined;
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
    (message: unknown, _sender, reply: (answer: VaultAnswerToGoOn) => void) => {
      if (isMessageToTheIcon(message)) reply(takeTheBox(message.box));
      if (!isMessageToGoOn(message)) return false;
      goOnAfterTheUnlock().then(reply, () => reply(false));
      return true;
    },
  );
  addEventListener("pagehide", () => {
    closeBox();
    hasTakenTheAsking = false;
  });
  addEventListener("pageshow", ({ persisted }) => {
    if (persisted) void send({ type: "inline-shown-again" }, isInlineResult);
  });

  const eventsThatMoveAField = [
    "scroll",
    "resize",
    "input",
    "focusin",
    "focusout",
  ];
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
    for (const moved of eventsThatMoveAField)
      removeEventListener(moved, placeAll, { capture: true });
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
  for (const moved of eventsThatMoveAField)
    addEventListener(moved, placeAll, { capture: true, passive: true });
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
