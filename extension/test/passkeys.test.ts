import assert from "node:assert/strict";
import { test } from "node:test";

import { base64UrlOf } from "chrome-vault/src/base64url";
import { bytesToB64 } from "chrome-vault/src/crypto";
import { cardOfThePasskeysOf } from "chrome-vault/src/passkeys";
import { LOCK_ALARM } from "chrome-vault/src/store";
import {
  readEntries,
  unlockWithPassword,
  withoutTheMasterPassword,
  writeEntries,
} from "chrome-vault/src/vault";
import {
  CredentialOfTheTests,
  base64Of,
  bytesOf,
  domainOfTheTests,
  failureOf,
} from "chrome-vault/test/authenticators";
import {
  DeviceWithPasskeys,
  assertAnAskFor,
  keyDerivedByNode,
  keyOfTheFileOpenedByNode,
  openDevice,
  passwordOfTheTests,
  slotsOf,
  waysToOpenNoSlot,
} from "chrome-vault/test/passkey-pages";

const anotherDomain = "another.example.test";
const added = "패스키를 추가했어요";
const alreadyAdded = "이 기기의 패스키는 이미 추가했어요";
const noOutput = "이 기기의 패스키로는 금고를 열 수 없어요";
const notGiven = "패스키를 확인하지 못했어요. 다시 시도해 주세요";
const fault = "문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요";
const lockedMeanwhile =
  "금고가 잠겨서 패스키를 추가하지 않았어요. 금고를 연 뒤에 다시 시도해 주세요";
const mayBeDeleted =
  "이 기기에 만들어진 패스키는 금고에서 쓰지 않으니, 기기의 비밀번호 목록에서 지워도 돼요";
const stillLocked =
  "패스키를 확인하지 못해서 금고가 잠겨 있어요. 다시 시도해 주세요";
const opensNothing =
  "이 패스키로는 금고를 열 수 없어요. 다른 방법으로 열어 주세요";

function onlySlotOf(device: DeviceWithPasskeys) {
  const [slot, ...others] = slotsOf(device);
  assert.ok(slot);
  assert.equal(others.length, 0);
  return slot;
}

test("the creation asks once for a resident key of the domain that it is made for with user verification, a user of 32 bytes and the two salts of the slot that is then written", async () => {
  const device = await openDevice();
  await device.add();
  const [asked, ...others] = device.authenticator.creations;
  const slot = onlySlotOf(device);

  assert.equal(others.length, 0);
  assert.equal(asked?.rp.id, domainOfTheTests);
  assert.equal(asked?.user.name, "사무실 PC 금고");
  assert.equal(asked?.user.id.byteLength, 32);
  assert.deepEqual(asked?.authenticatorSelection, {
    residentKey: "required",
    userVerification: "required",
  });
  assert.equal(base64Of(asked?.extensions?.prf?.eval?.first), slot.salt);
  assert.equal(
    base64Of(asked?.extensions?.prf?.eval?.second),
    slot.accountSalt,
  );
});

test("a slot names the credential of the authenticator, the domain and the time of the addition in the form of the time of the file", async () => {
  const device = await openDevice();
  const before = new Date().toISOString();
  await device.add();
  const slot = onlySlotOf(device);

  assert.equal(slot.kdf, "HKDF-SHA256");
  assert.equal(slot.credential, bytesToB64(device.authenticator.last().id));
  assert.equal(slot.rpId, domainOfTheTests);
  assert.equal(new Date(slot.addedAt).toISOString(), slot.addedAt);
  assert.ok(slot.addedAt >= before);
});

test("two additions draw four salts and two users", async () => {
  const device = await openDevice();
  await device.add();
  await device.add();
  const salts = slotsOf(device).flatMap((slot) => [
    slot.salt,
    slot.accountSalt,
  ]);
  const users = device.authenticator.creations.map(({ user }) =>
    base64Of(user.id),
  );

  assert.equal(new Set(salts).size, 4);
  assert.equal(new Set(users).size, 2);
});

test("the creation excludes the passkeys of the file for its own domain, and none for the domain that was added last", async () => {
  const device = await openDevice();
  const ofTheDomain = new CredentialOfTheTests();
  await device.hold(ofTheDomain);
  await device.hold(new CredentialOfTheTests(), anotherDomain);
  await device.add();

  assert.deepEqual(device.authenticator.creations[0]?.excludeCredentials, [
    { type: "public-key", id: ofTheDomain.id },
  ]);
});

test("both outputs at the creation write the slot after the one that the file had, without a second ask, and leave the rest of the file but its time", async () => {
  const device = await openDevice();
  await device.hold(new CredentialOfTheTests());
  const before = device.file;
  const addition = await device.add();
  const { passkeys = [], updatedAt: _, ...rest } = device.file;
  const {
    passkeys: passkeysBefore = [],
    updatedAt: __,
    ...restBefore
  } = before;

  assert.deepEqual(addition, { isAdded: true, sentences: [added] });
  assert.equal(device.authenticator.asks.length, 0);
  assert.deepEqual(passkeys.slice(0, -1), passkeysBefore);
  assert.equal(passkeys.length, 2);
  assert.deepEqual(rest, restBefore);
  assert.deepEqual(
    await device.authenticator.last().opens(device.file),
    device.dek,
  );
});

test("a creation without both outputs is followed by one ask for the new credential with the two salts of its slot", async () => {
  for (const given of ["none", "first"] as const) {
    const device = await openDevice();
    await device.hold(new CredentialOfTheTests());
    device.authenticator.outputsAtTheCreation = given;
    device.authenticator.credentials.length = 0;
    const addition = await device.add();
    const slot = slotsOf(device).at(-1);
    const [asked, ...others] = device.authenticator.asks;
    assert.ok(slot);

    assert.deepEqual(addition, { isAdded: true, sentences: [added] }, given);
    assert.equal(others.length, 0);
    assertAnAskFor(asked, [slot]);
    assert.deepEqual(bytesOf(slot.credential), device.authenticator.last().id);
    assert.deepEqual(
      keyOfTheFileOpenedByNode(
        device.file.id,
        slot,
        device.authenticator.last().output(bytesOf(slot.salt)),
      ),
      device.dek,
    );
  }
});

test("an entry that another program writes while the page waits stays beside the new slot", async () => {
  const device = await openDevice();
  device.authenticator.beforeTheCreation = async () =>
    device.put(
      await writeEntries(device.file, device.dek, [
        { id: "of-the-terminal", password: "An0ther!pw" },
      ]),
    );
  await device.add();

  assert.deepEqual(
    (await readEntries(device.file, device.dek)).map(({ id }) => id),
    ["of-the-terminal"],
  );
  assert.equal(slotsOf(device).length, 1);
});

test("an authenticator without PRF, and one that gives no output at the ask, write nothing and are told so, without a third ask", async () => {
  for (const [hasPrf, asks] of [
    [false, 0],
    [true, 1],
  ] as const) {
    const device = await openDevice();
    device.authenticator.hasPrf = hasPrf;
    device.authenticator.outputsAtTheCreation = "none";
    device.authenticator.outputsAtTheAsk = "none";
    const before = device.revision;
    assert.deepEqual(await device.add(), {
      isAdded: false,
      sentences: [noOutput, mayBeDeleted],
    });
    assert.equal(device.revision, before);
    assert.equal(device.authenticator.asks.length, asks);
    assert.equal(device.authenticator.creations.length, 1);
  }
});

test("a creation that made no passkey writes nothing, and its sentence stands alone", async () => {
  for (const [name, sentence] of [
    ["NotAllowedError", notGiven],
    ["InvalidStateError", alreadyAdded],
    ["UnknownError", fault],
  ] as const) {
    const device = await openDevice();
    device.authenticator.failureOfTheCreation = failureOf(name);
    const before = device.revision;

    assert.deepEqual(
      await device.add(),
      { isAdded: false, sentences: [sentence] },
      name,
    );
    assert.equal(device.revision, before);
    assert.equal(device.authenticator.asks.length, 0);
  }
});

test("an ask after the creation that fails writes nothing, and the page says that the passkey may be deleted", async () => {
  for (const [name, sentence] of [
    ["NotAllowedError", notGiven],
    ["UnknownError", fault],
  ] as const) {
    const device = await openDevice();
    device.authenticator.outputsAtTheCreation = "none";
    device.authenticator.failureOfTheAsk = failureOf(name);
    const before = device.revision;

    assert.deepEqual(
      await device.add(),
      { isAdded: false, sentences: [sentence, mayBeDeleted] },
      name,
    );
    assert.equal(device.revision, before);
    assert.equal(device.authenticator.credentials.length, 1);
  }
});

test("a write that fails is told with its cause, and the page says that the passkey may be deleted", async () => {
  const device = await openDevice();
  device.refusesWrites = true;

  assert.deepEqual(await device.add(), {
    isAdded: false,
    sentences: ["디스크가 가득 찼습니다", mayBeDeleted],
  });
  assert.equal(slotsOf(device).length, 0);
});

const lockAtTheCreation = (device: DeviceWithPasskeys) => {
  device.authenticator.beforeTheCreation = () => device.lock();
};

const lockAtTheAsk = (device: DeviceWithPasskeys) => {
  device.authenticator.outputsAtTheCreation = "none";
  device.authenticator.beforeTheAnswer = () => device.lock();
};

test("a vault that locks before the passkey is given, at the creation and at the ask after it, gets no passkey", async () => {
  for (const lockMeanwhile of [lockAtTheCreation, lockAtTheAsk]) {
    const device = await openDevice();
    lockMeanwhile(device);
    const before = device.revision;

    assert.deepEqual(await device.add(), {
      isAdded: false,
      sentences: [lockedMeanwhile, mayBeDeleted],
    });
    assert.equal(device.revision, before);
    assert.equal(device.isOpen(), false);
  }
});

test("a vault that locks during the creation is not asked for again, and one that was opened again meanwhile gets no passkey either", async () => {
  const locked = await openDevice();
  locked.authenticator.outputsAtTheCreation = "none";
  locked.authenticator.beforeTheCreation = () => locked.lock();
  await locked.add();
  assert.equal(locked.authenticator.asks.length, 0);

  const reopened = await openDevice();
  reopened.authenticator.beforeTheCreation = async () => {
    await reopened.lock();
    await reopened.open();
  };
  assert.deepEqual((await reopened.add()).sentences, [
    lockedMeanwhile,
    mayBeDeleted,
  ]);
  assert.equal(slotsOf(reopened).length, 0);
});

const now = new Date(2026, 11, 22, 15);

const cardOf = (device: DeviceWithPasskeys, domain: string | null) =>
  cardOfThePasskeysOf(device.file, domain, now);

test("the rows stand in the order of the additions and tell their time from now for less than thirty days and as a date after that", async () => {
  const device = await openDevice();
  const slot = await device.hold(new CredentialOfTheTests());
  const times = [
    new Date(2026, 9, 7),
    new Date(2026, 10, 21, 15),
    new Date(2026, 10, 23, 15),
    new Date(2026, 11, 22, 14, 57),
  ];
  device.put({
    ...device.file,
    passkeys: times.map((time) => ({ ...slot, addedAt: time.toISOString() })),
  });

  assert.deepEqual(
    cardOf(device, domainOfTheTests)?.rows.map((row) => row.added),
    ["10월 7일 추가", "11월 21일 추가", "29일 전 추가", "3분 전 추가"],
  );
});

test("the row of a passkey for another domain than the one that was added last says that it cannot be used now, whatever the domain of the device", async () => {
  const device = await openDevice();
  await device.hold(new CredentialOfTheTests(), anotherDomain);
  await device.hold(new CredentialOfTheTests());

  for (const domain of [domainOfTheTests, anotherDomain, null])
    assert.deepEqual(
      cardOf(device, domain)?.rows.map((row) => row.note),
      ["나중에 추가한 패스키와 도메인이 달라서 지금은 쓸 수 없어요", null],
    );
});

test("a device without a passkey domain has no card without a passkey, and lists the passkeys of a file without the offer of a new one", async () => {
  const device = await openDevice();
  assert.equal(cardOf(device, null), null);
  assert.deepEqual(cardOf(device, domainOfTheTests), {
    rows: [],
    sentenceWithoutARow: "추가한 패스키가 없어요",
    offersANewOne: true,
    offersToRemoveTheMasterPassword: false,
  });

  await device.hold(new CredentialOfTheTests());
  const card = cardOf(device, null);
  assert.equal(card?.rows.length, 1);
  assert.equal(card?.sentenceWithoutARow, "");
  assert.equal(card?.offersANewOne, false);
  assert.equal(card?.offersToRemoveTheMasterPassword, true);

  device.put(withoutTheMasterPassword(device.file));
  assert.equal(cardOf(device, null)?.offersToRemoveTheMasterPassword, false);
});

test("the ask of a locked vault allows the usable passkeys alone, each with its own salts, and the one that is given opens the vault without a write", async () => {
  const device = new DeviceWithPasskeys();
  const first = await device.hold(new CredentialOfTheTests());
  await device.hold(new CredentialOfTheTests(), anotherDomain);
  const usable = [first, await device.hold(new CredentialOfTheTests())];
  device.authenticator.credentials.splice(0, 2);
  const before = device.revision;

  assert.deepEqual(await device.openByAPasskey(), { isOpen: true });
  const [asked, ...others] = device.authenticator.asks;
  assert.equal(others.length, 0);
  assertAnAskFor(asked, usable);
  assert.equal(device.revision, before);
  assert.equal(device.session.data.get("dek"), bytesToB64(device.dek));
  assert.equal(device.alarms.get(LOCK_ALARM), 1440);
});

test("an ask that ends without a passkey leaves the vault locked and says why", async () => {
  for (const [name, reason] of [
    ["NotAllowedError", stillLocked],
    ["UnknownError", fault],
  ] as const) {
    const device = new DeviceWithPasskeys();
    await device.hold(new CredentialOfTheTests());
    device.authenticator.failureOfTheAsk = failureOf(name);

    assert.deepEqual(
      await device.openByAPasskey(),
      { isOpen: false, reason },
      name,
    );
    assert.equal(device.isOpen(), false);
  }
});

test("a passkey without an output, one whose slot was changed and one whose slot was taken out leave the vault locked", async () => {
  for (const [way, spoil] of Object.entries(waysToOpenNoSlot)) {
    const device = new DeviceWithPasskeys();
    await device.hold(new CredentialOfTheTests());
    spoil(device);

    assert.deepEqual(
      await device.openByAPasskey(),
      { isOpen: false, reason: opensNothing },
      way,
    );
    assert.equal(device.isOpen(), false);
  }
});

test("a file with passkeys for two domains is opened with the domain that was added last, and with the other one after that passkey was taken out", async () => {
  const device = await openDevice();
  const first = await device.hold(new CredentialOfTheTests());
  const second = await device.hold(new CredentialOfTheTests(), anotherDomain);
  await device.lock();

  assert.deepEqual(await device.openByAPasskey(), { isOpen: true });
  assert.equal((await device.remove(second)).isDone, true);
  await device.lock();
  assert.deepEqual(await device.openByAPasskey(), { isOpen: true });

  const [ofTheSecond, ofTheFirst] = device.authenticator.asks;
  assertAnAskFor(ofTheSecond, [second], anotherDomain);
  assertAnAskFor(ofTheFirst, [first]);
});

test("a slot whose domain another program changed asks for that domain, for which the browser gives no passkey, and the master password opens the vault still", async () => {
  const device = new DeviceWithPasskeys();
  const slot = await device.hold(new CredentialOfTheTests());
  const changed = { ...slot, rpId: "passkeys.attacker.example" };
  device.put({ ...device.file, passkeys: [changed] });
  device.authenticator.beforeTheAnswer = async () => {
    if (device.authenticator.asks.at(-1)?.rpId !== domainOfTheTests)
      throw failureOf("NotAllowedError");
  };

  assert.deepEqual(await device.openByAPasskey(), {
    isOpen: false,
    reason: stillLocked,
  });
  assertAnAskFor(device.authenticator.asks[0], [changed], changed.rpId);
  assert.equal(device.isOpen(), false);
  assert.deepEqual(
    await unlockWithPassword(device.file, passwordOfTheTests),
    device.dek,
  );
});

test("a file without a passkey is asked for none", async () => {
  const device = new DeviceWithPasskeys();

  assert.deepEqual(await device.openByAPasskey(), {
    isOpen: false,
    reason: opensNothing,
  });
  assert.equal(device.authenticator.asks.length, 0);
});

test("no storage, no message to the vault program and no file holds an output of a passkey or a key derived from it, and the session alone holds the key of the file", async () => {
  const device = await openDevice();
  await device.add();
  await device.lock();
  await device.openByAPasskey();
  const slot = onlySlotOf(device);
  const credential = device.authenticator.last();
  const outputs = [slot.salt, slot.accountSalt].map((salt) =>
    credential.output(bytesOf(salt)),
  );
  const secrets = [
    ...outputs,
    ...outputs.map((output) => keyDerivedByNode(output, bytesOf(slot.salt))),
  ];
  const written = JSON.stringify([
    [...device.local.data],
    [...device.session.data],
    device.messages,
    device.file,
  ]);
  const outsideOfTheSession = JSON.stringify([
    [...device.local.data],
    device.messages,
    device.file,
  ]);

  for (const secret of secrets)
    for (const text of [bytesToB64(secret), base64UrlOf(secret)])
      assert.equal(written.includes(text), false);
  assert.equal(device.session.data.get("dek"), bytesToB64(device.dek));
  assert.equal(outsideOfTheSession.includes(bytesToB64(device.dek)), false);
  await device.lock();
  assert.equal(
    JSON.stringify([...device.session.data]).includes(bytesToB64(device.dek)),
    false,
  );
});
