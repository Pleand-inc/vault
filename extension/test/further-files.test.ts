import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import { bytesToB64 } from "chrome-vault/src/crypto";
import {
  changeTheEntriesOf,
  furtherFilesOfThisDevice,
} from "chrome-vault/src/further-files";
import {
  newFurtherVault,
  newKeyOfAVault,
} from "chrome-vault/src/further-vault";
import type { HostRequest } from "chrome-vault/src/host";
import {
  accountsOnThisDevice,
  isTheSameAddress,
} from "chrome-vault/src/names-of-the-accounts";
import {
  MARK_OF_A_WRITE,
  STATE_OF_THE_MATCH,
  nameInTheSessionOf,
} from "chrome-vault/src/store";
import { serverOfTheTests } from "chrome-vault/test/fake-server";
import { storageArea } from "chrome-vault/test/fakes";
import {
  FurtherFilesOfTheHost,
  isAFurtherRequest,
} from "chrome-vault/test/further-files-of-the-host";
import { entryOf, firstDevice } from "chrome-vault/test/match-devices";
import {
  FurtherAccountOfADevice,
  addressAtHome,
  keyOfTheFirstOn,
} from "chrome-vault/test/two-accounts";

const fake = serverOfTheTests();
const { device } = await firstDevice(fake);
const host = {
  further: new FurtherFilesOfTheHost(),
  session: storageArea(),
  isAway: false,
};

Object.assign(globalThis, {
  chrome: {
    storage: { session: host.session, local: device.pages.storage },
    runtime: {
      async sendNativeMessage(_: string, request: HostRequest) {
        if (host.isAway) throw new Error("the host is away");
        return isAFurtherRequest(request)
          ? host.further.answer(request)
          : { ok: false, error: "unknown-type" };
      },
    },
  },
});

beforeEach(() => {
  host.further = new FurtherFilesOfTheHost();
  host.isAway = false;
  host.session.data.clear();
  host.session.data.set("dek", bytesToB64(device.dek));
});

async function accountNamed(address: string, server = fake.settings.address) {
  const account = new FurtherAccountOfADevice(device, host.further, {
    fake: serverOfTheTests({ address: server }),
    address,
  });
  await account.hold([entryOf(address, "a")]);
  return account;
}

test("each further file is given with its account, its entries, its own key and its own place for the outcome of a match", async () => {
  const home = await accountNamed(addressAtHome);

  const { files, ...further } = await furtherFilesOfThisDevice();

  assert.deepEqual(further, { areKnownToTheHost: true, isOneMissing: false });
  const [file] = files;
  assert.ok(file && files.length === 1);
  assert.deepEqual(file.account, {
    server: fake.settings.address,
    address: addressAtHome,
  });
  assert.deepEqual(file.entries, await home.entries());
  assert.equal(file.holder.vault, home.id);
  assert.deepEqual(await file.keyOfTheFile(), home.own.keyOfTheFile);
  await file.session.set({ [STATE_OF_THE_MATCH]: 1, another: 2 });
  assert.equal(
    host.session.data.get(nameInTheSessionOf(home.id, STATE_OF_THE_MATCH)),
    1,
  );
  assert.equal(host.session.data.get("another"), 2);
  assert.deepEqual(await file.session.get(STATE_OF_THE_MATCH), {
    [STATE_OF_THE_MATCH]: 1,
  });
  host.session.data.delete("dek");
  assert.equal(await file.keyOfTheFile(), null);
});

test("a file that another key wrapped and one that the host does not read are told as missing beside the ones that open", async () => {
  await accountNamed(addressAtHome);
  assert.equal((await furtherFilesOfThisDevice()).isOneMissing, false);
  host.further.unread.push("/vault.json.further/00.json");
  assert.equal((await furtherFilesOfThisDevice()).isOneMissing, true);
  host.further.unread.length = 0;
  host.further.put(
    await newFurtherVault(
      newKeyOfAVault(),
      {
        ...keyOfTheFirstOn(device),
        keyOfTheFile: device.dek.map((byte) => byte ^ 1),
      },
      { server: fake.settings.address, address: "b@home.example" },
    ),
  );

  const { files, isOneMissing } = await furtherFilesOfThisDevice();

  assert.equal(isOneMissing, true);
  assert.deepEqual(
    files.map(({ account }) => account.address),
    [addressAtHome],
  );
});

test("a host that does not know further files, one that is away and a locked vault give none and miss none", async () => {
  await accountNamed(addressAtHome);
  const none = { files: [], areKnownToTheHost: false, isOneMissing: false };

  host.further.isOfAnEarlierVersion = true;
  assert.deepEqual(await furtherFilesOfThisDevice(), none);
  host.further.isOfAnEarlierVersion = false;
  host.isAway = true;
  assert.deepEqual(await furtherFilesOfThisDevice(), none);
  host.isAway = false;
  host.session.data.delete("dek");
  assert.deepEqual(await furtherFilesOfThisDevice(), none);
});

test("a change by a person is written into the further file alone and is marked, and one that changes nothing is not written", async () => {
  const home = await accountNamed(addressAtHome);
  const [file] = (await furtherFilesOfThisDevice()).files;
  assert.ok(file);

  assert.equal(
    (await changeTheEntriesOf(file, (entries) => entries)).isChanged,
    false,
  );
  assert.equal(host.further.writes(), 0);
  assert.equal(host.session.data.has(MARK_OF_A_WRITE), false);

  const { entries, isChanged } = await changeTheEntriesOf(file, () => []);

  assert.deepEqual([entries, isChanged], [[], true]);
  assert.deepEqual(await home.entries(), []);
  assert.equal(host.session.data.has(MARK_OF_A_WRITE), true);
  host.further.takeAway(home.id);
  await assert.rejects(
    changeTheEntriesOf(file, () => []),
    /사라졌어요/u,
  );
});

const namesBeside = async (first = device.holder()) => {
  const { files } = await furtherFilesOfThisDevice();
  return (await accountsOnThisDevice(first, files)).map(({ name }) => name);
};

test("an account is named by its address, and by its server beside it where another account has the same address", async () => {
  await accountNamed("Name@company.example", "https://two.example");
  await accountNamed(addressAtHome);

  assert.deepEqual(await namesBeside(), [
    "name@company.example (vault.company.example)",
    "Name@company.example (two.example)",
    addressAtHome,
  ]);
  assert.deepEqual(
    await namesBeside({ ...device.holder(), storage: storageArea() }),
    ["연결하지 않은 계정", "Name@company.example", addressAtHome],
  );
});

test("two addresses are the same whatever the case and the spaces around them, and none is the same as no address", () => {
  assert.equal(isTheSameAddress(" Name@a.example ", "name@A.example"), true);
  assert.equal(isTheSameAddress("name@a.example", "name@b.example"), false);
  assert.equal(isTheSameAddress(null, null), false);
});
