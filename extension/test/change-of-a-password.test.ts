import assert from "node:assert/strict";
import { test } from "node:test";

import {
  failureIn,
  passwordBeingSetIn,
  withTheNewPassword,
} from "chrome-vault/src/fields-of-a-change";
import type { Entry } from "chrome-vault/src/vault";
import { answeredWith, lostAfterActing } from "chrome-vault/test/account-pages";
import {
  agoFromTheStart,
  companyWith,
  deviceAloneWith,
  loginThatIsDue,
  oneDay,
  oneHour,
  startOfTheTests,
  timeAgo,
  twoDevicesWith,
} from "chrome-vault/test/changing-devices";
import type { ChangesOfADevice } from "chrome-vault/test/changing-devices";
import { addresses, leaves } from "chrome-vault/test/company-devices";
import {
  aThirdMemberIn,
  momentOfTheNewestGenerationIn,
  openedIn,
  saveInThePopupOf,
  thirdLeaves,
} from "chrome-vault/test/entries-in-a-company";
import {
  digestsByNode,
  keptOnTheAccount,
  lineOfThePutOf,
  openedOnTheAccount,
} from "chrome-vault/test/match-devices";
import type { MatchingDevice } from "chrome-vault/test/match-devices";
import { plain } from "code-checks/values/kind";
import { days as daysKind } from "code-checks/values/places";
import type { Days } from "code-checks/values/places";
import { milliseconds } from "code-checks/values/time";

const thirtyDaysAfter = (time: string) =>
  new Date(Date.parse(time) + 30 * oneDay).toISOString();

const namesOfAChange = [
  "passwordBeingSet",
  "changeFailure",
  "passwordToChangeSince",
];

function assertNoFieldOfAChangeThatRuns(entry: Entry) {
  assert.deepEqual(
    Object.keys(entry).filter((name) => namesOfAChange.includes(name)),
    [],
  );
}

async function assertIsUnsure(changes: ChangesOfADevice, id: string) {
  const entry = await changes.device.entryOf(id);
  assert.equal(entry.password, "old-secret-1");
  assert.ok(passwordBeingSetIn(entry));
  assert.equal(failureIn(entry), null);
  assert.equal(changes.site.tabsOpen, 0);
  return entry;
}

async function typesAPassword(
  device: MatchingDevice,
  id: string,
  typed: string,
) {
  const { passwordBeingSet: _set, ...rest } = await device.entryOf(id);
  await device.takeOut(id);
  await device.add({ ...rest, password: typed });
}

const inDays = (count: Days) =>
  agoFromTheStart(timeAgo.of(-plain(count) * oneDay));

async function failsOnEachDay(changes: ChangesOfADevice, count: Days) {
  for (let day = 1; day <= plain(count); day += 1) {
    await changes.alarm();
    changes.device.fake.advance(milliseconds.of(oneDay));
  }
}

test("the file holds the new password beside the present one at the first request of the site", async () => {
  const x = loginThatIsDue();
  const { changes, device, site } = await deviceAloneWith(x);
  const read = new Array<Entry>();
  site.atARequest.set("GET /sign-in", async () =>
    read.push(await device.entryOf(x.id)),
  );

  await changes.alarm();

  assert.equal(read[0]?.password, "old-secret-1");
  assert.deepEqual(read[0]?.passwordBeingSet, {
    password: site.givenPassword(),
    since: new Date(startOfTheTests).toISOString(),
  });
  assert.match(site.givenPassword(), /^[A-Za-z\d!_-]{20}$/u);
});

test("a file that cannot be written opens no tab", async () => {
  const { changes, device, site } = await deviceAloneWith(loginThatIsDue());
  device.refusesWrites = true;

  await changes.alarm();

  assert.deepEqual(site.asked, []);
});

test("the account holds the password that is being set at the first request of the site", async () => {
  const x = loginThatIsDue();
  const { changes, d1, fake, site } = await twoDevicesWith(x);
  const read = new Array<string>();
  site.atARequest.set("GET /sign-in", async () =>
    read.push(openedOnTheAccount(fake, await d1.pages.keyOfTheAccount(), x.id)),
  );

  await changes.alarm();

  const [atTheFirstRequest = ""] = read;
  assert.ok(atTheFirstRequest.includes(`"password":"${site.givenPassword()}"`));
  assert.ok(atTheFirstRequest.includes('"password":"old-secret-1"'));
});

test("a device asks for the entries of the account before it writes the file for a change", async () => {
  const { changes, d1 } = await twoDevicesWith(loginThatIsDue());
  const { disk } = d1.pages;
  const askedBeforeAWrite = new Array<string[]>();
  d1.pages.disk = {
    ...disk,
    write: async (...written) => {
      askedBeforeAWrite.push([...d1.pages.asked]);
      await disk.write(...written);
    },
  };
  const before = d1.pages.asked.length;

  await changes.alarm();

  const [first = []] = askedBeforeAWrite;
  assert.equal(first.slice(before).includes("GET /api/entries"), true);
});

test("the site is asked only after the company took the login under the newest generation", async () => {
  const { fake, company, d1, e1, changes, site, entry } =
    await companyWith(loginThatIsDue());
  const third = await aThirdMemberIn(fake, company, d1);
  await third.match();
  await d1.match();
  await e1.match();
  const line = `PUT /api/companies/${company.id}/entries/${entry.id}` as const;
  d1.pages.beforeARequest = async (request) => {
    if (`${request.method} ${new URL(request.url).pathname}` !== line) return;
    d1.pages.beforeARequest = async () => undefined;
    thirdLeaves(fake, company);
    await e1.match();
  };
  const putsOfD1 = () =>
    d1.pages.asked.filter((asked) => asked === line).length;
  const before = putsOfD1();
  const atTheFirstRequest = new Array<unknown>();
  site.atARequest.set("GET /sign-in", async () =>
    atTheFirstRequest.push(
      putsOfD1() - before,
      company.entries.get(entry.id)?.generation,
      await openedIn(company, d1, entry.id),
    ),
  );

  await changes.alarm();

  const [puts, generation, taken] = atTheFirstRequest;
  assert.deepEqual([puts, generation], [2, 2]);
  assert.match(String(taken), /passwordBeingSet/u);
});

test("a server that goes away before the write leaves nothing, and the first alarm after it is back begins a change", async () => {
  const x = loginThatIsDue();
  const { changes, d1, fake, site } = await twoDevicesWith(x);
  fake.next(lineOfThePutOf(x.id), answeredWith(503));

  await changes.alarm();

  assert.deepEqual(site.asked, []);
  assertNoFieldOfAChangeThatRuns(await d1.entryOf(x.id));
  assert.deepEqual(await changes.alarm(), { began: true });
});

test("an answer that was lost asks the site for nothing, and the file takes what the account holds", async () => {
  const x = loginThatIsDue();
  const { changes, d1, fake, site } = await twoDevicesWith(x);
  fake.next(lineOfThePutOf(x.id), lostAfterActing);

  await changes.alarm();
  await d1.match();

  assert.deepEqual(site.asked, []);
  const [entry, ...others] = await d1.entries();
  assert.deepEqual(others, []);
  assert.ok(entry);
  const being = passwordBeingSetIn(entry);
  assert.ok(being);
  assert.ok(
    openedOnTheAccount(fake, await d1.pages.keyOfTheAccount(), x.id).includes(
      being.password,
    ),
  );
});

test("a write that the server refuses, and one over the size, are failures without a step", async () => {
  for (const notes of [undefined, "가".repeat(30_000)]) {
    const x = loginThatIsDue();
    const { changes, d1, fake, site } = await twoDevicesWith(x);
    if (notes === undefined) fake.next(lineOfThePutOf(x.id), answeredWith(400));
    else await d1.change(x.id, { notes });

    await changes.alarm();

    const entry = await d1.entryOf(x.id);
    assert.deepEqual(site.asked, []);
    assert.equal(entry.passwordBeingSet, undefined);
    assert.equal(failureIn(entry)?.count, 1);
    assert.equal(failureIn(entry)?.step, undefined);
  }
});

test("of two devices that begin at once the one whose write came second gives way", async () => {
  const x = loginThatIsDue();
  const { changes, changesOfD2, d2, fake, site } = await twoDevicesWith(x);
  const line = lineOfThePutOf(x.id);
  const ofD1 = new Array<unknown>();
  d2.pages.beforeARequest = async (request) => {
    if (`${request.method} ${new URL(request.url).pathname}` !== line) return;
    d2.pages.beforeARequest = async () => undefined;
    site.atARequest.set("GET /sign-in", async () => {
      ofD1.push((await changes.device.entryOf(x.id)).passwordBeingSet);
      site.confirms = false;
    });
    await changes.alarm();
  };

  await changesOfD2.alarm();

  assert.equal(site.tabsOpened, 1);
  const [entry, ...others] = await d2.entries();
  assert.deepEqual(others, []);
  assert.deepEqual(entry?.passwordBeingSet, ofD1[0]);
  assert.equal(entry?.changeFailure, undefined);
  assert.equal(keptOnTheAccount(fake, x.id).version, 2);
});

test("a login that a person edits while the change waits for the page of the new password sends no new password", async () => {
  const { change, ...rest } = loginThatIsDue();
  assert.ok(change);
  for (const saved of [
    { ...rest, change, password: "typed-secret-3" },
    { ...rest },
    { ...rest, change, username: "bob@example.com" },
    { ...rest, change, url: "https://www.example.com" },
  ] satisfies Entry[]) {
    const { changes, device, site } = await deviceAloneWith({
      ...rest,
      change,
    });
    site.atARequest.set("GET /password", async () => {
      const { passwordBeingSet } = await device.entryOf(rest.id);
      await device.hold([
        {
          ...saved,
          ...(passwordBeingSet !== undefined && { passwordBeingSet }),
        },
      ]);
    });

    await changes.alarm();

    const { updatedAt: _updatedAt, ...held } = await device.entryOf(rest.id);
    const { updatedAt: _before, ...expected } = saved;
    assert.deepEqual(site.newPasswords, []);
    assert.deepEqual(held, expected);
    assert.equal(site.tabsOpen, 0);
  }
});

test("a login that is deleted while the change waits stays gone and sends no new password", async () => {
  const x = loginThatIsDue();
  const { changes, device, site } = await deviceAloneWith(x);
  site.atARequest.set("GET /password", () => device.takeOut(x.id));

  await changes.alarm();

  assert.deepEqual(site.newPasswords, []);
  assert.deepEqual(await device.entries(), []);
});

test("another password being set stays, and the change sends none", async () => {
  const x = loginThatIsDue();
  const { changes, device, site } = await deviceAloneWith(x);
  const passwordBeingSet = {
    password: "of-another-device",
    since: agoFromTheStart(timeAgo.of(60_000)),
  };
  site.atARequest.set("GET /password", () =>
    device.change(x.id, { passwordBeingSet }),
  );

  await changes.alarm();

  const entry = await device.entryOf(x.id);
  assert.deepEqual(site.newPasswords, []);
  assert.deepEqual(entry.passwordBeingSet, passwordBeingSet);
  assert.equal(entry.changeFailure, undefined);
});

test("a login that moves while the change waits sends no new password, and neither of its entries keeps a field of the change", async () => {
  const { company, changes, d1, site } = await companyWith(
    loginThatIsDue({ username: "carol@example.com" }),
  );
  const x = loginThatIsDue();
  await d1.hold([x]);
  await d1.match();
  site.atARequest.set("GET /password", () =>
    saveInThePopupOf(d1, x.id, { company: company.id }),
  );

  await changes.alarm();

  assert.deepEqual(site.newPasswords, []);
  const both = (await d1.entries()).filter(
    ({ username }) => username === x.username,
  );
  assert.equal(both.length, 2);
  for (const entry of both) assertNoFieldOfAChangeThatRuns(entry);
});

test("a change that the site took makes the new password the present one and keeps the one before for 30 days", async () => {
  const x = loginThatIsDue();
  const unknown = { fieldOfALaterVersion: { of: "x" } };
  const { changes, device, site } = await deviceAloneWith({
    ...x,
    ...unknown,
    passwordToChangeSince: agoFromTheStart(timeAgo.of(oneDay)),
    changeFailure: {
      at: agoFromTheStart(timeAgo.of(oneDay)),
      count: 1,
      step: 5,
    },
  });
  const since = new Date(startOfTheTests).toISOString();

  await changes.alarm();

  const entry = await device.entryOf(x.id);
  assert.equal(site.passwords.get(x.username), entry.password);
  assert.notEqual(entry.password, "old-secret-1");
  assert.deepEqual(entry, {
    ...x,
    ...unknown,
    password: site.givenPassword(),
    passwordChangedAt: since,
    passwordKept: [{ password: "old-secret-1", until: thirtyDaysAfter(since) }],
    updatedAt: entry.updatedAt,
  });
});

test("a note that is saved while the steps run stays beside the new password", async () => {
  const x = loginThatIsDue();
  const { changes, device, site } = await deviceAloneWith(x);
  site.atARequest.set("GET /password", () =>
    device.change(x.id, { notes: "saved meanwhile" }),
  );

  await changes.alarm();

  const entry = await device.entryOf(x.id);
  assert.equal(entry.notes, "saved meanwhile");
  assert.equal(entry.password, site.givenPassword());
});

test("a mark that is later than the beginning of the change stays, and the next alarm begins a change", async () => {
  const { fake, company, d1, changes, site, entry } =
    await companyWith(loginThatIsDue());
  const third = await aThirdMemberIn(fake, company, d1);
  await third.match();
  await d1.match();
  site.atARequest.set("POST /password", async () => {
    site.atARequest.clear();
    fake.advance(milliseconds.of(1_000));
    thirdLeaves(fake, company);
    await d1.match();
    await d1.match();
  });

  await changes.alarm();

  const changed = await d1.entryOf(entry.id);
  assert.equal(changed.password, site.givenPassword());
  assert.equal(
    changed.passwordToChangeSince,
    momentOfTheNewestGenerationIn(company),
  );
  assert.deepEqual(await changes.alarm(), { began: true });
});

test("a kept password keeps its time, and an eleventh takes the place of the one with the earliest time", async () => {
  const ten = [9, 3, 8, 7, 6, 5, 4, 12, 11, 10].map((days) => ({
    password: `kept-${days}` as const,
    until: inDays(daysKind.of(days)),
  }));
  const added = { password: "old-secret-1", until: inDays(daysKind.of(30)) };
  const older = { password: "older-secret-0", until: inDays(daysKind.of(10)) };
  for (const { kept, after } of [
    { kept: [older], after: [older, added] },
    {
      kept: ten,
      after: [...ten.filter(({ password }) => password !== "kept-3"), added],
    },
  ]) {
    const x = loginThatIsDue({ passwordKept: kept });
    const { changes, device } = await deviceAloneWith(x);

    await changes.alarm();

    assert.deepEqual((await device.entryOf(x.id)).passwordKept, after);
  }
});

test("a login that moved to a company after the sending step has the new password in both entries, and once after two matches", async () => {
  const { company, changes, d1, site } = await companyWith(
    loginThatIsDue({ username: "carol@example.com" }),
  );
  const x = loginThatIsDue();
  await d1.hold([x]);
  await d1.match();
  site.atARequest.set("POST /password", () =>
    saveInThePopupOf(d1, x.id, { company: company.id }),
  );

  await changes.alarm();

  const named = async () =>
    (await d1.entries()).filter(({ username }) => username === x.username);
  assert.deepEqual(
    (await named()).map(({ password }) => password),
    [site.givenPassword(), site.givenPassword()],
  );
  await changes.match();
  await changes.match();
  assert.deepEqual(
    (await named()).map((entry) => [entry.password, entry.company]),
    [[site.givenPassword(), company.id]],
  );
});

test("a password that was typed with a move after the sending step is kept in the moved login", async () => {
  const { company, changes, d1, site } = await companyWith(
    loginThatIsDue({ username: "carol@example.com" }),
  );
  const x = loginThatIsDue();
  await d1.hold([x]);
  await d1.match();
  site.atARequest.set("POST /password", () =>
    saveInThePopupOf(d1, x.id, {
      company: company.id,
      password: "typed-secret-3",
    }),
  );

  await changes.alarm();

  const moved = (await d1.entries()).find(
    (entry) => entry.company === company.id && entry.username === x.username,
  );
  assert.ok(moved);
  assert.equal(moved.password, site.givenPassword());
  assert.deepEqual(moved.passwordKept, [
    {
      password: "typed-secret-3",
      until: thirtyDaysAfter(String(moved.passwordChangedAt)),
    },
  ]);
});

test("a password that was typed after the sending step is kept", async () => {
  const x = loginThatIsDue();
  const { changes, device, site } = await deviceAloneWith(x);
  site.atARequest.set("POST /password", () =>
    typesAPassword(device, x.id, "typed-secret-3"),
  );

  await changes.alarm();

  const entry = await device.entryOf(x.id);
  assert.equal(entry.password, site.givenPassword());
  assert.deepEqual(entry.passwordKept, [
    {
      password: "typed-secret-3",
      until: agoFromTheStart(timeAgo.of(-30 * oneDay)),
    },
  ]);
});

test("a login that was deleted after the sending step comes back with the new password", async () => {
  const x = loginThatIsDue();
  const { changes, device, site } = await deviceAloneWith(x);
  site.atARequest.set("POST /password", () => device.takeOut(x.id));

  await changes.alarm();

  const [entry, ...others] = await device.entries();
  assert.deepEqual(others, []);
  assert.equal(entry?.id, x.id);
  assert.equal(entry?.password, site.givenPassword());
});

test("a login of a company that the device left after the sending step does not come back", async () => {
  const { fake, company, d1, e1, changesOfE1, entry, site } =
    await companyWith(loginThatIsDue());
  site.atARequest.set("POST /password", async () => {
    leaves(fake, company, addresses.q);
    await e1.match();
  });

  await changesOfE1.alarm();
  await d1.match();

  assert.deepEqual(await e1.entries(), []);
  assert.equal(
    passwordBeingSetIn(await d1.entryOf(entry.id))?.password,
    site.givenPassword(),
  );
});

test("a login that another device settled first is not written again", async () => {
  const x = loginThatIsDue();
  const { changes, d1, d2, site } = await twoDevicesWith(x);
  const settled = new Array<string>();
  site.atARequest.set("POST /password", async () => {
    await d2.match();
    await d2.hold(
      (await d2.entries()).map((entry) => {
        const set = passwordBeingSetIn(entry);
        return set === null
          ? entry
          : withTheNewPassword(entry, set, new Date(startOfTheTests));
      }),
    );
    await d2.match();
    await d1.match();
    settled.push(d1.revision);
  });

  await changes.alarm();

  assert.equal(d1.revision, settled[0]);
  assert.deepEqual(
    (await d1.entries()).map(({ password }) => password),
    [site.givenPassword()],
  );
});

test("another device of the person gets the new password, the kept one and the time once", async () => {
  const x = loginThatIsDue();
  const { changes, d1, d2 } = await twoDevicesWith(x);

  await changes.alarm();
  await d1.match();
  await d2.match();

  assert.deepEqual(
    (await d2.entries()).map((entry) => digestsByNode(entry)),
    [digestsByNode(await d1.entryOf(x.id))],
  );
  const { password, passwordKept, passwordChangedAt } = await d2.entryOf(x.id);
  const changed = await d1.entryOf(x.id);
  assert.deepEqual(
    [password, passwordKept, passwordChangedAt],
    [changed.password, changed.passwordKept, changed.passwordChangedAt],
  );
});

test("a member whose vault was locked gets the new password with the match after it was opened, and begins no change", async () => {
  const { changes, changesOfE1, d1, e1, entry, site } =
    await companyWith(loginThatIsDue());
  e1.isLocked = true;
  await changes.alarm();
  await d1.match();
  await changesOfE1.alarm();
  e1.isLocked = false;

  const { began } = await changesOfE1.alarm();

  const changed = await d1.entryOf(entry.id);
  assert.equal(began, false);
  assert.equal(changed.password, site.givenPassword());
  assert.deepEqual(
    (await e1.entries()).map((each) => [
      each.password,
      each.passwordKept,
      each.passwordChangedAt,
    ]),
    [[changed.password, changed.passwordKept, changed.passwordChangedAt]],
  );
});

test("a site that refuses the present password leaves a failure with the step after the sign-in", async () => {
  const x = loginThatIsDue();
  const { changes, device, site } = await deviceAloneWith(x);
  site.passwords.set(x.username, "another");

  await changes.alarm();

  const entry = await device.entryOf(x.id);
  const failedAt = new Date(plain(device.fake.now())).toISOString();
  assert.equal(entry.password, "old-secret-1");
  assert.equal(entry.passwordBeingSet, undefined);
  assert.deepEqual(entry.changeFailure, { at: failedAt, count: 1, step: 5 });
  assert.deepEqual(site.newPasswords, []);
  assert.equal(site.tabsOpen, 0);
});

test("a sending step that could not press adds one to the failures", async () => {
  const x = loginThatIsDue({
    changeFailure: {
      at: agoFromTheStart(timeAgo.of(oneDay)),
      count: 1,
      step: 5,
    },
  });
  const { changes, device, site } = await deviceAloneWith(x);
  site.isTheButtonDisabled = true;

  await changes.alarm();

  const entry = await device.entryOf(x.id);
  assert.equal(entry.passwordBeingSet, undefined);
  assert.deepEqual(entry.changeFailure, {
    at: new Date(plain(device.fake.now())).toISOString(),
    count: 2,
    step: 10,
  });
});

test("the next try comes 24 hours after a failure", async () => {
  const { changes, fake, site } = await deviceAloneWith(loginThatIsDue());
  site.passwords.clear();
  await changes.alarm();

  fake.advance(milliseconds.of(23 * oneHour));
  assert.deepEqual(await changes.alarm(), { began: false });
  fake.advance(milliseconds.of(oneHour));
  assert.deepEqual(await changes.alarm(), { began: true });
});

test("three failures in a row stop the changes of a login and mark it with the time of the third", async () => {
  const x = loginThatIsDue();
  const { changes, device, fake, site } = await deviceAloneWith(x);
  site.passwords.clear();
  await failsOnEachDay(changes, daysKind.of(3));

  const entry = await device.entryOf(x.id);
  assert.equal(failureIn(entry)?.count, 3);
  assert.equal(entry.passwordToChangeSince, failureIn(entry)?.at);
  assert.deepEqual(await changes.alarm(), { began: false });
  fake.advance(milliseconds.of(30 * oneDay));
  assert.deepEqual(await changes.alarm(), { began: false });
});

test("a third failure leaves the time of a mark that the login has", async () => {
  const mark = agoFromTheStart(timeAgo.of(7 * oneDay));
  const x = loginThatIsDue({
    passwordToChangeSince: mark,
    changeFailure: { at: agoFromTheStart(timeAgo.of(oneDay)), count: 2 },
  });
  const { changes, device, site } = await deviceAloneWith(x);
  site.passwords.clear();

  await changes.alarm();

  const entry = await device.entryOf(x.id);
  assert.equal(failureIn(entry)?.count, 3);
  assert.equal(entry.passwordToChangeSince, mark);
});

test("a change that is taken begins the count of the failures anew", async () => {
  const x = loginThatIsDue();
  const { changes, device, fake, site } = await deviceAloneWith(x);
  const passwords = [...site.passwords];
  site.passwords.clear();
  await failsOnEachDay(changes, daysKind.of(2));
  for (const [user, password] of passwords) site.passwords.set(user, password);
  await changes.alarm();
  site.passwords.clear();
  fake.advance(milliseconds.of(30 * oneDay));
  await changes.alarm();

  const entry = await device.entryOf(x.id);
  assert.equal(failureIn(entry)?.count, 1);
  assert.equal(entry.passwordToChangeSince, undefined);
});

test("a sending step without the expected answer, or whose own answer was lost, leaves both passwords and no failure", async () => {
  for (const spoil of [
    (changes: ChangesOfADevice) => {
      changes.site.confirms = false;
    },
    (changes: ChangesOfADevice) => {
      changes.site.takesTheNewPassword = false;
    },
    (changes: ChangesOfADevice) => {
      changes.site.confirms = false;
      changes.site.answersThePress = false;
    },
  ]) {
    const x = loginThatIsDue();
    const { changes, site } = await deviceAloneWith(x);
    spoil(changes);

    await changes.alarm();

    const entry = await assertIsUnsure(changes, x.id);
    assert.equal(passwordBeingSetIn(entry)?.password, site.givenPassword());
    assert.equal(site.newPasswords.length, 1);
  }
});

test("a tab that the person closes leaves both passwords, at the sign-in and after the sending step", async () => {
  for (const line of ["POST /sign-in", "POST /password"]) {
    const x = loginThatIsDue();
    const { changes, site } = await deviceAloneWith(x);
    site.atARequest.set(line, async () => {
      site.tabsOpen = 0;
    });

    await changes.alarm();

    await assertIsUnsure(changes, x.id);
    assert.equal(site.asked.at(-1), line);
  }
});

test("a lock while the change waits ends its requests and leaves both passwords", async () => {
  const x = loginThatIsDue();
  const { changes, device, site } = await deviceAloneWith(x);
  site.atARequest.set("POST /sign-in", async () => {
    device.isLocked = true;
  });

  await changes.alarm();
  device.isLocked = false;

  await assertIsUnsure(changes, x.id);
  assert.equal(site.asked.at(-1), "POST /sign-in");
});

test("a file that cannot be written at the end leaves both passwords", async () => {
  const x = loginThatIsDue();
  const { changes, device, site } = await deviceAloneWith(x);
  site.atARequest.set("POST /password", async () => {
    device.refusesWrites = true;
  });

  await changes.alarm();

  await assertIsUnsure(changes, x.id);
  assert.equal(site.passwords.get(x.username), site.givenPassword());
});

test("a computer that slept before the sending step begins no further step", async () => {
  const x = loginThatIsDue();
  const { changes, device, fake, site } = await deviceAloneWith(x);
  site.atARequest.set("GET /password", async () => {
    fake.advance(milliseconds.of(oneHour));
  });

  await changes.alarm();

  assert.deepEqual(site.newPasswords, []);
  assert.equal(failureIn(await device.entryOf(x.id))?.step, 6);
});

test("a kept password goes at the first alarm after its time, and the field with the last one", async () => {
  const kept = [1, 3].map((days) => ({
    password: `kept-${days}` as const,
    until: agoFromTheStart(timeAgo.of(-days * oneDay)),
  }));
  const x = loginThatIsDue({
    passwordChangedAt: agoFromTheStart(timeAgo.of(oneDay)),
  });
  const { changes, device, fake } = await deviceAloneWith({
    ...x,
    passwordKept: kept,
  });

  for (const left of [
    { passwordKept: kept },
    { passwordKept: kept.slice(1) },
    {},
  ]) {
    await changes.alarm();
    const entry = await device.entryOf(x.id);
    assert.deepEqual(entry, { ...x, ...left, updatedAt: entry.updatedAt });
    fake.advance(milliseconds.of(2 * oneDay));
  }
});

test("a kept password that goes on two devices leaves the login once on both", async () => {
  const x = loginThatIsDue({
    passwordKept: [
      { password: "kept", until: agoFromTheStart(timeAgo.of(-oneDay)) },
    ],
    passwordChangedAt: agoFromTheStart(timeAgo.of(oneDay)),
  });
  const { changes, changesOfD2, d1, d2, fake } = await twoDevicesWith(x);
  fake.advance(milliseconds.of(2 * oneDay));

  await changes.alarm();
  await changesOfD2.alarm();
  await d1.match();
  await d2.match();

  for (const device of [d1, d2]) {
    const [entry, ...others] = await device.entries();
    assert.deepEqual(others, []);
    assert.equal(entry?.id, x.id);
    assert.equal("passwordKept" in entry, false);
  }
});

test("no storage, no request to the server and no line of the console holds a password of a change", async (t) => {
  const written = new Array<unknown>();
  for (const name of ["log", "error", "warn", "info", "debug"] as const)
    t.mock.method(console, name, (...line: unknown[]) => written.push(line));
  const x = loginThatIsDue();
  const { changes, d1, fake, site } = await twoDevicesWith(x);

  await changes.alarm();
  await d1.match();
  site.confirms = false;
  fake.advance(milliseconds.of(30 * oneDay));
  await changes.alarm();
  await d1.match();

  assert.equal(site.newPasswords.length, 2);
  const everything = JSON.stringify([
    written,
    [...d1.pages.storage.data],
    [...d1.session.data],
    d1.file(),
    fake.asked.map(({ path, text }) => [path, text]),
  ]);
  for (const password of ["old-secret-1", ...site.newPasswords])
    for (const form of [
      password,
      Buffer.from(password).toString("base64").replace(/=+$/u, ""),
      Buffer.from(password).toString("base64url"),
    ])
      assert.equal(everything.includes(form), false);
});
