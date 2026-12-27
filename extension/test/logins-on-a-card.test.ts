import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";

import type { Entry } from "chrome-vault/src/vault";
import {
  keyAsked,
  questionOf,
  questionOfALogin,
} from "chrome-vault/test/asking-mac";
import { passkeyOf } from "chrome-vault/test/asks-of-a-service";
import { plaintextOfAQuestion } from "chrome-vault/test/fixtures-of-a-login";
import {
  absent,
  listedAt,
  loginOf,
  loginsOfTheVault,
  mail,
  ofTheMail,
  ofTheShop,
  ofTheWork,
  openedAtALogin,
  openedInACompanyWithoutItsName,
  shop,
} from "chrome-vault/test/logins-of-a-device";
import {
  answersOfACard,
  deviceWithAPopup,
  keyOf,
  macBeside,
  nameOfACompany,
  pass,
  popupInACompany,
  reasonsOfACard,
} from "chrome-vault/test/popup-of-a-device";
import { seconds } from "code-checks/values/time";

const notConfirmed =
  "확인할 수 없는 승인 요청이 있어요. 회사 계정 페이지에서 명령을 연결한 Mac을 확인해 주세요";
const pickALogin = "채울 계정을 골라 주세요";
const noLogin = "이 기기의 금고에 이 사이트의 계정이 없어요";
const reasonsEndIt =
  "이 사이트의 계정이 있는 다른 기기에서는 승인할 수 있어요. 이유를 보내면 이 요청은 끝나요";
const pageUnderATeam = "https://login.team.example";

async function cardFor(page: string, entries?: Entry[]) {
  const { popup } = await openedAtALogin(page, entries);
  return popup.card();
}

const siteOf = async (page: string) => (await cardFor(page)).texts()[1];

const namesFor = async (page: string, entries: Entry[]) =>
  (await cardFor(page, entries)).names();

test("a question of a login that was sealed outside the extension is shown with its site", async () => {
  const { mac, popup } = await deviceWithAPopup(loginsOfTheVault);
  mac.asks(mac.sealedText(plaintextOfAQuestion));

  await popup.open();

  assert.equal(popup.card().texts()[1], "shop.example");
});

for (const [minutes, sentence] of [
  [1, "1분 동안 다시 묻지 않고 채워요"],
  [90, "1시간 30분 동안 다시 묻지 않고 채워요"],
  [1440, "24시간 동안 다시 묻지 않고 채워요"],
] as const)
  test(`${minutes} minutes of a login are told as ${sentence}`, async () => {
    const { mac, popup } = await deviceWithAPopup(loginsOfTheVault);
    mac.asksForALogin(shop, { minutes });

    await popup.open();

    assert.equal(popup.card().texts().includes(sentence), true);
  });

test("a card of a login shows the Mac, the site, the time of the question, for how long the Mac fills and the login", async () => {
  const { mac, popup } = await deviceWithAPopup(loginsOfTheVault);
  mac.asksForALogin(shop);
  await pass(seconds.of(120));

  await popup.open();

  assert.deepEqual(popup.card().texts(), [
    "작업실 맥의 Chrome이 로그인하려고 해요",
    "shop.example",
    "2분 전",
    "15분 동안 다시 묻지 않고 채워요",
    "본점",
    "main",
    ...answersOfACard,
  ]);
});

test("two Macs that ask for a login have a card each", async () => {
  const { device, mac, popup } = await deviceWithAPopup(loginsOfTheVault);
  const home = await macBeside(device, "집 맥");
  mac.asksForALogin(shop);
  home.asksForALogin(mail);

  await popup.open();

  assert.deepEqual(
    popup.shownCards().map((card) => card.texts().slice(0, 2)),
    [
      ["작업실 맥의 Chrome이 로그인하려고 해요", "shop.example"],
      ["집 맥의 Chrome이 로그인하려고 해요", "mail.example"],
    ],
  );
});

test("a card of a login and one of the keys of a run stand beside each other, above the list of the entries", async () => {
  const { device, mac, popup } = await deviceWithAPopup();
  const home = await macBeside(device, "집 맥");
  mac.asksForALogin(shop);
  home.asksFor("second");

  await popup.open();

  const [login, keys] = popup.shownCards().map((card) => card.texts());
  assert.equal(login?.[0], "작업실 맥의 Chrome이 로그인하려고 해요");
  assert.equal(login[1], "shop.example");
  assert.equal(keys?.[0], "집 맥의 명령이 키를 쓰려고 해요");
  assert.equal(keys.includes("second"), true);
  const places = [
    ...(document.querySelector("#screen-list")?.querySelectorAll("div") ?? []),
  ].map(({ id }) => id);
  assert.ok(places.indexOf("approvals") < places.indexOf("list"));
});

for (const [page, site] of [
  ["https://shop.example:8443", "shop.example:8443"],
  ["http://localhost:3000", "http://localhost:3000"],
  ["https://xn--shp-ted.example", "xn--shp-ted.example"],
] as const)
  test(`the site of ${page} is shown as ${site}`, async () => {
    assert.equal(await siteOf(page), site);
  });

test("a host under that of a login is shown whole, with that login", async () => {
  const card = await cardFor(pageUnderATeam, [
    loginOf("팀", "https://team.example"),
  ]);

  assert.equal(card.texts()[1], "login.team.example");
  assert.deepEqual(card.names(), ["팀"]);
});

test("the name of a Mac that asks for a login is shown as it is written, without an element of its own", async () => {
  const { device, popup } = await deviceWithAPopup(loginsOfTheVault);
  (await macBeside(device, "<i>맥</i>")).asksForALogin(shop);

  await popup.open();

  assert.equal(
    popup.card().texts()[0],
    "<i>맥</i>의 Chrome이 로그인하려고 해요",
  );
  assert.equal(popup.card().element.querySelector("i"), null);
});

test("a card lists the logins whose address has the scheme, the port and the host of the page or one above it, and no key", async () => {
  assert.deepEqual(
    await namesFor(pageUnderATeam, [
      loginOf("가", "https://team.example"),
      loginOf("나", pageUnderATeam),
      loginOf("다", "https://other.team.example"),
      loginOf("라", "https://team.example:8443"),
      loginOf("마", "http://team.example"),
      loginOf("바", "https://am.example"),
      keyOf("사", "value", { url: "https://team.example" }),
    ]),
    ["가", "나"],
  );
});

for (const page of [
  "https://shop.example.other.example",
  "https://my-shop.example",
])
  test(`${page} gets no login of shop.example`, async () => {
    assert.deepEqual(await namesFor(page, loginsOfTheVault), []);
  });

for (const [page, listed] of [
  ["http://plain.example", []],
  ["http://localhost:3000", ["나"]],
  ["http://127.0.0.1:3000", ["다"]],
  ["http://[::1]:3000", ["라"]],
] as const)
  test(`the page ${page} without encryption gets ${listed.length} logins`, async () => {
    assert.deepEqual(
      await namesFor(page, [
        loginOf("가", "http://plain.example"),
        loginOf("나", "http://localhost:3000"),
        loginOf("다", "http://127.0.0.1:3000"),
        loginOf("라", "http://[::1]:3000"),
      ]),
      listed,
    );
  });

test("a login that holds a passkey and no password is not listed", async () => {
  const page = "https://key.example";
  const withoutAPassword = loginOf("첫째", page, {
    password: "",
    passkey: await passkeyOf(),
  });

  const alone = await cardFor(page, [withoutAPassword]);
  assert.deepEqual(alone.names(), []);
  assert.equal(alone.texts().includes(noLogin), true);

  assert.deepEqual(
    await namesFor(page, [withoutAPassword, loginOf("둘째", page)]),
    ["둘째"],
  );
});

test("the logins of a card stand in the order of their names", async () => {
  const page = "https://order.example";

  assert.deepEqual(
    await namesFor(
      page,
      ["다 계정", "가 계정", "나 계정"].map((title) => loginOf(title, page)),
    ),
    ["가 계정", "나 계정", "다 계정"],
  );
});

test("two logins of a site are listed with their user names and the company of one, without a password and without another control", async () => {
  const { mac, popup } = await popupInACompany((company) => [
    ofTheMail,
    { ...ofTheWork, company },
  ]);
  mac.asksForALogin(mail);

  await popup.open();

  const card = popup.card();
  assert.deepEqual(card.logins(), [
    listedAt(ofTheMail),
    [...listedAt(ofTheWork), nameOfACompany],
  ]);
  for (const { password } of [ofTheMail, ofTheWork])
    assert.equal(card.element.textContent?.includes(password), false);
  assert.equal(card.element.querySelectorAll("input").length, 2);
  assert.deepEqual(card.buttons(), answersOfACard);
  for (const tag of ["a", "select", "textarea"])
    assert.equal(card.element.querySelector(tag), null);
});

test("two logins that differ in their address alone are shown with the sites of their addresses", async () => {
  const card = await cardFor(pageUnderATeam, [
    loginOf("팀", "https://team.example"),
    loginOf("팀", pageUnderATeam),
  ]);

  assert.deepEqual(
    new Set(card.logins().map((texts) => texts.join(" "))),
    new Set(["팀 name team.example", "팀 name login.team.example"]),
  );
});

test("logins that differ in their user name or their company are shown without the sites of their addresses", async () => {
  const { mac, popup } = await popupInACompany((company) => [
    loginOf("팀", "https://team.example", { username: "one" }),
    loginOf("팀", "https://team.example", { username: "two" }),
    loginOf("팀", pageUnderATeam, { username: "one", company }),
  ]);
  mac.asksForALogin(pageUnderATeam);

  await popup.open();

  assert.deepEqual(
    popup
      .card()
      .logins()
      .map((texts) => texts.join(" "))
      .toSorted(),
    ["팀 one", `팀 one ${nameOfACompany}`, "팀 two"],
  );
});

test("a login of a company without a known name says so", async () => {
  const { popup } = await openedInACompanyWithoutItsName(shop, (company) => [
    { ...ofTheShop, company },
  ]);

  assert.deepEqual(popup.card().logins(), [
    [...listedAt(ofTheShop), "알 수 없는 회사"],
  ]);
});

test("a login without a title and a user name is listed by its site and as one without a user name", async () => {
  const page = "https://bare.example";
  const card = await cardFor(page, [loginOf("", page, { username: "" })]);

  assert.deepEqual(card.logins(), [["bare.example", "아이디 없음"]]);
});

test("the names of a login are shown as they are written, without an element of theirs", async () => {
  const texts = ["<img src=x>", "<b>one</b>", "<u>회사</u>"] as const;
  const [title, username, nameOfItsCompany] = texts;
  const { bringTheName, popup } = await openedInACompanyWithoutItsName(
    shop,
    (company) => [loginOf(title, shop, { username, company })],
  );
  await bringTheName(nameOfItsCompany);
  await pass(seconds.of(5));

  const card = popup.card();
  assert.deepEqual(card.logins(), [texts]);
  for (const tag of ["img", "b", "u"])
    assert.equal(card.element.querySelector(tag), null);
});

test("a site without a login is told, with `이유 보내기` in the place of `승인` and that it ends the request", async () => {
  const card = await cardFor(absent);

  assert.equal(card.texts()[1], "absent.example");
  assert.deepEqual(card.texts().slice(-2 - reasonsOfACard.length), [
    noLogin,
    reasonsEndIt,
    ...reasonsOfACard,
  ]);
});

for (const [name, places, marks] of [
  [
    "from the person to a company",
    (company) => ({ before: {}, after: { company } }),
    [nameOfACompany],
  ],
  [
    "from a company to the person",
    (company) => ({ before: { company }, after: {} }),
    [],
  ],
] satisfies [
  string,
  (company: string) => { before: Partial<Entry>; after: Partial<Entry> },
  string[],
][])
  test(`a login that moved ${name} is listed once and given with its new password`, async () => {
    const { mac, popup } = await popupInACompany((company) => {
      const { before, after } = places(company);
      const moved = loginOf("본점", shop, {
        username: "main",
        password: "new password",
        ...after,
      });
      return [{ ...ofTheShop, ...before, movedTo: moved.id }, moved];
    });
    const approval = mac.asksForALogin(shop);
    await popup.openForAPress();
    const card = popup.card();
    assert.deepEqual(card.logins(), [[...listedAt(ofTheShop), ...marks]]);
    assert.equal(card.texts().includes(pickALogin), false);

    await card.press("승인");

    assert.equal(mac.loginGivenTo(approval)["password"], "new password");
  });

test("two logins that name each other as the one that they moved to are both listed", async () => {
  const page = "https://pair.example";
  const one = loginOf("하나", page);
  const other = loginOf("둘", page, { movedTo: one.id });

  assert.deepEqual(
    await namesFor(page, [{ ...one, movedTo: other.id }, other]),
    ["둘", "하나"],
  );
});

test("a question of a login with a fault, and one of another kind, shows the sentence alone", async () => {
  const { mac, popup } = await deviceWithAPopup();
  const ofARun = questionOf([keyAsked("first")], mac.now());
  const ofALogin = questionOfALogin(shop, mac.now());
  const faults = [
    ...[
      `${shop}/admin`,
      "https://SHOP.example",
      `${shop}:443`,
      "ftp://shop.example",
      undefined,
    ].map((page) => ({ ...ofALogin, page })),
    ...[0, 1441, 1.5, undefined].map((minutes) => ({ ...ofALogin, minutes })),
    ...[randomBytes(15).toString("base64url"), undefined].map((nonce) => ({
      ...ofALogin,
      nonce,
    })),
    ...["yesterday", undefined].map((askedAt) => ({ ...ofALogin, askedAt })),
    { ...ofALogin, note: "급해요" },
    { ...ofALogin, kind: "other" },
    { ...ofARun, kind: "other" },
    { ...ofARun, kind: "login" },
  ];
  for (const fault of faults) mac.asks(mac.sealed(fault));

  await popup.open();

  assert.deepEqual(
    popup.shownCards().map((card) => card.texts()),
    faults.map(() => [notConfirmed]),
  );
});

test("a login that is asked for by a Mac that is not confirmed shows the sentence alone", async () => {
  const { device, mac, popup } = await deviceWithAPopup(loginsOfTheVault);
  const another = await macBeside(device, "집 맥");
  const askOf = (changed: Partial<typeof mac.row>) =>
    macBeside(device, "다른 맥", changed);
  const outside = await askOf({});
  outside.asksForALogin(shop);
  device.fake.personOf(device.pages.address).askingDevices.splice(-1, 1);
  (await askOf({ seal: another.row.seal })).asksForALogin(shop);
  (await askOf({ description: "AAAA" })).asksForALogin(shop);
  mac.asks(another.sealed(questionOfALogin(shop, mac.now())));
  await pass(seconds.of(120));

  await popup.open();

  assert.deepEqual(
    popup.shownCards().map((card) => card.texts()),
    Array.from({ length: 4 }, () => [notConfirmed]),
  );
});
