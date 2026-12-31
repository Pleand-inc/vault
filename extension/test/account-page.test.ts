import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import { changeTheConnection } from "chrome-vault/src/connection";
import type { Connection } from "chrome-vault/src/connection";
import { z } from "chrome-vault/src/schemas";
import { serverOfAConnection } from "chrome-vault/src/server-settings";
import type { SettingsOfTheServer } from "chrome-vault/src/server-settings";
import { nameOfTheWordsOfTheShopsOf } from "chrome-vault/src/words-of-the-shops";
import {
  addressOfTheTests,
  answeredWith,
  linesOf,
  lost,
} from "chrome-vault/test/account-pages";
import {
  MATCH_ALARM,
  build,
  connectionKey,
  device,
  fake,
  itemOfTheConnection,
  nameOfTheConnection,
  network,
  openTheVault,
  putTheItemOfTheConnection,
  requestsAfter,
  ring,
  serverAtThisTime,
  unlock,
} from "chrome-vault/test/background-of-a-device";
import {
  statesOfAConnection,
  takeTheServerOutOfTheConnection,
} from "chrome-vault/test/connections-of-an-earlier-version";
import {
  buttonOf,
  buttonsShown,
  field,
  messageAt,
  textsIn,
} from "chrome-vault/test/document-of-the-tests";
import {
  secondAddressOfTheTests,
  settingsOfTheTests,
} from "chrome-vault/test/fake-server";
import type { ServerOfTheTests } from "chrome-vault/test/fake-server";
import { entryOf } from "chrome-vault/test/match-devices";
import {
  answerTheQuestion,
  giveTheCodeOf,
  openThePage,
  press,
  send,
  sendTheAddress,
  settled,
  shown,
} from "chrome-vault/test/page-of-the-account";

const { address } = settingsOfTheTests;
const second = serverAtThisTime({
  address: secondAddressOfTheTests,
  name: "다른 회사",
});
network.servers.push(second);
const connectedItem = itemOfTheConnection();
const nameOfTheWords = nameOfTheWordsOfTheShopsOf(device.file().id);

const stepOfTheServer = [
  "회사 계정에 연결",
  "회사 서버 주소",
  "회사 금고 사이트의 주소를 넣어 주세요",
  "서버 찾기",
];
const stepOfTheServerOfAConnection = [
  "회사 계정에 연결",
  "회사 서버 주소를 한 번 다시 넣어 주세요. 연결과 항목은 그대로 있어요",
  ...stepOfTheServer.slice(1),
];
const stepOfTheAddress = [
  "회사 계정에 연결",
  "보기 회사",
  address,
  "회사 메일",
  "@company.example 메일로 코드를 보내요",
  "코드 받기",
  "서버 주소 바꾸기",
];
const stepOfTheFixedAddressAt = (server: ServerOfTheTests) => [
  "회사 계정에 연결",
  server.settings.name,
  server.settings.address,
  "name@company.example로 코드를 보내요",
  "코드 받기",
  "서버 주소 바꾸기",
];
const ended = ["회사 계정", "이 기기의 연결이 끊겼어요", "다시 연결"];

const takeTheConnectionOut = () =>
  device.pages.storage.data.delete(nameOfTheConnection());

const holdAConnectionThat = (kind: keyof typeof statesOfAConnection) =>
  changeTheConnection(device.holder(), (held) =>
    held === null ? null : { ...held, state: statesOfAConnection[kind] },
  );

const showsTheList = () => shown()[0] === "연결된 기기";

async function asksOf(server: ServerOfTheTests, run: () => Promise<unknown>) {
  const from = server.asked.length;
  await run();
  return linesOf(server.asked.slice(from));
}

const sendTheMail = (typed: string) => send("address", typed, "코드 받기");

async function goToTheConnectionKey() {
  await openThePage();
  await sendTheAddress(address);
  await sendTheMail(addressOfTheTests);
  await giveTheCodeOf(fake, addressOfTheTests);
}

beforeEach(() => {
  putTheItemOfTheConnection(connectedItem);
  build.address = null;
  network.asked.length = 0;
  unlock();
});

test("a device without a connection is asked for the server alone, with an empty field and without a request, in a build with an address too", async () => {
  takeTheConnectionOut();
  for (const named of [null, second.settings.address]) {
    build.address = named;

    await openThePage();

    assert.deepEqual(shown(), stepOfTheServer);
    assert.equal(field("server").value, "");
  }
  assert.deepEqual(network.asked, []);
});

test("the address after the # of the page stands in the field of a device without a connection, is asked at the press alone, and is gone after another server is asked for", async () => {
  takeTheConnectionOut();
  await openThePage(address);

  assert.deepEqual(shown(), stepOfTheServer);
  assert.equal(field("server").value, address);
  assert.deepEqual(network.asked, []);

  await press("서버 찾기");
  assert.deepEqual(network.asked, [`${address}/api/settings`]);

  await press("서버 주소 바꾸기");
  assert.deepEqual(shown(), stepOfTheServer);
  assert.equal(field("server").value, "");
});

test("a device with a connection uses the address after the # for nothing, whether it is connected, waits, ended or holds no server", async () => {
  const askedOfTheSecond = second.asked.length;
  const shownWithAndWithoutTheLink = async () => {
    const item = itemOfTheConnection();
    await openThePage();
    const without = shown();
    await openThePage(second.settings.address);
    assert.deepEqual(shown(), without);
    assert.deepEqual(itemOfTheConnection(), item);
    return without;
  };

  assert.equal((await shownWithAndWithoutTheLink())[0], "연결된 기기");
  await holdAConnectionThat("waits");
  assert.deepEqual(
    await shownWithAndWithoutTheLink(),
    stepOfTheFixedAddressAt(fake),
  );
  await holdAConnectionThat("ended");
  assert.deepEqual(await shownWithAndWithoutTheLink(), ended);
  await takeTheServerOutOfTheConnection(device.holder());
  assert.deepEqual(
    await shownWithAndWithoutTheLink(),
    stepOfTheServerOfAConnection,
  );
  assert.equal(field("server").value, "");
  assert.equal(second.asked.length, askedOfTheSecond);
});

test("the settings are shown with the name above the address that was asked, before the field of the mail, after one request that names nobody", async () => {
  takeTheConnectionOut();
  await openThePage();
  const asked = fake.asked.length;

  await sendTheAddress("vault.company.example");

  assert.deepEqual(shown(), stepOfTheAddress);
  assert.deepEqual(network.asked, [`${address}/api/settings`]);
  assert.equal(document.activeElement, field("address"));
  assert.deepEqual(
    [...(fake.asked[asked]?.headers.keys() ?? [])].filter((name) =>
      /^(?:cookie|authorization|vault-)/u.test(name),
    ),
    [],
  );
});

test("each form of an address is asked at its origin, and a text that is none asks nothing and stays with its sentence", async () => {
  const local = serverAtThisTime({ address: "http://127.0.0.1:4010" });
  network.servers.push(local);
  takeTheConnectionOut();
  for (const [typed, origin] of [
    [address, address],
    [" Vault.Company.example/ ", address],
    ["vault.company.example", address],
    [local.settings.address, local.settings.address],
    [`${address}/install`, address],
    ["vault.company.example/devices?settings=account", address],
    [`${address}/#how-to-begin`, address],
    [`${local.settings.address}/install`, local.settings.address],
  ] as const) {
    network.asked.length = 0;
    await openThePage();
    await sendTheAddress(typed);
    assert.deepEqual(network.asked, [`${origin}/api/settings`]);
    assert.equal(shown()[2], origin);
  }

  network.asked.length = 0;
  await openThePage();
  for (const typed of [
    "",
    "http://vault.company.example",
    "http://vault.company.example/install",
    "https://name@vault.company.example",
    "name@company.example",
    "https://name@vault.company.example/install",
    "ftp://vault.company.example",
  ]) {
    await sendTheAddress(typed);
    assert.equal(field("server").value, typed);
    assert.equal(
      messageAt("server"),
      "주소를 확인해 주세요. 예: vault.example.com",
    );
  }
  assert.deepEqual(network.asked, []);
});

const answeredWithSettingsBut = (values: Partial<SettingsOfTheServer>) =>
  answeredWith(200, { ...settingsOfTheTests, name: "숨긴 이름", ...values });

test("an answer without settings that fit keeps the step with the typed address and the sentence, and nothing of the answer is shown or kept", async () => {
  takeTheConnectionOut();
  await openThePage();
  const stored = device.pages.textOfTheStorage();
  const askedOfTheSecond = second.asked.length;

  for (const plan of [
    answeredWith(404),
    answeredWith(429),
    answeredWith(503),
    answeredWith(302),
    lost,
    answeredWith(200, { address, name: "숨긴 이름" }),
    answeredWithSettingsBut({ address: second.settings.address }),
    answeredWithSettingsBut({ name: "숨긴\u{202E}이름" }),
    answeredWithSettingsBut({ mailDomain: "Company.example" }),
    answeredWithSettingsBut({ passkeyDomain: "127.0.0.1" }),
  ]) {
    fake.next("GET /api/settings", plan);
    await sendTheAddress(address);

    assert.deepEqual(shown(), [
      ...stepOfTheServer.slice(0, 3),
      "이 주소에서 회사 서버를 찾지 못했어요. 주소를 확인하거나 잠시 뒤에 다시 시도해 주세요",
      "서버 찾기",
    ]);
    assert.equal(field("server").value, address);
  }
  assert.equal(second.asked.length, askedOfTheSecond);
  assert.equal(device.pages.textOfTheStorage(), stored);
});

test("a name of one character, one of 64 and one with markup are shown as they are, for domains that are not those of the address", async () => {
  takeTheConnectionOut();
  for (const name of ["가", "가".repeat(64), "<b>보기</b>"]) {
    fake.next(
      "GET /api/settings",
      answeredWith(200, {
        address,
        name,
        mailDomain: "mail.example",
        passkeyDomain: "passkeys.other.example",
      }),
    );
    await openThePage();
    await sendTheAddress(address);

    assert.deepEqual(shown().slice(1, 5), [
      name,
      address,
      "회사 메일",
      "@mail.example 메일로 코드를 보내요",
    ]);
    assert.equal(document.querySelector("b"), null);
  }
});

test("a server that names no domain of the mail is shown with a field for any mail address, whose message stands at it", async () => {
  const open = serverAtThisTime({
    address: "https://vault-3.company.example",
    mailDomain: undefined,
  });
  network.servers.push(open);
  takeTheConnectionOut();
  await openThePage();
  await sendTheAddress(open.settings.address);

  assert.deepEqual(shown(), [
    "회사 계정에 연결",
    open.settings.name,
    open.settings.address,
    "메일 주소",
    "이 주소로 코드를 보내요",
    "코드 받기",
    "서버 주소 바꾸기",
  ]);

  await sendTheMail("other.example");
  assert.equal(messageAt("address"), "메일 주소를 확인해 주세요");
  assert.equal(field("address").value, "other.example");
  await sendTheMail("lee@other.example");
  assert.deepEqual(linesOf(open.asked), [
    "GET /api/settings",
    "POST /api/codes",
  ]);
});

test("another server before the code is asked from an empty field, and the first one hears nothing more", async () => {
  takeTheConnectionOut();
  await openThePage();
  const askedOfTheSecond = second.asked.length;

  const ofTheFirst = await asksOf(fake, async () => {
    await sendTheAddress(address);
    await press("서버 주소 바꾸기");
    assert.deepEqual(shown(), stepOfTheServer);
    assert.equal(field("server").value, "");
    assert.equal(document.activeElement, field("server"));
    await sendTheAddress(second.settings.address);
    await sendTheMail(addressOfTheTests);
  });

  assert.deepEqual(ofTheFirst, ["GET /api/settings"]);
  assert.deepEqual(linesOf(second.asked.slice(askedOfTheSecond)), [
    "GET /api/settings",
    "POST /api/codes",
  ]);
});

test("the step of the address sends an address of the domain alone, the step of the code follows, and a reload starts at the server with nothing kept", async () => {
  takeTheConnectionOut();
  await openThePage();
  await sendTheAddress(address);
  const asked = fake.asked.length;
  for (const typed of ["name@example.com", ""]) {
    await sendTheMail(typed);
    assert.equal(field("address").value, typed);
    assert.equal(messageAt("address"), "@company.example 메일을 입력해 주세요");
  }
  assert.equal(fake.asked.length, asked);

  await sendTheMail(" Name@Company.example ");
  assert.equal(
    fake.asked.at(-1)?.text,
    JSON.stringify({ email: addressOfTheTests }),
  );
  assert.deepEqual(shown(), [
    "회사 계정에 연결",
    "메일로 온 코드",
    "name@company.example로 코드를 보냈어요",
    "연결",
    "코드 다시 받기",
    "메일 주소 바꾸기",
  ]);

  field("code").value = "123456";
  await openThePage();
  assert.deepEqual(shown(), stepOfTheServer);
  assert.equal(field("server").value, "");
  for (const { data } of [device.pages.storage, device.session])
    for (const typed of [addressOfTheTests, address, "보기 회사", "123456"])
      assert.equal(JSON.stringify([...data]).includes(typed), false);
});

test("a connection that waits and one that ended show their server, ask it for a code without a request for its settings, and offer no other mail address", async () => {
  for (const kind of ["waits", "ended"] as const) {
    putTheItemOfTheConnection(connectedItem);
    await holdAConnectionThat(kind);
    const asked = await asksOf(fake, async () => {
      await openThePage();
      if (kind === "ended") {
        assert.deepEqual(shown(), ended);
        await press("다시 연결");
      }
      assert.deepEqual(shown(), stepOfTheFixedAddressAt(fake));
      assert.equal(document.querySelector("input"), null);
      await press("코드 받기");
    });

    assert.deepEqual(asked, ["POST /api/codes"]);
    assert.equal(
      fake.asked.at(-1)?.text,
      JSON.stringify({ email: addressOfTheTests }),
    );
    assert.deepEqual(buttonsShown(), ["연결", "코드 다시 받기"]);
  }
});

test("another server that the person did not connect to leaves a connection that waits and one that ended as they were, and a reload shows the first server", async () => {
  for (const kind of ["waits", "ended"] as const) {
    putTheItemOfTheConnection(connectedItem);
    await holdAConnectionThat(kind);
    const item = itemOfTheConnection();
    const goToTheAddress = async () => {
      await openThePage();
      if (kind === "ended") await press("다시 연결");
    };
    await goToTheAddress();
    await press("서버 주소 바꾸기");
    assert.deepEqual(shown(), stepOfTheServer);

    await sendTheAddress(second.settings.address);
    assert.deepEqual(shown(), stepOfTheFixedAddressAt(second));
    await press("코드 받기");
    assert.equal(second.asked.at(-1)?.path, "/api/codes");
    assert.deepEqual(itemOfTheConnection(), item);

    await goToTheAddress();
    assert.deepEqual(shown(), stepOfTheFixedAddressAt(fake));
    assert.deepEqual(itemOfTheConnection(), item);
  }
});

test("another server whose answer was lost is the server of a connection that waits and of one that ended after a reload, and the words of the shops of the first one are gone", async () => {
  for (const kind of ["waits", "ended"] as const) {
    putTheItemOfTheConnection(connectedItem);
    await holdAConnectionThat(kind);
    device.pages.storage.data.set(nameOfTheWords, "words of the first");
    await openThePage();
    if (kind === "ended") await press("다시 연결");
    await press("서버 주소 바꾸기");
    await sendTheAddress(second.settings.address);
    await press("코드 받기");
    assert.equal(device.pages.storage.data.has(nameOfTheWords), true);
    second.next("POST /api/devices", lost);
    second.next("POST /api/devices", lost);
    await giveTheCodeOf(second, addressOfTheTests);
    assert.equal(
      shown()[0],
      "지금 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요",
    );

    await openThePage();

    assert.deepEqual(shown(), stepOfTheFixedAddressAt(second));
    assert.equal(device.pages.storage.data.has(nameOfTheWords), false);
  }
});

test("a device without the server of its connection is asked for the address once, sees whose it is without a field, and may go back without a change", async () => {
  await takeTheServerOutOfTheConnection(device.holder());
  const item = itemOfTheConnection();
  await openThePage();
  assert.deepEqual(shown(), stepOfTheServerOfAConnection);

  await sendTheAddress("vault.company.example");
  assert.deepEqual(shown(), [
    "회사 계정에 연결",
    "보기 회사",
    address,
    "이 서버에 연결",
    "서버 주소 바꾸기",
  ]);
  assert.equal(document.querySelector("input"), null);
  assert.deepEqual(itemOfTheConnection(), item);

  await press("서버 주소 바꾸기");
  assert.deepEqual(shown(), stepOfTheServerOfAConnection);
  assert.equal(field("server").value, "");
  assert.deepEqual(itemOfTheConnection(), item);
});

test("`이 서버에 연결` writes the server alone, shows the list without a code and a key, and the device matches and sends an entry that was added before", async () => {
  const earlier = await takeTheServerOutOfTheConnection(device.holder());
  const added = entryOf("added without a server", "a");
  await device.add(added);
  await openThePage();
  const asked = await asksOf(fake, async () => {
    await sendTheAddress(address);
    await press("이 서버에 연결");
  });

  assert.equal(showsTheList(), true);
  assert.ok(shown().includes("이 기기"));
  assert.deepEqual(asked, [
    "GET /api/settings",
    "GET /api/devices",
    "GET /api/keys",
    "GET /api/asking-devices",
  ]);
  assert.deepEqual(await device.pages.held(), {
    ...earlier,
    server: serverOfAConnection.parse(fake.settings),
  });
  const matched = await requestsAfter(ring(MATCH_ALARM));
  assert.ok(matched.includes(`/api/entries/${added.id}`));
});

test("the page after the build gave its server to a connection that waits shows the step of the address, and to one that ended the end", async () => {
  for (const [kind, expected] of [
    ["waits", stepOfTheFixedAddressAt(fake)],
    ["ended", ended],
  ] as const) {
    putTheItemOfTheConnection(connectedItem);
    build.address = address;
    await takeTheServerOutOfTheConnection(
      device.holder(),
      statesOfAConnection[kind],
    );
    await requestsAfter(openTheVault);

    await openThePage();

    assert.deepEqual(shown(), expected);
  }
});

test("a connection that another program writes in clear or changes by a byte shows the step of the server, and no server gets a request", async () => {
  const held = await device.pages.held();
  const { box } = z
    .object({ box: z.object({ iv: z.string(), ct: z.string() }) })
    .parse(connectedItem);
  const sealed = Buffer.from(box.ct, "base64");
  sealed.writeUInt8(sealed.readUInt8(0) ^ 1, 0);

  for (const written of [
    { ...held, server: serverOfAConnection.parse(second.settings) },
    { box: { ...box, ct: sealed.toString("base64") } },
  ]) {
    putTheItemOfTheConnection(written);
    await openThePage();
    assert.deepEqual(shown(), stepOfTheServer);
  }
  assert.deepEqual(network.asked, []);
});

test("values of a second server in the storages and in the build change neither the list nor the server that the page shows after the end", async () => {
  const values = serverOfAConnection.parse(second.settings);
  const names = ["server.json", "server", ...Object.keys(values)];
  const areas = [device.pages.storage, device.session];
  for (const area of areas)
    await area.set({ "server.json": values, server: values, ...values });
  build.address = second.settings.address;
  const askedOfTheSecond = second.asked.length;

  await openThePage();
  assert.equal(showsTheList(), true);
  await holdAConnectionThat("ended");
  await openThePage();
  await press("다시 연결");

  assert.deepEqual(shown(), stepOfTheFixedAddressAt(fake));
  assert.equal(second.asked.length, askedOfTheSecond);
  for (const area of areas) for (const name of names) await area.remove(name);
});

const hintsOfTheFields = {
  address: { type: "email", autocomplete: "email" },
  code: { autocomplete: "one-time-code", inputmode: "numeric" },
  "connection-key": {
    autocomplete: "off",
    autocorrect: "off",
    autocapitalize: "off",
  },
};

function assertTheHintsOf(name: keyof typeof hintsOfTheFields) {
  for (const [hint, value] of Object.entries(hintsOfTheFields[name]))
    assert.equal(field(name).getAttribute(hint), value, hint);
  assert.equal(
    document.querySelector("label")?.getAttribute("for"),
    `field-${name}`,
  );
}

test("the fields of the address, of the code and of the connection key have their labels, their types and their hints", async () => {
  takeTheConnectionOut();
  await openThePage();
  await sendTheAddress(address);
  assertTheHintsOf("address");
  await sendTheMail(addressOfTheTests);
  assertTheHintsOf("code");
  await giveTheCodeOf(fake, addressOfTheTests);
  assertTheHintsOf("connection-key");
});

test("the step of the connection key tells how to get a one-time key between its heading and its field, only where no key opens the account", async () => {
  const [recovery] = fake.personOf(addressOfTheTests).wrappings;
  assert.ok(recovery);
  takeTheConnectionOut();
  const heading = "연결 키 입력";
  const fieldAndButton = [
    "연결 키",
    "보관한 연결 키나, 연결된 기기에서 만든 일회용 키예요",
    "연결",
  ];

  await goToTheConnectionKey();
  assert.deepEqual(shown(), [heading, ...fieldAndButton]);

  recovery.kind = "of another kind";
  await goToTheConnectionKey();
  recovery.kind = "recovery";
  assert.deepEqual(shown(), [
    heading,
    "연결된 기기의 계정 페이지에서 '다른 기기 연결하기'를 눌러 일회용 키를 만들어 주세요",
    ...fieldAndButton,
  ]);
});

test("the step of the connection key of an account with a passkey alone has `패스키로 연결` beside `연결` and does not tell of a one-time key", async () => {
  const { wrappings } = fake.personOf(addressOfTheTests);
  const others = wrappings.splice(0);
  wrappings.push({
    id: "of a passkey",
    kind: "passkey",
    credential: "Y3JlZGVudGlhbA",
    rpId: settingsOfTheTests.passkeyDomain,
    salt: Buffer.alloc(32).toString("base64url"),
    wrappedKey: Buffer.alloc(61, 1).toString("base64url"),
  });
  takeTheConnectionOut();

  await goToTheConnectionKey();
  wrappings.splice(0, 1, ...others);

  assert.equal(shown()[1], "연결 키");
  assert.deepEqual(buttonsShown(), ["연결", "패스키로 연결"]);
});

test("a refusal at a step is told above it, and the step keeps what was typed", async () => {
  takeTheConnectionOut();
  await openThePage();
  await sendTheAddress(address);

  for (const [status, sentence] of [
    [429, "코드를 너무 자주 요청했어요. 잠시 뒤에 다시 시도해 주세요"],
    [503, "지금 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요"],
    [400, "문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요"],
  ] as const) {
    fake.next("POST /api/codes", answeredWith(status));
    await sendTheMail(addressOfTheTests);

    assert.deepEqual(shown(), [sentence, ...stepOfTheAddress]);
    assert.equal(field("address").value, addressOfTheTests);
  }
});

test("a vault that locks while the server is asked shows the locked vault and not the server", async () => {
  takeTheConnectionOut();
  await openThePage();
  field("server").value = address;
  buttonOf("서버 찾기").click();
  device.session.data.delete("dek");
  await settled();

  assert.deepEqual(shown(), [
    "회사 계정",
    "금고가 잠겨 있어요. 금고를 연 뒤에 이 페이지를 다시 열어 주세요",
    "금고 설정",
  ]);
});

test("`취소` at the question of the end sends nothing, and the end takes the connection and the words of the shops and shows the step of the server with an empty field", async () => {
  takeTheConnectionOut();
  await openThePage(address);
  await press("서버 찾기");
  await sendTheMail(addressOfTheTests);
  await giveTheCodeOf(fake, addressOfTheTests);
  await send("connection-key", connectionKey, "연결");
  assert.equal(showsTheList(), true);
  const list = shown();
  const item = itemOfTheConnection();
  device.pages.storage.data.set(nameOfTheWords, "words");

  const asked = await asksOf(fake, async () => {
    await press("연결 끊기");
    assert.equal(
      textsIn("dialog")[0],
      "이 기기의 연결을 끊을까요? 다시 쓰려면 연결 키로 새로 연결해야 해요",
    );
    await answerTheQuestion("cancel");
  });
  assert.deepEqual(asked, ["GET /api/companies"]);
  assert.deepEqual(itemOfTheConnection(), item);
  assert.deepEqual(shown(), list);

  await press("연결 끊기");
  await answerTheQuestion("confirm");
  assert.deepEqual(shown(), stepOfTheServer);
  assert.equal(field("server").value, "");
  assert.equal(itemOfTheConnection(), undefined);
  assert.equal(device.pages.storage.data.has(nameOfTheWords), false);
});

const identifierIn = ({ state }: Connection) =>
  state.kind === "connected" ? state.device : null;

test("a wrong server that ended a connection of the version 1.0.45 is replaced by the right one with a code alone, and the entries stay", async () => {
  await takeTheServerOutOfTheConnection(device.holder());
  const entries = await device.entries();
  const before = await device.pages.held();
  await openThePage();
  await sendTheAddress(second.settings.address);
  await press("이 서버에 연결");
  assert.deepEqual(shown(), ended);

  await press("다시 연결");
  await press("서버 주소 바꾸기");
  await sendTheAddress(address);
  await press("코드 받기");
  await giveTheCodeOf(fake, addressOfTheTests);

  assert.equal(showsTheList(), true);
  const now = await device.pages.held();
  assert.notEqual(identifierIn(now), null);
  assert.notEqual(identifierIn(now), identifierIn(before));
  assert.equal(now.keyOfTheAccount, before.keyOfTheAccount);
  assert.deepEqual(now.server, serverOfAConnection.parse(fake.settings));
  assert.deepEqual(await device.entries(), entries);
  const matched = await requestsAfter(ring(MATCH_ALARM));
  assert.ok(matched.includes("/api/entries"));
});
