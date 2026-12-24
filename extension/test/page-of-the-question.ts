import assert from "node:assert/strict";
import { mock } from "node:test";

import { SightOfTheQuestion } from "chrome-vault/popup/sight-of-the-question";
import { NativePort } from "chrome-vault/test/fakes";

type Listener = (event: { data: unknown }) => void;

class ElementOfTheTests {
  readonly append = () => undefined;
  readonly setAttribute = () => undefined;
}

class ObserverOfTheTests {
  readonly observe = () => undefined;
}

export async function pageOfTheQuestion() {
  const listeners = new Map<string, Listener>();
  const taken = mock.method(SightOfTheQuestion.prototype, "takeThePixelRatio");
  Object.assign(globalThis, {
    HTMLElement: ElementOfTheTests,
    IntersectionObserver: ObserverOfTheTests,
    document: {
      querySelector: () => new ElementOfTheTests(),
      createElement: () => new ElementOfTheTests(),
    },
    addEventListener: (type: string, listener: Listener) =>
      listeners.set(type, listener),
  });
  await import("chrome-vault/popup/passkey-question");
  const take = listeners.get("message");
  assert.ok(take);
  return {
    pixelRatiosTakenFrom(message: object) {
      Object.assign(globalThis, {
        chrome: { runtime: { connect: () => new NativePort() } },
      });
      taken.mock.resetCalls();
      take({ data: message });
      return taken.mock.calls.flatMap((call) => call.arguments);
    },
  };
}
