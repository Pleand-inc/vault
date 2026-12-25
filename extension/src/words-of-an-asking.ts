import type { WaitOfAnAsking } from "chrome-vault/src/asking-of-a-login";

export const textBeforeTheFirstWait = "계정을 가져오고 있어요";

export const textOfAWait = {
  "login-waits-for-its-turn":
    "이 Mac의 다른 요청이 승인을 기다리고 있어요. 그 요청이 끝나면 이어서 청할게요",
  "login-waits-for-an-approval":
    "승인을 기다리고 있어요. 금고가 열린 기기의 Chrome 확장에서 10분 안에 승인해 주세요",
} as const satisfies Record<WaitOfAnAsking, string>;

export const theProgramsAreOfAnEarlierVersion =
  "이 Mac에 설치된 vault-key가 이전 버전이에요. 새 버전을 설치하거나 금고를 잠금 해제해 주세요";

export const noLoginCame = "계정을 받지 못했어요. 다시 눌러 주세요";

export const nothingToFill =
  "이 페이지에 채울 입력창이 없어요. 로그인 화면에서 다시 눌러 주세요";
