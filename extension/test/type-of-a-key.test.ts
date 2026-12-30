import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import type { Entry } from "chrome-vault/src/vault";
import { entryOf } from "chrome-vault/test/match-devices";
import { keyOf } from "chrome-vault/test/popup-of-a-device";
import {
  choicesOf,
  controlsOfTheEditScreen,
  entriesOfTheFile,
  lockThePopup,
  namesOfTheControls,
  openTheEditScreenOf,
  openThePopupWith,
  pick,
  press,
  save,
  standOf,
  type,
} from "chrome-vault/test/whole-popup";

afterEach(lockThePopup);

const theType = "종류";
const theConfirmation = "쓸 때 확인";
const asAnImportantType = "종류대로 (중요한 키)";
const asAUsualType = "종류대로 (보통 키)";
const production = "production";

const sixTypes = [
  ["서비스 관리", "service-management"],
  ["발송과 쇼핑몰", "sending-and-malls"],
  ["고객 데이터", "customer-data"],
  ["서버 비밀값", "server-secrets"],
  ["사용료", "usage-fees"],
  ["팀 내부", "team-internal"],
] as const;

const keyWith = (fields: Partial<Entry>) =>
  keyOf("panel", "value of panel", fields);

const keyWithBoth = () =>
  keyWith({ type: "customer-data", confirmation: "usual" });

const ofTheRule = ({ type: kept, confirmation, level }: Entry) => ({
  type: kept,
  confirmation,
  level,
});

async function openAt(fields: Partial<Entry>) {
  const key = keyWith(fields);
  await openThePopupWith([key]);
  openTheEditScreenOf(key);
  return key;
}

async function standsOf(name: string, ...each: Partial<Entry>[]) {
  const keys = each.map(keyWith);
  await openThePopupWith(keys);
  return keys.map((key) => {
    openTheEditScreenOf(key);
    return standOf(name);
  });
}

async function savedWith(
  fields: Partial<Entry>,
  picked: Partial<Record<typeof theType | typeof theConfirmation, string>>,
) {
  const key = await openAt(fields);
  for (const [name, choice] of Object.entries(picked)) pick(name, choice);
  const [saved] = await save();
  assert.ok(saved);
  const { type: _, confirmation: __, level: ___, ...rest } = key;
  assert.deepEqual(
    { ...saved, updatedAt: key.updatedAt },
    { ...rest, ...ofWhatIsHeld(saved) },
  );
  return ofTheRule(saved);
}

const ofWhatIsHeld = (entry: Entry) =>
  Object.fromEntries(
    Object.entries(ofTheRule(entry)).filter(([name]) => name in entry),
  );

test("the edit screen of a key with both, and that of a key with neither, show six fields, the two lists and four buttons, and no control for the environment", async () => {
  const both = keyWith({ environment: production, level: "asked" });
  const neither = keyWith({});
  await openThePopupWith([both, neither]);

  for (const key of [both, neither]) {
    openTheEditScreenOf(key);
    assert.deepEqual(namesOfTheControls(), [
      "이름",
      "사이트 주소",
      "아이디",
      theType,
      theConfirmation,
      "비밀번호",
      "비밀번호 확인",
      "메모",
      "삭제",
      "다른 기기로 보내기",
      "취소",
      "저장",
    ]);
    for (const { name, control } of controlsOfTheEditScreen())
      assert.equal([production, "asked"].includes(control.value), false, name);
  }
});

test("the list `종류` holds `없음` and the six names in their order", async () => {
  await openAt({});

  assert.deepEqual(choicesOf(theType), [
    "없음",
    ...sixTypes.map(([name]) => name),
  ]);
});

test("the list `종류` stands at the name of each of the six types, and at `없음` for none and for one that is no word of the six", async () => {
  const stands = await standsOf(
    theType,
    ...sixTypes.map(([, word]) => ({ type: word })),
    {},
    { type: "other" },
  );

  assert.deepEqual(stands, [...sixTypes.map(([name]) => name), "없음", "없음"]);
});

for (const [name, word] of sixTypes)
  test(`a save with \`${name}\` writes the type ${word}`, async () => {
    assert.deepEqual(
      await savedWith({}, { [theType]: name }),
      ofTheRule(keyWith({ type: word })),
    );
  });

for (const [name, held, picked, written] of [
  [
    "A type is chosen",
    { environment: production, level: "asked" },
    { [theType]: "팀 내부" },
    { type: "team-internal", level: "asked" },
  ],
  [
    "A type is chosen for a key with a choice of its own",
    { type: "usage-fees", confirmation: "usual" },
    { [theType]: "고객 데이터" },
    { type: "customer-data", confirmation: "usual" },
  ],
  ["The type is taken out", { type: "usage-fees" }, { [theType]: "없음" }, {}],
  [
    "`중요한 키` is chosen",
    { type: "usage-fees" },
    { [theConfirmation]: "중요한 키" },
    { type: "usage-fees", confirmation: "important", level: "asked" },
  ],
  [
    "`보통 키` is chosen",
    { type: "service-management", level: "asked" },
    { [theConfirmation]: "보통 키" },
    { type: "service-management", confirmation: "usual" },
  ],
  [
    "`종류대로` is chosen for a type that is not important",
    { type: "usage-fees", confirmation: "important", level: "asked" },
    { [theConfirmation]: asAUsualType },
    { type: "usage-fees" },
  ],
  [
    "`종류대로` is chosen for an important type",
    { type: "customer-data", level: "asked" },
    { [theConfirmation]: asAnImportantType },
    { type: "customer-data" },
  ],
  [
    "One save writes both lists",
    {},
    { [theType]: "고객 데이터", [theConfirmation]: "보통 키" },
    { type: "customer-data", confirmation: "usual" },
  ],
] satisfies [
  string,
  Partial<Entry>,
  Parameters<typeof savedWith>[1],
  Partial<Entry>,
][])
  test(`${name}: the save writes ${JSON.stringify(written)}, and leaves the other fields of the key`, async () => {
    const saved = await savedWith(held, picked);

    assert.deepEqual(saved, ofTheRule(keyWith(written)));
  });

for (const [name, fields] of Object.entries({
  "with the environment, `level: asked` and a type": {
    environment: production,
    level: "asked",
    type: "usage-fees",
  },
  "with none of the four": {},
  "with a type and a choice that it does not know": {
    type: "other",
    confirmation: "high",
  },
} satisfies Record<string, Partial<Entry>>))
  test(`the extension saves a key ${name} with another title and another note, and nothing else changes`, async () => {
    const key = await openAt(fields);
    type("이름", "another title");
    type("메모", "another note");

    const [saved] = await save();

    assert.deepEqual(
      { ...saved, updatedAt: key.updatedAt },
      { ...key, title: "another title", notes: "another note" },
    );
  });

test("the list `쓸 때 확인` of a key without a type holds `종류대로 (보통 키)`, `중요한 키` and `보통 키`", async () => {
  await openAt({});

  assert.deepEqual(choicesOf(theConfirmation), [
    asAUsualType,
    "중요한 키",
    "보통 키",
  ]);
});

for (const [name, fields, stand] of [
  [
    "A key with the choice `important` of its own",
    { confirmation: "important" },
    "중요한 키",
  ],
  [
    "A key with the choice `usual` of its own beside `level: asked`",
    { confirmation: "usual", level: "asked" },
    "보통 키",
  ],
  ["A key with the level `asked` alone", { level: "asked" }, "중요한 키"],
  [
    "A key with neither and an important type",
    { type: "service-management" },
    asAnImportantType,
  ],
  ["A key with neither and no type", {}, asAUsualType],
  [
    "A choice of another form beside `level: asked`",
    { confirmation: "high", level: "asked" },
    "중요한 키",
  ],
  ["A choice of another form alone", { confirmation: "high" }, asAUsualType],
] satisfies [string, Partial<Entry>, string][])
  test(`${name}: the list \`쓸 때 확인\` stands at \`${stand}\``, async () => {
    await openAt(fields);

    assert.equal(standOf(theConfirmation), stand);
  });

for (const [name, fields, first] of [
  [
    "An important type of `production`",
    { environment: production, type: "customer-data" },
    asAnImportantType,
  ],
  [
    "An important type of no environment",
    { type: "customer-data" },
    asAnImportantType,
  ],
  [
    "An important type of another environment",
    { environment: "staging", type: "customer-data" },
    asAUsualType,
  ],
  [
    "A type that is not important",
    { environment: production, type: "usage-fees" },
    asAUsualType,
  ],
  [
    "No type, with `level: asked`",
    { environment: production, level: "asked" },
    asAUsualType,
  ],
  [
    "An important type beside the choice `usual`",
    { type: "customer-data", confirmation: "usual" },
    asAnImportantType,
  ],
  [
    "An important type at a key of a company, on a device without a connection",
    { type: "service-management", company: "a-company" },
    asAnImportantType,
  ],
  [
    "Another type at a key of a company, on a device without a connection",
    { type: "usage-fees", company: "a-company" },
    asAUsualType,
  ],
] satisfies [string, Partial<Entry>, string][])
  test(`${name}: the first choice reads \`${first}\``, async () => {
    await openAt(fields);

    assert.equal(choicesOf(theConfirmation)[0], first);
  });

test("another type on the open screen: the first choice follows each pick at once, the list stays at it, and `취소` leaves the entry as it was", async () => {
  const key = await openAt({});
  const stands = [standOf(theConfirmation)];

  for (const choice of ["서비스 관리", "사용료"]) {
    pick(theType, choice);
    stands.push(standOf(theConfirmation));
  }
  press("취소");

  assert.deepEqual(stands, [asAUsualType, asAnImportantType, asAUsualType]);
  assert.deepEqual(await entriesOfTheFile(), [key]);
});

test("a pick of a type leaves the list `쓸 때 확인` at the choice of the key", async () => {
  await openAt({ confirmation: "usual" });

  pick(theType, "서비스 관리");

  assert.equal(choicesOf(theConfirmation)[0], asAnImportantType);
  assert.equal(standOf(theConfirmation), "보통 키");
});

test("the screens of a new entry, of a login and of a maker show neither list after the edit screen of a key with both", async () => {
  const key = keyWithBoth();
  const login = entryOf("mail", "secret of mail");
  const maker = keyOf("maker", "value of maker", { level: "maker" });
  await openThePopupWith([key, login, maker]);

  for (const open of [
    () => press("+ 추가"),
    () => openTheEditScreenOf(login),
    () => openTheEditScreenOf(maker),
  ]) {
    openTheEditScreenOf(key);
    assert.ok(namesOfTheControls().includes(theType));
    press("취소");
    open();
    const names = namesOfTheControls();
    assert.ok(names.includes("이름"));
    for (const list of [theType, theConfirmation])
      assert.equal(names.includes(list), false, list);
    press("취소");
  }
});

for (const [name, fields] of Object.entries({
  "without a type and a choice": {},
  "with a type and a choice": {
    type: "service-management",
    confirmation: "usual",
  },
} satisfies Record<string, Partial<Entry>>))
  test(`a maker ${name} is saved with another note as it was`, async () => {
    const maker = await openAt({ level: "maker", ...fields });
    type("메모", "another note");

    const [saved] = await save();

    assert.deepEqual(
      { ...saved, updatedAt: maker.updatedAt },
      { ...maker, notes: "another note" },
    );
  });

test("a new entry that is saved after the edit screen of a key with both has no type and no choice", async () => {
  const key = await openAt({ type: "customer-data", confirmation: "usual" });
  press("취소");
  press("+ 추가");
  type("이름", "wiki");
  type("비밀번호", "secret of wiki");
  type("비밀번호 확인", "secret of wiki");

  const [kept, added] = await save();

  assert.deepEqual(kept, key);
  assert.ok(added);
  assert.equal(added.title, "wiki");
  assert.deepEqual(ofWhatIsHeld(added), {});
});

test("a login that is saved after the edit screen of a key with both has no type, no choice and no level", async () => {
  const key = keyWithBoth();
  const login = entryOf("mail", "secret of mail");
  await openThePopupWith([key, login]);
  openTheEditScreenOf(key);
  press("취소");
  openTheEditScreenOf(login);
  type("메모", "another note");

  const [, saved] = await save();

  assert.ok(saved);
  assert.equal(saved.notes, "another note");
  assert.deepEqual(ofWhatIsHeld(saved), {});
});
