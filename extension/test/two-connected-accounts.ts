import assert from "node:assert/strict";
import { mock } from "node:test";

import { CardsOfTheApprovals } from "chrome-vault/popup/approvals";
import type { AccountWithApprovals } from "chrome-vault/popup/cards-of-an-account";
import { drawTheChangedSettings } from "chrome-vault/popup/changed-settings";
import { approvalsReachedBy } from "chrome-vault/src/messages-of-the-approvals";
import { questionOfThePage } from "chrome-vault/src/question";
import type { Entry } from "chrome-vault/src/vault";
import type { AskingMac } from "chrome-vault/test/asking-mac";
import {
  MATCH_ALARM,
  answerToThePopup,
  computer,
  device,
  fake,
  further,
  linesAfter,
  network,
  openTheVault,
  ring,
  serverAtThisTime,
  tell,
} from "chrome-vault/test/background-of-a-device";
import { nameOfTheConnectionByNode } from "chrome-vault/test/connections-of-an-earlier-version";
import { textsShownWithin } from "chrome-vault/test/document-of-the-tests";
import type { ApprovalOfTheFake } from "chrome-vault/test/fake-approvals";
import type { ServerOfTheTests } from "chrome-vault/test/fake-server";
import { typesOfTheStart } from "chrome-vault/test/fake-settings-of-the-keys";
import type { SettingsToSet } from "chrome-vault/test/fake-settings-of-the-keys";
import {
  onItsWay,
  passAt,
  settled,
} from "chrome-vault/test/messages-on-their-way";
import {
  keyOf,
  macBeside,
  openThePageOfThePopupWith,
} from "chrome-vault/test/popup-of-a-device";
import { cardsShownIn } from "chrome-vault/test/shown-cards";
import {
  FurtherAccountOfADevice,
  addressAtHome,
  takeAnyAddressOn,
} from "chrome-vault/test/two-accounts";
import { seconds } from "code-checks/values/time";
import type { Seconds } from "code-checks/values/time";

export const nameOfOne = "작업실 맥";
export const nameOfOther = "집 맥";
export const valueAtWork = "value at work";
export const valueAtHome = "value at home";

export const serverAtHome = takeAnyAddressOn(
  serverAtThisTime({ address: "https://vault.home.example" }),
);
network.servers.push(serverAtHome);

export const home = new FurtherAccountOfADevice(device, further, {
  fake: serverAtHome,
  address: addressAtHome,
});
await home.hold([]);
await home.connect();

export const one = await macBeside(device, nameOfOne);
export const other = await macBeside(home, nameOfOther);

const itemsKept = structuredClone([...device.pages.storage.data]);
const servers = [fake, serverAtHome];

export const linesAfterAnUnlock = () => linesAfter(openTheVault);

export const linesAfterALock = () =>
  linesAfter(() => {
    device.session.data.delete("dek");
    tell({ dek: {} }, "session")();
  });

export async function bothHold(atWork: Entry[], atHome: Entry[]) {
  await device.hold(atWork);
  await home.hold(atHome);
}

const settingsOfTheStart = {
  usual: [8, "hour"],
  important: [15, "minute"],
  importantTypes: typesOfTheStart,
} satisfies SettingsToSet;

export async function startAgain() {
  mock.timers.reset();
  network.servers.splice(0, network.servers.length, ...servers);
  network.held.clear();
  computer.mac = null;
  await linesAfterALock();
  device.pages.storage.data.clear();
  for (const [name, item] of structuredClone(itemsKept))
    device.pages.storage.data.set(name, item);
  for (const mac of [one, other]) {
    const person = mac.person();
    person.approvals.length = 0;
    for (const each of [...person.devices, ...person.askingDevices])
      each.endedAt = null;
    mac.personSets(settingsOfTheStart);
  }
  for (const { id } of further.vaults())
    if (id !== home.id) further.takeAway(id);
  await bothHold([keyOf("first", valueAtWork)], [keyOf("first", valueAtHome)]);
  await linesAfterAnUnlock();
}

type ConnectedAccount = Pick<FurtherAccountOfADevice, "holder" | "pages">;

export function endOnTheServer({ pages }: Pick<ConnectedAccount, "pages">) {
  for (const each of pages.fake.personOf(pages.address).devices)
    each.endedAt ??= one.now();
}

export async function endAndLearnOfIt(account: ConnectedAccount) {
  endOnTheServer(account);
  await linesAfter(ring(MATCH_ALARM));
  const connection = nameOfTheConnectionByNode(account.holder());
  await linesAfter(tell({ [connection]: { newValue: {} } }, "local"));
}

export function holdTheAnswersOf(server: ServerOfTheTests) {
  const releases = new Array<() => void>();
  network.held.set(
    server,
    new Promise<undefined>((resolve) => {
      releases.push(() => resolve(undefined));
    }),
  );
  return async () => {
    network.held.delete(server);
    for (const release of releases) release();
    await settled();
  };
}

export function answeredElsewhere(approval: ApprovalOfTheFake) {
  approval.state = "refused";
}

export const valuesGivenTo = (mac: AskingMac, approval: ApprovalOfTheFake) =>
  mac.keysGivenTo(approval).map((key) => key["password"]);

export const pass = (length: Seconds) => passAt(servers, length);

const accountInThePopup = (named: AccountWithApprovals["further"]) =>
  ({
    background: approvalsReachedBy(
      (message) =>
        onItsWay(async () =>
          structuredClone(await answerToThePopup(structuredClone(message))),
        ),
      named?.vault ?? null,
    ),
    further: named,
  }) satisfies AccountWithApprovals;

class PopupOfTwoAccounts {
  private readonly place: HTMLElement;
  private readonly placeOfTheChangedSettings: HTMLElement;

  constructor({ place, placeOfTheChangedSettings }: PlacesOfThePopup) {
    this.place = place;
    this.placeOfTheChangedSettings = placeOfTheChangedSettings;
  }

  cards() {
    return cardsShownIn(this.place);
  }

  macs() {
    return this.cards().map((card) =>
      [nameOfOne, nameOfOther].find((name) =>
        card.texts().some((text) => text.includes(name)),
      ),
    );
  }

  cardOf(name: string) {
    const card = this.cards().find((each) =>
      each.texts().some((text) => text.includes(name)),
    );
    assert.ok(card, `the popup shows no card of ${name}`);
    return card;
  }

  texts() {
    return textsShownWithin(this.place);
  }

  textsOfTheChangedSettings() {
    return textsShownWithin(this.placeOfTheChangedSettings);
  }
}

type PlacesOfThePopup = ReturnType<typeof openThePageOfThePopupWith>;

export async function openThePopup(accounts = [home]) {
  const places = openThePageOfThePopupWith(fake);
  drawTheChangedSettings(places.placeOfTheChangedSettings, () => undefined);
  const named = accounts.map(({ id, pages }) => ({
    vault: id,
    name: pages.address,
  }));
  new CardsOfTheApprovals({
    ...places,
    accounts: () => [null, ...named].map(accountInThePopup),
    question: questionOfThePage(),
    use: () => undefined,
  }).open();
  await settled();
  return new PopupOfTwoAccounts(places);
}

export async function openThePopupForAPress(accounts = [home]) {
  const popup = await openThePopup(accounts);
  await pass(seconds.of(1));
  return popup;
}
