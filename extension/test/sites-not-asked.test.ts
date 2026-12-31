import assert from "node:assert/strict";
import { beforeEach, mock, test } from "node:test";

import {
  askAgainAt,
  leaveTheSite,
  sitesNotAsked,
} from "chrome-vault/src/what-is-not-asked";
import {
  computer,
  local,
  lockTheVault,
  session,
} from "chrome-vault/test/background-that-asks";
import {
  TabWithALogin,
  askedTab,
  beginWithAnEmptyVault,
  changeOf,
  isInTheMemory,
  keepOf,
  loginOf,
  passwordBefore,
  passwordTyped,
  site,
  vault,
} from "chrome-vault/test/tab-with-a-login";

const nameOfTheSite = "example.co.kr";
const besideTheSite = "https://www.example.co.kr/login";
const anotherSite = "https://other.co.kr/login";

const keepAtAnotherSite = { kind: "keep", whose: "kim · other.co.kr" };

async function leaveTheSiteAtTheQuestionFor(username: string) {
  const tab = await askedTab(username);
  assert.deepEqual(await tab.answers("not-at-this-site"), {
    kind: "site-left",
  });
  return tab;
}

beforeEach(beginWithAnEmptyVault);

test("no sign-in at a site that was left is asked about, also after the browser was closed", async () => {
  await leaveTheSiteAtTheQuestionFor("kim");
  const written = mock.method(session.data, "set");
  const tab = new TabWithALogin(besideTheSite);

  for (const username of ["kim", "lee", ""])
    assert.equal(await tab.signsIn(username), null, username);
  await lockTheVault();
  session.data.clear();
  await vault.open();
  assert.equal(await tab.signsIn("park"), null);

  assert.equal(
    JSON.stringify(written.mock.calls).includes(passwordTyped),
    false,
  );
  assert.deepEqual(await vault.entries(), []);
  written.mock.restore();
});

test("a sign-in in another tab before the site was left is not asked about", async () => {
  const other = new TabWithALogin();
  await other.types("lee");

  await leaveTheSiteAtTheQuestionFor("kim");

  assert.equal(isInTheMemory(), false);
  await other.opens(`${site}/orders`);
  assert.equal(await other.asks(), null);
});

test("another site is asked about after one was left", async () => {
  await leaveTheSiteAtTheQuestionFor("kim");

  assert.deepEqual(
    await new TabWithALogin(anotherSite).signsIn(),
    keepAtAnotherSite,
  );
});

test("the change of a password that the vault holds is asked at a site that was left", async () => {
  await vault.hold([loginOf("kim", passwordBefore)]);
  const tab = await leaveTheSiteAtTheQuestionFor("lee");

  assert.deepEqual(await tab.signsIn("kim"), changeOf("kim"));

  await vault.hold([]);
  assert.deepEqual(await tab.answers("yes"), { kind: "over" });
  assert.deepEqual(await vault.entries(), []);
  assert.equal(isInTheMemory(), false);
});

test("leaving a site ends the questions to keep a login of it in the other tabs, and no other question", async () => {
  await vault.hold([loginOf("park", passwordBefore)]);
  const beside = await askedTab("lee", besideTheSite);
  const ofAChange = await askedTab("park");
  const ofAnotherSite = await askedTab("kim", anotherSite);
  for (const tab of [beside, ofAChange, ofAnotherSite])
    tab.toldOfATypedLogin.length = 0;

  await leaveTheSiteAtTheQuestionFor("kim");

  assert.deepEqual(beside.toldOfATypedLogin, ["typed-login-over"]);
  assert.equal(await beside.asks(), null);
  assert.equal(isInTheMemory('"username":"lee"'), false);
  assert.deepEqual(ofAChange.toldOfATypedLogin, []);
  assert.deepEqual(await ofAChange.asks(), changeOf("park"));
  assert.deepEqual(ofAnotherSite.toldOfATypedLogin, []);
  assert.deepEqual(await ofAnotherSite.asks(), keepAtAnotherSite);
});

test("the sites that were left stand sealed in the local storage, and nobody is told of them", async () => {
  const tab = await askedTab();
  const requestsBefore = computer.requestsToServers.length;
  const itemsBefore = local.data.size;
  vault.asked.length = 0;
  computer.messagesToThePages.length = 0;

  const answer = await tab.answers("not-at-this-site");

  assert.deepEqual(await sitesNotAsked(), [nameOfTheSite]);
  assert.equal(local.data.size, itemsBefore + 1);
  assert.equal(computer.requestsToServers.length, requestsBefore);
  assert.equal(
    JSON.stringify([
      [...local.data],
      [...session.data],
      vault.asked,
      computer.messagesToThePages,
      answer,
    ]).includes(nameOfTheSite),
    false,
  );
});

test("another vault does not know the sites that were left before", async () => {
  await leaveTheSiteAtTheQuestionFor("kim");

  await lockTheVault();
  await vault.givesItsPlaceToAnotherOne();
  await vault.open();

  assert.deepEqual(await new TabWithALogin().signsIn(), keepOf("kim"));
});

test("a site that could not be written down can be left with another press", async () => {
  const tab = await askedTab();
  vault.isAway = true;
  assert.deepEqual(await tab.answers("not-at-this-site"), { kind: "failed" });
  assert.equal(isInTheMemory(), true);

  vault.isAway = false;

  assert.deepEqual(await tab.answers("not-at-this-site"), {
    kind: "site-left",
  });
});

test("a site that is asked about again forgets the logins that were left there, and those of another site stay", async () => {
  for (const address of [undefined, anotherSite]) {
    const tab = await askedTab("kim", address);
    await tab.answers("no");
  }
  await leaveTheSiteAtTheQuestionFor("lee");

  assert.equal(await askAgainAt(nameOfTheSite), true);

  assert.deepEqual(await sitesNotAsked(), []);
  assert.deepEqual(await new TabWithALogin().signsIn("kim"), keepOf("kim"));
  assert.equal(await new TabWithALogin(anotherSite).signsIn("kim"), null);
});

test("a site stands in the list once, in the order of the names", async () => {
  for (const left of ["shop.co.kr", nameOfTheSite, "shop.co.kr"])
    await leaveTheSite(left);

  assert.deepEqual(await sitesNotAsked(), [nameOfTheSite, "shop.co.kr"]);
});

test("a locked vault tells no site and changes none", async () => {
  await leaveTheSite(nameOfTheSite);
  await lockTheVault();

  assert.deepEqual(await sitesNotAsked(), []);
  assert.equal(await askAgainAt(nameOfTheSite), false);

  await vault.open();
  assert.deepEqual(await sitesNotAsked(), [nameOfTheSite]);
});
