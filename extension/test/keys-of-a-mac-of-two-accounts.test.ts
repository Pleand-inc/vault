import assert from "node:assert/strict";
import { test } from "node:test";

import { pageOfAnAccount } from "chrome-vault/src/way-to-the-account";
import { askingMacOf } from "chrome-vault/test/asking-mac";
import {
  MATCH_ALARM,
  device,
  fake,
  further,
  network,
  requestsAfter,
  ring,
  serverAtThisTime,
  unlock,
} from "chrome-vault/test/background-of-a-device";
import { field } from "chrome-vault/test/document-of-the-tests";
import {
  addressOfThePage,
  openThePageAt,
  press,
  shown,
} from "chrome-vault/test/page-of-the-account";
import { isOfAChange } from "chrome-vault/test/permissions-of-a-mac";
import {
  changesSentTo,
  first,
  masterPassword,
  namesAllowedOn,
  takeTheMasterPasswordOn,
  third,
} from "chrome-vault/test/step-of-the-keys";
import {
  FurtherAccountOfADevice,
  addressAtHome,
  takeAnyAddressOn,
} from "chrome-vault/test/two-accounts";

const atHome = takeAnyAddressOn(
  serverAtThisTime({ address: "https://vault.home.example" }),
);
network.servers.push(atHome);

test("the page of a further account offers its own keys, and the master password of the first vault file allows one at the server of that account", async () => {
  const home = new FurtherAccountOfADevice(device, further, {
    fake: atHome,
    address: addressAtHome,
  });
  unlock();
  await takeTheMasterPasswordOn(device);
  await device.add(first);
  await home.hold([third]);
  await home.connect();
  await requestsAfter(ring(MATCH_ALARM));
  const mac = await askingMacOf(
    {
      fake: atHome,
      address: addressAtHome,
      keyOfTheAccount: await home.pages.keyOfTheAccount(),
    },
    "집 맥",
  );
  await openThePageAt(
    pageOfAnAccount({ kind: "further", vault: home.id }, addressOfThePage),
  );

  await press("키 허용");
  const offered = shown();
  const [box] = document.querySelectorAll<HTMLInputElement>("[name=key]");
  assert.ok(box);
  box.checked = true;
  await press("저장");
  field("password").value = masterPassword;
  await press("저장");

  assert.equal(offered.includes("third"), true);
  assert.equal(offered.includes("first"), false);
  assert.deepEqual(namesAllowedOn({ mac }), ["third"]);
  assert.equal(changesSentTo({ fake: atHome }).length, 1);
  assert.deepEqual(
    fake.asked.filter(({ method, path }) => isOfAChange(`${method} ${path}`)),
    [],
  );
});
