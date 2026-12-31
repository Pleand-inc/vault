import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import type { SettingsOfTheServer } from "chrome-vault/src/server-settings";
import {
  drawTheStepOfTheServer,
  nameAndAddressOf,
} from "chrome-vault/src/step-of-the-server";
import { $ } from "chrome-vault/src/ui";
import {
  DeviceOfTheTests,
  answeredWith,
  linesOf,
  lost,
} from "chrome-vault/test/account-pages";
import {
  buttonOf,
  buttonsShown,
  field,
  messageAt,
  openAPage,
} from "chrome-vault/test/document-of-the-tests";
import {
  serverOfTheTests,
  settingsOfTheTests,
} from "chrome-vault/test/fake-server";

const { address } = settingsOfTheTests;
const noAddress = "주소를 확인해 주세요. 예: vault.example.com";
const noServer =
  "이 주소에서 회사 서버를 찾지 못했어요. 주소를 확인하거나 잠시 뒤에 다시 시도해 주세요";

beforeEach(() => openAPage('<body><div id="step"></div></body>'));

function stepAt(fake = serverOfTheTests()) {
  const device = new DeviceOfTheTests(fake);
  const found = new Array<SettingsOfTheServer>();
  const { field: input } = drawTheStepOfTheServer(
    $("#step"),
    device.way(),
    (settings) => found.push(settings),
  );
  return {
    fake,
    device,
    found,
    input,
    send: async (typed: string) => {
      input.value = typed;
      buttonOf("서버 찾기").click();
      await answered();
    },
  };
}

const answered = () =>
  new Promise((resolve) => {
    setTimeout(resolve, 5);
  });

test("the step holds one labelled field with its description and its hints, empty, and the button `서버 찾기`, and asks nothing by itself", () => {
  const { fake, input } = stepAt();

  assert.equal(input, field("server"));
  assert.equal(input.value, "");
  assert.equal(
    document.querySelector("label")?.getAttribute("for"),
    "field-server",
  );
  assert.equal(document.querySelector("label")?.textContent, "회사 서버 주소");
  assert.equal(
    document.getElementById("field-server-description")?.textContent,
    "회사 금고 사이트의 주소를 넣어 주세요",
  );
  for (const [name, value] of Object.entries({
    type: "url",
    autocomplete: "off",
    autocorrect: "off",
    autocapitalize: "off",
    "aria-describedby": "field-server-description field-server-message",
  }))
    assert.equal(input.getAttribute(name), value, name);
  assert.equal(
    document.querySelector("form")?.hasAttribute("novalidate"),
    true,
  );
  assert.deepEqual(buttonsShown(), ["서버 찾기"]);
  assert.deepEqual(fake.asked, []);
});

test("a send asks the origin of the typed address for its settings once and hands them on", async () => {
  const { fake, found, send } = stepAt();

  await send(" Vault.Company.example/ ");

  assert.deepEqual(linesOf(fake.asked), ["GET /api/settings"]);
  assert.equal(fake.asked[0]?.address, address);
  assert.deepEqual(found, [settingsOfTheTests]);
});

test("a text that is no address sends nothing, stays and gets its sentence at the field", async () => {
  const { fake, found, input, send } = stepAt();

  for (const typed of ["", "http://vault.company.example"]) {
    await send(typed);

    assert.equal(input.value, typed);
    assert.equal(messageAt("server"), noAddress);
    assert.equal(input.getAttribute("aria-invalid"), "true");
    assert.equal(document.activeElement, input);
  }
  assert.deepEqual(fake.asked, []);
  assert.deepEqual(found, []);
});

test("an answer that does not fit and no answer keep the step and the typed text with the sentence at the field, which goes at the next send", async () => {
  const { fake, found, input, send } = stepAt();
  const line = "GET /api/settings";
  for (const plan of [
    answeredWith(404),
    answeredWith(429),
    answeredWith(200, { ...settingsOfTheTests, name: "" }),
    lost,
  ]) {
    fake.next(line, plan);

    await send(address);

    assert.equal(input.value, address);
    assert.equal(messageAt("server"), noServer);
    assert.deepEqual(found, []);
  }

  await send(address);

  assert.equal(messageAt("server"), "");
  assert.equal(input.hasAttribute("aria-invalid"), false);
  assert.equal(found.length, 1);
});

test("a second press while the server is asked asks nothing more, and the step says that it waits", async () => {
  const { fake, device, found, input } = stepAt();
  const held = device.holdAt("GET /api/settings");
  input.value = address;
  buttonOf("서버 찾기").click();
  await held.arrived;

  buttonOf("서버 찾기").click();
  assert.equal(
    document.querySelector(".waiting")?.textContent,
    "확인하는 중이에요",
  );
  held.release();
  await answered();

  assert.equal(document.querySelector(".waiting")?.textContent, "");
  assert.equal(fake.asked.length, 1);
  assert.equal(found.length, 1);
});

test("settings that come after the step left the page are handed to nobody", async () => {
  const { device, found, input } = stepAt();
  const held = device.holdAt("GET /api/settings");
  input.value = address;
  buttonOf("서버 찾기").click();
  await held.arrived;

  $("#step").replaceChildren();
  held.release();
  await answered();

  assert.deepEqual(found, []);
});

test("the name of a server is shown as the characters that it holds, above its address", () => {
  const name = "<b>보기</b>";
  $("#step").append(nameAndAddressOf({ name, address }));

  assert.deepEqual(
    [...document.querySelectorAll("p")].map((line) => line.textContent),
    [name, address],
  );
  assert.equal(document.querySelector("b"), null);
});
