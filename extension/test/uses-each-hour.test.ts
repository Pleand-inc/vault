import assert from "node:assert/strict";
import { test } from "node:test";

import type { Entry } from "chrome-vault/src/vault";
import { millisecondsMoved } from "chrome-vault/test/fake-server";
import {
  lineOfOrgOne,
  lineOfTheKeysOfAPerson,
  lineOfTheOrganizations,
  lineOfTheQuestion,
  ofTheProject,
  ofU,
} from "chrome-vault/test/neon-of-the-tests";
import { popupOf } from "chrome-vault/test/popup-of-uses";
import {
  aServer,
  anotherServer,
  deviceWithNeon,
  deviceWithoutAnAccount,
  givesTheValueOfChatTwo,
  inSeoul,
  isUsedAt,
  keyOfAnotherService,
  keyOfNeon,
  makerOfNeon,
  moveTo,
  oneDay,
  oneHour,
  oneMinute,
  threeInTheAfternoon,
  timeOf,
  timeOn,
  twoDevicesWithNeon,
} from "chrome-vault/test/uses-of-devices";
import type { RunWithNeon } from "chrome-vault/test/uses-of-devices";

const linesOfTheLists = [
  lineOfTheKeysOfAPerson,
  lineOfTheOrganizations,
  lineOfOrgOne,
];
const linesOfTheFirstReading = [...linesOfTheLists, lineOfTheQuestion];
const halfAnHour = millisecondsMoved.of(30 * oneMinute);
const stillUsed = "전에 쓰던 키를 아직 쓰는 곳이 있어요";

const three = Date.parse(threeInTheAfternoon);
const halfAnHourLessThan90DaysAgo = new Date(
  three - 90 * oneDay + 30 * oneMinute,
).toISOString();
const of100DaysAgo = new Date(three - 100 * oneDay).toISOString();
const of200DaysAgo = new Date(three - 200 * oneDay).toISOString();

type StandOfTheVault = "open" | "locked";

const keyThatIsOldInHalfAnHour = () =>
  keyOfAnotherService("old in half an hour", {
    passwordChangedAt: halfAnHourLessThan90DaysAgo,
  });

async function alarmAt({ fake, uses }: RunWithNeon, time: string) {
  moveTo(fake, inSeoul(time));
  await uses.alarmOrOpening();
}

async function withAKeyBeforeThatIsUsed(n: Entry, ...others: Entry[]) {
  const run = await deviceWithNeon(n, makerOfNeon(), ...others);
  await run.uses.alarmOrOpening();
  await givesTheValueOfChatTwo(run, n.id);
  run.fake.advance(halfAnHour);
  run.neon.isUsedFrom("key-1", anotherServer);
  run.fake.advance(halfAnHour);
  return run;
}

test("no request goes to Neon and no alarm is made when an hour passes while the vault is locked", async () => {
  const { uses, device } = await deviceWithNeon(keyOfNeon(), makerOfNeon());
  device.isLocked = true;

  const asked = await uses.linesAskedIn(() => uses.alarmAnHourLater());

  assert.deepEqual(asked, []);
  assert.deepEqual(uses.alarmsMadeFor, []);
});

test("a vault is read at no opening and no alarm before an hour passed since the last reading began, and at the opening and at the alarm after it", async () => {
  const run = await deviceWithNeon(keyOfNeon(), makerOfNeon());
  const { uses, device } = run;
  const asksAt = async (time: string, stand: StandOfTheVault) => {
    device.isLocked = stand === "locked";
    return uses.linesAskedIn(() => alarmAt(run, `2026-12-27T${time}`));
  };
  await asksAt("09:00", "open");

  const asked = [
    await asksAt("09:30", "open"),
    await asksAt("10:00", "locked"),
    await asksAt("13:00", "open"),
    await asksAt("14:00", "open"),
    await asksAt("15:00", "locked"),
  ];

  assert.deepEqual(asked, [[], [], linesOfTheLists, linesOfTheLists, []]);
  assert.deepEqual(
    uses.alarmsMadeFor,
    ["10:00", "10:00", "14:00", "15:00"].map((time) =>
      timeOf(`2026-12-27T${time}`),
    ),
  );
});

test("a vault whose clock stands before the beginning of the last reading is read at once", async () => {
  const run = await deviceWithNeon(keyOfNeon(), makerOfNeon());
  await alarmAt(run, "2026-12-27T09:00");

  const asked = await run.uses.linesAskedIn(() =>
    alarmAt(run, "2026-12-27T08:00"),
  );

  assert.deepEqual(asked, linesOfTheLists);
});

test("a second alarm in the same turn begins no second reading", async () => {
  const { uses } = await deviceWithNeon(keyOfNeon(), makerOfNeon());

  const asked = await uses.linesAskedIn(() =>
    Promise.all([uses.alarmOrOpening(), uses.alarmOrOpening()]),
  );

  assert.deepEqual(asked, linesOfTheFirstReading);
});

test("a second alarm while Neon has not answered the first request begins no second reading", async () => {
  const { uses, neon } = await deviceWithNeon(keyOfNeon(), makerOfNeon());
  const steps = new Array<() => void>();
  const isAsked = new Promise<void>((resolve) => steps.push(resolve));
  const isAnswered = new Promise<void>((resolve) => steps.push(resolve));
  const [tellThatItIsAsked = () => undefined, answer = () => undefined] = steps;
  neon.at(lineOfTheKeysOfAPerson, async () => {
    tellThatItIsAsked();
    await isAnswered;
    return undefined;
  });

  const lines = await uses.linesAskedIn(async () => {
    const first = uses.alarmOrOpening();
    await isAsked;
    await uses.alarmOrOpening();
    answer();
    await first;
  });

  assert.deepEqual(lines, linesOfTheFirstReading);
});

test("a vault that locks before Neon answered the list of an organization sends no further request, and its file is as before", async () => {
  const { uses, neon, device } = await deviceWithNeon(
    keyOfNeon(),
    makerOfNeon(),
  );
  neon.isUsedFrom("key-1", aServer);
  const before = await device.entries();
  neon.at(lineOfOrgOne, async () => {
    device.isLocked = true;
    return undefined;
  });

  const asked = await uses.linesAskedIn(() => uses.alarmOrOpening());

  assert.deepEqual(asked, linesOfTheLists);
  assert.deepEqual(await device.entries(), before);
});

test("the icon shows 2 after the alarm at which one key became 90 days old and a key before was used, and after the lock", async () => {
  const run = await withAKeyBeforeThatIsUsed(
    keyOfNeon(),
    keyThatIsOldInHalfAnHour(),
  );
  const { uses, device } = run;
  const shownBefore = uses.icon;

  await uses.alarmOrOpening();
  const afterTheAlarm = uses.icon;
  device.isLocked = true;
  await uses.alarmAnHourLater();

  assert.deepEqual([shownBefore, afterTheAlarm, uses.icon], ["", "2", "2"]);
});

test("the icon shows no number after the list was shown, at the next alarm too, and the row keeps its mark", async () => {
  const n = keyOfNeon();
  const run = await withAKeyBeforeThatIsUsed(n, keyThatIsOldInHalfAnHour());
  const { uses } = run;
  await uses.alarmOrOpening();

  await uses.theListIsShown();
  const afterTheList = uses.icon;
  await uses.alarmAnHourLater();

  assert.deepEqual([afterTheList, uses.icon], ["", ""]);
  assert.deepEqual((await popupOf(run)).marksOnTheRowOf(n), [stillUsed]);
});

test("a list that was shown on one device leaves the number on the icon of another", async () => {
  const { uses, usesOfD2 } = await twoDevicesWithNeon(
    keyOfAnotherService("one", { passwordChangedAt: of100DaysAgo }),
    keyOfAnotherService("two", { passwordChangedAt: of200DaysAgo }),
  );
  await uses.alarmOrOpening();
  await usesOfD2.alarmOrOpening();
  const shownBefore = [uses.icon, usesOfD2.icon];

  await uses.theListIsShown();
  await usesOfD2.alarmAnHourLater();

  assert.deepEqual(shownBefore, ["2", "2"]);
  assert.deepEqual([uses.icon, usesOfD2.icon], ["", "2"]);
});

test("a key that gets two marks at one alarm is counted once", async () => {
  const run = await withAKeyBeforeThatIsUsed(keyOfNeon());
  const { uses, neon, fake } = run;
  neon.wasMade("key-2", new Date(timeOn(fake).getTime() - 200 * oneDay));

  await uses.alarmOrOpening();

  assert.equal(uses.icon, "1");
});

test("a key whose mark was seen is counted again when it gets another mark", async () => {
  const n = keyOfNeon();
  const run = await deviceWithNeon(n, makerOfNeon());
  const { uses } = run;
  await uses.alarmOrOpening();
  moveTo(run.fake, inSeoul("2027-01-01T09:00"));
  await givesTheValueOfChatTwo(run, n.id);
  isUsedAt(run, "2027-01-03T09:00", anotherServer);
  await alarmAt(run, "2027-01-03T10:00");
  const whileItIsUsed = uses.icon;
  await uses.theListIsShown();
  const afterTheList = uses.icon;

  await alarmAt(run, "2027-02-07T10:00");

  assert.deepEqual([whileItIsUsed, afterTheList, uses.icon], ["1", "", "1"]);
});

test("a key of another service that becomes 90 days old is counted within an hour in a vault without a key of Neon, and Neon gets no request", async () => {
  const { uses } = await deviceWithNeon(keyThatIsOldInHalfAnHour());
  await uses.alarmOrOpening();
  const shownBefore = uses.icon;

  const asked = await uses.linesAskedIn(() => uses.alarmAnHourLater());

  assert.deepEqual([shownBefore, uses.icon], ["", "1"]);
  assert.deepEqual(asked, []);
});

test("what the extension keeps outside the file and shows on the icon holds no four characters in a row of a value", async () => {
  const values = ["Zq~7p~Lw~2x~", "Hn~4k~Tr~9s~", "Mc~8j~Rf~3g~"];
  const [present = "", before = "", ofTheMaker = ""] = values;
  const n = keyOfNeon({ password: before });
  const { uses, neon, device, fake } = await deviceWithoutAnAccount(
    n,
    makerOfNeon({ password: ofTheMaker }),
  );
  neon.takes(before, ofTheProject, "chat-before");
  neon.takes(present, ofTheProject, "chat-present");
  neon.takes(ofTheMaker, ofU, "maker");
  await uses.alarmOrOpening();
  await device.change(n.id, {
    password: present,
    passwordChangedAt: timeOn(fake).toISOString(),
  });
  fake.advance(millisecondsMoved.of(oneHour));
  neon.isUsedFrom(before, anotherServer);
  await uses.alarmOrOpening();
  const counted = uses.icon;
  await uses.theListIsShown();

  const kept = JSON.stringify([
    [...device.pages.storage.data],
    uses.shownOnTheIcon,
    uses.alarmsMadeFor,
  ]);

  assert.equal(counted, "1");
  for (const name of ["uses-read-since", "marks-of-keys-seen"])
    assert.ok(kept.includes(name));
  for (const value of values)
    for (let start = 0; start + 4 <= value.length; start += 1)
      assert.equal(kept.includes(value.slice(start, start + 4)), false);
});
