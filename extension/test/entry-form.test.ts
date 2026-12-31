import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import { newPasswordFor } from "chrome-vault/src/new-password";
import { rulesOfAMadePassword } from "chrome-vault/src/rules-of-a-made-password";
import type { Entry } from "chrome-vault/src/vault";
import { entryOf } from "chrome-vault/test/match-devices";
import { keyOf } from "chrome-vault/test/popup-of-a-device";
import {
  controlsOfTheEditScreen,
  entriesOfTheFile,
  lockThePopup,
  namesOfTheControls,
  openThePopupWith,
  openThePopupWithoutAHost,
  openTheEditScreenOf,
  popupOfTheTests,
  press,
  save,
  type,
  untilItHolds,
} from "chrome-vault/test/whole-popup";

const typed = "typed by hand 1!";
const ofAnEntryThatIsThere = "새 비밀번호";
const ofANewEntry = "비밀번호";
const kindsOfCharacters = [/[a-z]/u, /[A-Z]/u, /\d/u, /[!@#$]/u];
const lengthOfAMadePassword = 15;
const aThousand = 1000;

const login = {
  ...entryOf("shop", "password of the shop"),
  url: "https://shop.example",
  username: "minji",
} satisfies Entry;
const key = keyOf("deploy", "value of the key");

afterEach(async () => {
  popupOfTheTests.addressesOfTheTab.length = 0;
  popupOfTheTests.copied.length = 0;
  await lockThePopup();
});

async function openANewEntryAt(address: string | null = null) {
  if (address !== null) popupOfTheTests.addressesOfTheTab.push(address);
  await openThePopupWith([login, key]);
  press("+ 추가");
}

function controlOf(name: string) {
  const found = controlsOfTheEditScreen().find((each) => each.name === name);
  assert.ok(found, `the edit screen shows no ${name}`);
  return found.control;
}

const standOf = (name: string) => {
  const field = controlOf(name);
  return {
    value: field.value,
    isConcealed: field.getAttribute("type") === "password",
  };
};

const whatTheBrowserIsAskedFor = (name: string) =>
  ["spellcheck", "autocomplete"].map((attribute) =>
    controlOf(name).getAttribute(attribute),
  );

const messageOfTheForm = () =>
  document.querySelector("#edit-msg")?.textContent ?? "";

const passwordOf = (title: string, entries: Entry[]) =>
  entries.find((entry) => entry.title === title)?.password;

const lookAtTheTypedPassword = () =>
  document
    .querySelector<HTMLElement>("#btn-look-at-the-typed-password")
    ?.click();

test("a new entry on a site starts at the user name, and one on a page without a site at the name", async () => {
  await openANewEntryAt("https://shop.example/join");
  const onASite = [
    controlOf("이름").value,
    controlOf("사이트 주소").value,
    document.activeElement?.id,
  ];
  await lockThePopup();
  popupOfTheTests.addressesOfTheTab.length = 0;

  await openANewEntryAt("chrome://settings/");

  assert.deepEqual(onASite, ["shop.example", "shop.example", "edit-username"]);
  assert.equal(controlOf("이름").value, "");
  assert.equal(document.activeElement?.id, "edit-name");
});

test("a new login is saved with a user name and a password that were typed once each", async () => {
  await openANewEntryAt("https://shop.example/join");
  type("아이디", "sora");
  type(ofANewEntry, typed);

  const entries = await save();

  assert.deepEqual(
    entries
      .filter(({ username }) => username === "sora")
      .map(({ password }) => password),
    [typed],
  );
});

for (const [what, entry] of Object.entries({ login, key }))
  test(`a ${what} that is there keeps its password while the field is empty, and takes one that was typed once`, async () => {
    await openThePopupWith([entry]);
    openTheEditScreenOf(entry);
    type("이름", "renamed");
    const renamed = await save();
    openTheEditScreenOf(entry);
    type(ofAnEntryThatIsThere, typed);

    const changed = await save();

    assert.equal(passwordOf("renamed", renamed), entry.password);
    assert.equal(passwordOf("renamed", changed), typed);
  });

const loginsWithAField = {
  "a new login": {
    field: ofANewEntry,
    open: () => press("+ 추가"),
  },
  "a login that is there": {
    field: ofAnEntryThatIsThere,
    open: () => openTheEditScreenOf(login),
  },
};

for (const [what, { field, open }] of Object.entries(loginsWithAField)) {
  test(`the typed password of ${what} is shown at a press, concealed at the next, and the same throughout`, async () => {
    await openThePopupWith([login]);
    open();
    type(field, typed);
    const stands = [standOf(field)];
    lookAtTheTypedPassword();
    stands.push(standOf(field));

    lookAtTheTypedPassword();

    stands.push(standOf(field));
    assert.deepEqual(stands, [
      { value: typed, isConcealed: true },
      { value: typed, isConcealed: false },
      { value: typed, isConcealed: true },
    ]);
  });

  test(`a password that was typed for a new login and shown is gone and the field conceals again when the edit screen opens for ${what}`, async () => {
    await openThePopupWith([login]);
    press("+ 추가");
    type(ofANewEntry, typed);
    lookAtTheTypedPassword();
    const whileShown = namesOfTheControls();
    press("취소");

    open();

    assert.ok(whileShown.includes("숨기기"));
    assert.deepEqual(standOf(field), { value: "", isConcealed: true });
    assert.equal(namesOfTheControls().includes("숨기기"), false);
  });
}

test("a press on the button beside the empty field of a login that is there does not bring the saved password into it", async () => {
  await openThePopupWith([login]);
  openTheEditScreenOf(login);

  lookAtTheTypedPassword();

  assert.equal(standOf(ofAnEntryThatIsThere).value, "");
});

for (const [what, show] of Object.entries({
  typed: () => {
    type(ofANewEntry, typed);
    lookAtTheTypedPassword();
  },
  made: () => press("만들기"),
}))
  test(`the browser is asked to check no spelling in a ${what} password that is shown and to keep nothing of it`, async () => {
    await openANewEntryAt();

    show();

    assert.deepEqual(whatTheBrowserIsAskedFor(ofANewEntry), ["false", "off"]);
  });

test("a press on `저장` conceals the shown password, also when nothing can be saved", async () => {
  await openANewEntryAt();
  type("사이트 주소", "no address");
  type(ofANewEntry, typed);
  lookAtTheTypedPassword();

  press("저장");

  assert.match(messageOfTheForm(), /사이트 주소를 읽을 수 없어요/u);
  assert.deepEqual(standOf(ofANewEntry), { value: typed, isConcealed: true });
  assert.equal(namesOfTheControls().includes("숨기기"), false);
});

test("the value of a key can be typed and not shown", async () => {
  await openThePopupWith([key]);
  openTheEditScreenOf(key);
  type(ofAnEntryThatIsThere, typed);

  assert.equal(standOf(ofAnEntryThatIsThere).isConcealed, true);
  assert.equal(namesOfTheControls().includes("보기"), false);
});

for (const wayOut of ["copy", "cut", "dragstart"])
  test(`a made password does not leave the form by ${wayOut}, and the form says how it gets to a site`, async () => {
    await openANewEntryAt();
    press("만들기");
    const made = standOf(ofANewEntry);

    const goesOn = controlOf(ofANewEntry).dispatchEvent(
      new Event(wayOut, { cancelable: true }),
    );

    assert.equal(goesOn, false);
    assert.deepEqual(standOf(ofANewEntry), made);
    assert.equal(
      messageOfTheForm(),
      "비밀번호는 복사할 수 없어요. 저장한 뒤 사이트에서 채우기를 눌러 주세요",
    );
  });

test("a press on `만들기` gives the password of the rules that a site gets one by, for the same random bytes", async (t) => {
  await openANewEntryAt();
  t.mock.method(crypto, "getRandomValues", (bytes: Uint8Array) =>
    bytes.fill(7),
  );

  press("만들기");

  assert.equal(
    standOf(ofANewEntry).value,
    newPasswordFor(rulesOfAMadePassword),
  );
});

const timesOf = (character: string, text: string) =>
  text.split(character).length - 1;

test("a thousand made passwords have 15 characters of the four kinds, each of the 66 characters occurs a hundred times or more, and each kind stands at each place", async () => {
  await openANewEntryAt();
  const before = await entriesOfTheFile();

  const passwords = Array.from({ length: aThousand }, () => {
    press("만들기");
    assert.equal(standOf(ofANewEntry).isConcealed, false);
    return standOf(ofANewEntry).value;
  });

  for (const password of passwords) {
    assert.equal(password.length, lengthOfAMadePassword);
    assert.match(password, /^[a-zA-Z0-9!@#$]+$/u);
    for (const kind of kindsOfCharacters) assert.match(password, kind);
  }
  assert.equal(new Set(passwords).size, aThousand);
  const all = passwords.join("");
  const characters = [...new Set(all)];
  assert.equal(characters.length, 26 + 26 + 10 + 4);
  for (const character of characters)
    assert.ok(timesOf(character, all) >= 100, character);
  for (let place = 0; place < lengthOfAMadePassword; place += 1)
    for (const kind of kindsOfCharacters)
      assert.ok(passwords.some((password) => kind.test(password[place] ?? "")));
  assert.deepEqual(await entriesOfTheFile(), before);
});

test("the field for the password of a new login is followed by the button that shows it and by the one that makes one", async () => {
  await openANewEntryAt();

  const names = namesOfTheControls();
  const placeOfTheField = names.indexOf(ofANewEntry);
  assert.deepEqual(names.slice(placeOfTheField, placeOfTheField + 3), [
    ofANewEntry,
    "보기",
    "만들기",
  ]);
});

test("a made password takes the place of a typed one", async () => {
  await openANewEntryAt();
  type(ofANewEntry, typed);

  press("만들기");

  const { value } = standOf(ofANewEntry);
  assert.equal(value.length, lengthOfAMadePassword);
  assert.notEqual(value, typed);
});

for (const [said, address] of Object.entries({
  "비밀번호를 입력해 주세요": "shop.example",
  "사이트 주소를 읽을 수 없어요": "no address",
}))
  test(`a made password takes away the message \`${said}\``, async () => {
    await openANewEntryAt();
    type("사이트 주소", address);
    press("저장");
    const before = messageOfTheForm();

    press("만들기");

    assert.ok(before.startsWith(said), before);
    assert.equal(messageOfTheForm(), "");
  });

test("a made password is saved as the field showed it", async () => {
  await openANewEntryAt("https://shop.example/join");
  type("아이디", "sora");
  press("만들기");
  const made = standOf(ofANewEntry).value;

  const entries = await save();

  assert.deepEqual(
    entries
      .filter(({ username }) => username === "sora")
      .map(({ password }) => password),
    [made],
  );
});

test("no password is made for an entry that is there", async () => {
  await openThePopupWith([login, key]);

  const names = [login, key].map((entry) => {
    openTheEditScreenOf(entry);
    return namesOfTheControls().includes("만들기");
  });

  assert.deepEqual(names, [false, false]);
});

test("the row of a login has a button that copies its user name", async () => {
  await openThePopupWith([login]);

  press("아이디 복사");

  await untilItHolds("the copy", () => popupOfTheTests.copied.length > 0);
  assert.deepEqual(popupOfTheTests.copied, ["minji"]);
});

const firstLinesWithoutAHost = [
  "vault 앱과 연결되지 않았어요",
  "금고 파일은 vault 앱이 관리해요. 터미널에서 아래 명령을 한 번 실행해 주세요",
  "vault chrome connect",
];

test("the popup says in its own words that no host is registered, and repeats another reason of Chrome below the command", async () => {
  const unregistered = await openThePopupWithoutAHost(
    "Specified native messaging host not found.",
  );
  const ended = await openThePopupWithoutAHost("Native host has exited.");
  await openThePopupWith([login]);

  assert.deepEqual(unregistered, [...firstLinesWithoutAHost, "다시 확인"]);
  assert.deepEqual(ended, [
    ...firstLinesWithoutAHost,
    "Native host has exited.",
    "다시 확인",
  ]);
});
