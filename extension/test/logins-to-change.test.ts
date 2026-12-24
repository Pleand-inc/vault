import assert from "node:assert/strict";
import { test } from "node:test";

import { giveAServerToTheConnection } from "chrome-vault/src/connection";
import type { Entry } from "chrome-vault/src/vault";
import {
  keepTheWordsOfTheShops,
  nameOfTheWordsOfTheShopsOf,
} from "chrome-vault/src/words-of-the-shops";
import { answeredWith, atTheCode } from "chrome-vault/test/account-pages";
import {
  ChangesOfADevice,
  TestSite,
  addressOfTheTestSite,
  agoFromTheStart,
  bobAtTheTestSite,
  companyWith,
  oneDeviceWith,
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
  lineOfThePutOf,
} from "chrome-vault/test/match-devices";
import {
  recipeOfTheTestSite,
  shopsOfTheTests,
} from "chrome-vault/test/recipes-of-the-tests";

const { origin: anotherSite } = new URL("https://www.example.com");

const beganAt = async (entries: Entry[]) => {
  const { changes, device } = await oneDeviceWith(...entries);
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
  const { changes, device, site } = await oneDeviceWith(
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

test("the password of a shop of a customer is never changed", async () => {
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
        { url: `${addressOfTheTestSite}/${shop}` },
      ] satisfies Partial<Entry>[],
  ))
    assert.equal(await beganAt([loginThatIsDue(fields)]), false);
});

test("no change begins with a recipe whose host or opened address is of a shop, for a login without a word", async () => {
  const recipe = recipeOfTheTestSite();
  const ofTheTestSite = [...recipe.hosts];
  for (const ofAShop of [
    { ...recipe, hosts: [...ofTheTestSite, "samplemall1.example.net"] },
    {
      ...recipe,
      steps: [
        ...recipe.steps,
        { open: `${addressOfTheTestSite}/samplestore2` as const },
      ],
    },
  ]) {
    const { changes, fake, site } = await oneDeviceWith(loginThatIsDue());
    changes.recipes = { "test-site": ofAShop };
    site.hostsOfTheRecipe = ofAShop.hosts;

    await changes.alarm();
    assert.deepEqual(site.asked, []);

    fake.giveTheWords([]);
    await changes.match();
    assert.deepEqual(await changes.alarm(), { began: true });
  }
});

test("a word that came after the change was turned on holds the change back, and `change` stays", async () => {
  const x = loginThatIsDue({ username: "newmall" });
  const { changes, device, fake, site } = await oneDeviceWith(x);
  fake.giveTheWords([...shopsOfTheTests, "newmall"]);

  await changes.alarm();

  assert.deepEqual(site.asked, []);
  assert.deepEqual(await device.entryOf(x.id), x);
});

test("a change that waited for the match begins only after the words were answered", async () => {
  const { changes, device, site } = await oneDeviceWith(loginThatIsDue());
  const before = device.file();
  const held = device.pages.holdAt("GET /api/words-of-the-shops");

  const alarm = changes.alarm();
  await held.arrived;
  await new Promise((resolve) => {
    setTimeout(resolve, 20);
  });
  assert.deepEqual(site.asked, []);
  assert.deepEqual(device.file(), before);

  held.release();
  assert.deepEqual(await alarm, { began: true });
});

test("a list from before a word that another program puts back begins no change of the login of that word", async () => {
  const ofAShop = loginThatIsDue({ username: "newmall" });
  const x = loginThatIsDue();
  const { changes, device, fake, site } = await oneDeviceWith(ofAShop, x);
  const name = nameOfTheWordsOfTheShopsOf(device.holder().vault);
  const { data } = device.pages.storage;
  const listBefore = structuredClone(data.get(name));
  fake.giveTheWords([...shopsOfTheTests, "newmall"]);
  await device.match();
  data.set(name, listBefore);
  fake.next("GET /api/words-of-the-shops", answeredWith(503));

  assert.deepEqual(await changes.alarm(), { began: false });
  assert.deepEqual(await changes.alarm(), { began: true });
  assert.deepEqual(site.signIns, [x.username]);
});

test("a word that comes while a change waits for the account takes the change back before the site is asked", async () => {
  for (const words of [["alice@example.com"], null]) {
    const x = loginThatIsDue();
    const { changes, device, fake, site } = await oneDeviceWith(x);
    const line = lineOfThePutOf(x.id);
    device.pages.beforeARequest = async ({ method, url }) => {
      if (`${method} ${new URL(url).pathname}` === line)
        fake.giveTheWords(words);
    };

    await changes.alarm();

    assert.deepEqual(site.asked, []);
    const { updatedAt: _updatedAt, ...held } = await device.entryOf(x.id);
    const { updatedAt: _before, ...before } = x;
    assert.deepEqual(held, before);
  }
});

test("a device without the words begins no change and leaves the file, and one whose list has no word changes each login", async () => {
  const x = loginThatIsDue({ username: "smplst" });
  const fake = serverOfTheTests();
  fake.giveTheWords(null);
  const { device } = await firstDevice(fake, [x]);
  await device.match();
  const before = device.file();
  const changes = new ChangesOfADevice(device, new TestSite());

  assert.deepEqual(await changes.alarm(), { began: false });
  assert.deepEqual(device.file(), before);

  fake.giveTheWords([]);
  assert.deepEqual(await changes.alarm(), { began: true });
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
  const { changes, device } = await oneDeviceWith(x, same);

  assert.deepEqual(await changes.alarm(), { began: false });
  await device.takeOut(same.id);
  assert.deepEqual(await changes.alarm(), { began: true });
});

test("a login at another host of the recipe shares the sign-in", async () => {
  const { change: _change, ...other } = loginThatIsDue({
    url: "http://localhost:47320",
  });
  const { changes } = await oneDeviceWith(loginThatIsDue(), other);
  changes.recipes = {
    "test-site": {
      ...recipeOfTheTestSite(),
      hosts: ["localhost:47318", "localhost:47320"],
    },
  };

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
  const { changes, device } = await oneDeviceWith(loginThatIsDue());
  const before = device.file();
  device.isLocked = true;

  assert.deepEqual(await changes.alarm(), { began: false });
  assert.deepEqual(device.file(), before);
});

test("an alarm changes one of two due logins, and the next alarm the other", async () => {
  const x = loginThatIsDue();
  const bob = loginThatIsDue({ username: bobAtTheTestSite });
  const { changes, site } = await oneDeviceWith(x, bob);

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
  const { device, site, changes } = await oneDeviceWith(x);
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

test("a device that never was connected, and one whose first connection waits, begin no change and send no request, whether or not they hold a list", async () => {
  for (const waitsForItsCode of [false, true])
    for (const holdsAList of [false, true]) {
      const fake = serverOfTheTests();
      const device = new MatchingDevice(fake);
      const { connectedAt: _connectedAt, ...vault } = device.file();
      device.restore(vault);
      await device.hold([loginThatIsDue()]);
      if (waitsForItsCode) await atTheCode(device.pages.page());
      if (holdsAList) await keepTheWordsOfTheShops(device.holder(), []);
      const asked = fake.asked.length;
      const before = device.file();
      const changes = new ChangesOfADevice(device, new TestSite());

      assert.deepEqual(await changes.alarm(), { began: false });
      assert.deepEqual(device.file(), before);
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

test("a device whose connection has no server begins a change only after the server was written into it", async () => {
  const { device, changes, fake } = await oneDeviceWith(loginThatIsDue());
  await takeTheServerOutOfTheConnection(device.holder());
  const before = device.file();

  assert.deepEqual(await changes.alarm(), { began: false });
  assert.deepEqual(device.file(), before);
  await giveAServerToTheConnection(device.holder(), fake.settings);
  await changes.match();
  assert.deepEqual(await changes.alarm(), { began: true });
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
