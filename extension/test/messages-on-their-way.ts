import { mock } from "node:test";
import { setImmediate as nextTurn } from "node:timers/promises";

import type { ServerOfTheTests } from "chrome-vault/test/fake-server";
import { plain } from "code-checks/values/kind";
import { milliseconds, millisecondsOfSeconds } from "code-checks/values/time";
import type { Seconds } from "code-checks/values/time";

const turnsWithoutAMessage = 4;
const step = milliseconds.of(500);

const messagesOnTheirWay = new Set<object>();
const requestsHeld = new Set<object>();

export async function settled() {
  for (let quiet = 0; quiet < turnsWithoutAMessage; quiet += 1) {
    await nextTurn();
    if (messagesOnTheirWay.size > requestsHeld.size) quiet = 0;
  }
}

export async function onItsWay<Answer>(answer: () => Promise<Answer>) {
  const message = {};
  messagesOnTheirWay.add(message);
  try {
    return await answer();
  } finally {
    messagesOnTheirWay.delete(message);
  }
}

export async function whileHeld(released: Promise<unknown>) {
  const request = {};
  requestsHeld.add(request);
  try {
    await released;
  } finally {
    requestsHeld.delete(request);
  }
}

export const givenUp = ({ signal }: Request) =>
  new Promise<never>((_, reject) => {
    signal.addEventListener("abort", () =>
      reject(new TypeError("fetch failed")),
    );
  });

export async function passAt(
  servers: Iterable<ServerOfTheTests>,
  length: Seconds,
) {
  const end = Date.now() + plain(millisecondsOfSeconds(length));
  while (Date.now() < end) {
    for (const server of servers) server.advance(step);
    mock.timers.tick(plain(step));
    await settled();
  }
}
