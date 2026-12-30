import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import { countOfEntries } from "chrome-vault/src/kinds-of-numbers";
import { countFurtherEntriesNotSeen } from "chrome-vault/src/number-on-the-icon";
import { LOCK_ALARM } from "chrome-vault/src/store";
import { addressOfTheTests } from "chrome-vault/test/account-pages";
import { askingMacOf } from "chrome-vault/test/asking-mac";
import {
  APPROVALS_ALARM,
  MATCH_ALARM,
  addressOfTheExtension,
  alarmsCleared,
  alarmsMade,
  build,
  computer,
  device,
  fake,
  icon,
  itemOfTheConnection,
  linesAfter,
  nameOfTheConnection,
  openTheVault,
  putTheItemOfTheConnection,
  requestsAfter,
  ring,
  send,
  tell,
} from "chrome-vault/test/background-of-a-device";
import { takeTheServerOutOfTheConnection } from "chrome-vault/test/connections-of-an-earlier-version";
import { macWithTheCommandsOf } from "chrome-vault/test/copies-for-a-mac";
import { keyOf } from "chrome-vault/test/popup-of-a-device";

const connectedItem = itemOfTheConnection();
const popup = `${addressOfTheExtension}popup/popup.html` as const;
const mac = await askingMacOf(
  {
    fake,
    address: addressOfTheTests,
    keyOfTheAccount: await device.pages.keyOfTheAccount(),
  },
  "작업실 맥",
);
const lineOfTheSettings = "GET /api/settings";
const lineOfTheApprovals = "GET /api/approvals";
const list = {
  type: "approvals-list",
  readsTheMacs: false,
  isAtAnOpening: false,
};

const asksIn = (lines: string[]) =>
  lines.filter((line) => line === lineOfTheApprovals).length;

function lockTheVault() {
  device.session.data.delete("dek");
  tell({ dek: {} }, "session")();
}

const endTheDevice = () => {
  for (const each of fake.personOf(addressOfTheTests).devices)
    each.endedAt ??= mac.now();
};

beforeEach(async () => {
  for (const each of fake.personOf(addressOfTheTests).devices)
    each.endedAt = null;
  putTheItemOfTheConnection(connectedItem);
  await device.hold([keyOf("first", "value of first")]);
  mac.person().approvals.length = 0;
  await linesAfter(openTheVault);
  alarmsMade.length = 0;
  alarmsCleared.length = 0;
});

test("an unlock asks for the approvals once and has the alarm ask each 30 seconds, and a lock ends that", async () => {
  await linesAfter(lockTheVault);
  assert.equal(alarmsCleared.includes(APPROVALS_ALARM), true);

  const asked = await linesAfter(openTheVault);

  assert.equal(asksIn(asked), 1);
  assert.deepEqual(
    alarmsMade.filter(([name]) => name === APPROVALS_ALARM),
    [[APPROVALS_ALARM, { periodInMinutes: 0.5 }]],
  );
});

test("the alarm asks once and shows the approval on the icon, without a use of the vault and without an answer", async () => {
  mac.asksFor("first");

  const asked = await linesAfter(ring(APPROVALS_ALARM));

  assert.deepEqual(asked, [lineOfTheApprovals, "GET /api/asking-devices"]);
  assert.equal(icon.text, "1");
  assert.deepEqual(alarmsMade, []);
  assert.deepEqual(alarmsCleared, []);
});

test("the alarm of a match does not ask for the approvals", async () => {
  assert.equal(asksIn(await linesAfter(ring(MATCH_ALARM))), 0);
});

test("a lock takes the number of the approvals off the icon and shows the received entries", async () => {
  await countFurtherEntriesNotSeen(countOfEntries.of(3));
  mac.asksFor("first");
  await linesAfter(ring(APPROVALS_ALARM));
  assert.equal(icon.text, "1");

  await linesAfter(lockTheVault);

  assert.equal(icon.text, "3");
  await linesAfter(() => {
    send({ type: "share-seen" }, popup);
  });
  assert.equal(icon.text, "");
});

test("a match that learns of the end of the device takes the number off the icon", async () => {
  mac.asksFor("first");
  await linesAfter(ring(APPROVALS_ALARM));
  assert.equal(icon.text, "1");
  endTheDevice();

  await linesAfter(ring(MATCH_ALARM));
  await linesAfter(
    tell({ [nameOfTheConnection()]: { newValue: {} } }, "local"),
  );

  assert.equal(icon.text, "");
});

test("the first request of a connection without a server is that for the settings of the server of the build, and one that waits sends no other", async () => {
  build.address = fake.settings.address;
  await takeTheServerOutOfTheConnection(device.holder());

  const [first, ...further] = await linesAfter(openTheVault);

  assert.equal(first, lineOfTheSettings);
  assert.notEqual(further.length, 0);
  await takeTheServerOutOfTheConnection(device.holder(), {
    kind: "waits",
    connectedBefore: false,
  });
  assert.deepEqual(await linesAfter(openTheVault), [lineOfTheSettings]);
  build.address = null;
});

test("a page of the extension reads the cards and sends an answer through the background script, and a page of a site gets none", async () => {
  const approval = mac.asksFor("first");
  let replies = new Array<unknown>();
  await requestsAfter(() => {
    ({ replies } = send(list, popup));
  });
  assert.equal(replies.length, 1);
  assert.match(JSON.stringify(replies), /"name":"작업실 맥"/u);

  const refusal = {
    type: "approvals-answer",
    approval: approval.id,
    answer: null,
  };
  for (const message of [list, refusal])
    assert.deepEqual(
      await requestsAfter(() =>
        assert.deepEqual(
          send(message, "https://mail.example.com/login").replies,
          [],
        ),
      ),
      [],
    );
  assert.equal(approval.state, "waits");

  await requestsAfter(() => {
    ({ replies } = send(refusal, popup));
  });

  assert.deepEqual(replies, [{ kind: "taken" }]);
  assert.equal(approval.state, "refused");
  assert.equal(
    alarmsMade.some(([name]) => name === LOCK_ALARM),
    false,
  );
});

test("an opening of the popup has the background script read the settings and hand them to the host", async () => {
  const { mac: host } = macWithTheCommandsOf(device.pages);
  computer.mac = host;

  const asked = await linesAfter(() => {
    send({ ...list, isAtAnOpening: true }, popup);
  });

  computer.mac = null;
  assert.deepEqual(asked, ["GET /api/key-confirmation", lineOfTheApprovals]);
  await host.copiesOnceThereAre(1);
});

test("a message about the approvals that does not fit is refused", async () => {
  let replies = new Array<unknown>();

  await requestsAfter(() => {
    ({ replies } = send({ type: "approvals-answer" }, popup));
  });

  assert.equal(JSON.stringify(replies).startsWith('[{"ok":false'), true);
});
