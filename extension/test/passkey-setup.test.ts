import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import type { SettingsOfTheServer } from "chrome-vault/src/server-settings";
import { drawTheSetupWithAPasskey } from "chrome-vault/src/setup-with-a-passkey";
import { $ } from "chrome-vault/src/ui";
import {
  pageOfTheAccount,
  pageOfTheAccountWith,
} from "chrome-vault/src/way-to-the-account";
import {
  DeviceOfTheTests,
  answeredWith,
  linesOf,
} from "chrome-vault/test/account-pages";
import {
  buttonOf,
  buttonsShown,
  field,
  messageAt,
  openAPage,
} from "chrome-vault/test/document-of-the-tests";
import {
  secondAddressOfTheTests,
  serverOfTheTests,
  settingsOfTheTests,
} from "chrome-vault/test/fake-server";
import { DeviceWithPasskeys } from "chrome-vault/test/passkey-pages";

const nameTheServerFirst =
  "회사 서버 주소를 먼저 넣어 주세요. 회사 서버가 없으면 위에서 마스터 비밀번호로 금고를 만들어 주세요";
const noAddress = "주소를 확인해 주세요. 예: vault.example.com";
const noServer =
  "이 주소에서 회사 서버를 찾지 못했어요. 주소를 확인하거나 잠시 뒤에 다시 시도해 주세요";

beforeEach(() => openAPage('<body><div id="setup"></div></body>'));

const answered = () =>
  new Promise((resolve) => {
    setTimeout(resolve, 5);
  });

function endOfTheMaking() {
  const ends = new Array<() => void>();
  const made = new Promise<void>((resolve) => {
    ends.push(resolve);
  });
  return { made, end: () => ends.forEach((end) => end()) };
}

function setupAt(fake = serverOfTheTests()) {
  const made = new Array<SettingsOfTheServer>();
  drawTheSetupWithAPasskey(
    $("#setup"),
    new DeviceOfTheTests(fake).way(),
    async (server, { say }) => {
      made.push(server);
      say("패스키를 확인하지 못했어요");
    },
  );
  return { fake, made };
}

async function send(typed: string) {
  field("server").value = typed;
  buttonOf("서버 찾기").click();
  await answered();
}

const linesShown = () =>
  [...document.querySelectorAll("p")]
    .map((line) => line.textContent)
    .filter((line) => line !== "");

test("the press puts the sentence and the empty step of the server in the place of the button, and asks nothing", () => {
  const { fake, made } = setupAt();
  assert.deepEqual(buttonsShown(), ["패스키로 금고 만들기"]);

  buttonOf("패스키로 금고 만들기").click();

  assert.deepEqual(linesShown(), [
    nameTheServerFirst,
    "회사 금고 사이트의 주소를 넣어 주세요",
  ]);
  assert.deepEqual(buttonsShown(), ["서버 찾기"]);
  assert.equal(document.querySelector("label")?.textContent, "회사 서버 주소");
  assert.equal(field("server").value, "");
  assert.equal(field("server").getAttribute("type"), "url");
  for (const hint of ["autocomplete", "autocorrect", "autocapitalize"])
    assert.equal(field("server").getAttribute(hint), "off", hint);
  assert.equal(document.activeElement, field("server"));
  assert.deepEqual(fake.asked, []);
  assert.deepEqual(made, []);
});

test("a server that was found is shown by its name and its address after one request that names nobody, and a passkey is made for it at the press of its button alone", async () => {
  const { fake, made } = setupAt();
  buttonOf("패스키로 금고 만들기").click();

  await send("vault.company.example");

  assert.deepEqual(linesOf(fake.asked), ["GET /api/settings"]);
  assert.equal(fake.asked[0]?.address, settingsOfTheTests.address);
  assert.deepEqual(
    [...(fake.asked[0]?.headers.keys() ?? [])].filter(
      (name) =>
        name === "cookie" ||
        name === "authorization" ||
        name.startsWith("vault-"),
    ),
    [],
  );
  assert.deepEqual(linesShown(), [
    "보기 회사",
    "https://vault.company.example",
  ]);
  assert.deepEqual(buttonsShown(), ["패스키 만들기", "서버 주소 바꾸기"]);
  assert.deepEqual(made, []);

  buttonOf("패스키 만들기").click();
  await answered();
  assert.deepEqual(made, [settingsOfTheTests]);
  assert.equal(
    document.querySelector("[role=status]")?.textContent,
    "패스키를 확인하지 못했어요",
  );
});

test("the address of a page of the server finds the server, and the vault is made for the server alone", async () => {
  const { fake, made } = setupAt();
  buttonOf("패스키로 금고 만들기").click();

  await send("https://vault.company.example/install?settings=account");
  assert.deepEqual(linesOf(fake.asked), ["GET /api/settings"]);
  assert.equal(linesShown()[1], settingsOfTheTests.address);

  buttonOf("패스키 만들기").click();
  await answered();
  assert.deepEqual(
    made.map((server) => server.address),
    [settingsOfTheTests.address],
  );
});

test("a text that is no address and an answer that does not fit keep the step with the typed text and its sentence, and offer no passkey", async () => {
  const { fake } = setupAt();
  buttonOf("패스키로 금고 만들기").click();
  const { address } = settingsOfTheTests;
  fake.next("GET /api/settings", answeredWith(404));
  fake.next(
    "GET /api/settings",
    answeredWith(200, {
      ...settingsOfTheTests,
      address: secondAddressOfTheTests,
    }),
  );

  for (const [typed, sentence] of [
    ["http://vault.company.example", noAddress],
    [address, noServer],
    [address, noServer],
  ] as const) {
    await send(typed);

    assert.equal(field("server").value, typed);
    assert.equal(messageAt("server"), sentence);
    assert.deepEqual(buttonsShown(), ["서버 찾기"]);
  }
  assert.equal(fake.asked.length, 2);
});

test("a name that holds markup is shown as its characters", async () => {
  const name = "<b>보기</b>";
  setupAt(serverOfTheTests({ name }));
  buttonOf("패스키로 금고 만들기").click();

  await send("vault.company.example");

  assert.equal(linesShown()[0], name);
  assert.equal(document.querySelector("b"), null);
});

test("another server is asked for in an empty field, and the passkey is then created for its domain", async () => {
  const device = new DeviceWithPasskeys();
  const way = {
    ...new DeviceOfTheTests(serverOfTheTests()).way(),
    fetch: async (...sent: Parameters<typeof fetch>) => {
      const request = new Request(...sent);
      const isTheSecond = request.url.startsWith(secondAddressOfTheTests);
      return (isTheSecond ? second : first).fetch(request);
    },
  };
  const first = serverOfTheTests();
  const second = serverOfTheTests({
    address: secondAddressOfTheTests,
    passkeyDomain: "passkeys.other.example",
  });
  const { made, end } = endOfTheMaking();
  drawTheSetupWithAPasskey($("#setup"), way, async (server) => {
    await device.drawAVault(server.passkeyDomain);
    end();
  });
  buttonOf("패스키로 금고 만들기").click();
  await send(first.settings.address);

  buttonOf("서버 주소 바꾸기").click();
  assert.equal(field("server").value, "");
  assert.deepEqual(buttonsShown(), ["서버 찾기"]);
  assert.equal(first.asked.length + second.asked.length, 1);

  await send(second.settings.address);
  buttonOf("패스키 만들기").click();
  await made;
  assert.deepEqual(
    device.authenticator.creations.map(({ rp }) => rp.id),
    ["passkeys.other.example"],
  );
  assert.equal(first.asked.length, 1);
});

test("a vault that is made for the server that was found, locked and opened with its passkey sends the one request for the settings", async () => {
  const device = new DeviceWithPasskeys();
  const { made, end } = endOfTheMaking();
  drawTheSetupWithAPasskey(
    $("#setup"),
    device.pages.way(),
    async ({ passkeyDomain }) => {
      const drawn = await device.drawAVault(passkeyDomain);
      assert.ok(drawn.isDrawn);
      device.put(drawn.vault);
      end();
    },
  );
  buttonOf("패스키로 금고 만들기").click();
  await send("vault.company.example");
  buttonOf("패스키 만들기").click();
  await made;

  assert.deepEqual(await device.openByAPasskey(), { isOpen: true });
  assert.deepEqual(linesOf(device.fake.asked), ["GET /api/settings"]);
});

test("the way to the page of the account holds the address of a server after `#`, as it was asked", () => {
  const optionsPage = "chrome-extension://vault/options/options.html#setup";

  assert.equal(
    new URL(pageOfTheAccount, optionsPage).href,
    "chrome-extension://vault/account/account.html",
  );
  for (const address of [
    settingsOfTheTests.address,
    "http://127.0.0.1:4010",
  ] as const)
    assert.equal(
      pageOfTheAccountWith(address, optionsPage),
      `chrome-extension://vault/account/account.html#${address}`,
    );
});
