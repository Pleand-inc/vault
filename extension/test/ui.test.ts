import assert from "node:assert/strict";
import { test } from "node:test";

import { armedClick, h, showMessage } from "chrome-vault/src/ui";

class FakeClassList {
  private readonly names = new Set<string>();

  add(name: string) {
    this.names.add(name);
  }

  remove(name: string) {
    this.names.delete(name);
  }

  contains(name: string) {
    return this.names.has(name);
  }
}

class FakeElement {
  readonly classList = new FakeClassList();
  readonly dataset = {};
  className = "";
  private readonly children = new Array<FakeElement | string>();
  private readonly attributes = new Map<string, string>();
  private readonly clickListeners = new Array<() => unknown>();

  get textContent() {
    return this.children
      .map((child) => (typeof child === "string" ? child : child.textContent))
      .join("");
  }

  set textContent(text: string) {
    this.children.splice(0, this.children.length, text);
  }

  set innerHTML(_: string) {
    throw new Error("HTML 로 넣었다");
  }

  setAttribute(name: string, value: string) {
    this.attributes.set(name, value);
  }

  getAttribute(name: string) {
    return this.attributes.get(name) ?? null;
  }

  addEventListener(type: string, listener: () => unknown) {
    if (type === "click") this.clickListeners.push(listener);
  }

  append(...nodes: (FakeElement | string)[]) {
    this.children.push(...nodes);
  }

  click() {
    for (const listener of this.clickListeners) void listener();
  }
}

Object.defineProperty(globalThis, "document", {
  value: { createElement: () => new FakeElement() },
  configurable: true,
});

const markup = '<img src="x" onerror="alert(1)">';

test("h 와 showMessage 는 사용자 데이터를 HTML 이 아닌 글자와 속성 값으로만 넣는다", () => {
  const item = h(
    "li",
    { title: markup, class: "entry" },
    h("strong", {}, markup),
    " ",
    "2",
  );
  assert.equal(item.textContent, `${markup} 2`);
  assert.equal(item.getAttribute("title"), markup);

  const message = h("p");
  showMessage(message, markup, "warn");
  assert.equal(message.textContent, markup);
  assert.equal(message.className, "msg msg-warn");
});

test("armedClick: 첫 클릭은 무장만 하고, 3초 안에 다시 눌러야 실행하며, 3초가 지나면 무장이 풀린다", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const button = h("button", {}, "삭제");
  let runs = 0;
  armedClick(button, "한 번 더 누르면 삭제", async () => {
    runs++;
  });

  button.click();
  assert.equal(runs, 0);
  assert.equal(button.classList.contains("armed"), true);
  assert.equal(button.textContent, "한 번 더 누르면 삭제");
  t.mock.timers.tick(2999);
  button.click();
  assert.equal(runs, 1);
  assert.equal(button.classList.contains("armed"), false);
  assert.equal(button.textContent, "삭제");

  button.click();
  t.mock.timers.tick(3000);
  assert.equal(button.classList.contains("armed"), false);
  assert.equal(button.textContent, "삭제");
  button.click();
  assert.equal(runs, 1);
});
