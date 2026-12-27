import {
  dateAndTimeOf,
  dateOf,
  whenAdded,
} from "chrome-vault/src/account-words";
import {
  failureIn,
  failuresThatStopTheChanges,
  lastChangeIn,
  standOfThePassword,
  timeUntilTheNextTry,
} from "chrome-vault/src/fields-of-a-change";
import type { Step } from "chrome-vault/src/kinds-of-numbers";
import { servedChangeOf } from "chrome-vault/src/logins-to-change";
import { sharesItsSignIn } from "chrome-vault/src/recipes";
import type { RecipesOfADevice } from "chrome-vault/src/recipes";
import type { Entry } from "chrome-vault/src/vault";
import { plain } from "code-checks/values/kind";

export interface PlaceOfTheChanges {
  entries: Entry[];
  recipes: RecipesOfADevice | null;
  isConnected: boolean;
}

export const labelOfThePasswordChange = "비밀번호 자동 변경";
export const descriptionOfThePasswordChange =
  "금고가 열려 있을 때 사이트에서 새 비밀번호로 바꿔요";
export const askWhichPasswordIsTaken =
  "비밀번호를 바꾸다가 멈췄어요. 사이트에 로그인되는 비밀번호를 골라 주세요";
export const whenNeitherIsTaken =
  "둘 다 로그인되지 않으면 사이트에서 비밀번호를 다시 정한 뒤 아래에 입력해 주세요";
export const savedPassword = "저장된 비밀번호";
export const newPassword = "새 비밀번호";
export const keptPassword = "보관 중인 비밀번호";
export const useTheSavedPassword = "저장된 비밀번호 쓰기";
export const useTheNewPassword = "새 비밀번호 쓰기";
export const theSavedPasswordIsUsed = "저장된 비밀번호를 쓰기로 했어요";
export const theNewPasswordIsUsed = "새 비밀번호를 쓰기로 했어요";

export const keptUntil = (until: Date, now: Date) =>
  `${dateOf(until, now)}까지` as const;

const isChanging = "지금 비밀번호를 바꾸고 있어요";
const anotherLoginSharesTheSignIn =
  "사이트와 아이디가 같은 항목이 또 있어서 바꾸지 않아요. 하나만 남겨 주세요";
export const theDeviceIsNotConnected =
  "이 기기가 계정에 연결되어 있지 않아서 바꾸지 않아요. 계정에 연결해 주세요";
export const theFirstChangeComes = "곧 처음으로 바꿔요";

const stepOf = (step: Step | undefined) =>
  step === undefined ? "" : (` (${plain(step)}번째 단계)` as const);

const stopped = (step: Step | undefined) =>
  `세 번 이어서 바꾸지 못해서 멈췄어요${stepOf(step)}. 사이트에서 비밀번호를 바꾼 뒤 '비밀번호'에 입력해 주세요` as const;

export function triesAgain(
  { at, step }: { at: string; step?: Step },
  now: Date,
) {
  const next = new Date(Date.parse(at) + timeUntilTheNextTry);
  return `지난번에 바꾸지 못했어요${stepOf(step)}. ${dateAndTimeOf(next, now)} 뒤에 다시 바꿔요` as const;
}

export const theLastChange = (last: Date, now: Date) =>
  `마지막으로 바꾼 때: ${whenAdded(last, now)}` as const;

export function howTheChangeStands(
  login: Entry,
  { entries, recipes, isConnected }: PlaceOfTheChanges,
  now: Date,
) {
  const served = servedChangeOf(login, recipes);
  const stand = standOfThePassword(login, now);
  if (served === null || stand === "unsure") return null;
  if (stand === "being-set") return isChanging;
  const failure = failureIn(login);
  if (failure !== null && plain(failure.count) >= failuresThatStopTheChanges)
    return stopped(failure.step);
  if (sharesItsSignIn(login, entries, served.recipe))
    return anotherLoginSharesTheSignIn;
  if (!isConnected) return theDeviceIsNotConnected;
  if (failure !== null) return triesAgain(failure, now);
  const last = lastChangeIn(login);
  return last === null ? theFirstChangeComes : theLastChange(last, now);
}
