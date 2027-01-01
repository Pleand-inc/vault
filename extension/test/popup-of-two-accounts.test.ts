import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import {
  anAccountDoesNotOpen,
  theMovedEntryIsLeft,
} from "chrome-vault/src/account-words";
import type { OpenVault } from "chrome-vault/src/connection";
import {
  newFurtherVault,
  newKeyOfAVault,
} from "chrome-vault/src/further-vault";
import {
  companyNotKeptYet,
  keepTheCompanies,
} from "chrome-vault/src/kept-companies";
import { generationOrNone } from "chrome-vault/src/kinds-of-numbers";
import { matchOnThisDevice } from "chrome-vault/src/matches";
import { answerWithTheSettings } from "chrome-vault/src/settings-of-the-keys";
import { nameOfTheSettingsOfTheKeysOf } from "chrome-vault/src/store";
import type { Entry } from "chrome-vault/src/vault";
import { addressOfTheTests } from "chrome-vault/test/account-pages";
import { textsShownWithin } from "chrome-vault/test/document-of-the-tests";
import { settingsWith } from "chrome-vault/test/fake-settings-of-the-keys";
import type { typesOfTheStart } from "chrome-vault/test/fake-settings-of-the-keys";
import { confirmedOn, readOn } from "chrome-vault/test/followed-settings";
import { accountOf, entryOf } from "chrome-vault/test/match-devices";
import { keyOf } from "chrome-vault/test/popup-of-a-device";
import { addressAtHome } from "chrome-vault/test/two-accounts";
import type { FurtherAccountOfADevice } from "chrome-vault/test/two-accounts";
import {
  changeTheFileOutsideThePopup,
  choicesOf,
  connectThePopup,
  deleteTheOpenEntry,
  entriesOfTheFile,
  furtherAccountOfThePopup,
  holderOfThePopup,
  hostOfThePopup,
  lockThePopup,
  namesOfTheControls,
  openThePopupWith,
  openTheEditScreenOf,
  pick,
  popupOfTheTests,
  press,
  save,
  standOf,
  tellOfAChangedItem,
  type,
  untilItHolds,
} from "chrome-vault/test/whole-popup";

const { fake, further } = hostOfThePopup;
const placeAtWork = `개인 (${addressOfTheTests})` as const;
const placeAtHome = `개인 (${addressAtHome})` as const;
const companyAtWork = "보기 회사";
const companyAtHome = `${companyAtWork} (${addressAtHome})` as const;
const placeOfTheEntry = "보관할 곳";
const lineUnderATitle = "name · example.com";
const company = "11111111-1111-4111-8111-111111111111";

await connectThePopup();

afterEach(async () => {
  further.refusesWrites = false;
  hostOfThePopup.refusesWrites = false;
  further.unread.length = 0;
  await lockThePopup();
  for (const { id } of further.vaults()) further.takeAway(id);
  fake.people.delete(addressAtHome);
  await keepTheCompanies(holderOfThePopup(), {});
});

async function openWith(atWork: Entry[], atHome: Entry[]) {
  const account = await furtherAccountOfThePopup(atHome);
  await openThePopupWith(atWork);
  return account;
}

async function reopen() {
  await lockThePopup();
  await openThePopupWith(await entriesOfTheFile());
}

async function shareTheCompanyWithBoth(account: FurtherAccountOfADevice) {
  for (const holder of [holderOfThePopup(), account.holder()])
    await keepTheCompanies(holder, {
      [company]: {
        ...companyNotKeptYet(companyAtWork),
        keys: { "1": "key of the first generation" },
        newestGeneration: generationOrNone.of(1),
      },
    });
  await reopen();
}

const inTheCompany = (title: string) =>
  ({ ...entryOf(title, "c"), company }) satisfies Entry;

async function followOn(
  holder: OpenVault,
  importantTypes: (typeof typesOfTheStart)[number][],
) {
  await readOn(
    holder,
    answerWithTheSettings.parse({
      person: settingsWith({ importantTypes }),
      companies: [],
    }),
  );
  await confirmedOn(holder);
}

const rowOf = (title: string) =>
  [...document.querySelectorAll(".entry-main")]
    .map((row) => textsShownWithin(row))
    .find(([first]) => first === title);

const firstChoice = () => choicesOf("쓸 때 확인")[0];

const titlesOf = (entries: Entry[]) => entries.map(({ title }) => title);

const entriesNamed = (title: string, entries: Entry[]) =>
  entries.filter((entry) => entry.title === title);

function only<Kept>(kept: Kept[]) {
  const [one, ...others] = kept;
  assert.ok(one);
  assert.equal(others.length, 0);
  return one;
}

const messageIn = (place: string) =>
  document.querySelector(place)?.textContent ?? "";

const sentencesAboveTheList = () =>
  ["#account-that-does-not-open", "#moved-entry-that-is-left"]
    .map(messageIn)
    .filter((sentence) => sentence !== "");

const untilAReasonIsShown = () =>
  untilItHolds("a reason", () => messageIn("#edit-msg") !== "");

async function saveWithoutLeavingTheScreen() {
  press("저장");
  await untilAReasonIsShown();
}

async function deleteWithoutLeavingTheScreen() {
  press("삭제");
  press("한 번 더 누르면 삭제");
  await untilAReasonIsShown();
}

test("the list holds the entries of both files, and only the row of the further account shows a name, also after that account ended", async () => {
  const account = await openWith(
    [entryOf("Work", "a")],
    [entryOf("Home", "b")],
  );
  const shown = [rowOf("Work"), rowOf("Home")];

  await account.end();
  await reopen();

  assert.deepEqual(shown, [
    ["Work", lineUnderATitle],
    ["Home", lineUnderATitle, addressAtHome],
  ]);
  assert.deepEqual([rowOf("Work"), rowOf("Home")], shown);
  assert.deepEqual(sentencesAboveTheList(), []);
});

test("an edit of an entry of the further account changes its file alone, also where the first file holds an entry with the same identifier", async () => {
  const work = entryOf("Work", "a");
  const home = { ...entryOf("Home", "b"), id: work.id };
  const account = await openWith([work], [home]);
  const file = structuredClone(hostOfThePopup.file);

  openTheEditScreenOf(home);
  type("새 비밀번호", "changed");
  await save();

  assert.equal(only(await account.entries()).password, "changed");
  assert.deepEqual(hostOfThePopup.file, file);
});

test("a deletion of an entry of the further account leaves the first file as it was", async () => {
  const home = entryOf("Home", "b");
  const account = await openWith([entryOf("Work", "a")], [home]);
  const file = structuredClone(hostOfThePopup.file);

  openTheEditScreenOf(home);
  await deleteTheOpenEntry();

  assert.deepEqual(await account.entries(), []);
  assert.deepEqual(hostOfThePopup.file, file);
  assert.equal(rowOf("Home"), undefined);
});

test("a new entry that is saved at the further account goes into its file, and the first file keeps its bytes", async () => {
  const account = await openWith([], []);
  const file = structuredClone(hostOfThePopup.file);

  press("+ 추가");
  pick(placeOfTheEntry, placeAtHome);
  type("이름", "New at home");
  type("비밀번호", "c");
  await save();

  const saved = only(await account.entries());
  assert.equal(saved.title, "New at home");
  assert.equal("company" in saved, false);
  assert.deepEqual(hostOfThePopup.file, file);
});

test("the places name each account, a new entry starts at the first person, and an entry at the place that it has", async () => {
  const home = entryOf("Home", "b");
  const account = await openWith([], [home]);
  const shared = inTheCompany("Shared at home");
  await account.hold([home, shared]);
  await shareTheCompanyWithBoth(account);
  const places = [placeAtWork, companyAtWork, placeAtHome, companyAtHome];

  press("+ 추가");
  assert.deepEqual(choicesOf(placeOfTheEntry), places);
  assert.equal(standOf(placeOfTheEntry), placeAtWork);
  openTheEditScreenOf(home);
  assert.deepEqual(choicesOf(placeOfTheEntry), places);
  assert.equal(standOf(placeOfTheEntry), placeAtHome);
  openTheEditScreenOf(shared);
  assert.equal(standOf(placeOfTheEntry), companyAtHome);
  press("취소");
  assert.deepEqual(rowOf("Shared at home"), [
    "Shared at home",
    lineUnderATitle,
    companyAtWork,
  ]);
});

test("an entry of an account that ended stands at its person, beside the first person alone, and no hint tells of a company", async () => {
  const home = entryOf("Home", "b");
  const account = await openWith([], [home]);
  await account.end();
  await reopen();

  openTheEditScreenOf(home);

  assert.deepEqual(choicesOf(placeOfTheEntry), [placeAtWork, placeAtHome]);
  assert.equal(standOf(placeOfTheEntry), placeAtHome);
  assert.equal(
    document.querySelector<HTMLElement>("#edit-place-hint")?.hidden,
    true,
  );
});

test("a device without a further file shows no place while no company shares its entries", async () => {
  await openThePopupWith([]);
  press("+ 추가");
  assert.equal(namesOfTheControls().includes(placeOfTheEntry), false);
});

test("a personal entry that moves to the further account is deleted at the first account and held at the other one under a new identifier with each other field", async () => {
  const moving = {
    ...entryOf("Home", "b"),
    notes: "a note",
    fieldOfALaterVersion: "kept",
  };
  const account = await openWith([moving], []);
  await matchOnThisDevice();
  await reopen();

  openTheEditScreenOf(moving);
  type("이름", "Home, renamed");
  pick(placeOfTheEntry, placeAtHome);
  const left = await save();
  await matchOnThisDevice();

  assert.deepEqual(left, []);
  const { id, updatedAt, ...held } = only(await account.entries());
  const { id: idBefore, updatedAt: _, ...before } = moving;
  assert.notEqual(id, idBefore);
  assert.ok(updatedAt);
  assert.deepEqual(held, { ...before, title: "Home, renamed" });
  assert.equal(account.onTheServer().get(id)?.deleted, false);
  assert.equal(accountOf(fake).get(idBefore)?.deleted, true);
  assert.equal(account.onTheServer().has(idBefore), false);
});

test("an entry of the company that moved to its person and on to the further account before a match stands in no form in the first file", async () => {
  const shared = inTheCompany("Shared");
  const account = await openWith([shared], []);
  await shareTheCompanyWithBoth(account);

  openTheEditScreenOf(shared);
  pick(placeOfTheEntry, placeAtWork);
  const between = await save();
  const own = between.find((entry) => entry.company === undefined);
  assert.ok(own);
  assert.equal(between.length, 2);
  openTheEditScreenOf(own);
  pick(placeOfTheEntry, placeAtHome);
  const left = await save();

  assert.deepEqual(left, []);
  assert.equal("company" in only(await account.entries()), false);
});

test("an entry that moves to the company of the further account names that company", async () => {
  const moving = entryOf("Work", "a");
  const account = await openWith([moving], []);
  await shareTheCompanyWithBoth(account);

  openTheEditScreenOf(moving);
  pick(placeOfTheEntry, companyAtHome);
  const left = await save();

  assert.deepEqual(left, []);
  assert.equal(only(await account.entries()).company, company);
});

test("an entry whose move the further file refuses stays in the first file alone, and the screen tells why and not that it was saved", async () => {
  const moving = entryOf("Work", "a");
  const account = await openWith([moving], []);
  further.refusesWrites = true;

  openTheEditScreenOf(moving);
  pick(placeOfTheEntry, placeAtHome);
  document.querySelector(".toast")?.remove();
  await saveWithoutLeavingTheScreen();

  assert.deepEqual(titlesOf(await entriesOfTheFile()), ["Work"]);
  assert.deepEqual(await account.entries(), []);
  assert.equal(messageIn(".toast"), "");
});

test("an entry that the first file does not let go stands in both, and the list says so until it is deleted", async () => {
  const moving = entryOf("Work", "a");
  const account = await openWith([moving], []);
  hostOfThePopup.refusesWrites = true;

  openTheEditScreenOf(moving);
  pick(placeOfTheEntry, placeAtHome);
  const left = await save();

  assert.deepEqual(titlesOf(left), ["Work"]);
  assert.deepEqual(titlesOf(await account.entries()), ["Work"]);
  assert.deepEqual(sentencesAboveTheList(), [theMovedEntryIsLeft]);
  hostOfThePopup.refusesWrites = false;
  openTheEditScreenOf(moving);
  await deleteTheOpenEntry();
  assert.deepEqual(sentencesAboveTheList(), []);
  assert.equal(entriesNamed("Work", await account.entries()).length, 1);
});

test("the popup asks once for the approvals of each account, and a card of the further one carries its name", async () => {
  const { id } = await furtherAccountOfThePopup([]);
  popupOfTheTests.furtherVaultsWithACard.add(id);
  popupOfTheTests.looks.length = 0;

  await openThePopupWith([]);
  await untilItHolds(
    "the card",
    () => document.querySelector(".approval") !== null,
  );

  assert.deepEqual(
    popupOfTheTests.looks.map(({ furtherVault }) => furtherVault),
    [null, id],
  );
  const cards = [...document.querySelectorAll(".approval")];
  assert.deepEqual(
    cards.map((card) => textsShownWithin(card)[0]),
    [addressAtHome],
  );
});

test("an entry that another program deleted before its move is added nowhere", async () => {
  const moving = entryOf("Work", "a");
  const account = await openWith([moving], []);
  openTheEditScreenOf(moving);
  pick(placeOfTheEntry, placeAtHome);
  await changeTheFileOutsideThePopup([entryOf("Another", "z")]);

  await saveWithoutLeavingTheScreen();

  assert.deepEqual(await account.entries(), []);
  assert.deepEqual(titlesOf(await entriesOfTheFile()), ["Another"]);
});

for (const [act, chosen, doIt] of [
  ["a save at a company", companyAtWork, saveWithoutLeavingTheScreen],
  ["a save at another account", placeAtHome, saveWithoutLeavingTheScreen],
  ["a deletion", placeAtHome, deleteWithoutLeavingTheScreen],
] as const)
  test(`${act} that is not written because its entry left the file leaves the chosen place on the screen`, async () => {
    const leaving = entryOf("Work", "a");
    const account = await openWith([leaving], []);
    await shareTheCompanyWithBoth(account);
    openTheEditScreenOf(leaving);
    pick(placeOfTheEntry, chosen);
    await changeTheFileOutsideThePopup([entryOf("Another", "z")]);

    await doIt();

    assert.equal(standOf(placeOfTheEntry), chosen);
  });

test("a further file that does not open, and one that is not read, are told above the entries of the others", async () => {
  await openWith([entryOf("Work", "a")], [entryOf("Home", "b")]);
  further.unread.push("/vault.json.further/00.json");
  await reopen();
  const withOneUnread = sentencesAboveTheList();
  further.unread.length = 0;
  further.put(
    await newFurtherVault(newKeyOfAVault(), newKeyOfAVault(), {
      server: fake.settings.address,
      address: "another@home.example",
    }),
  );
  await reopen();

  assert.deepEqual(withOneUnread, [anAccountDoesNotOpen]);
  assert.deepEqual(sentencesAboveTheList(), [anAccountDoesNotOpen]);
  assert.ok(rowOf("Work"));
  assert.ok(rowOf("Home"));
});

test("the first choice of a key of the further account follows the settings of that account, those of the first one once its place is chosen, and those that change while the screen is open", async () => {
  const key = keyOf("Key at home", "d", { type: "usage-fees" });
  const account = await openWith([], [key]);
  await followOn(account.holder(), ["usage-fees"]);
  await followOn(holderOfThePopup(), []);
  await reopen();

  openTheEditScreenOf(key);
  const shown = [firstChoice()];
  pick(placeOfTheEntry, placeAtWork);
  shown.push(firstChoice());
  pick(placeOfTheEntry, placeAtHome);
  shown.push(firstChoice());

  assert.deepEqual(shown, [
    "종류대로 (중요한 키)",
    "종류대로 (보통 키)",
    "종류대로 (중요한 키)",
  ]);
  await followOn(account.holder(), []);
  tellOfAChangedItem(nameOfTheSettingsOfTheKeysOf(account.id));
  await untilItHolds(
    "the changed settings",
    () => firstChoice() === "종류대로 (보통 키)",
  );
});
