import assert from "node:assert/strict";
import { setImmediate as nextTurn } from "node:timers/promises";

import { accountsWithSettings } from "chrome-vault/options/accounts-with-settings";
import { CardOfTheChangedSettings } from "chrome-vault/options/card-of-the-changed-settings";
import type { OpenVault } from "chrome-vault/src/connection";
import {
  companyNotKeptYet,
  keepTheCompanies,
} from "chrome-vault/src/kept-companies";
import { settingsOfTheKeysOn } from "chrome-vault/src/kept-settings-of-the-keys";
import {
  answerWithTheSettings,
  settingsFollowedFor,
} from "chrome-vault/src/settings-of-the-keys";
import { $ } from "chrome-vault/src/ui";
import {
  codeGivenOn,
  keyToKeep,
  listOfDevices,
} from "chrome-vault/test/account-pages";
import {
  buttonOf,
  controlsShownIn,
  openAPage,
  textsShownWithin,
} from "chrome-vault/test/document-of-the-tests";
import { settingsWith } from "chrome-vault/test/fake-settings-of-the-keys";
import type { SettingsToSet } from "chrome-vault/test/fake-settings-of-the-keys";
import { readOn } from "chrome-vault/test/followed-settings";
import { openDevice } from "chrome-vault/test/passkey-pages";
import type { DeviceWithPasskeys } from "chrome-vault/test/passkey-pages";

export const follow = "바뀐 설정 따르기";
export const theChangedSettingsAreFollowed = "이제 바뀐 설정을 따라요";
export const aMonthWaits = "보통 키: 8시간 → 30일";
export const ofThePerson = "내 개인 키";
export const company = "11111111-1111-4111-8111-111111111111";
export const nameOfTheCompany = "보기 회사";
export const thirtyDays = { usual: [30, "day"] } satisfies SettingsToSet;

export const holderOn = ({
  pages: { holder },
}: Pick<DeviceWithPasskeys, "pages">) => {
  assert.ok(holder.kind === "open");
  return holder;
};

export const holdTheCompany = (holder: OpenVault) =>
  keepTheCompanies(holder, { [company]: companyNotKeptYet(nameOfTheCompany) });

export const readFor = (
  holder: OpenVault,
  person: SettingsToSet,
  ofTheCompany: SettingsToSet = {},
) =>
  readOn(
    holder,
    answerWithTheSettings.parse({
      person: settingsWith(person),
      companies: [{ company, ...settingsWith(ofTheCompany) }],
    }),
  );

export const followedBy = async (
  holder: OpenVault,
  owner: string | null = null,
) => settingsFollowedFor(await settingsOfTheKeysOn(holder), owner);

const ownersOnTheCard = () => [
  ...document.querySelectorAll<HTMLElement>(".owner-of-the-settings"),
];

export function cardOn(device: DeviceWithPasskeys) {
  openAPage('<body><section id="card" hidden></section></body>');
  const presses = new Array<Promise<void>>();
  const saidAboveTheCards = new Array<string>();
  const card = new CardOfTheChangedSettings({
    ...device.openPage(),
    card: $("#card"),
    commands: device.pages.commands,
    accounts: accountsWithSettings,
    openingOfTheVault: () => device.openPage().isStillOpen,
    whileAsking: async (_, ask) => {
      const asked = ask();
      presses.push(asked);
      await asked;
    },
    sayAboveTheCards: (text) => saidAboveTheCards.push(text),
    focusWhatIsLeft: () => undefined,
  });
  const pressed = async (button: HTMLElement) => {
    button.click();
    await Promise.all(presses);
    await nextTurn();
  };
  return {
    saidAboveTheCards,
    draw: () => card.draw(),
    texts: () => textsShownWithin($("#card")),
    owners: () => ownersOnTheCard().map((owner) => textsShownWithin(owner)),
    names: () => controlsShownIn("#card").map(({ name }) => name),
    type(password: string) {
      const field = document.querySelector("input");
      assert.ok(field);
      field.value = password;
    },
    press: () => pressed(buttonOf(follow)),
    async pressFor(name: string) {
      const button = ownersOnTheCard()
        .find((owner) => textsShownWithin(owner)[0] === name)
        ?.querySelector("button");
      assert.ok(button, `the card shows no owner ${name}`);
      await pressed(button);
    },
  };
}

export async function connectedDevice() {
  const device = await openDevice();
  const { page, screen } = await codeGivenOn(device.pages);
  listOfDevices(await page.confirmKept(keyToKeep(screen), true));
  await holdTheCompany(holderOn(device));
  return device;
}
