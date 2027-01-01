import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

import type { Entry } from "chrome-vault/src/vault";
import { linesOf } from "chrome-vault/test/account-pages";
import type { AskingMac } from "chrome-vault/test/asking-mac";
import { sealedUnderTheQuestions } from "chrome-vault/test/asking-mac";
import { standingPermissionsOf } from "chrome-vault/test/fake-allowed-keys";
import type { OfferOfTheFake } from "chrome-vault/test/fake-offered-keys";
import { serverOfTheTests } from "chrome-vault/test/fake-server";
import { twoDevicesThatMatched } from "chrome-vault/test/match-devices";
import type { MatchingDevice } from "chrome-vault/test/match-devices";
import {
  isOfAChange,
  keyInTheCopyOf,
} from "chrome-vault/test/permissions-of-a-mac";
import { keyOf, macBeside } from "chrome-vault/test/popup-of-a-device";

const nameOfAnOffer = "pleand-vault/offered-key/v1";

export const lineOfTheOffers = "GET /api/offered-keys";

export const lineOfTheEndOfTheOffer = (id: string) =>
  `DELETE /api/offered-keys/${id}` as const;

export const offeredKey = {
  name: "first",
  environment: null,
  scheme: "bearer",
  url: "https://api.example.com/v1",
  username: null,
  password: "offered value",
};

export const placeOfAnOffer = (mac: AskingMac, id: string) => ({
  name: nameOfAnOffer,
  person: mac.person().id,
  askingDevice: mac.id,
  id,
});

export const sealedOfferBy = (
  { keyOfTheQuestions }: Pick<AskingMac, "keyOfTheQuestions">,
  { name, person, askingDevice, id }: ReturnType<typeof placeOfAnOffer>,
  plaintext: string,
) =>
  sealedUnderTheQuestions(
    keyOfTheQuestions,
    [name, person, askingDevice, id].join("\n"),
    plaintext,
  );

export function offeredAs(mac: AskingMac, plaintext: string) {
  const id = randomUUID();
  const offer = {
    id,
    askingDevice: mac.id,
    offeredAt: mac.now(),
    sealedKey: sealedOfferBy(mac, placeOfAnOffer(mac, id), plaintext),
  } satisfies OfferOfTheFake;
  mac.person().offers.push(offer);
  return offer;
}

export const offeredBy = (mac: AskingMac, given: object = {}) =>
  offeredAs(mac, JSON.stringify({ ...offeredKey, ...given }));

export async function macWithAnOffer(
  entries: Entry[] = [],
  given: object = {},
) {
  const fake = serverOfTheTests();
  const { one, two } = await twoDevicesThatMatched(fake, entries);
  const mac = await macBeside(one);
  return { fake, one, two, mac, offer: offeredBy(mac, given) };
}

export const heldAsOffered = (changed: Partial<Entry> = {}) =>
  ({
    ...keyOf(offeredKey.name, offeredKey.password),
    url: offeredKey.url,
    scheme: "bearer",
    ...changed,
  }) satisfies Entry;

export async function matchToTheEnd(
  ...devices: Pick<MatchingDevice, "match">[]
) {
  for (const device of [...devices, ...devices]) {
    let isToRunAgain = true;
    while (isToRunAgain) isToRunAgain = (await device.match()).again;
  }
}

const isAboutAnOffer = (line: string) =>
  line.includes("/api/offered-keys") || isOfAChange(line);

export const asksAboutTheOffers = async (device: MatchingDevice) =>
  linesOf(await device.asksIn(() => device.match())).filter(isAboutAnOffer);

export async function leavesTheOffer(device: MatchingDevice, name = "") {
  const before = device.file();
  assert.deepEqual(await asksAboutTheOffers(device), [lineOfTheOffers], name);
  assert.equal(device.file(), before, name);
}

export const permissionsOfTheMac = (mac: AskingMac) =>
  standingPermissionsOf(mac.person()).filter(
    ({ askingDevice }) => askingDevice === mac.id,
  );

export const valuesAllowedTo = (mac: AskingMac) =>
  permissionsOfTheMac(mac).map(
    (permission) => keyInTheCopyOf(mac, permission).password,
  );
