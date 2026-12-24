import assert from "node:assert/strict";
import fs from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { test } from "node:test";
import vm from "node:vm";

interface GlobalsOfChoose {
  vaultChooseCandidate: typeof vaultChooseCandidate;
}

const definesChooser = (globals: unknown): globals is GlobalsOfChoose =>
  typeof globals === "object" &&
  globals !== null &&
  "vaultChooseCandidate" in globals &&
  typeof globals.vaultChooseCandidate === "function";

const sourceOfChoose = fs.readFileSync(
  new URL("../content/choose.ts", import.meta.url),
  "utf8",
);
const globalsOfContentScript = {};
vm.runInContext(
  stripTypeScriptTypes(sourceOfChoose),
  vm.createContext(globalsOfContentScript),
);

const alice = {
  id: "a",
  title: "google",
  username: "alice@example.com",
} satisfies VaultCandidate;
const bob = {
  id: "b",
  title: "google 2",
  username: "bob@example.com",
} satisfies VaultCandidate;
const noName = {
  id: "c",
  title: "no username",
  username: "",
} satisfies VaultCandidate;

test("vaultChooseCandidate: 바로 채울 항목을 고르거나, 못 고르면 null (목록 표시)", () => {
  assert.ok(
    definesChooser(globalsOfContentScript),
    "choose.ts 가 전역 함수를 정의한다",
  );
  const choose = globalsOfContentScript.vaultChooseCandidate;
  const cases = [
    { name: "항목이 하나면 그것", candidates: [alice], text: "", want: alice },
    {
      name: "여럿인데 페이지에 한 사람의 이메일이 보이면 그 사람",
      candidates: [alice, bob],
      text: "help help\nalice@example.com",
      want: alice,
    },
    {
      name: "대소문자는 무시",
      candidates: [alice, bob],
      text: "ALICE@EXAMPLE.COM",
      want: alice,
    },
    {
      name: "여럿인데 아무 이메일도 안 보이면 목록",
      candidates: [alice, bob],
      text: "로그인",
      want: null,
    },
    {
      name: "두 사람이 다 보이면 목록",
      candidates: [alice, bob],
      text: "alice@example.com bob@example.com",
      want: null,
    },
    {
      name: "아이디가 빈 항목은 보이는 글자로 고르지 않는다",
      candidates: [noName, bob],
      text: "",
      want: null,
    },
    {
      name: "후보가 없으면 null",
      candidates: [],
      text: "alice@example.com",
      want: null,
    },
  ];
  for (const c of cases)
    assert.deepEqual(choose(c.candidates, c.text) ?? null, c.want, c.name);
});
