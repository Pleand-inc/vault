import assert from "node:assert/strict";
import { test } from "node:test";

import {
  acknowledge,
  initiate,
  receiveNext,
  respond,
  sendEntry,
} from "chrome-vault/src/share";
import { serverOfTheTests } from "chrome-vault/test/fake-server";
import { Lane, endOf } from "chrome-vault/test/fakes";
import { firstDevice } from "chrome-vault/test/match-devices";
import { keyOf } from "chrome-vault/test/popup-of-a-device";
import { assertNoneIsIn, isWrittenIn } from "chrome-vault/test/texts-in-clear";

const value = "password-Jf61WrXe";
const key = keyOf("records", value);

test("the value of a key is found in clear, in base64 and in base64url, at each place of a text", () => {
  for (const before of ["", "a", "ab", "abc"])
    for (const way of ["utf8", "base64", "base64url"] as const)
      assert.equal(
        isWrittenIn(Buffer.from(`${before}${value}~~~`).toString(way), value),
        true,
      );
});

test("the value of a key that is matched with the account is in no request in clear", async () => {
  const fake = serverOfTheTests();
  const { device } = await firstDevice(fake, [key]);

  await device.match();

  const puts = fake.asked.filter(({ method }) => method === "PUT");
  assert.equal(
    puts.some(({ path }) => path === `/api/entries/${key.id}`),
    true,
  );
  assertNoneIsIn(
    fake.asked.map(({ path, text }) => `${path}\n${text}`).join("\n"),
    [value],
  );
});

test("the value of a key that is sent to another device is in no message in clear", async () => {
  const [there, back] = [new Lane(), new Lane()];
  const sent = new Array<string>();
  const sender = endOf(back, there);
  const recorded = {
    ...sender,
    send: async (bytes: Parameters<typeof sender.send>[0]) => {
      sent.push(Buffer.from(bytes).toString("latin1"));
      await sender.send(bytes);
    },
  };
  const receiver = endOf(there, back);
  const [from, to] = await Promise.all([initiate(recorded), respond(receiver)]);

  const sending = sendEntry(recorded, from.key, key);
  const received = await receiveNext(receiver, to.key);
  await acknowledge(receiver, true);
  await sending;

  assert.equal(received?.password, value);
  assertNoneIsIn(sent.join("\n"), [value]);
});
