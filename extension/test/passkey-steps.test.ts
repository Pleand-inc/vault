import assert from "node:assert/strict";
import { test } from "node:test";

import {
  WrongSecretError,
  readEntries,
  unlockWithPasskey,
  unlockWithPassword,
  unlockWithRecoveryKey,
  validateVault,
  withoutPasskey,
  withoutTheMasterPassword,
  writeEntries,
} from "chrome-vault/src/vault";
import type { Vault } from "chrome-vault/src/vault";
import {
  CredentialOfTheTests,
  bytesOf,
  domainOfTheTests,
  failureOf,
} from "chrome-vault/test/authenticators";
import {
  DeviceWithPasskeys,
  assertAnAskFor,
  openDevice,
  openDeviceWithoutAPassword,
  passwordOfTheTests,
  slotsOf,
  waysToOpenNoSlot,
} from "chrome-vault/test/passkey-pages";

const removed = "패스키를 지웠어요";
const hasToStay =
  "마스터 비밀번호가 없어서 이 패스키는 지울 수 없어요. 마스터 비밀번호를 먼저 만들어 주세요";
const passwordRemoved =
  "마스터 비밀번호를 없앴어요. 전에 받은 백업 파일은 그때의 마스터 비밀번호로 열려요";
const passwordStays =
  "패스키를 확인하지 못해서 마스터 비밀번호를 그대로 두었어요";
const recoveryKeyStays = "패스키를 확인하지 못해서 복구 키를 그대로 두었어요";
const mayBeDeleted =
  "이 기기에 만들어진 패스키는 금고에서 쓰지 않으니, 기기의 비밀번호 목록에서 지워도 돼요";
const anotherDomain = "another.example.test";
const leftWithoutAWord = { isDone: false, reason: null };

function withoutItsTime(vault: Vault) {
  const { updatedAt: _, ...rest } = vault;
  return rest;
}

const writeAnEntryMeanwhile = async (device: DeviceWithPasskeys) =>
  device.put(
    await writeEntries(device.file, device.dek, [
      { id: "of-the-terminal", password: "An0ther!pw" },
    ]),
  );

const idsOf = async (device: DeviceWithPasskeys) =>
  (await readEntries(device.file, device.dek)).map(({ id }) => id);

async function openDeviceWithAPasskey() {
  const device = await openDevice();
  const slot = await device.hold(new CredentialOfTheTests());
  return { device, slot };
}

test("the passkey that is removed leaves the file, which stays as it was but for its time, and opens the vault no more", async () => {
  const device = await openDevice();
  const [first, second] = [
    new CredentialOfTheTests(),
    new CredentialOfTheTests(),
  ];
  const slotOfTheFirst = await device.hold(first);
  const slotOfTheSecond = await device.hold(second);
  const before = device.file;

  assert.deepEqual(await device.remove(slotOfTheFirst), {
    isDone: true,
    result: removed,
  });
  assert.equal(device.questions, 1);
  assert.deepEqual(withoutItsTime(device.file), {
    ...withoutItsTime(before),
    passkeys: [slotOfTheSecond],
  });
  await assert.rejects(
    unlockWithPasskey(
      device.file,
      slotOfTheFirst.credential,
      first.output(bytesOf(slotOfTheFirst.salt)),
    ),
    WrongSecretError,
  );
  assert.deepEqual(await second.opens(device.file), device.dek);
});

test("the slot is taken out of the file as it stands at the write, with the entry that was written while the question stood open", async () => {
  const { device, slot } = await openDeviceWithAPasskey();
  device.answerToTheQuestion = async () => {
    await writeAnEntryMeanwhile(device);
    return true;
  };
  await device.remove(slot);

  assert.deepEqual(await idsOf(device), ["of-the-terminal"]);
  assert.deepEqual(slotsOf(device), []);
});

test("a question that is answered with a no leaves the passkey and the master password, and asks for no passkey", async () => {
  const { device, slot } = await openDeviceWithAPasskey();
  device.answerToTheQuestion = async () => false;
  const before = device.revision;

  assert.deepEqual(await device.remove(slot), leftWithoutAWord);
  assert.deepEqual(await device.removeTheMasterPassword(), leftWithoutAWord);
  assert.equal(device.questions, 2);
  assert.equal(device.revision, before);
  assert.equal(device.authenticator.asks.length, 0);
});

test("the only passkey of a vault with a master password takes the field of the passkeys with it", async () => {
  const { device, slot } = await openDeviceWithAPasskey();
  await device.remove(slot);

  assert.equal("passkeys" in device.file, false);
  assert.deepEqual(
    await unlockWithPassword(device.file, passwordOfTheTests),
    device.dek,
  );
});

test("the last passkey of a vault without a master password stays, and no question is asked", async () => {
  const { device, slot } = await openDeviceWithoutAPassword();
  const before = device.file;

  assert.deepEqual(await device.remove(slot), {
    isDone: false,
    reason: hasToStay,
  });
  assert.equal(device.questions, 0);
  assert.deepEqual(device.file, before);
});

test("of two passkeys for two domains, each is removed from a vault without a master password, and the one that is left opens it", async () => {
  for (const place of [0, 1] as const) {
    const device = await openDevice();
    await device.hold(new CredentialOfTheTests(), anotherDomain);
    await device.hold(new CredentialOfTheTests());
    device.put(withoutTheMasterPassword(device.file));
    const slots = slotsOf(device);
    const slot = slots[place];
    assert.ok(slot);
    const left = slots.filter((each) => each !== slot);

    assert.deepEqual(await device.remove(slot), {
      isDone: true,
      result: removed,
    });
    assert.deepEqual(slotsOf(device), left);
    await device.lock();
    assert.deepEqual(await device.openByAPasskey(), { isOpen: true });
    assertAnAskFor(device.authenticator.asks[0], left, left[0]?.rpId);
  }
});

test("the first passkey of a vault without a master password is removed after a second one was added, which opens the vault", async () => {
  const { device, slot: first } = await openDeviceWithoutAPassword();
  await device.add();

  assert.deepEqual(await device.remove(first), {
    isDone: true,
    result: removed,
  });
  assert.equal(slotsOf(device).length, 1);
  assert.deepEqual(
    await device.authenticator.last().opens(device.file),
    device.dek,
  );
});

test("the last passkey stays when another page takes the other one out while the question stands open", async () => {
  const { device, slot: first } = await openDeviceWithoutAPassword();
  const second = await device.hold(new CredentialOfTheTests());
  device.answerToTheQuestion = async () => {
    device.put(withoutPasskey(device.file, first.credential));
    return true;
  };

  assert.deepEqual(await device.remove(second), {
    isDone: false,
    reason: hasToStay,
  });
  assert.equal(device.questions, 1);
  assert.deepEqual(slotsOf(device), [second]);
});

test("the master password goes out after one ask for the usable passkeys, and the rest of the file stays but for its time", async () => {
  const { device, slot } = await openDeviceWithAPasskey();
  await device.hold(new CredentialOfTheTests(), anotherDomain);
  const further = await device.hold(new CredentialOfTheTests());
  const { password: _, ...rest } = withoutItsTime(device.file);

  assert.deepEqual(await device.removeTheMasterPassword(), {
    isDone: true,
    result: passwordRemoved,
  });
  const [asked, ...others] = device.authenticator.asks;
  assert.equal(others.length, 0);
  assertAnAskFor(asked, [slot, further]);
  assert.equal(device.questions, 1);
  assert.equal("password" in device.file, false);
  assert.deepEqual(withoutItsTime(device.file), rest);
  assert.ok(validateVault(device.file));
  await device.lock();
  assert.deepEqual(await device.openByAPasskey(), { isOpen: true });
});

test("the passkey that opened the vault is asked again before the master password goes out", async () => {
  const device = new DeviceWithPasskeys();
  await device.hold(new CredentialOfTheTests());
  await device.openByAPasskey();
  await device.removeTheMasterPassword();

  assert.equal(device.authenticator.asks.length, 2);
});

test("an entry that is written while the page waits for the passkey stays when the master password goes out", async () => {
  const { device } = await openDeviceWithAPasskey();
  device.authenticator.beforeTheAnswer = () => writeAnEntryMeanwhile(device);
  await device.removeTheMasterPassword();

  assert.deepEqual(await idsOf(device), ["of-the-terminal"]);
  assert.equal("password" in device.file, false);
});

const waysToConfirmNothing = {
  ...waysToOpenNoSlot,
  "an ask that is cancelled": (device: DeviceWithPasskeys) => {
    device.authenticator.failureOfTheAsk = failureOf("NotAllowedError");
  },
  "another failure of the browser": (device: DeviceWithPasskeys) => {
    device.authenticator.failureOfTheAsk = failureOf("UnknownError");
  },
};

test("a passkey that does not open its slot leaves the master password", async () => {
  for (const [way, spoil] of Object.entries(waysToConfirmNothing)) {
    const { device } = await openDeviceWithAPasskey();
    spoil(device);
    const { password } = device.file;

    assert.deepEqual(
      await device.removeTheMasterPassword(),
      { isDone: false, reason: passwordStays },
      way,
    );
    assert.ok(password);
    assert.deepEqual(device.file.password, password, way);
    assert.equal(device.messages.filter(isAWrite).length, 0, way);
  }
});

const isAWrite = ({ type }: DeviceWithPasskeys["messages"][number]) =>
  type === "write";

test("a vault whose passkeys are gone at the press keeps its master password without an ask", async () => {
  const device = await openDevice();

  assert.deepEqual(await device.removeTheMasterPassword(), {
    isDone: false,
    reason: passwordStays,
  });
  assert.equal(device.authenticator.asks.length, 0);
});

test("a write that fails is told with its cause at each step", async () => {
  const { device, slot } = await openDeviceWithAPasskey();
  device.refusesWrites = true;
  const told = { isDone: false, reason: "디스크가 가득 찼습니다" };

  assert.deepEqual(await device.remove(slot), told);
  assert.deepEqual(await device.removeTheMasterPassword(), told);
});

const lockAtTheQuestion = (device: DeviceWithPasskeys) => {
  device.answerToTheQuestion = async () => {
    await device.lock();
    return true;
  };
};

const lockAtTheAsk = (device: DeviceWithPasskeys) => {
  device.authenticator.beforeTheAnswer = () => device.lock();
};

const lockAndOpenAtTheAsk = (device: DeviceWithPasskeys) => {
  device.authenticator.beforeTheAnswer = async () => {
    await device.lock();
    await device.open();
  };
};

test("a vault that locks while the question stands open is not written, and no passkey is asked", async () => {
  const { device, slot } = await openDeviceWithAPasskey();
  lockAtTheQuestion(device);
  const before = device.revision;

  assert.deepEqual(await device.remove(slot), leftWithoutAWord);
  await device.open();
  assert.deepEqual(await device.removeTheMasterPassword(), leftWithoutAWord);
  assert.equal(device.revision, before);
  assert.equal(device.authenticator.asks.length, 0);
});

test("a passkey that is given or refused after the vault locked removes nothing and draws no recovery key, without a word", async () => {
  for (const lockMeanwhile of [lockAtTheAsk, lockAndOpenAtTheAsk])
    for (const failure of [undefined, failureOf("NotAllowedError")]) {
      const { device } = await openDeviceWithAPasskey();
      lockMeanwhile(device);
      device.authenticator.failureOfTheAsk = failure;
      const before = device.revision;

      assert.deepEqual(
        await device.removeTheMasterPassword(),
        leftWithoutAWord,
      );
      await device.open();
      assert.deepEqual(await device.drawANewRecoveryKey(), leftWithoutAWord);
      assert.equal(device.revision, before);
    }
});

test("a passkey draws a new recovery key that opens the file in place of the old one, and writes nothing itself", async () => {
  const { device, slot } = await openDeviceWithoutAPassword();
  const before = device.revision;
  const step = await device.drawANewRecoveryKey();
  assert.ok(step.isDone);
  const { vault, recoveryKey } = step.result;

  assertAnAskFor(device.authenticator.asks[0], [slot]);
  assert.equal(device.authenticator.asks.length, 1);
  assert.equal(device.revision, before);
  assert.deepEqual(await unlockWithRecoveryKey(vault, recoveryKey), device.dek);
  await assert.rejects(unlockWithRecoveryKey(vault, device.recoveryKey));
  assert.equal("password" in vault, false);
  assert.deepEqual(vault.passkeys, [slot]);
});

test("a passkey that does not open its slot draws no recovery key", async () => {
  for (const [way, spoil] of Object.entries(waysToConfirmNothing)) {
    const { device } = await openDeviceWithAPasskey();
    spoil(device);

    assert.deepEqual(
      await device.drawANewRecoveryKey(),
      { isDone: false, reason: recoveryKeyStays },
      way,
    );
  }
});

test("a vault that is drawn with a passkey has its slot and a recovery key, no master password and no entry, and is not written", async () => {
  for (const given of ["both", "none"] as const) {
    const device = new DeviceWithPasskeys();
    device.authenticator.outputsAtTheCreation = given;
    const drawn = await device.drawAVault();
    assert.ok(drawn.isDrawn);
    const { vault, dek, recoveryKey } = drawn;
    const [creation] = device.authenticator.creations;

    assert.ok(validateVault(vault));
    assert.equal("password" in vault, false);
    assert.deepEqual(
      vault.passkeys?.map(({ credential, rpId }) => [
        bytesOf(credential),
        rpId,
      ]),
      [[device.authenticator.last().id, domainOfTheTests]],
    );
    assert.deepEqual(await device.authenticator.last().opens(vault), dek);
    assert.deepEqual(await unlockWithRecoveryKey(vault, recoveryKey), dek);
    assert.deepEqual(await readEntries(vault, dek), []);
    assert.equal(creation?.user.name, "사무실 PC 금고");
    assert.equal(device.messages.length, 0);
  }
});

test("two vaults that are drawn with one authenticator have different keys, and the recovery key of the one does not open the other", async () => {
  const device = new DeviceWithPasskeys();
  const one = await device.drawAVault();
  const other = await device.drawAVault();
  assert.ok(one.isDrawn && other.isDrawn);

  assert.notDeepEqual(one.dek, other.dek);
  await assert.rejects(unlockWithRecoveryKey(other.vault, one.recoveryKey));
  await assert.rejects(unlockWithRecoveryKey(one.vault, other.recoveryKey));
});

test("a passkey that cannot open a vault, or that is not given, draws none and is told as at an addition", async () => {
  const withoutPrf = new DeviceWithPasskeys();
  withoutPrf.authenticator.hasPrf = false;
  assert.deepEqual(await withoutPrf.drawAVault(), {
    isDrawn: false,
    sentences: ["이 기기의 패스키로는 금고를 열 수 없어요", mayBeDeleted],
  });

  const unverified = new DeviceWithPasskeys();
  unverified.authenticator.failureOfTheCreation = failureOf("NotAllowedError");
  assert.deepEqual(await unverified.drawAVault(), {
    isDrawn: false,
    sentences: ["패스키를 확인하지 못했어요. 다시 시도해 주세요"],
  });
});
