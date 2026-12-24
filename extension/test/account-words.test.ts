import assert from "node:assert/strict";
import { test } from "node:test";

import { nameOfADeviceOn, whenAdded } from "chrome-vault/src/account-words";
import { kindOf, plain } from "code-checks/values/kind";
import type { Kind } from "code-checks/values/kind";
import { finite } from "code-checks/values/sets";

const now = new Date(2026, 11, 22, 12, 0, 0);

const secondsAgo = kindOf(["secondsAgo"], finite);

const before = (ago: Kind<typeof secondsAgo>) =>
  new Date(now.getTime() - plain(ago) * 1000);

test("the time at which a device was added is told from now for up to 30 days", () => {
  for (const [seconds, words] of [
    [0, "방금"],
    [59, "방금"],
    [60, "1분 전"],
    [3 * 60 + 59, "3분 전"],
    [59 * 60 + 59, "59분 전"],
    [60 * 60, "1시간 전"],
    [24 * 60 * 60 - 1, "23시간 전"],
    [24 * 60 * 60, "1일 전"],
    [30 * 24 * 60 * 60 - 1, "29일 전"],
  ] as const)
    assert.equal(whenAdded(before(secondsAgo.of(seconds)), now), words);
});

test("a device that was added 30 days ago or earlier is told by its date, with the year when it is another year", () => {
  const thirtyDays = secondsAgo.of(30 * 24 * 60 * 60);

  assert.equal(whenAdded(before(thirtyDays), now), "11월 22일");
  assert.equal(whenAdded(new Date(2026, 9, 7, 9, 0, 0), now), "10월 7일");
  assert.equal(
    whenAdded(new Date(2025, 11, 31, 23, 0, 0), now),
    "2025년 12월 31일",
  );
});

test("a device whose clock is behind the server is told as added just now", () => {
  assert.equal(whenAdded(before(secondsAgo.of(-90)), now), "방금");
});

test("a device without a name is named Mac, Windows or Chrome after the system that Chrome names", () => {
  assert.equal(nameOfADeviceOn("mac"), "Mac");
  assert.equal(nameOfADeviceOn("win"), "Windows");
  assert.equal(nameOfADeviceOn("linux"), "Chrome");
  assert.equal(nameOfADeviceOn("cros"), "Chrome");
});
