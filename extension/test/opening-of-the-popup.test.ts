import assert from "node:assert/strict";
import { test } from "node:test";

import { keyOf } from "chrome-vault/test/popup-of-a-device";
import {
  lockThePopup,
  openThePopupWith,
  popupOfTheTests,
  untilItHolds,
} from "chrome-vault/test/whole-popup";

test("the popup tells the background script of its opening once the vault is open in it, and shows the list without an answer", async () => {
  popupOfTheTests.backgroundIsSilent = true;
  await untilItHolds(
    "the locked vault",
    () =>
      document.querySelector<HTMLElement>("#screen-locked")?.hidden === false,
  );
  assert.deepEqual(popupOfTheTests.looks, []);

  await openThePopupWith([keyOf("first", "value of first")]);

  assert.equal(document.querySelectorAll(".entry").length, 1);
  assert.deepEqual(popupOfTheTests.looks, [
    {
      type: "approvals-list",
      furtherVault: null,
      readsTheMacs: false,
      isAtAnOpening: true,
    },
  ]);
  await lockThePopup();
});
