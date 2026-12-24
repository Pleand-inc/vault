import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import {
  isASafeAddress,
  isAtAHostOf,
  namesAShopOfACustomer,
  recipe,
} from "chrome-vault/src/recipes";
import type { Recipe, Recipes, StepOfARecipe } from "chrome-vault/src/recipes";

const nameOfARecipe = /^[a-z\d-]{1,32}\.json$/u;

const sendsTheNewPassword = (step: StepOfARecipe) =>
  "press" in step && step.sendsNewPassword === true;

const isAnExpectation = (step: StepOfARecipe | undefined) =>
  step !== undefined && "expect" in step;

function problemOfTheOrderOf({ steps }: Recipe) {
  const sending = steps.findIndex(sendsTheNewPassword);
  const before = steps.slice(0, sending);
  if (!("open" in (steps[0] ?? {}))) return "첫 단계가 open 이 아닙니다";
  if (steps.filter(sendsTheNewPassword).length !== 1)
    return "sendsNewPassword 인 press 가 하나가 아닙니다";
  for (const filled of ["userName", "presentPassword", "newPassword"] as const)
    if (!before.some((step) => "fill" in step && step.fill === filled))
      return `새 비밀번호를 보내기 전에 ${filled} 를 채우지 않습니다` as const;
  if (before.some(isAnExpectation))
    return "새 비밀번호를 보내기 전에 expect 가 있습니다";
  if (!isAnExpectation(steps.at(-1))) return "마지막 단계가 expect 가 아닙니다";
  return null;
}

function problemOfTheAddressesOf(read: Recipe, shops: string[]) {
  const opened = read.steps.flatMap((step) =>
    "open" in step ? [step.open] : [],
  );
  if (
    [...read.hosts, ...opened].some((address) =>
      namesAShopOfACustomer(address, shops),
    )
  )
    return "고객사 쇼핑몰의 이름이 있습니다";
  if (!opened.every((address) => isASafeAddress(new URL(address))))
    return "https 가 아닌 주소를 엽니다";
  if (!opened.every((address) => isAtAHostOf(read, address)))
    return "hosts 에 없는 주소를 엽니다";
  return null;
}

function parsed(text: string) {
  try {
    return recipe.safeParse(JSON.parse(text));
  } catch {
    return { success: false } as const;
  }
}

function checkedRecipe(file: string, shops: string[]) {
  const fileName = path.basename(file);
  const refused = (problem: string) =>
    new Error(`빌드할 수 없습니다: recipes/${fileName}: ${problem}`);
  if (!nameOfARecipe.test(fileName))
    throw refused("파일 이름이 소문자, 숫자, 붙임표 1~32자가 아닙니다");
  const read = parsed(readFileSync(file, "utf8"));
  if (!read.success) throw refused("레시피의 형식이 아닙니다");
  const problem =
    problemOfTheAddressesOf(read.data, shops) ?? problemOfTheOrderOf(read.data);
  if (problem !== null) throw refused(problem);
  return read.data;
}

export function recipesUnder(folder: string, shops: string[]) {
  const recipes = new Map<string, Recipe>();
  const fileOfEachHost = new Map<string, string>();
  for (const fileName of readdirSync(folder)
    .filter((name) => !name.startsWith("."))
    .toSorted()) {
    const checked = checkedRecipe(path.join(folder, fileName), shops);
    for (const host of checked.hosts) {
      const other = fileOfEachHost.get(host);
      if (other !== undefined)
        throw new Error(
          `빌드할 수 없습니다: recipes/${fileName}: ${host} 가 recipes/${other} 에도 있습니다`,
        );
      fileOfEachHost.set(host, fileName);
    }
    recipes.set(path.basename(fileName, ".json"), checked);
  }
  return Object.fromEntries(recipes) satisfies Recipes;
}
