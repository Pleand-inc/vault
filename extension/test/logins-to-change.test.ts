import assert from "node:assert/strict";
import { test } from "node:test";

import type { Entry } from "chrome-vault/src/vault";
import { answeredWith, atTheCode } from "chrome-vault/test/account-pages";
import {
  ChangesOfADevice,
  TestSite,
  addressOfTheTestSite,
  agoFromTheStart,
  bobAtTheTestSite,
  companyWith,
  deviceAloneWith,
  loginThatIsDue,
  oneDay,
  oneHour,
  timeAgo,
  twoDevicesWith,
} from "chrome-vault/test/changing-devices";
import type { TimeAgo } from "chrome-vault/test/changing-devices";
import { sharedCompany } from "chrome-vault/test/company-devices";
import { takeTheServerOutOfTheConnection } from "chrome-vault/test/connections-of-an-earlier-version";
import {
  aThirdMemberIn,
  saveInThePopupOf,
  thirdLeaves,
} from "chrome-vault/test/entries-in-a-company";
import { serverOfTheTests } from "chrome-vault/test/fake-server";
import {
  MatchingDevice,
  connectedAgain,
  firstDevice,
} from "chrome-vault/test/match-devices";
import {
  recipeOfTheTestSite,
  recipesOfTheTestsWith,
  shopsOfTheTests,
} from "chrome-vault/test/recipes-of-the-tests";

const { origin: anotherSite } = new URL("https://www.example.com");

const beganAt = async (entries: Entry[]) => {
  const { changes, device } = await deviceAloneWith(...entries);
  const before = device.file();
  const { began } = await changes.alarm();
  if (!began) assert.deepEqual(device.file(), before);
  return began;
};

const theLastChangeWas = (ago: TimeAgo, days = 30) =>
  loginThatIsDue({
    change: { recipe: "test-site", days },
    passwordChangedAt: agoFromTheStart(ago),
  });

test("a recipe that a storage or an entry holds begins no change", async () => {
  const whole = { ...recipeOfTheTestSite(), hosts: ["www.example.com"] };
  const { changes, device, site } = await deviceAloneWith(
    loginThatIsDue({
      url: anotherSite,
      change: { ...whole, recipe: "own", days: 30 },
    }),
  );
  await device.pages.storage.set({ recipes: { own: whole } });
  await device.session.set({ recipes: { own: whole } });

  assert.deepEqual(await changes.alarm(), { began: false });
  assert.deepEqual(site.asked, []);
});

test("the password of a shop of a customer is never changed, also with a recipe that the build refuses", async () => {
  const ofAShop = {
    ...recipeOfTheTestSite(),
    hosts: shopsOfTheTests.map((shop) => `${shop.toLowerCase()}.example.com`),
  };
  for (const fields of shopsOfTheTests.flatMap(
    (shop) =>
      [
        { username: shop },
        { username: `${shop.toUpperCase()}@example.com` },
        { title: `관리자 ${shop.toUpperCase()}` },
        { notes: `첫 줄\n${shop} 관리자` },
        {
          notes: shop.toUpperCase(),
          change: { recipe: "test-site", days: 90 },
          passwordToChangeSince: agoFromTheStart(timeAgo.of(oneHour)),
        },
        {
          url: `https://${shop}.example.com`,
          change: { recipe: "of-a-shop", days: 30 },
        },
      ] satisfies Partial<Entry>[],
  )) {
    const { changes, device } = await deviceAloneWith(loginThatIsDue(fields));
    changes.recipes = recipesOfTheTestsWith({ "of-a-shop": ofAShop });
    const before = device.file();

    assert.deepEqual(await changes.alarm(), { began: false });
    assert.deepEqual(device.file(), before);
  }
});

test("a change begins for no key, for no login without a password and for none whose `change` does not serve it", async () => {
  for (const fields of [
    { kind: "key" },
    { password: "" },
    { url: anotherSite },
    { change: { recipe: "gone", days: 30 } },
    { change: { recipe: "test-site", days: 7 } },
  ] satisfies Partial<Entry>[])
    assert.equal(await beganAt([loginThatIsDue(fields)]), false);
});

test("two logins of one sign-in are left until one of them is deleted", async () => {
  const x = loginThatIsDue();
  const same = loginThatIsDue({
    url: `${addressOfTheTestSite}/login`,
    username: "Alice@example.com",
  });
  const { changes, device } = await deviceAloneWith(x, same);

  assert.deepEqual(await changes.alarm(), { began: false });
  await device.takeOut(same.id);
  assert.deepEqual(await changes.alarm(), { began: true });
});

test("a login at another host of the recipe shares the sign-in", async () => {
  const { change: _change, ...other } = loginThatIsDue({
    url: "http://localhost:47320",
  });
  const { changes } = await deviceAloneWith(loginThatIsDue(), other);
  changes.recipes = recipesOfTheTestsWith({
    "test-site": {
      ...recipeOfTheTestSite(),
      hosts: ["localhost:47318", "localhost:47320"],
    },
  });

  assert.deepEqual(await changes.alarm(), { began: false });
});

test("a login with another user name at the same site does not hold a change back", async () => {
  const bob = loginThatIsDue({
    username: bobAtTheTestSite,
    passwordChangedAt: agoFromTheStart(timeAgo.of(oneDay)),
  });

  assert.equal(await beganAt([loginThatIsDue(), bob]), true);
});

test("the old entry of a move does not hold back the change of the login that stands for it", async () => {
  const { company, d1 } = await sharedCompany();
  const old = loginThatIsDue();
  await d1.add(old);
  await d1.match();
  await saveInThePopupOf(d1, old.id, { company: company.id });
  const { movedTo } = await d1.entryOf(old.id);
  assert.ok(movedTo);
  assert.equal((await d1.entryOf(movedTo)).company, company.id);
  const changes = new ChangesOfADevice(d1, new TestSite());

  assert.deepEqual(await changes.alarm(), { began: true });
  assert.notEqual((await d1.entryOf(movedTo)).password, old.password);
});

test("an old entry that the server refuses to delete does not hold back the change of the login that stands for it", async () => {
  const { fake, company, d1 } = await sharedCompany();
  const old = loginThatIsDue();
  await d1.add(old);
  await d1.match();
  await saveInThePopupOf(d1, old.id, { company: company.id });
  fake.next(`PUT /api/entries/${old.id}`, answeredWith(400));
  const changes = new ChangesOfADevice(d1, new TestSite());

  assert.deepEqual(await changes.alarm(), { began: true });
});

test("a login is due with the day on which its period is full", async () => {
  const almostThirtyDays = timeAgo.of(30 * oneDay - oneHour);
  const thirtyDays = timeAgo.of(30 * oneDay);
  const eightyNineDays = timeAgo.of(89 * oneDay);
  const ninetyDays = timeAgo.of(90 * oneDay);

  assert.equal(await beganAt([theLastChangeWas(almostThirtyDays)]), false);
  assert.equal(await beganAt([theLastChangeWas(thirtyDays)]), true);
  assert.equal(await beganAt([theLastChangeWas(eightyNineDays, 90)]), false);
  assert.equal(await beganAt([theLastChangeWas(ninetyDays, 90)]), true);
});

test("a login without a last change is due, and one with the mark is due the day after its change", async () => {
  const { passwordChangedAt: _changedAt, ...first } = loginThatIsDue();
  const marked = {
    ...theLastChangeWas(timeAgo.of(oneDay)),
    passwordToChangeSince: agoFromTheStart(timeAgo.of(oneHour)),
  };

  assert.equal(await beganAt([first]), true);
  assert.equal(await beganAt([marked]), true);
});

test("a mark without `change` begins no change", async () => {
  const { change: _change, ...login } = loginThatIsDue({
    passwordToChangeSince: agoFromTheStart(timeAgo.of(oneHour)),
  });

  assert.equal(await beganAt([login]), false);
});

test("a locked vault begins no change", async () => {
  const { changes, device } = await deviceAloneWith(loginThatIsDue());
  const before = device.file();
  device.isLocked = true;

  assert.deepEqual(await changes.alarm(), { began: false });
  assert.deepEqual(device.file(), before);
});

test("an alarm changes one of two due logins, and the next alarm the other", async () => {
  const x = loginThatIsDue();
  const bob = loginThatIsDue({ username: bobAtTheTestSite });
  const { changes, site } = await deviceAloneWith(x, bob);

  await changes.alarm();
  assert.equal(site.tabsOpened, 1);
  assert.deepEqual(site.signIns, [x.username]);
  await changes.alarm();
  assert.equal(site.tabsOpened, 2);
  assert.deepEqual(site.signIns, [x.username, bob.username]);
});

test("an alarm passes over a login of a company that cannot be changed now and one that failed an hour ago", async () => {
  const { fake, company, e1, changesOfE1, entry, site } =
    await companyWith(loginThatIsDue());
  const failed = loginThatIsDue({
    username: bobAtTheTestSite,
    changeFailure: { at: agoFromTheStart(timeAgo.of(oneHour)), count: 1 },
  });
  const own = loginThatIsDue({ username: "carol@example.com" });
  await e1.add(failed, own);
  for (let attempt = 1; attempt <= 6; attempt += 1)
    fake.next(`GET /api/companies/${company.id}`, answeredWith(418));

  await changesOfE1.alarm();

  assert.deepEqual(site.signIns, [own.username]);
  assert.deepEqual(await e1.entryOf(entry.id), entry);
  assert.deepEqual(await e1.entryOf(failed.id), failed);
});

test("a login that holds a password being set is left, however old that is", async () => {
  for (const ago of [60_000, oneHour]) {
    const x = loginThatIsDue();
    const { d1, d2, changes, site } = await twoDevicesWith(x);
    await d2.change(x.id, {
      passwordBeingSet: {
        password: "of-the-other-device",
        since: agoFromTheStart(timeAgo.of(ago)),
      },
    });
    await d2.match();
    await d1.match();
    const before = d1.file();

    assert.deepEqual(await changes.alarm(), { began: false });
    assert.equal(site.tabsOpened, 0);
    assert.deepEqual(d1.file(), before);
  }
});

test("of two browsers that read one file before either wrote it, one begins the change", async () => {
  const x = loginThatIsDue();
  const { device, site, changes } = await deviceAloneWith(x);
  const another = new ChangesOfADevice(device, site);
  const { write } = device.pages.disk;
  const arrivals = new Array<() => void>();
  const bothRead = new Promise<void>((resolve) => {
    arrivals.push(() => undefined, resolve);
  });
  device.pages.disk.write = async (...written) => {
    arrivals.shift()?.();
    await bothRead;
    return write(...written);
  };

  await Promise.all([changes.alarm(), another.alarm()]);

  assert.equal(arrivals.length, 0);
  assert.equal(site.tabsOpened, 1);
  assert.equal(site.newPasswords.length, 1);
  assert.equal((await device.entryOf(x.id)).password, site.givenPassword());
});

test("a vault that never was connected is changed without a request to the server, also while a first connection waits for its code", async () => {
  for (const waitsForItsCode of [false, true]) {
    const x = loginThatIsDue();
    const { fake, device, site, changes } = await deviceAloneWith(x);
    if (waitsForItsCode) await atTheCode(device.pages.page());
    const asked = fake.asked.length;

    await changes.alarm();

    assert.equal((await device.entryOf(x.id)).password, site.givenPassword());
    assert.equal(fake.asked.length, asked);
  }
});

test("a device that lost its connection begins a change only after it is connected again", async () => {
  const x = loginThatIsDue();
  const { d1, d2, changes, site } = await twoDevicesWith(x);
  const page = d2.pages.page();
  const list = await page.load();
  assert.ok(list?.kind === "devices");
  const row = list.rows.find(({ isThisDevice }) => !isThisDevice);
  assert.ok(row);
  await page.endADevice(list, row);

  await changes.alarm();
  assert.equal(site.tabsOpened, 0);
  await changes.alarm();
  assert.equal(site.tabsOpened, 0);
  await d1.pages.page().reconnect();
  await changes.alarm();
  assert.equal(site.tabsOpened, 0);
  await connectedAgain(d1);
  await changes.alarm();
  assert.equal(site.tabsOpened, 1);
});

test("a device whose connection its person ended on its page begins no change", async () => {
  const { d1, changes } = await twoDevicesWith(loginThatIsDue());
  const page = d1.pages.page();
  const list = await page.load();
  assert.ok(list?.kind === "devices");
  const row = list.rows.find(({ isThisDevice }) => isThisDevice);
  assert.ok(row);
  await page.endADevice(list, row);

  assert.deepEqual(await changes.alarm(), { began: false });
  assert.deepEqual(await changes.alarm(), { began: false });
});

test("a second browser that never was connected begins no change on the file of a connected one, and none on its backup", async () => {
  const fake = serverOfTheTests();
  const { device: first } = await firstDevice(fake, [loginThatIsDue()]);
  await first.match();
  const second = new MatchingDevice(fake);
  second.restore(first.file());
  second.pages.holder = { ...first.holder(), storage: second.pages.storage };
  const site = new TestSite();
  const changes = new ChangesOfADevice(second, site);
  const before = second.file();
  assert.ok(before.connectedAt);

  await changes.alarm();

  assert.equal(site.tabsOpened, 0);
  assert.deepEqual(second.file(), before);
});

test("a device whose other device was first takes the new password and begins no change", async () => {
  const x = loginThatIsDue();
  const { d1, d2, changes, changesOfD2, site } = await twoDevicesWith(x);
  await changesOfD2.alarm();
  await d2.match();

  const { began } = await changes.alarm();

  assert.equal(began, false);
  assert.equal((await d1.entryOf(x.id)).password, site.givenPassword());
});

test("a device whose connection has no server begins no change, and one that never was connected changes", async () => {
  const { d1, changes, site } = await twoDevicesWith(loginThatIsDue());
  await takeTheServerOutOfTheConnection(d1.holder());
  const before = d1.file();
  const alone = await deviceAloneWith(loginThatIsDue());

  assert.deepEqual(await changes.alarm(), { began: false });
  assert.equal(site.tabsOpened, 0);
  assert.deepEqual(d1.file(), before);
  assert.deepEqual(await alone.changes.alarm(), { began: true });
});

test("a server that is away holds the change back until a match goes to its end", async () => {
  const { fake, d1, changes } = await twoDevicesWith(loginThatIsDue());
  const before = d1.file();
  fake.next("GET /api/entries", answeredWith(503));

  assert.deepEqual(await changes.alarm(), { began: false });
  assert.deepEqual(d1.file(), before);
  assert.deepEqual(await changes.alarm(), { began: true });
});

test("a login of a company is changed only while the device shares its entries and the match of the company went to its end", async () => {
  const { fake, company, d1, changesOfE1, site } =
    await companyWith(loginThatIsDue());
  await aThirdMemberIn(fake, company, d1);
  thirdLeaves(fake, company);
  await d1.match();
  const wrappings = company.wrappings.splice(0);

  await changesOfE1.alarm();
  assert.equal(site.tabsOpened, 0);
  company.wrappings.push(...wrappings);
  fake.next(`GET /api/companies/${company.id}`, answeredWith(418));
  await changesOfE1.alarm();
  assert.equal(site.tabsOpened, 0);
  await changesOfE1.alarm();
  assert.equal(site.tabsOpened, 1);
});
