import assert from "node:assert/strict";
import { test } from "node:test";

import type { AddressScreen } from "chrome-vault/src/account";
import {
  derivedFrom,
  nameOfADescription,
  sealHolds,
} from "chrome-vault/src/account-keys";
import { messages } from "chrome-vault/src/account-words";
import { base64UrlOf } from "chrome-vault/src/base64url";
import { b64ToBytes, bytesToB64 } from "chrome-vault/src/crypto";
import { publicKeysOf } from "chrome-vault/src/device-keys";
import { ensureDeviceState } from "chrome-vault/src/devices";
import { nameOfTheDeviceFrom } from "chrome-vault/src/name-of-a-device";
import { serverOfAConnection } from "chrome-vault/src/server-settings";
import { nameOfTheWordsOfTheShopsOf } from "chrome-vault/src/words-of-the-shops";
import {
  DeviceOfTheTests,
  additionIn,
  addressOfTheTests,
  addressStep,
  answeredAfterActingWith,
  answeredWith,
  atTheCode,
  bodyOf,
  codeGivenOn,
  codeStep,
  emptyStepOfTheServer,
  endEachDeviceOn,
  firstDeviceOf,
  keptFirstDeviceOf,
  keyToKeep,
  linesOf,
  listOfDevices,
  lost,
  lostAfterActing,
  stepOfTheConnectionKey,
  withTheMailedCode,
} from "chrome-vault/test/account-pages";
import {
  bytesAskedAs,
  secondAddressOfTheTests,
  serverOfTheTests,
  settingsOfTheTests,
} from "chrome-vault/test/fake-server";
import type { ServerOfTheTests } from "chrome-vault/test/fake-server";

const additions = (fake: ServerOfTheTests) => fake.askedOf("POST /api/devices");

async function deviceThatWaits(fake: ServerOfTheTests) {
  const device = new DeviceOfTheTests(fake);
  fake.next("POST /api/devices", lost);
  fake.next("POST /api/devices", lost);
  const { screen } = await codeGivenOn(device);
  assert.equal((await device.held()).state.kind, "waits");
  return { device, screen: codeStep(screen) };
}

async function deviceThatEnded(fake: ServerOfTheTests) {
  const { device } = await keptFirstDeviceOf(fake);
  endEachDeviceOn(fake, device.address);
  const page = device.page();
  assert.deepEqual(await page.load(), { kind: "ended" });
  return { device, page };
}

const emptyStepOfTheAddress = {
  kind: "address",
  server: settingsOfTheTests,
  fixed: null,
  typed: "",
  message: null,
} satisfies AddressScreen;

const stepOfTheFixedAddress = {
  ...emptyStepOfTheAddress,
  server: serverOfAConnection.parse(settingsOfTheTests),
  fixed: addressOfTheTests,
} satisfies AddressScreen;

test("the page asks nothing when it is opened without a connection and with one that waits", async () => {
  const fake = serverOfTheTests();
  const fresh = new DeviceOfTheTests(fake);

  assert.deepEqual(await fresh.page().load(), emptyStepOfTheServer);
  assert.equal(fake.asked.length, 0);

  const { device } = await deviceThatWaits(fake);
  const asked = fake.asked.length;
  assert.deepEqual(await device.page().load(), stepOfTheFixedAddress);
  assert.equal(fake.asked.length, asked);
});

test("an address of the company is sent without its spaces and in lower case, and the step of the code follows", async () => {
  const fake = serverOfTheTests();
  const page = new DeviceOfTheTests(fake).page();
  const step = await page.askForACode(
    await page.atTheAddress(),
    " Name@Company.example ",
  );

  assert.deepEqual(linesOf(fake.asked), ["POST /api/codes"]);
  assert.equal(
    bodyOf(fake.asked[0]),
    JSON.stringify({ email: "name@company.example" }),
  );
  assert.deepEqual(step, {
    kind: "code",
    address: "name@company.example",
    isFixed: false,
    typed: "",
    isSentAgain: false,
    message: null,
  });
});

test("an address of another domain, an address without a name and no address send nothing and are told at the field", async () => {
  const fake = serverOfTheTests();
  const page = new DeviceOfTheTests(fake).page();
  const start = await page.atTheAddress();

  for (const typed of ["name@example.com", "@company.example", ""])
    assert.deepEqual(await page.askForACode(start, typed), {
      ...start,
      typed,
      message: { at: "field", text: "@company.example 메일을 입력해 주세요" },
    });
  assert.equal(fake.asked.length, 0);
});

test("a server of another domain takes the addresses of that domain alone", async () => {
  const fake = serverOfTheTests({
    address: "http://127.0.0.1:4010",
    mailDomain: "example.test",
    passkeyDomain: "vault.example.test",
  });
  const page = new DeviceOfTheTests(fake).page();
  const start = await page.atTheAddress();

  assert.deepEqual(
    addressStep(await page.askForACode(start, addressOfTheTests)).message,
    { at: "field", text: "@example.test 메일을 입력해 주세요" },
  );
  assert.equal(fake.asked.length, 0);
  codeStep(await page.askForACode(start, "name@example.test"));
  assert.deepEqual(linesOf(fake.asked), ["POST /api/codes"]);
});

test("a server that names no domain of the mail is asked for a code for an address of each domain", async () => {
  const longest = "@company.example".padStart(254, "a");
  for (const [typed, sent] of [
    [" Lee@Other.example ", "lee@other.example"],
    [longest, longest],
  ] as const) {
    const fake = serverOfTheTests({ mailDomain: undefined });
    const page = new DeviceOfTheTests(fake).page();
    const step = codeStep(
      await page.askForACode(await page.atTheAddress(), typed),
    );

    assert.equal(step.address, sent);
    assert.deepEqual(
      fake.askedOf("POST /api/codes").map((asked) => asked.text),
      [JSON.stringify({ email: sent })],
    );
  }
});

test("a text that is no mail address is told at the field of a server that names no domain of the mail and sent nowhere", async () => {
  const fake = serverOfTheTests({ mailDomain: undefined });
  const page = new DeviceOfTheTests(fake).page();
  const start = await page.atTheAddress();

  for (const typed of [
    "other.example",
    "lee other@other.example",
    "lee@",
    "@other.example",
    "lee@@other.example",
    "lee..kim@other.example",
    "lee@other",
    "이영희@other.example",
    "",
    "@other.example".padStart(255, "a"),
  ])
    assert.deepEqual(await page.askForACode(start, typed), {
      ...start,
      typed,
      message: { at: "field", text: "메일 주소를 확인해 주세요" },
    });
  assert.equal(fake.asked.length, 0);
});

test("a device whose connection waits asks for a code for the address of the connection, whatever is typed", async () => {
  const fake = serverOfTheTests();
  const { device } = await deviceThatWaits(fake);
  const page = device.page();
  const step = codeStep(
    await page.askForACode(
      addressStep(await page.load()),
      "other@company.example",
    ),
  );

  assert.equal(
    bodyOf(fake.askedOf("POST /api/codes").at(-1)),
    JSON.stringify({ email: addressOfTheTests }),
  );
  assert.equal(step.address, addressOfTheTests);
  assert.equal(step.isFixed, true);
});

test("a device whose connection ended asks for a code for the address of the connection after the press to connect again", async () => {
  const fake = serverOfTheTests();
  const { device, page } = await deviceThatEnded(fake);
  const asked = fake.asked.length;
  const start = addressStep(await page.reconnect());

  assert.deepEqual(start, stepOfTheFixedAddress);
  assert.equal(fake.asked.length, asked);
  assert.equal(codeStep(await page.askForACode(start, "")).isFixed, true);
  assert.deepEqual(linesOf(fake.asked.slice(asked)), ["POST /api/codes"]);
  assert.equal((await device.held()).state.kind, "ended");
});

test("a new code is asked for the address of the step, and the field of the code is emptied", async () => {
  const fake = serverOfTheTests();
  const page = new DeviceOfTheTests(fake).page();
  const step = await atTheCode(page);
  const again = await page.askForANewCode(step, "123");

  assert.deepEqual(
    fake.askedOf("POST /api/codes").map((asked) => asked.text),
    [
      JSON.stringify({ email: addressOfTheTests }),
      JSON.stringify({ email: addressOfTheTests }),
    ],
  );
  assert.deepEqual(again, { ...step, typed: "", isSentAgain: true });
});

test("the press to change the address shows the step of the address with an empty field and sends nothing", async () => {
  const fake = serverOfTheTests();
  const page = new DeviceOfTheTests(fake).page();
  await atTheCode(page);

  assert.deepEqual(await page.changeTheAddress(), emptyStepOfTheAddress);
  assert.equal(fake.asked.length, 1);
});

test("a page that is loaded again at the step of the code starts at the server, and nothing that was typed is in the storage", async () => {
  const fake = serverOfTheTests();
  const device = new DeviceOfTheTests(fake);
  await atTheCode(device.page());

  assert.deepEqual(await device.page().load(), emptyStepOfTheServer);
  assert.equal(device.storage.data.size, 0);
  assert.equal(device.session.data.size, 0);
});

test("a second press before the answer sends nothing", async () => {
  const fake = serverOfTheTests();
  const device = new DeviceOfTheTests(fake);
  const page = device.page();
  const step = await atTheCode(page);
  const held = device.holdAt("POST /api/tickets");
  const first = withTheMailedCode(device, page, step);
  await held.arrived;

  assert.equal(await withTheMailedCode(device, page, step), null);
  assert.equal(await page.askForANewCode(step, ""), null);
  held.release();
  keyToKeep(await first);
  assert.equal(fake.askedOf("POST /api/tickets").length, 1);
  assert.equal(fake.askedOf("POST /api/codes").length, 1);
});

test("a right code is sent with the address, and the keys are read next with the ticket as a bearer", async () => {
  const fake = serverOfTheTests();
  const device = new DeviceOfTheTests(fake);
  const page = device.page();
  const step = await atTheCode(page);
  const code = fake.codeMailedTo(addressOfTheTests);
  await page.giveTheCode(step, ` ${code} `);

  assert.deepEqual(linesOf(fake.asked).slice(1, 3), [
    "POST /api/tickets",
    "GET /api/keys",
  ]);
  assert.equal(
    bodyOf(fake.asked[1]),
    JSON.stringify({ email: addressOfTheTests, code }),
  );
  assert.match(
    fake.asked[2]?.headers.get("authorization") ?? "",
    /^Bearer [0-9a-f-]{36}$/u,
  );
});

test("a wrong code keeps the step with its message at the field and connects nothing", async () => {
  const fake = serverOfTheTests();
  const device = new DeviceOfTheTests(fake);
  const page = device.page();
  const step = await atTheCode(page);

  assert.deepEqual(await page.giveTheCode(step, "000000x"), {
    ...step,
    typed: "000000x",
    message: { at: "field", text: messages.wrongCode },
  });
  assert.deepEqual(linesOf(fake.asked), [
    "POST /api/codes",
    "POST /api/tickets",
  ]);
  assert.equal(await device.connection(), null);
});

test("a further press to connect goes on with the ticket that the page holds, and asks for no second one", async () => {
  const fake = serverOfTheTests();
  const device = new DeviceOfTheTests(fake);
  const page = device.page();
  fake.next("GET /api/keys", answeredWith(503));
  const away = codeStep(
    await withTheMailedCode(device, page, await atTheCode(page)),
  );
  keyToKeep(await page.giveTheCode(away, away.typed));
  const [refused, read] = fake.askedOf("GET /api/keys");

  assert.equal(away.message?.text, messages.away);
  assert.equal(fake.askedOf("POST /api/tickets").length, 1);
  assert.equal(
    read?.headers.get("authorization"),
    refused?.headers.get("authorization"),
  );
});

test("no code sends nothing and is told at the field", async () => {
  const fake = serverOfTheTests();
  const page = new DeviceOfTheTests(fake).page();
  const step = await atTheCode(page);

  assert.deepEqual(await page.giveTheCode(step, "  "), {
    ...step,
    typed: "  ",
    message: { at: "field", text: messages.noCode },
  });
  assert.equal(fake.askedOf("POST /api/tickets").length, 0);
});

test("neither the ticket nor the code is in the storage of a connected device", async () => {
  const fake = serverOfTheTests();
  const device = new DeviceOfTheTests(fake);
  const page = device.page();
  const step = await atTheCode(page);
  const code = fake.codeMailedTo(addressOfTheTests) ?? "";
  keyToKeep(await page.giveTheCode(step, code));
  const ticket = (
    fake.askedOf("GET /api/keys")[0]?.headers.get("authorization") ?? ""
  ).replace("Bearer ", "");

  assert.equal(ticket.length, 36);
  assert.equal(device.storage.data.size, 1);
  assert.equal(device.textOfTheStorage().includes(ticket), false);
  assert.equal(device.textOfTheStorage().includes(code), false);
});

test("a ticket that ran out at the step of the connection key sends the person back for a new code", async () => {
  const fake = serverOfTheTests();
  const { key } = await keptFirstDeviceOf(fake);
  const further = new DeviceOfTheTests(fake);
  const { page, screen } = await codeGivenOn(further);
  fake.endTheTickets();
  const back = await page.giveTheConnectionKey(
    stepOfTheConnectionKey(screen),
    key,
  );
  const tickets = fake.askedOf("POST /api/tickets").length;

  assert.deepEqual(back, {
    ...emptyStepOfTheAddress,
    message: { at: "step", text: messages.ticketRanOut },
  });
  assert.equal(additions(fake).length, 1);
  stepOfTheConnectionKey(
    await withTheMailedCode(
      further,
      page,
      codeStep(await page.askForACode(addressStep(back), further.address)),
    ),
  );
  assert.equal(fake.askedOf("POST /api/tickets").length, tickets + 1);
});

test("a step of another address asks for a ticket of its own, although the page holds one", async () => {
  const fake = serverOfTheTests();
  const device = new DeviceOfTheTests(fake);
  const page = device.page();
  fake.next("GET /api/keys", answeredWith(503));
  await withTheMailedCode(device, page, await atTheCode(page));
  const other = codeStep(
    await page.askForACode(
      addressStep(await page.changeTheAddress()),
      "other@company.example",
    ),
  );
  keyToKeep(await withTheMailedCode(device, page, other));

  assert.deepEqual(
    fake
      .askedOf("POST /api/tickets")
      .map((asked) => asked.text.includes("other@company.example")),
    [false, true],
  );
});

test("a further device that stands at the step of the connection key with a ticket holds nothing in its storage", async () => {
  const fake = serverOfTheTests();
  await keptFirstDeviceOf(fake);
  const further = new DeviceOfTheTests(fake);
  stepOfTheConnectionKey((await codeGivenOn(further)).screen);

  assert.equal(further.storage.data.size, 0);
});

test("a ticket that ran out before the device was added keeps the connection that waits", async () => {
  const fake = serverOfTheTests();
  const device = new DeviceOfTheTests(fake);
  fake.next("POST /api/devices", answeredWith(401, { time: 0 }));
  const { screen } = await codeGivenOn(device);

  assert.deepEqual(screen, {
    ...emptyStepOfTheAddress,
    fixed: addressOfTheTests,
    message: { at: "step", text: messages.ticketRanOut },
  });
  assert.equal((await device.held()).state.kind, "waits");
});

test("a press on a step whose server and ticket the page dropped sends nothing and starts at the server", async () => {
  const fake = serverOfTheTests();
  const { key } = await keptFirstDeviceOf(fake);
  const further = new DeviceOfTheTests(fake);
  const { page, screen } = await codeGivenOn(further);
  const step = stepOfTheConnectionKey(screen);
  await page.load();
  const asked = fake.asked.length;

  assert.deepEqual(
    await page.giveTheConnectionKey(step, key),
    emptyStepOfTheServer,
  );
  assert.equal(fake.asked.length, asked);
});

test("each first device of an account draws a key of the account of 32 bytes of its own", async () => {
  const fake = serverOfTheTests();
  const one = await firstDeviceOf(fake);
  const other = new DeviceOfTheTests(fake);
  other.address = "other@company.example";
  keyToKeep((await codeGivenOn(other)).screen);
  const keys = [
    await one.device.keyOfTheAccount(),
    await other.keyOfTheAccount(),
  ];

  assert.deepEqual(
    keys.map((key) => key.length),
    [32, 32],
  );
  assert.notDeepEqual(keys[0], keys[1]);
});

test("a device of an account that has a proof draws no key, adds nothing and shows the step of the connection key", async () => {
  const fake = serverOfTheTests();
  await keptFirstDeviceOf(fake);
  const further = new DeviceOfTheTests(fake);

  assert.deepEqual((await codeGivenOn(further)).screen, {
    kind: "connection-key",
    typed: "",
    needsAOneTimeKey: false,
    offersAPasskey: false,
    message: null,
  });
  assert.equal(additions(fake).length, 1);
  assert.equal(await further.connection(), null);
});

test("a first device sends the proof of its key, and no request holds the key of the account or the two other derived keys", async () => {
  const fake = serverOfTheTests();
  const { device, page } = await keptFirstDeviceOf(fake);
  await page.drawANewConnectionKey();
  const keyOfTheAccount = await device.keyOfTheAccount();
  const secrets = [
    keyOfTheAccount,
    await derivedFrom(keyOfTheAccount, "seal"),
    await derivedFrom(keyOfTheAccount, "description"),
  ].flatMap((secret) => [base64UrlOf(secret), bytesToB64(secret)]);
  const sent = fake.asked
    .map((asked) => `${asked.text} ${[...asked.headers.values()].join(" ")}`)
    .join(" ");

  assert.equal(
    additionIn(additions(fake)[0]).proof,
    base64UrlOf(await derivedFrom(keyOfTheAccount, "proof")),
  );
  assert.deepEqual(
    secrets.filter((secret) => sent.includes(secret)),
    [],
  );
});

test("a device that the server takes sent its two public keys of 65 bytes with a seal and a description that hold, and holds the two identifiers", async () => {
  const fake = serverOfTheTests();
  const device = new DeviceOfTheTests(fake);
  device.name = "재훈의 맥북";
  keyToKeep((await codeGivenOn(device)).screen);
  const asked = additions(fake)[0];
  const added = additionIn(asked);
  const publicKeys = {
    encryption: bytesAskedAs(added.encryptionPublicKey),
    signature: bytesAskedAs(added.signaturePublicKey),
  };
  const keyOfTheAccount = await device.keyOfTheAccount();
  const held = await device.held();
  const stored = fake.personOf(addressOfTheTests);

  assert.match(asked?.headers.get("authorization") ?? "", /^Bearer /u);
  assert.deepEqual(
    [publicKeys.encryption.length, publicKeys.signature.length],
    [65, 65],
  );
  assert.deepEqual([publicKeys.encryption[0], publicKeys.signature[0]], [4, 4]);
  assert.notDeepEqual(publicKeys.encryption, publicKeys.signature);
  assert.deepEqual(publicKeys, publicKeysOf(held.keyPairs));
  assert.equal(
    await sealHolds(keyOfTheAccount, publicKeys, bytesAskedAs(added.seal)),
    true,
  );
  assert.equal(bytesAskedAs(added.description)[0], 1);
  assert.equal(
    await nameOfADescription(
      keyOfTheAccount,
      publicKeys.signature,
      bytesAskedAs(added.description),
    ),
    "재훈의 맥북",
  );
  assert.deepEqual(held.state, {
    kind: "connected",
    person: stored.id,
    device: stored.devices[0]?.id,
  });
});

test("a device without a name is named after its system", () => {
  assert.equal(nameOfTheDeviceFrom("", "mac"), "Mac");
  assert.equal(nameOfTheDeviceFrom("  ", "win"), "Windows");
  assert.equal(nameOfTheDeviceFrom("", "linux"), "Chrome");
  assert.equal(nameOfTheDeviceFrom(" 내 PC ", "mac"), "내 PC");
});

test("a device that connects again by a code alone sends two other public keys and another description, and gets another identifier", async () => {
  const fake = serverOfTheTests();
  const { device, page } = await deviceThatEnded(fake);
  const before = fake.personOf(addressOfTheTests).devices[0]?.id;
  const step = codeStep(
    await page.askForACode(addressStep(await page.reconnect()), ""),
  );
  const list = listOfDevices(await withTheMailedCode(device, page, step));
  const [first, second] = additions(fake).map((asked) => additionIn(asked));
  const held = await device.held();

  assert.ok(first && second);
  assert.notEqual(second.signaturePublicKey, first.signaturePublicKey);
  assert.notEqual(second.encryptionPublicKey, first.encryptionPublicKey);
  assert.equal(second.proof, first.proof);
  assert.notDeepEqual(
    bytesAskedAs(second.description).slice(1, 13),
    bytesAskedAs(first.description).slice(1, 13),
  );
  assert.ok(held.state.kind === "connected");
  assert.notEqual(held.state.device, before);
  assert.deepEqual(
    list.rows.map((row) => row.id),
    [held.state.device],
  );
  assert.equal(fake.askedOf("PUT /api/keys/recovery").length, 1);
});

test("a device whose connection ended removes the words of the shops, then writes the other server, then adds itself there, and removes no words to connect again at its own server", async () => {
  const fake = serverOfTheTests();
  fake.addresses.push(secondAddressOfTheTests);
  const { device, page } = await deviceThatEnded(fake);
  const { storage } = device;
  const nameOfTheWords = nameOfTheWordsOfTheShopsOf("vault-1");
  storage.data.set(nameOfTheWords, "words");
  const serverHeld = async () => (await device.held()).server?.address;
  const serversAtTheRemoval = new Array<string | undefined>();
  storage.remove = async (name) => {
    if (name === nameOfTheWords) serversAtTheRemoval.push(await serverHeld());
    storage.data.delete(name);
  };
  const serversAtTheAddition = new Array<string | undefined>();
  device.beforeARequest = async (request) => {
    if (request.method === "POST" && request.url.endsWith("/api/devices"))
      serversAtTheAddition.push(await serverHeld());
  };
  const again = await page.askForACode(addressStep(await page.reconnect()), "");
  listOfDevices(await withTheMailedCode(device, page, codeStep(again)));
  assert.equal(storage.data.has(nameOfTheWords), true);

  endEachDeviceOn(fake, device.address);
  const elsewhere = device.page({
    ...device.way(),
    settings: { ...fake.settings, address: secondAddressOfTheTests },
  });
  await elsewhere.load();
  await elsewhere.changeTheServer();
  const code = codeStep(
    await elsewhere.askForACode(
      addressStep(await elsewhere.findTheServer()),
      "",
    ),
  );
  assert.equal(storage.data.has(nameOfTheWords), true);
  listOfDevices(await withTheMailedCode(device, elsewhere, code));

  assert.equal(storage.data.has(nameOfTheWords), false);
  assert.deepEqual(serversAtTheRemoval, [fake.settings.address]);
  assert.deepEqual(serversAtTheAddition, [
    fake.settings.address,
    secondAddressOfTheTests,
  ]);
});

test("a new name of the settings sends nothing, and the list shows the name that the device connected with", async () => {
  const fake = serverOfTheTests();
  const { device } = await keptFirstDeviceOf(fake);
  device.name = "새 이름";
  const list = listOfDevices(await device.page().load());

  assert.deepEqual(
    list.rows.map((row) => row.name),
    ["PC"],
  );
  assert.equal(additions(fake).length, 1);
});

test("a device holds a connection that waits, with what it is about to send, before it adds itself", async () => {
  const fake = serverOfTheTests();
  const first = new DeviceOfTheTests(fake);
  const held = first.holdAt("POST /api/devices");
  const connecting = codeGivenOn(first);
  await held.arrived;
  const waiting = await first.held();
  held.release();
  const shown = keyToKeep((await connecting).screen);

  const further = new DeviceOfTheTests(fake);
  const { page, screen } = await codeGivenOn(further);
  const heldAgain = further.holdAt("POST /api/devices");
  const adding = page.giveTheConnectionKey(
    stepOfTheConnectionKey(screen),
    shown.key,
  );
  await heldAgain.arrived;
  const waitingToo = await further.held();
  heldAgain.release();
  listOfDevices(await adding);

  for (const [index, kept] of [waiting, waitingToo].entries()) {
    const added = additionIn(additions(fake)[index]);
    assert.deepEqual(kept.state, { kind: "waits", connectedBefore: false });
    assert.equal(kept.address, addressOfTheTests);
    assert.equal(added.signaturePublicKey, kept.keyPairs.signature.publicKey);
    assert.equal(added.encryptionPublicKey, kept.keyPairs.encryption.publicKey);
    assert.equal(
      added.proof,
      base64UrlOf(
        await derivedFrom(bytesAskedAs(kept.keyOfTheAccount), "proof"),
      ),
    );
  }
});

test("a first device whose page was closed while it waited sends the keys and the proof that it kept, and is connected", async () => {
  const fake = serverOfTheTests();
  const device = new DeviceOfTheTests(fake);
  fake.next("POST /api/devices", lostAfterActing);
  fake.next("POST /api/devices", lostAfterActing);
  codeStep((await codeGivenOn(device)).screen);
  keyToKeep((await codeGivenOn(device)).screen);
  const [first, , third] = additions(fake).map((asked) => additionIn(asked));

  assert.ok(first && third);
  assert.equal(third.signaturePublicKey, first.signaturePublicKey);
  assert.equal(third.encryptionPublicKey, first.encryptionPublicKey);
  assert.equal(third.proof, first.proof);
  assert.equal(fake.personOf(addressOfTheTests).devices.length, 1);
  assert.equal((await device.held()).state.kind, "connected");
});

test("a further device whose page was closed while it waited is connected by a code alone, without the step of the connection key", async () => {
  const fake = serverOfTheTests();
  const { key } = await keptFirstDeviceOf(fake);
  const further = new DeviceOfTheTests(fake);
  const { page, screen } = await codeGivenOn(further);
  fake.next("POST /api/devices", lostAfterActing);
  fake.next("POST /api/devices", lostAfterActing);
  stepOfTheConnectionKey(
    await page.giveTheConnectionKey(stepOfTheConnectionKey(screen), key),
  );
  const list = listOfDevices((await codeGivenOn(further)).screen);
  const [, second, , fourth] = additions(fake).map((asked) =>
    additionIn(asked),
  );

  assert.ok(second && fourth);
  assert.equal(fourth.signaturePublicKey, second.signaturePublicKey);
  assert.equal(fourth.proof, second.proof);
  assert.equal(list.rows.length, 2);
  assert.equal(fake.personOf(addressOfTheTests).devices.length, 2);
});

test("two pages of one device that add it at once send the same two public keys, and the server holds one device", async () => {
  const fake = serverOfTheTests();
  const device = new DeviceOfTheTests(fake);
  const held = device.holdAt("POST /api/devices");
  const one = codeGivenOn(device);
  await held.arrived;
  const heldToo = device.holdAt("POST /api/devices");
  const other = codeGivenOn(device);
  await heldToo.arrived;
  held.release();
  heldToo.release();
  const shown = [(await one).screen?.kind, (await other).screen?.kind];
  const [first, second] = additions(fake).map((asked) => additionIn(asked));

  assert.ok(first && second);
  assert.equal(second.signaturePublicKey, first.signaturePublicKey);
  assert.equal(second.encryptionPublicKey, first.encryptionPublicKey);
  assert.equal(fake.personOf(addressOfTheTests).devices.length, 1);
  assert.equal(shown.includes("devices"), true);
  assert.equal(shown.includes("key-to-keep"), true);
  assert.equal(fake.askedOf("PUT /api/keys/recovery").length, 1);
});

for (const [name, plan] of [
  ["an answer that was lost", lostAfterActing],
  ["a server that was away", answeredWith(503)],
] as const)
  test(`after ${name} the device sends the same body once more and is connected with the identifiers of the second answer`, async () => {
    const fake = serverOfTheTests();
    const device = new DeviceOfTheTests(fake);
    fake.next("POST /api/devices", plan);
    keyToKeep((await codeGivenOn(device)).screen);
    const held = await device.held();

    assert.equal(additions(fake).length, 2);
    assert.equal(bodyOf(additions(fake)[1]), bodyOf(additions(fake)[0]));
    assert.deepEqual(held.state, {
      kind: "connected",
      person: fake.personOf(addressOfTheTests).id,
      device: fake.personOf(addressOfTheTests).devices[0]?.id,
    });
  });

test("a device whose public keys the server holds for a device that ended makes new ones once, and signs with the new key", async () => {
  const fake = serverOfTheTests();
  const { key } = await keptFirstDeviceOf(fake);
  const further = new DeviceOfTheTests(fake);
  const { page, screen } = await codeGivenOn(further);
  fake.next("POST /api/devices", lostAfterActing);
  fake.next("POST /api/devices", lostAfterActing);
  await page.giveTheConnectionKey(stepOfTheConnectionKey(screen), key);
  endEachDeviceOn(fake, addressOfTheTests);
  const list = (await codeGivenOn(further)).screen;
  const [, , , third, fourth] = additions(fake).map((asked) =>
    additionIn(asked),
  );
  const keyOfTheAccount = await further.keyOfTheAccount();

  assert.ok(third && fourth);
  assert.equal(additions(fake).length, 5);
  assert.notEqual(fourth.signaturePublicKey, third.signaturePublicKey);
  assert.notEqual(fourth.encryptionPublicKey, third.encryptionPublicKey);
  assert.equal(fourth.proof, third.proof);
  assert.equal(
    await sealHolds(
      keyOfTheAccount,
      {
        encryption: bytesAskedAs(fourth.encryptionPublicKey),
        signature: bytesAskedAs(fourth.signaturePublicKey),
      },
      bytesAskedAs(fourth.seal),
    ),
    true,
  );
  assert.equal(
    await nameOfADescription(
      keyOfTheAccount,
      bytesAskedAs(fourth.signaturePublicKey),
      bytesAskedAs(fourth.description),
    ),
    "PC",
  );
  assert.equal(
    (await further.held()).keyPairs.signature.publicKey,
    fourth.signaturePublicKey,
  );
  assert.equal(listOfDevices(list).rows.length, 1);
});

test("a second refusal of the public keys sends no third request and leaves the device not connected", async () => {
  const fake = serverOfTheTests();
  const device = new DeviceOfTheTests(fake);
  fake.next("POST /api/devices", answeredWith(409));
  fake.next("POST /api/devices", answeredWith(409));
  const { screen } = await codeGivenOn(device);

  assert.deepEqual(codeStep(screen).message, {
    at: "step",
    text: messages.fault,
  });
  assert.equal(additions(fake).length, 2);
  assert.equal((await device.held()).state.kind, "waits");
});

test("of two first devices at once, the one whose proof is refused drops its key and is connected by the connection key of the other", async () => {
  const fake = serverOfTheTests();
  const one = new DeviceOfTheTests(fake);
  const other = new DeviceOfTheTests(fake);
  const heldOne = one.holdAt("POST /api/devices");
  const first = codeGivenOn(one);
  await heldOne.arrived;
  const heldOther = other.holdAt("POST /api/devices");
  const second = codeGivenOn(other);
  await heldOther.arrived;
  heldOne.release();
  const shown = keyToKeep((await first).screen);
  const keysRead = fake.askedOf("GET /api/keys").length;
  heldOther.release();
  const { page, screen } = await second;

  assert.deepEqual(screen, {
    kind: "connection-key",
    typed: "",
    needsAOneTimeKey: false,
    offersAPasskey: false,
    message: null,
  });
  assert.equal(await other.connection(), null);
  assert.equal(fake.askedOf("GET /api/keys").length, keysRead + 1);
  listOfDevices(
    await page.giveTheConnectionKey(stepOfTheConnectionKey(screen), shown.key),
  );
  assert.deepEqual(await other.keyOfTheAccount(), await one.keyOfTheAccount());
});

test("a device that opened a wrapping whose proof the server refuses holds no connection and is told at the field", async () => {
  const fake = serverOfTheTests();
  const { key } = await keptFirstDeviceOf(fake);
  const further = new DeviceOfTheTests(fake);
  const { page, screen } = await codeGivenOn(further);
  fake.next("POST /api/devices", answeredWith(403));

  assert.deepEqual(
    await page.giveTheConnectionKey(stepOfTheConnectionKey(screen), key),
    {
      kind: "connection-key",
      typed: "",
      needsAOneTimeKey: false,
      offersAPasskey: false,
      message: { at: "field", text: messages.keyOfAnotherAccount },
    },
  );
  assert.equal(await further.connection(), null);
});

test("a device whose connection ended keeps its key when the server refuses its proof", async () => {
  const fake = serverOfTheTests();
  const { device, page } = await deviceThatEnded(fake);
  const keyOfTheAccount = await device.keyOfTheAccount();
  const step = codeStep(
    await page.askForACode(addressStep(await page.reconnect()), ""),
  );
  fake.next("POST /api/devices", answeredWith(403));

  assert.deepEqual(
    codeStep(await withTheMailedCode(device, page, step)).message,
    {
      at: "step",
      text: messages.fault,
    },
  );
  assert.deepEqual(await device.keyOfTheAccount(), keyOfTheAccount);
  assert.equal(
    fake.askedOf("GET /api/keys").at(-1)?.headers.has("authorization"),
    true,
  );
});

test("a second try that the server does not answer either is told as a moment to wait, and no third request is sent", async () => {
  const fake = serverOfTheTests();
  const device = new DeviceOfTheTests(fake);
  fake.next("POST /api/devices", answeredAfterActingWith(503));
  fake.next("POST /api/devices", answeredAfterActingWith(503));
  const { screen } = await codeGivenOn(device);

  assert.deepEqual(codeStep(screen).message, {
    at: "step",
    text: messages.away,
  });
  assert.equal(additions(fake).length, 2);
});

test("the public keys that a device sends are not the key with which it signs when it shares entries", async () => {
  const fake = serverOfTheTests();
  const device = new DeviceOfTheTests(fake);
  const open = device.vault("vault-1");
  device.holder = open;
  Object.assign(globalThis, { chrome: { storage: { local: device.storage } } });
  const sharing = await ensureDeviceState(open.keyOfTheFile, open.vault);
  const keyOfSharing = b64ToBytes(sharing.identity.spki).subarray(-65);
  keyToKeep((await codeGivenOn(device)).screen);
  const added = additionIn(additions(fake)[0]);

  assert.equal(keyOfSharing[0], 4);
  assert.notDeepEqual(bytesAskedAs(added.signaturePublicKey), keyOfSharing);
  assert.notDeepEqual(bytesAskedAs(added.encryptionPublicKey), keyOfSharing);
});
