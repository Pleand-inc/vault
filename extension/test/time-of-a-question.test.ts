import assert from "node:assert/strict";
import path from "node:path";
import { test } from "node:test";
import vm from "node:vm";

import { joinedScriptOf } from "chrome-vault/scripts/joined-script";
import { creation } from "chrome-vault/test/calls-of-pages";
import { extensionFolder } from "chrome-vault/test/copied-extension";
import { milliseconds } from "code-checks/values/time";
import type { Milliseconds } from "code-checks/values/time";

const source = await joinedScriptOf(
  path.join(extensionFolder, "content/passkey-calls.ts"),
);

type Listener = (sent: unknown) => void;

class PortOfTheTests {
  readonly sent = new Array<unknown>();
  isOfAnExtensionThatIsGone = false;
  tell: Listener = () => undefined;
  readonly onMessage = {
    addListener: (listener: Listener) => {
      this.tell = listener;
    },
  };
  readonly onDisconnect = { addListener: () => undefined };

  addEventListener(_: string, listener: Listener) {
    this.tell = listener;
  }

  start() {
    return;
  }

  disconnect() {
    if (this.isOfAnExtensionThatIsGone)
      throw new Error("Extension context invalidated.");
  }

  postMessage(message: unknown) {
    this.sent.push(JSON.parse(JSON.stringify(message)));
  }
}

class HandOver {
  readonly ports: PortOfTheTests[];

  constructor(port: PortOfTheTests) {
    this.ports = [port];
  }

  preventDefault() {
    return;
  }

  stopImmediatePropagation() {
    return;
  }
}

const nothing = () => undefined;

function askedWith(timeout: Milliseconds | undefined) {
  const page = new PortOfTheTests();
  const background = new PortOfTheTests();
  const listeners = new Array<Listener>();
  const runtime = { id: "vault", connect: () => background };
  vm.runInContext(
    source,
    vm.createContext({
      chrome: { runtime },
      document: {
        visibilityState: "visible",
        addEventListener: nothing,
        removeEventListener: nothing,
      },
      location: { origin: "http://localhost", ancestorOrigins: [] },
      crypto,
      MessageEvent: HandOver,
      setTimeout,
      clearTimeout,
      setInterval,
      clearInterval,
      addEventListener: (_: string, listener: Listener) =>
        listeners.push(listener),
      removeEventListener: nothing,
    }),
  );
  for (const take of listeners) take(new HandOver(page));
  page.tell({
    data: { type: "call", number: 1, call: creation(), timeout },
  });
  return {
    page,
    background,
    takeTheExtensionAway: () => {
      runtime.id = "";
      background.isOfAnExtensionThatIsGone = true;
    },
  };
}

const minute = 60_000;
const endOfTheTime = { type: "end", by: "time" };
const answerOfACallForTheBrowser = {
  type: "outcome",
  number: 1,
  outcome: { kind: "browser" },
};

for (const [name, timeout, minutes] of [
  ["a timeout of a second", milliseconds.of(1000), 5],
  ["one of 7 minutes", milliseconds.of(420_000), 7],
  ["one of an hour", milliseconds.of(3_600_000), 10],
  ["none", undefined, 5],
] as const)
  test(`the question of a call with ${name} ends after ${minutes} minutes`, (t) => {
    t.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
    const { page, background } = askedWith(timeout);
    background.tell({ type: "drawn" });

    t.mock.timers.tick(minutes * minute - 1);
    assert.deepEqual(background.sent.slice(1), []);
    t.mock.timers.tick(1);
    assert.deepEqual(background.sent.slice(1), [endOfTheTime]);
    assert.deepEqual(page.sent, []);
  });

test("a call whose question is not drawn within 2 seconds goes to the browser", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  const { page } = askedWith(undefined);

  t.mock.timers.tick(1999);
  assert.deepEqual(page.sent, []);
  t.mock.timers.tick(1);
  assert.deepEqual(page.sent, [answerOfACallForTheBrowser]);
});

test("a call goes to the browser within a second when the extension goes under its question", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  const { page, background, takeTheExtensionAway } = askedWith(undefined);
  background.tell({ type: "drawn" });
  t.mock.timers.tick(minute);
  assert.deepEqual(page.sent, []);

  takeTheExtensionAway();
  t.mock.timers.tick(1000);
  assert.deepEqual(page.sent, [answerOfACallForTheBrowser]);
});
