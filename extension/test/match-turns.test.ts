import assert from "node:assert/strict";
import { test } from "node:test";

import { oneAtATime } from "chrome-vault/src/match-turns";

interface Told {
  again: boolean;
  reached?: string;
}

class Runs {
  started = 0;
  readonly waiting = new Array<(told: Told) => void>();

  readonly run = async () => {
    this.started += 1;
    return new Promise<Told>((resolve) => {
      this.waiting.push(resolve);
    });
  };

  end(told: Told) {
    const resolve = this.waiting.shift();
    assert.ok(resolve);
    resolve(told);
  }
}

const turn = () =>
  new Promise((resolve) => {
    setImmediate(resolve);
  });

test("starts during a run begin no second run beside it, give one further run after it, and each start is answered with what that further run reached", async () => {
  const runs = new Runs();
  const start = oneAtATime(runs.run);

  const first = start();
  const second = start();
  const third = start();
  assert.equal(runs.started, 1);
  runs.end({ again: false, reached: "too early" });
  await turn();
  assert.equal(runs.started, 2);
  runs.end({ again: false, reached: "after each start" });

  assert.deepEqual(
    (await Promise.all([first, second, third])).map(({ reached }) => reached),
    ["after each start", "after each start", "after each start"],
  );
  assert.equal(runs.started, 2);
});

test("a run that asks for one more is followed by one further run", async () => {
  const runs = new Runs();
  const start = oneAtATime(runs.run);

  const first = start();
  runs.end({ again: true });
  await turn();
  runs.end({ again: false });
  await first;

  assert.equal(runs.started, 2);
});

test("a start after a run that failed begins a run", async () => {
  const outcomes = [Promise.reject(new Error("failed"))];
  const start = oneAtATime(async () => outcomes.shift() ?? { again: false });

  await assert.rejects(start());
  await start();

  assert.deepEqual(outcomes, []);
});
