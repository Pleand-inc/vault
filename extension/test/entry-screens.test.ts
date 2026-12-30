import assert from "node:assert/strict";
import { test } from "node:test";

import {
  addressOfTheForm,
  editControls,
  entrySubtitle,
  listControls,
  saveEntry,
} from "chrome-vault/src/entry-screens";
import type { FormWithAPlace } from "chrome-vault/src/entry-screens";
import { entryFillability } from "chrome-vault/src/site";
import { bothAsTheyStood } from "chrome-vault/src/type-and-confirmation";
import {
  createVault,
  readEntries,
  unlockWithPassword,
  writeEntries,
} from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";
import { passkeyOf } from "chrome-vault/test/asks-of-a-service";

const KEY = {
  id: "k1",
  title: "records",
  url: "https://example.r2.cloudflarestorage.com/records/",
  username: "AKID",
  password: "value",
  notes: "",
  kind: "key",
  scheme: "sigv4",
} satisfies Entry;
const ASKED_KEY = {
  ...KEY,
  id: "k2",
  environment: "production",
  level: "asked",
} satisfies Entry;
const KEY_WITH_ALL_FOUR = {
  ...ASKED_KEY,
  id: "k3",
  type: "service-management",
  confirmation: "usual",
} satisfies Entry;
const KEY_OF_ANOTHER_FORM = {
  ...KEY,
  id: "k4",
  type: "other",
  confirmation: "high",
} satisfies Entry;
const LOGIN = {
  id: "l1",
  title: "메일",
  url: "https://mail.example.com",
  username: "alice",
  password: "S3cret!pw",
  notes: "",
} satisfies Entry;

const COMPANY = "00000000-0000-4000-8000-0000000000a1";
const ANOTHER_COMPANY = "00000000-0000-4000-8000-0000000000b1";
const OF_THE_COMPANY = {
  ...LOGIN,
  company: COMPANY,
  passwordToChangeSince: "2026-12-05T09:10:11.012Z",
  passkeyToChangeSince: "2026-12-05T09:10:11.012Z",
  unknownToTheExtension: "value",
} satisfies Entry;

const form = (fields: Partial<FormWithAPlace>) =>
  ({
    title: "",
    url: "",
    username: "",
    notes: "",
    password: "",
    company: null,
    change: { chosen: "as-it-stood", recipes: null, issuers: null },
    typeAndConfirmation: bothAsTheyStood,
    ...fields,
  }) satisfies FormWithAPlace;

const formOf = (entry: Entry, fields: Partial<FormWithAPlace>) =>
  form({
    title: entry.title,
    url: entry.url,
    username: entry.username,
    notes: entry.notes,
    company: entry.company ?? null,
    ...fields,
  });

function withoutItsTime(entry: Entry) {
  const { updatedAt: _, ...rest } = entry;
  return rest;
}

test("키의 목록과 편집 화면에는 저장된 값을 보여 주거나 복사하는 버튼이 없다", () => {
  const pageOnKeyHost = "https://example.r2.cloudflarestorage.com/login";
  assert.deepEqual(listControls(KEY, entryFillability(KEY, pageOnKeyHost)), [
    "copy-username",
  ]);
  assert.deepEqual(editControls(KEY), []);
  assert.deepEqual(editControls(ASKED_KEY), []);
});

test("로그인의 편집 화면에는 보기와 주소 입력과 아이디 입력이 있다", () => {
  assert.deepEqual(editControls(LOGIN), [
    "reveal-password",
    "edit-address",
    "edit-username",
  ]);
});

test("비밀번호가 없는 로그인의 편집 화면에는 보기가 없고, 비밀번호를 입력하지 않고 저장해도 새 이름과 패스키가 남는다", async () => {
  const passkey = await passkeyOf();
  const entry = { ...LOGIN, password: "", passkey };
  assert.deepEqual(editControls(entry), ["edit-address", "edit-username"]);

  const named = saveEntry(
    [entry],
    entry.id,
    formOf(entry, { title: "새 이름" }),
  );
  assert.deepEqual(named.map(withoutItsTime), [{ ...entry, title: "새 이름" }]);
  const [typed] = saveEntry(
    [entry],
    entry.id,
    formOf(entry, { password: "typed-later" }),
  );
  assert.equal(typed?.password, "typed-later");
  assert.deepEqual(typed.passkey, passkey);
});

test("키의 편집 화면이 저장할 주소는 입력란이 아니라 키의 주소이고, 점이 없는 호스트여도 그대로다", () => {
  const onAnIntranet = { ...KEY, url: "https://intranet/v1/" };
  assert.equal(
    addressOfTheForm(onAnIntranet, "intranet/v1/"),
    "https://intranet/v1/",
  );
});

test("로그인과 새 항목의 편집 화면이 저장할 주소는 입력한 주소를 사이트 주소로 읽은 것이고, 읽지 못하면 null 이다", () => {
  assert.equal(
    addressOfTheForm(LOGIN, "webmail.example.com"),
    "https://webmail.example.com",
  );
  assert.equal(addressOfTheForm(undefined, ""), "");
  assert.equal(addressOfTheForm(undefined, "intranet"), null);
});

test("목록의 채우기는 이 페이지에 맞을 때, 아이디 복사는 아이디가 있을 때만 있다", () => {
  assert.deepEqual(listControls(LOGIN, "ok"), ["fill", "copy-username"]);
  assert.deepEqual(listControls({ ...LOGIN, username: "" }, "mismatch"), []);
});

test("목록은 키를 이름과 주소로 보여 주고, 로그인은 아이디와 사이트로 보여 준다", () => {
  assert.equal(
    entrySubtitle(KEY),
    "https://example.r2.cloudflarestorage.com/records/",
  );
  assert.equal(entrySubtitle(LOGIN), "alice · mail.example.com");
});

for (const [name, key] of Object.entries({
  "환경과 등급과 종류가 있고 쓸 때 확인이 없는 키": {
    ...ASKED_KEY,
    type: "usage-fees",
  },
  "환경도 등급도 종류도 쓸 때 확인도 없는 키": KEY,
  "종류와 쓸 때 확인이 확장이 모르는 값인 키": KEY_OF_ANOTHER_FORM,
}))
  test(`${name}의 이름과 메모를 바꿔 저장해도 나머지 필드는 그대로이고, 없던 필드는 생기지 않는다`, () => {
    const [saved] = saveEntry(
      [key],
      key.id,
      form({
        title: "records-2",
        url: "https://example.r2.cloudflarestorage.com",
        notes: "새 메모",
      }),
    );
    assert.ok(saved);
    const { updatedAt: _, ...rest } = saved;
    assert.deepEqual(rest, { ...key, title: "records-2", notes: "새 메모" });
  });

test("로그인을 편집해 저장하면 입력한 주소와 비밀번호가 들어간다", () => {
  const [saved] = saveEntry(
    [LOGIN],
    LOGIN.id,
    form({ url: "https://webmail.example.com", password: "new-password" }),
  );
  assert.equal(saved?.url, "https://webmail.example.com");
  assert.equal(saved?.password, "new-password");
});

test("새 항목은 목록 끝에 새 id 로 들어간다", () => {
  const entries = saveEntry(
    [LOGIN],
    null,
    form({ title: "위키", password: "pw" }),
  );
  assert.equal(entries.length, 2);
  assert.equal(entries[1]?.title, "위키");
  assert.equal(entries[1]?.password, "pw");
  assert.notEqual(entries[1]?.id, LOGIN.id);
});

test("환경, 등급, 종류, 쓸 때 확인이 있는 키 옆에 새로 저장한 로그인에는 넷이 다 없다", () => {
  const [, login] = saveEntry(
    [KEY_WITH_ALL_FOUR],
    null,
    form({ title: "위키", password: "pw" }),
  );

  assert.ok(login);
  for (const field of ["environment", "level", "type", "confirmation"])
    assert.equal(field in login, false, field);
});

test("회사에 보관한 새 항목은 그 회사의 식별자를 갖고, 개인으로 보관한 새 항목은 회사 필드가 없다", () => {
  const [ofTheCompany] = saveEntry([], null, form({ company: COMPANY }));
  const [ofThePerson] = saveEntry([], null, form({}));

  assert.equal(ofTheCompany?.company, COMPANY);
  assert.ok(ofThePerson);
  assert.equal("company" in ofThePerson, false);
});

test("보관할 곳을 두고 메모만 바꾸면 항목은 식별자와 회사와 표시를 지키고, 옮겨 간 항목이 생기지 않는다", () => {
  const entries = saveEntry(
    [OF_THE_COMPANY],
    OF_THE_COMPANY.id,
    formOf(OF_THE_COMPANY, { notes: "새 메모" }),
  );

  assert.deepEqual(entries.map(withoutItsTime), [
    { ...OF_THE_COMPANY, notes: "새 메모" },
  ]);
});

test("다른 비밀번호로 저장하면 비밀번호의 표시만 사라지고, 같은 비밀번호로 저장하면 남는다", () => {
  const marksAfter = (password: string) =>
    saveEntry(
      [OF_THE_COMPANY],
      OF_THE_COMPANY.id,
      formOf(OF_THE_COMPANY, { password }),
    ).map(({ passwordToChangeSince, passkeyToChangeSince }) => [
      passwordToChangeSince !== undefined,
      passkeyToChangeSince !== undefined,
    ]);

  assert.deepEqual(marksAfter("another"), [[false, true]]);
  assert.deepEqual(marksAfter(OF_THE_COMPANY.password), [[true, true]]);
});

for (const [name, company] of [
  ["개인으로", null],
  ["다른 회사로", ANOTHER_COMPANY],
] as const)
  test(`회사의 항목을 ${name} 옮기면 전 항목은 옮겨 간 항목의 식별자만 더 갖고, 새 항목은 고친 필드와 나머지 필드를 갖는다`, () => {
    const [old, moved, ...further] = saveEntry(
      [OF_THE_COMPANY],
      OF_THE_COMPANY.id,
      formOf(OF_THE_COMPANY, { notes: "새 메모", company }),
    );

    assert.ok(old && moved);
    assert.deepEqual(further, []);
    assert.notEqual(moved.id, old.id);
    assert.deepEqual(old, { ...OF_THE_COMPANY, movedTo: moved.id });
    const { company: _, ...rest } = OF_THE_COMPANY;
    assert.deepEqual(withoutItsTime(moved), {
      ...rest,
      id: moved.id,
      notes: "새 메모",
      ...(company !== null && { company }),
    });
  });

test("주소를 그대로 두고 저장하면 항목의 주소는 경로까지 그대로이고, 없던 필드는 생기지 않는다", () => {
  const login = {
    id: "l3",
    url: "https://mail.example.com/login",
    password: "pw",
  } satisfies Entry;
  assert.equal(addressOfTheForm(login, "mail.example.com"), login.url);

  const [saved] = saveEntry([login], login.id, form({ url: login.url }));

  assert.ok(saved);
  assert.deepEqual(withoutItsTime(saved), login);
});

test("확장이 다른 항목을 저장해 금고 파일을 쓸 때 회사의 항목과 옮겨 가는 항목은 회사와 표시와 옮겨 간 식별자를 지킨다", async () => {
  const waiting = { ...LOGIN, id: "l2", movedTo: LOGIN.id } satisfies Entry;
  const { vault, dek } = await createVault("correct horse battery", [
    OF_THE_COMPANY,
    waiting,
  ]);

  const written = await writeEntries(
    vault,
    dek,
    saveEntry(await readEntries(vault, dek), null, form({ title: "위키" })),
  );

  assert.deepEqual((await readEntries(written, dek)).slice(0, 2), [
    OF_THE_COMPANY,
    waiting,
  ]);
});

test("확장이 다른 항목을 저장해 금고 파일을 쓸 때 키는 kind·scheme·환경·등급·종류·쓸 때 확인을 모르는 값까지 지키고, 넷이 없던 키에는 생기지 않는다", async () => {
  const pw = "correct horse battery";
  const keys = [KEY_WITH_ALL_FOUR, KEY, KEY_OF_ANOTHER_FORM];
  const { vault, dek } = await createVault(pw, [...keys, LOGIN]);
  const entries = await readEntries(vault, dek);
  const edited = saveEntry(
    entries,
    LOGIN.id,
    form({
      title: "메일",
      url: "https://mail.example.com",
      password: "changed",
    }),
  );
  const added = saveEntry(
    edited,
    null,
    form({ title: "위키", password: "pw" }),
  );
  const written = await writeEntries(vault, dek, added);
  const read = await readEntries(
    written,
    await unlockWithPassword(written, pw),
  );
  assert.deepEqual(read.slice(0, 3), keys);
});
