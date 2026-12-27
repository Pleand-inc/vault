import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";
import { setTimeout as pause } from "node:timers/promises";

import { countOfEntries } from "chrome-vault/src/kinds-of-numbers";
import { messageThatTheMarksWereSeen } from "chrome-vault/src/marks-seen";
import { countFurtherEntriesNotSeen } from "chrome-vault/src/number-on-the-icon";
import { LOCK_ALARM } from "chrome-vault/src/store";
import { usesIn } from "chrome-vault/src/uses-of-a-key";
import { addressOfTheTests } from "chrome-vault/test/account-pages";
import { askingMacOf } from "chrome-vault/test/asking-mac";
import {
  APPROVALS_ALARM,
  USES_ALARM,
  addressOfTheExtension,
  alarmsCleared,
  alarmsMade,
  device,
  fake,
  icon,
  linesAfter,
  openTheVault,
  ring,
  send,
  tell,
} from "chrome-vault/test/background-of-a-device";
import {
  NeonOfTheTests,
  lineOfOrgOne,
  lineOfTheKeysOfAPerson,
  lineOfTheOrganizations,
  lineOfTheQuestion,
  ofTheProject,
  ofU,
} from "chrome-vault/test/neon-of-the-tests";
import {
  aServer,
  addressOfNeon,
  keyOfAnotherService,
  keyOfNeon,
  makerOfNeon,
  oneDay,
  oneHour,
  oneMinute,
} from "chrome-vault/test/uses-of-devices";

const popup = `${addressOfTheExtension}popup/popup.html` as const;
const nameOfTheLastBeginning = "uses-read-since";
const namesOfTheMarks = ["marks-of-keys-seen", "keys-with-a-new-mark"];
const linesOfTheLists = [
  lineOfTheKeysOfAPerson,
  lineOfTheOrganizations,
  lineOfOrgOne,
];
const neon = new NeonOfTheTests(() => new Date());
const fetchOfTheBackground = globalThis.fetch;
const mac = await askingMacOf(
  {
    fake,
    address: addressOfTheTests,
    keyOfTheAccount: await device.pages.keyOfTheAccount(),
  },
  "작업실 맥",
);

Object.assign(globalThis, {
  fetch: async (...sent: Parameters<typeof fetch>) => {
    const request = new Request(...sent);
    return request.url.startsWith(addressOfNeon)
      ? neon.fetch(request)
      : fetchOfTheBackground(request);
  },
});

const linesOfNeon = () => neon.asked.map(({ line }) => line);

const alarmsOfTheUses = () =>
  alarmsMade.flatMap(([name, info]) => (name === USES_ALARM ? [info] : []));

function lockTheVault() {
  device.session.data.delete("dek");
  tell({ dek: {} }, "session")();
}

async function until(holds: () => boolean | Promise<boolean>) {
  const last = Date.now() + 20_000;
  while (!(await holds())) {
    assert.ok(Date.now() < last, "what the test waits for did not come");
    await pause(5);
  }
}

async function afterAnHour(start: () => void) {
  device.pages.storage.data.set(nameOfTheLastBeginning, Date.now() - oneHour);
  const made = alarmsOfTheUses().length;
  await linesAfter(start);
  await until(() => alarmsOfTheUses().length > made);
  await linesAfter(() => undefined);
}

beforeEach(async () => {
  await linesAfter(lockTheVault);
  for (const name of [nameOfTheLastBeginning, ...namesOfTheMarks])
    device.pages.storage.data.delete(name);
  neon.keys.length = 0;
  neon.takes("key-1", ofTheProject, "chat-1");
  neon.takes("maker-key-1", ofU, "maker");
  await device.hold([keyOfNeon(), makerOfNeon()]);
  mac.person().approvals.length = 0;
  neon.asked.length = 0;
  alarmsMade.length = 0;
  alarmsCleared.length = 0;
});

test("an unlock begins a reading and makes the alarm for an hour later, and a second unlock within that hour begins none and makes the alarm for the same time", async () => {
  const began = Date.now();

  await linesAfter(openTheVault);
  await until(() => linesOfNeon().includes(lineOfTheQuestion));
  await linesAfter(lockTheVault);
  await linesAfter(openTheVault);
  await until(() => alarmsOfTheUses().length === 2);

  assert.deepEqual(linesOfNeon(), [...linesOfTheLists, lineOfTheQuestion]);
  const beginning = Number(
    device.pages.storage.data.get(nameOfTheLastBeginning),
  );
  assert.deepEqual(alarmsOfTheUses(), [
    { when: beginning + oneHour },
    { when: beginning + oneHour },
  ]);
  assert.ok(beginning >= began);
});

test("the alarm an hour after the last reading began reads the uses into the file, and neither makes nor ends the alarm of the lock", async () => {
  const [n] = await device.entries();
  assert.ok(n);
  await afterAnHour(openTheVault);
  await until(() => linesOfNeon().includes(lineOfTheQuestion));
  await linesAfter(() => undefined);
  neon.wasUsed("key-1", {
    from: aServer,
    at: new Date(Date.now() - 30 * oneMinute),
  });
  alarmsMade.length = 0;
  alarmsCleared.length = 0;

  await afterAnHour(ring(USES_ALARM));
  await until(async () => usesIn(await device.entryOf(n.id)).length > 0);

  assert.deepEqual(
    usesIn(await device.entryOf(n.id)).map(({ from }) => from),
    [aServer],
  );
  assert.deepEqual(
    alarmsMade.map(([name]) => name),
    [USES_ALARM],
  );
  assert.equal(alarmsCleared.includes(LOCK_ALARM), false);
});

test("the alarm within the hour and the alarm of a locked vault send nothing to Neon", async () => {
  await linesAfter(openTheVault);
  await until(() => linesOfNeon().includes(lineOfTheQuestion));
  neon.asked.length = 0;

  await linesAfter(ring(USES_ALARM));
  device.pages.storage.data.set(nameOfTheLastBeginning, Date.now() - oneHour);
  await linesAfter(lockTheVault);
  await linesAfter(ring(USES_ALARM));

  assert.deepEqual(linesOfNeon(), []);
});

test("the icon shows 1 for an approval, then 3 for the received entries, and no number after the list was shown, while one key carries a mark", async () => {
  await device.hold([
    keyOfAnotherService("old", {
      passwordChangedAt: new Date(Date.now() - 100 * oneDay).toISOString(),
    }),
  ]);
  await afterAnHour(openTheVault);
  const forTheKey = icon.text;
  await countFurtherEntriesNotSeen(countOfEntries.of(3));
  const approval = mac.asksFor("neon-chat");
  await linesAfter(ring(APPROVALS_ALARM));
  const forTheApproval = icon.text;
  approval.state = "given";
  await linesAfter(ring(APPROVALS_ALARM));
  const forTheEntries = icon.text;

  await linesAfter(() => {
    send({ type: "share-seen" }, popup);
    send(messageThatTheMarksWereSeen, popup);
  });
  const afterTheList = icon.text;
  await afterAnHour(ring(USES_ALARM));

  assert.deepEqual(
    [forTheKey, forTheApproval, forTheEntries, afterTheList, icon.text],
    ["1", "1", "3", "", ""],
  );
});

test("a page of a site that says that the marks were seen gets no answer, and the number stays", async () => {
  await device.hold([
    keyOfAnotherService("old", {
      passwordChangedAt: new Date(Date.now() - 100 * oneDay).toISOString(),
    }),
  ]);
  await afterAnHour(openTheVault);

  const { waits, replies } = send(
    messageThatTheMarksWereSeen,
    "https://site.example/",
  );
  await linesAfter(() => undefined);

  assert.deepEqual([waits, replies, icon.text], [false, [], "1"]);
});
