import assert from "node:assert/strict";
import { afterEach, before, test } from "node:test";

import {
  companyNotKeptYet,
  keepTheCompanies,
} from "chrome-vault/src/kept-companies";
import { generationOrNone } from "chrome-vault/src/kinds-of-numbers";
import { answerWithTheSettings } from "chrome-vault/src/settings-of-the-keys";
import { nameOfTheSettingsOfTheKeysOf } from "chrome-vault/src/store";
import {
  settingsWith,
  typesOfTheStart,
} from "chrome-vault/test/fake-settings-of-the-keys";
import { confirmedOn, readOn } from "chrome-vault/test/followed-settings";
import { keyOf } from "chrome-vault/test/popup-of-a-device";
import {
  choicesOf,
  connectThePopup,
  holderOfThePopup,
  lockThePopup,
  openTheEditScreenOf,
  openThePopupWith,
  pick,
  popupOfTheTests,
  press,
  requestsOfThePopup,
  standOf,
  tellOfAChangedItem,
  untilItHolds,
} from "chrome-vault/test/whole-popup";

const asAnImportantType = "종류대로 (중요한 키)";
const asAUsualType = "종류대로 (보통 키)";
const theConfirmation = "쓸 때 확인";
const thePlace = "보관할 곳";
const company = "11111111-1111-4111-8111-111111111111";
const nameOfTheCompany = "보기 회사";
const theStart = settingsWith();
const usageFeesInThePlaceOf = (type: string) =>
  settingsWith({
    importantTypes: [
      ...typesOfTheStart.filter((each) => each !== type),
      "usage-fees",
    ],
  });

async function followOnThePopup(person: object, ofTheCompany: object) {
  const holder = holderOfThePopup();
  await readOn(
    holder,
    answerWithTheSettings.parse({
      person,
      companies: [{ company, ...ofTheCompany }],
    }),
  );
  await confirmedOn(holder);
  await confirmedOn(holder, company);
}

const firstChoice = () => choicesOf(theConfirmation)[0];

before(async () => {
  await connectThePopup();
  await keepTheCompanies(holderOfThePopup(), {
    [company]: {
      ...companyNotKeptYet(nameOfTheCompany),
      keys: { "1": "key of the first generation" },
      newestGeneration: generationOrNone.of(1),
    },
  });
});

afterEach(lockThePopup);

test("the first choice follows the settings of the owner of the key, without a request", async () => {
  await followOnThePopup(usageFeesInThePlaceOf("service-management"), theStart);
  const keys = [undefined, company].flatMap((owner) =>
    ["usage-fees", "service-management"].map((type) =>
      keyOf(`${type} of ${owner}`, "value", {
        type,
        ...(owner !== undefined && { company: owner }),
      }),
    ),
  );
  await openThePopupWith(keys);
  const asked = requestsOfThePopup();

  const first = keys.map((key) => {
    openTheEditScreenOf(key);
    return firstChoice();
  });

  assert.deepEqual(first, [
    asAnImportantType,
    asAUsualType,
    asAUsualType,
    asAnImportantType,
  ]);
  assert.equal(requestsOfThePopup(), asked);
});

test("the first choice follows each pick of a place at once, and the list stays at the choice at which it stood", async () => {
  await followOnThePopup(theStart, usageFeesInThePlaceOf("customer-data"));
  const key = keyOf("meter", "value of meter", {
    environment: "production",
    type: "usage-fees",
    confirmation: "usual",
  });
  await openThePopupWith([key]);
  openTheEditScreenOf(key);
  const first = [firstChoice()];

  for (const place of [nameOfTheCompany, "개인"]) {
    pick(thePlace, place);
    first.push(firstChoice());
    assert.equal(standOf(theConfirmation), "보통 키");
  }

  assert.deepEqual(first, [asAUsualType, asAnImportantType, asAUsualType]);
});

test("the first choice of an open screen follows settings that the device comes to follow", async () => {
  await followOnThePopup(theStart, theStart);
  const key = keyOf("meter", "value of meter", { type: "usage-fees" });
  await openThePopupWith([key]);
  openTheEditScreenOf(key);
  assert.equal(firstChoice(), asAUsualType);

  await followOnThePopup(usageFeesInThePlaceOf("customer-data"), theStart);
  tellOfAChangedItem(nameOfTheSettingsOfTheKeysOf(holderOfThePopup().vault));

  await untilItHolds(
    asAnImportantType,
    () => firstChoice() === asAnImportantType,
  );
});

test("`바뀐 설정 보기` opens the options page at its card in a new tab and closes the popup", async () => {
  popupOfTheTests.aSettingWaits = true;
  await openThePopupWith([]);
  const place = document.querySelector<HTMLElement>("#changed-settings");
  await untilItHolds("the sentence", () => place?.hidden === false);

  press("바뀐 설정 보기");

  assert.deepEqual(popupOfTheTests.tabsOpened, [
    "chrome-extension://an-extension/options/options.html#key-settings",
  ]);
  assert.equal(popupOfTheTests.isClosed, true);
});
