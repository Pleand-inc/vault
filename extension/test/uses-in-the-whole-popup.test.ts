import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import { countOfUses } from "chrome-vault/src/kinds-of-numbers";
import type {
  UseAtAComputer,
  UsesAtTheComputers,
} from "chrome-vault/src/messages-of-the-uses";
import type { Entry } from "chrome-vault/src/vault";
import { textsShownWithin } from "chrome-vault/test/document-of-the-tests";
import { entryOf } from "chrome-vault/test/match-devices";
import { passwordOfTheTests } from "chrome-vault/test/passkey-pages";
import { keyOf } from "chrome-vault/test/popup-of-a-device";
import {
  connectThePopup,
  controlsOfTheEditScreen,
  furtherAccountOfThePopup,
  hostOfThePopup,
  lockThePopup,
  namesOfTheControls,
  openTheEditScreenOf,
  openThePopupWith,
  openTheVaultInThePopup,
  popupOfTheTests,
  press,
  requestsOfThePopup,
  type,
  untilItHolds,
} from "chrome-vault/test/whole-popup";

const theRecord = "사용 기록";
const reading = "컴퓨터에서 쓴 기록을 불러오는 중이에요";
const atHome = "집 맥";
const first = keyOf("first", "value of first");

const usedAtHome = ({ id }: Entry) =>
  ({
    kind: "read",
    lines: [
      {
        entry: id,
        from: atHome,
        first: "2026-12-25T00:12:00.000Z",
        last: "2026-12-25T00:12:00.000Z",
        times: countOfUses.of(1),
      } satisfies UseAtAComputer,
    ],
  }) satisfies UsesAtTheComputers;

const textsOf = (selector: string) => {
  const element = document.querySelector<HTMLElement>(selector);
  assert.ok(element, `the popup has no ${selector}`);
  return textsShownWithin(element);
};

const shows = (selector: string, text: string) =>
  untilItHolds(`the text ${text}`, () => textsOf(selector).includes(text));

function heldAnswer() {
  const tells = new Array<(uses: UsesAtTheComputers) => void>();
  popupOfTheTests.usesAtTheComputers.set(
    null,
    new Promise((resolve) => {
      tells.push(resolve);
    }),
  );
  return (uses: UsesAtTheComputers) => {
    for (const tell of tells) tell(uses);
  };
}

const fieldOfTheName = () =>
  controlsOfTheEditScreen().find(({ name }) => name === "이름")?.control;

afterEach(async () => {
  await lockThePopup();
  popupOfTheTests.usesAskedFor.length = 0;
  popupOfTheTests.usesAtTheComputers.clear();
});

test("a popup without a connection asks for no uses", async () => {
  await openThePopupWith([first]);

  assert.deepEqual(popupOfTheTests.usesAskedFor, []);
});

test("a connected popup asks for the uses once at an opening when its vault holds a key, and sends no request itself", async () => {
  await connectThePopup();
  await openThePopupWith([entryOf("login", "password")]);
  assert.deepEqual(popupOfTheTests.usesAskedFor, []);
  await lockThePopup();
  const sent = requestsOfThePopup();

  await openThePopupWith([first]);
  press(theRecord);

  assert.deepEqual(popupOfTheTests.usesAskedFor, [null]);
  assert.equal(requestsOfThePopup(), sent);
});

test("a popup in which the master password opens the vault asks for the uses once", async () => {
  await openThePopupWith([first]);
  await lockThePopup();
  popupOfTheTests.usesAskedFor.length = 0;

  await openTheVaultInThePopup(passwordOfTheTests);

  assert.deepEqual(popupOfTheTests.usesAskedFor, [null]);
});

test("an answer that comes while the record is open is shown in it", async () => {
  const tell = heldAnswer();
  await openThePopupWith([first]);
  press(theRecord);
  assert.ok(textsOf("#record").includes(reading));

  tell(usedAtHome(first));

  await shows("#record", atHome);
  assert.equal(textsOf("#record").includes(reading), false);
});

test("an answer that comes while a key is edited is shown beside what the person typed", async () => {
  const tell = heldAnswer();
  await openThePopupWith([first]);
  openTheEditScreenOf(first);
  type("이름", "typed name");
  const field = fieldOfTheName();
  field?.focus();
  assert.equal(namesOfTheControls().includes(theRecord), false);

  tell(usedAtHome(first));

  await shows("#edit-uses", atHome);
  assert.equal(fieldOfTheName()?.value, "typed name");
  assert.equal(document.activeElement, field);
  press(theRecord);
  assert.ok(textsOf("#record").includes(atHome));
});

test("each connected account is asked for its own uses, and the record shows those of both", async () => {
  const other = keyOf("other", "value of other");
  const account = await furtherAccountOfThePopup([other]);
  popupOfTheTests.usesAtTheComputers
    .set(null, Promise.resolve(usedAtHome(first)))
    .set(account.id, Promise.resolve(usedAtHome(other)));

  await openThePopupWith([first]);
  press(theRecord);

  await shows("#record", "other");
  await shows("#record", "first");
  assert.deepEqual(
    new Set(popupOfTheTests.usesAskedFor),
    new Set([null, account.id]),
  );
  hostOfThePopup.further.takeAway(account.id);
});
