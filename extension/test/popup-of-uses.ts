import { UsesInThePopup } from "chrome-vault/popup/uses";
import { entriesInUse } from "chrome-vault/src/moves";
import { h } from "chrome-vault/src/ui";
import type { Entry } from "chrome-vault/src/vault";
import {
  shownWithin,
  textsShownWithin,
} from "chrome-vault/test/document-of-the-tests";
import type { ServerOfTheTests } from "chrome-vault/test/fake-server";
import type { MatchingDevice } from "chrome-vault/test/match-devices";
import { issuersOfTheTests } from "chrome-vault/test/recipes-of-the-tests";
import { timeOn } from "chrome-vault/test/uses-of-devices";

interface DeviceWithItsTime {
  device: MatchingDevice;
  fake: ServerOfTheTests;
}

export async function popupAt(now: Date, entries: Entry[]) {
  const popup = new UsesInThePopup({
    held: () => issuersOfTheTests,
    now: () => now,
  });
  await popup.take(entriesInUse(entries));
  return popup;
}

export const popupOf = async ({ device, fake }: DeviceWithItsTime) =>
  popupAt(timeOn(fake), await device.entries());

export const partsOfTheEditScreen = (popup: UsesInThePopup, entry: Entry) =>
  shownWithin(h("div", {}, popup.onTheEditScreenOf(entry)));

export const textsOfTheEditScreen = (popup: UsesInThePopup, entry: Entry) =>
  textsShownWithin(h("div", {}, popup.onTheEditScreenOf(entry)));

export const partsOfTheRecord = (popup: UsesInThePopup, of: Entry | null) =>
  shownWithin(h("div", {}, popup.onTheRecordOf(of)));

export const textsOfTheRecord = (popup: UsesInThePopup, of: Entry | null) =>
  textsShownWithin(h("div", {}, popup.onTheRecordOf(of)));
