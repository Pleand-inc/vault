import { approve } from "chrome-vault/src/account-words";
import type { MinutesOfAKey } from "chrome-vault/src/kinds-of-numbers";
import type {
  AskedOnACard,
  KeyOnACard,
  TimeOnACard,
} from "chrome-vault/src/messages-of-the-approvals";
import { periodInWords } from "chrome-vault/src/words-of-the-settings-of-the-keys";
import { plain } from "code-checks/values/kind";

const minutesInAnHour = 60;

export type AnsweringPress = "approve" | "tell-why" | "refuse";

export const wordsOfTheAnswers = {
  approve: { button: approve, taken: "승인했어요" },
  "tell-why": { button: "이유 보내기", taken: "이유를 보냈어요" },
  refuse: { button: "거절", taken: "거절했어요" },
} as const satisfies Record<AnsweringPress, { button: string; taken: string }>;

interface WordsOfWhatIsAsked {
  whoAsks: (name: string) => string;
  reasonsEndTheApproval: string;
  theVaultChanged: string;
}

export const wordsOfWhatIsAsked = {
  keys: {
    whoAsks: (name) => `${name}의 명령이 키를 쓰려고 해요` as const,
    reasonsEndTheApproval:
      "키가 하나씩 있는 다른 기기에서는 승인할 수 있어요. 이유를 보내면 이 요청은 끝나요",
    theVaultChanged:
      "금고나 키 확인 설정이 바뀌어서 아무것도 보내지 않았어요. 키를 확인하고 다시 눌러 주세요",
  },
  login: {
    whoAsks: (name) => `${name}의 Chrome이 로그인하려고 해요` as const,
    reasonsEndTheApproval:
      "이 사이트의 계정이 있는 다른 기기에서는 승인할 수 있어요. 이유를 보내면 이 요청은 끝나요",
    theVaultChanged:
      "금고가 바뀌어서 아무것도 보내지 않았어요. 계정을 확인하고 다시 눌러 주세요",
  },
} satisfies Record<AskedOnACard["kind"], WordsOfWhatIsAsked>;

export const endTheCommands = "명령 연결 끊기";
export const pickALogin = "채울 계정을 골라 주세요";
export const noUsername = "아이디 없음";
export const noLoginForTheSite = "이 기기의 금고에 이 사이트의 계정이 없어요";
export const theApprovalIsNotConfirmed =
  "확인할 수 없는 승인 요청이 있어요. 회사 계정 페이지에서 명령을 연결한 Mac을 확인해 주세요";
export const theApprovalIsOver = "이미 끝난 요청이에요";
export const theApprovalIsOverAfterAnAnswer =
  `${theApprovalIsOver}. 앞서 보낸 답이 전해졌을 수 있어요` as const;

function lengthOf(whole: MinutesOfAKey) {
  const hours = Math.floor(plain(whole) / minutesInAnHour);
  const minutes = plain(whole) % minutesInAnHour;
  return [
    ...(hours === 0 ? [] : [`${hours}시간`]),
    ...(minutes === 0 ? [] : [`${minutes}분`]),
  ].join(" ");
}

export function opensFor(time: TimeOnACard) {
  if ("each" in time) return "이번 명령에만 열려요. 쓸 때마다 물어요";
  const length =
    "minutes" in time ? lengthOf(time.minutes) : periodInWords(time);
  return `${length} 동안 열려요` as const;
}

export const fillsFor = (length: MinutesOfAKey) =>
  `${lengthOf(length)} 동안 다시 묻지 않고 채워요` as const;

const labelOf = ({ name, environment }: KeyOnACard) =>
  environment === null ? name : (`${name} (${environment})` as const);

export function whyItIsNotGiven(key: KeyOnACard) {
  if (key.held === "once") return null;
  return key.held === "never"
    ? (`이 기기의 금고에 ${labelOf(key)} 키가 없어요` as const)
    : (`이 기기의 금고에 ${labelOf(key)} 키가 여러 개예요` as const);
}
