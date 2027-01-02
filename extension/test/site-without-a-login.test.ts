import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import {
  newFurtherVault,
  newKeyOfAVault,
} from "chrome-vault/src/further-vault";
import type { Entry } from "chrome-vault/src/vault";
import { askAgainAt, leaveTheSite } from "chrome-vault/src/what-is-not-asked";
import {
  controlsShownIn,
  shownWithin,
} from "chrome-vault/test/document-of-the-tests";
import { entryOf } from "chrome-vault/test/match-devices";
import { keyOf } from "chrome-vault/test/popup-of-a-device";
import { addressAtHome } from "chrome-vault/test/two-accounts";
import {
  hostOfThePopup,
  lockThePopup,
  openThePopupWith,
  popupOfTheTests,
  press,
  save,
  type,
} from "chrome-vault/test/whole-popup";

const noLogin = "이 사이트의 로그인이 아직 없어요";
const asksAtTheNextSignIn =
  "다음에 로그인할 때 저장할지 물어요. + 추가로 직접 넣을 수도 있어요";
const asksNothing =
  "이 사이트에서는 저장할지 묻지 않아요. 설정에서 바꿀 수 있어요";
const asksNothingInAPrivateWindow =
  "시크릿 창에서는 저장할지 묻지 않아요. + 추가로 직접 넣을 수 있어요";
const waysIn = [asksAtTheNextSignIn, asksNothing, asksNothingInAPrivateWindow];
const emptyVault = "저장된 항목이 없어요+ 추가를 눌러 첫 계정을 저장해 주세요";
const nothingFound = "검색 결과가 없어요";

const pageOfTheLogin = "https://shop.example/login";
const pageWithoutALogin = "https://other.example/login";
const settingsOfTheBrowser = "chrome://settings/";
const siteNotAskedAbout = "other.co.kr";
const pageNotAskedAbout = "https://www.other.co.kr/login";

const loginAt = (url: string, title: string) =>
  ({
    ...entryOf(title, `password of ${title}`),
    url,
    username: "minji",
  }) satisfies Entry;

const login = loginAt("https://shop.example", "shop");
const key = keyOf("deploy", "value of the key");
const everyEntry = [login, key];
const rowsOfEveryEntry = ["deploy", "shop"];

interface Run {
  address: string;
  entries?: Entry[];
  isPrivate?: boolean;
  prepare?: () => Promise<void> | void;
  act?: () => void;
}

const fieldOfTheSearch = () => {
  const found = document.querySelector<HTMLInputElement>("#search");
  assert.ok(found, "the popup has no field for a search");
  return found;
};

function search(text: string) {
  const field = fieldOfTheSearch();
  field.value = text;
  field.dispatchEvent(new Event("input"));
}

const searchForMin = () => search("min");
const chooseEntriesToSend = () => press("보내기");

async function openAt({
  address,
  entries = everyEntry,
  isPrivate = false,
  prepare = () => undefined,
  act = () => undefined,
}: Run) {
  await lockThePopup();
  await prepare();
  fieldOfTheSearch().value = "";
  popupOfTheTests.isInAPrivateWindow = isPrivate;
  popupOfTheTests.addressesOfTheTab.splice(0, Infinity, address);
  await openThePopupWith(entries);
  act();
}

function partsOfTheList() {
  const list = document.querySelector("#list");
  assert.ok(list);
  return shownWithin(list).filter(
    (part) =>
      part.tag === "p" ||
      ["group-label", "entry-title"].includes(part.className) ||
      (part.tag === "button" && part.closest(".entry") === null),
  );
}

const textsOfTheList = () =>
  partsOfTheList().map(({ textContent }) => textContent);

const titlesOfTheList = () =>
  partsOfTheList()
    .filter(({ className }) => className === "group-label")
    .map(({ textContent }) => textContent);

const fillsOfTheList = () =>
  controlsShownIn("#list").filter(({ name }) => name === "채우기").length;

async function chooseNotToBeAskedAt(site: string) {
  await openAt({ address: settingsOfTheBrowser });
  assert.equal(await leaveTheSite(site), true);
}

const { fake, further } = hostOfThePopup;

async function keepAFurtherFileThatDoesNotOpen() {
  further.put(
    await newFurtherVault(newKeyOfAVault(), newKeyOfAVault(), {
      server: fake.settings.address,
      address: addressAtHome,
    }),
  );
}

function nameAFurtherFileThatIsNotRead() {
  further.unread.push("/vault.json.further/00.json");
}

afterEach(async () => {
  popupOfTheTests.addressesOfTheTab.length = 0;
  popupOfTheTests.isInAPrivateWindow = false;
  further.unread.length = 0;
  for (const { id } of further.vaults()) further.takeAway(id);
  await lockThePopup();
});

const keyOfTheHost = keyOf("a service", "value of the key", {
  url: "https://other.example",
});

for (const [vault, { entries, rows }] of Object.entries({
  "without an entry of its host": {
    entries: everyEntry,
    rows: rowsOfEveryEntry,
  },
  "with a key of a service at its host": {
    entries: [...everyEntry, keyOfTheHost],
    rows: ["a service", ...rowsOfEveryEntry],
  },
}))
  test(`at a site without a login the list says so above the other entries, without a button: a vault ${vault}`, async () => {
    await openAt({ address: pageWithoutALogin, entries });

    assert.deepEqual(textsOfTheList(), [
      "이 사이트",
      noLogin,
      asksAtTheNextSignIn,
      "다른 항목",
      ...rows,
    ]);
  });

for (const address of ["https://mail.other.example/", "https://other.example/"])
  test(`a login of login.other.example is another entry at ${address}`, async () => {
    const beside = loginAt("https://login.other.example", "beside");

    await openAt({ address, entries: [...everyEntry, beside] });

    assert.deepEqual(textsOfTheList(), [
      "이 사이트",
      noLogin,
      asksAtTheNextSignIn,
      "다른 항목",
      "beside",
      ...rowsOfEveryEntry,
    ]);
  });

test("a vault without an entry says the same at a site whatever the search holds", async () => {
  await openAt({ address: pageWithoutALogin, entries: [] });
  const before = textsOfTheList();
  searchForMin();
  const after = textsOfTheList();

  const atTheSite = ["이 사이트", noLogin, asksAtTheNextSignIn];
  assert.deepEqual([before, after], [atTheSite, atTheSite]);
});

for (const [where, run] of Object.entries({
  "a page that is no site": { address: settingsOfTheBrowser },
  "a further account that does not open": {
    address: pageWithoutALogin,
    prepare: keepAFurtherFileThatDoesNotOpen,
  },
}))
  test(`a vault without an entry says that it is empty: ${where}`, async () => {
    await openAt({ ...run, entries: [] });

    assert.deepEqual(textsOfTheList(), [emptyVault]);
  });

const loginOverHttp = loginAt("http://other.example", "over http");

const runsWithoutTheSentence = {
  "the site of a login": {
    address: pageOfTheLogin,
    titles: ["이 사이트", "다른 항목"],
  },
  "a page over http": { address: "http://plain.example/", titles: ["전체"] },
  "a page that is no site": {
    address: settingsOfTheBrowser,
    titles: ["전체"],
  },
  "another port of the host of a login": {
    address: "https://shop.example:8443/login",
    titles: ["전체"],
  },
  "another port below the host of a login": {
    address: "https://mail.shop.example:8443/",
    titles: ["전체"],
  },
  "another scheme of the host of a login": {
    address: pageWithoutALogin,
    entries: [...everyEntry, loginOverHttp],
    titles: ["전체"],
  },
  "a further account that does not open": {
    address: pageWithoutALogin,
    prepare: keepAFurtherFileThatDoesNotOpen,
    titles: ["전체"],
  },
  "a further account that the host does not read": {
    address: pageWithoutALogin,
    prepare: nameAFurtherFileThatIsNotRead,
    titles: ["전체"],
  },
  "a search": {
    address: pageWithoutALogin,
    act: searchForMin,
    titles: ["검색 결과"],
  },
  "a choice of entries for another device": {
    address: pageWithoutALogin,
    act: chooseEntriesToSend,
    titles: ["전체"],
  },
};

for (const [where, { titles, ...run }] of Object.entries(
  runsWithoutTheSentence,
))
  test(`the list does not say that the site has no login: ${where}`, async () => {
    await openAt(run);

    assert.equal(textsOfTheList().includes(noLogin), false);
    assert.deepEqual(titlesOfTheList(), titles);
  });

test("the list says again that the site has no login once the search field is empty", async () => {
  await openAt({ address: pageWithoutALogin, act: searchForMin });
  const during = textsOfTheList();

  search("");

  assert.equal(during.includes(noLogin), false);
  assert.ok(textsOfTheList().includes(noLogin));
});

test("spaces alone in the search field change nothing of the list at a site without a login", async () => {
  await openAt({ address: pageWithoutALogin, act: () => search("  ") });

  assert.deepEqual(textsOfTheList(), [
    "이 사이트",
    noLogin,
    asksAtTheNextSignIn,
    "다른 항목",
    ...rowsOfEveryEntry,
  ]);
});

test("a login that is added at the site takes the place of the sentence", async () => {
  await openAt({ address: pageWithoutALogin, act: () => press("+ 추가") });
  type("아이디", "sora");
  type("비밀번호", "typed by hand 1!");

  await save();

  assert.deepEqual(textsOfTheList(), [
    "이 사이트",
    "other.example",
    "다른 항목",
    ...rowsOfEveryEntry,
  ]);
  assert.equal(fillsOfTheList(), 1);
});

for (const [vault, entries] of Object.entries({
  "with entries": everyEntry,
  "without an entry": [],
}))
  test(`a vault ${vault} says that the next sign-in at the site is asked about`, async () => {
    await openAt({ address: pageWithoutALogin, entries });

    assert.deepEqual(textsOfTheList().slice(1, 3), [
      noLogin,
      asksAtTheNextSignIn,
    ]);
  });

test("the list says that the next sign-in is asked about after the person chose another site not to be asked about", async () => {
  await chooseNotToBeAskedAt(siteNotAskedAbout);

  await openAt({ address: pageWithoutALogin });

  assert.deepEqual(textsOfTheList().slice(1, 3), [
    noLogin,
    asksAtTheNextSignIn,
  ]);
});

test("the list says at each host of a site that is not asked about that no question comes", async () => {
  await chooseNotToBeAskedAt(siteNotAskedAbout);

  for (const address of [pageNotAskedAbout, "https://login.other.co.kr/"]) {
    await openAt({ address });

    assert.deepEqual(
      textsOfTheList(),
      ["이 사이트", noLogin, asksNothing, "다른 항목", ...rowsOfEveryEntry],
      address,
    );
  }
});

for (const address of [pageWithoutALogin, pageNotAskedAbout])
  test(`in a private window the list says that no question comes there: ${address}`, async () => {
    await chooseNotToBeAskedAt(siteNotAskedAbout);

    await openAt({ address, isPrivate: true });

    assert.deepEqual(textsOfTheList(), [
      "이 사이트",
      noLogin,
      asksNothingInAPrivateWindow,
      "다른 항목",
      ...rowsOfEveryEntry,
    ]);
  });

const saysHowALoginGetsIn = () =>
  textsOfTheList().some((text) => waysIn.includes(text ?? ""));

const runsWithoutAWayIn = {
  "the site of a login": { address: pageOfTheLogin },
  "the site of a login in a private window": {
    address: pageOfTheLogin,
    isPrivate: true,
  },
  "another port of the host of a login": {
    address: "https://shop.example:8443/login",
  },
  "an empty vault at a page that is no site": {
    address: settingsOfTheBrowser,
    entries: [],
  },
  "a search": { address: pageWithoutALogin, act: searchForMin },
  "a choice of entries for another device": {
    address: pageWithoutALogin,
    act: chooseEntriesToSend,
  },
};

for (const [where, run] of Object.entries(runsWithoutAWayIn))
  test(`the list does not say how a login gets in: ${where}`, async () => {
    await openAt(run);

    assert.equal(saysHowALoginGetsIn(), false);
  });

test("the list does not say at the site of a login that the site is not asked about", async () => {
  await chooseNotToBeAskedAt("shop.example");

  await openAt({ address: pageOfTheLogin });

  assert.equal(saysHowALoginGetsIn(), false);
  assert.equal(await askAgainAt("shop.example"), true);
});

const runsOfASearch = {
  "a site without a login": { address: pageWithoutALogin, act: searchForMin },
  "a page that is no site": {
    address: settingsOfTheBrowser,
    act: searchForMin,
  },
  "a choice of entries for another device": {
    address: pageWithoutALogin,
    act: () => {
      chooseEntriesToSend();
      searchForMin();
    },
  },
};

for (const [where, run] of Object.entries(runsOfASearch))
  test(`rows that a search left and that do not fill the page are called the result of the search: ${where}`, async () => {
    await openAt(run);

    assert.deepEqual(textsOfTheList(), ["검색 결과", "shop"]);
  });

test("a search that leaves a login of the site keeps the titles of the list, and one that leaves another entry alone does not", async () => {
  const keyWithTheLetters = keyOf("share", "value of the key");
  await openAt({
    address: pageOfTheLogin,
    entries: [login, keyWithTheLetters],
    act: () => search("sh"),
  });
  const both = textsOfTheList();

  search("share");

  assert.deepEqual(both, ["이 사이트", "shop", "다른 항목", "share"]);
  assert.deepEqual(textsOfTheList(), ["검색 결과", "share"]);
});

test("a search that leaves nothing says so without a title", async () => {
  await openAt({
    address: pageWithoutALogin,
    act: () => search("held by no entry"),
  });

  assert.deepEqual(textsOfTheList(), [nothingFound]);
});
