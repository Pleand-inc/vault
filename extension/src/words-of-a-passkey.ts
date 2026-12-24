import { dateAndTimeOf, dateOf } from "chrome-vault/src/account-words";

export const labelOfThePasskey = "패스키";
export const theVaultIsLocked = "금고가 잠겨 있어요";
export const openTheVault = "금고 열기";
export const labelOfTheService = "서비스";

export const keepAPasskey = "패스키를 금고에 보관할까요?";
export const labelOfTheAccount = "계정";
export const labelOfTheEntry = "보관할 항목";
export const aNewEntry = "새 항목";
export const anAccountWithoutAName = "이름 없는 계정";
export const anEntryWithoutAName = "(이름 없음)";
export const keepInTheVault = "금고에 보관";
export const keepOnThisDevice = "기기에 저장";
export const replaceThePasskey = "패스키 바꾸기";
export const membersMaySignInToo =
  "이 회사의 구성원도 이 패스키로 로그인할 수 있어요";
export const thePasskeyOfTheAccountIsReplaced =
  "금고에 있는 이 계정의 패스키를 새 패스키로 바꿔요. 바꾸면 되돌릴 수 없어요";
export const anotherPasskeyCameMeanwhile =
  "그사이 이 항목에 다른 패스키가 보관됐어요. 바꾸면 그 패스키로 로그인할 수 없고, 되돌릴 수 없어요";

export const thePasskeyIsHereAlready = "이 계정의 패스키가 이미 금고에 있어요";

export const signInWithAPasskey = "패스키로 로그인";
export const useAnotherWay = "다른 방법 사용";

export const whatOpeningGives = {
  creation: "금고를 열면 패스키를 금고에 보관할 수 있어요",
  "sign-in": "금고를 열면 이 서비스의 패스키가 있는지 볼 수 있어요",
} as const;

export const reasonsOfNoAnswer = {
  "not-kept": "패스키를 보관하지 못했어요. 잠시 뒤에 다시 시도해 주세요",
  "not-read": "금고를 읽지 못했어요. 잠시 뒤에 다시 시도해 주세요",
  "not-signed":
    "이 패스키로 로그인하지 못했어요. 다른 방법으로 로그인해 주세요",
  "not-seen": "질문이 다 보일 때만 누를 수 있어요. 잠시 뒤에 다시 눌러 주세요",
} as const;

export type ReasonOfNoAnswer = keyof typeof reasonsOfNoAnswer;

export const keptOn = (added: Date, now: Date) =>
  `${dateOf(added, now)}에 보관` as const;

export const keptAt = (added: Date, now: Date) =>
  `${dateAndTimeOf(added, now)}에 보관` as const;

export const deleteTheEntry = "삭제";
export const thePasskeyGoesWithTheEntry =
  "이 항목을 삭제할까요? 패스키도 함께 삭제돼서 이 패스키로 로그인할 수 없고, 되돌릴 수 없어요";
