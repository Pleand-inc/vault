import { plain } from "code-checks/values/kind";
import { milliseconds } from "code-checks/values/time";

export function requiredElement<T extends Element>(
  type: new () => T,
  selector: string,
  root: ParentNode = document,
) {
  const element = root.querySelector(selector);
  if (!(element instanceof type))
    throw new Error(`화면에 요소가 없어요: ${selector}`);
  return element;
}

export function $(selector: string, root: ParentNode = document) {
  return requiredElement(HTMLElement, selector, root);
}

export type Child = Node | string | false | null | undefined | Child[];

export type AttributeValue = string | boolean | null | undefined;

export interface Props {
  dataset?: Record<string, string>;
  [name: string]: AttributeValue | EventListener | Record<string, string>;
}

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: Props = {},
  ...children: Child[]
) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (typeof value === "function") {
      if (key.startsWith("on"))
        el.addEventListener(key.slice(2).toLowerCase(), value);
      continue;
    }
    if (typeof value === "object") {
      if (key === "dataset") Object.assign(el.dataset, value);
      continue;
    }
    if (key === "class") el.className = String(value);
    else el.setAttribute(key, value === true ? "" : value);
  }
  el.append(...flatten(children));
  return el;
}

function flatten(children: Child[]) {
  const out = new Array<Node | string>();
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    if (Array.isArray(c)) out.push(...flatten(c));
    else out.push(c);
  }
  return out;
}

export type MessageKind = "error" | "ok" | "warn";

export function showMessage(
  el: HTMLElement,
  text: string | null | undefined,
  kind: MessageKind = "error",
) {
  el.className = `msg msg-${kind}`;
  el.textContent = text ?? "";
}

export function errorMessage(caught: unknown) {
  return caught instanceof Error ? caught.message : String(caught);
}

const timeOfAToast = milliseconds.of(1600);

let toastTimer: ReturnType<typeof setTimeout> | undefined;
export function toast(text: string, time = timeOfAToast) {
  let el = document.querySelector<HTMLElement>(".toast");
  if (!el) {
    el = h("div", { class: "toast", role: "status", "aria-live": "polite" });
    document.body.append(el);
  }
  el.textContent = text;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), plain(time));
}

export async function copyText(text: string, label: string) {
  await navigator.clipboard.writeText(text);
  toast(`${label}를 복사했어요`);
}

export function download(filename: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement("a"), {
    href: url,
    download: filename,
  });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function busy<T>(
  button: HTMLButtonElement,
  label: string,
  task: () => Promise<T>,
) {
  const original = button.textContent;
  button.disabled = true;
  button.textContent = label;
  try {
    return await task();
  } finally {
    button.disabled = false;
    button.textContent = original;
  }
}

const millisecondsArmed = 3000;

export function armedClick(
  button: HTMLButtonElement,
  armedLabel: string,
  action: () => Promise<void>,
) {
  const idleLabel = button.textContent;
  let timer: ReturnType<typeof setTimeout> | undefined;
  button.addEventListener("click", async () => {
    if (!button.classList.contains("armed")) {
      button.classList.add("armed");
      button.textContent = armedLabel;
      timer = setTimeout(() => {
        button.classList.remove("armed");
        button.textContent = idleLabel;
      }, millisecondsArmed);
      return;
    }
    clearTimeout(timer);
    button.classList.remove("armed");
    button.textContent = idleLabel;
    await action();
  });
}
