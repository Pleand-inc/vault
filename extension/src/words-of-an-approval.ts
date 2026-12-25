import { approve } from "chrome-vault/src/account-words";
import type { MinutesOfAKey } from "chrome-vault/src/kinds-of-numbers";
import type { KeyOnACard } from "chrome-vault/src/messages-of-the-approvals";
import { plain } from "code-checks/values/kind";

const minutesInAnHour = 60;

export type AnsweringPress = "approve" | "tell-why" | "refuse";

export const wordsOfTheAnswers = {
  approve: { button: approve, taken: "승인했어요" },
  "tell-why": { button: "이유 보내기", taken: "이유를 보냈어요" },
  refuse: { button: "거절", taken: "거절했어요" },
} as const satisfies Record<AnsweringPress, { button: string; taken: string }>;

export const endTheCommands = "명령 연결 끊기";
export const askedEachTime = "쓸 때마다 묻는 키";
export const theApprovalIsNotConfirmed =
  "확인할 수 없는 승인 요청이 있어요. 회사 계정 페이지에서 명령을 연결한 Mac을 확인해 주세요";
export const reasonsEndTheApproval =
  "키가 하나씩 있는 다른 기기에서는 승인할 수 있어요. 이유를 보내면 이 요청은 끝나요";
export const theVaultChanged =
  "금고가 바뀌어서 아무것도 보내지 않았어요. 키를 확인하고 다시 눌러 주세요";
export const theApprovalIsOver = "이미 끝난 요청이에요";
export const theApprovalIsOverAfterAnAnswer =
  `${theApprovalIsOver}. 앞서 보낸 답이 전해졌을 수 있어요` as const;

export const whoAsks = (name: string) =>
  `${name}의 명령이 키를 쓰려고 해요` as const;

export function opensFor(length: MinutesOfAKey) {
  const hours = Math.floor(plain(length) / minutesInAnHour);
  const minutes = plain(length) % minutesInAnHour;
  const parts = [
    ...(hours === 0 ? [] : [`${hours}시간`]),
    ...(minutes === 0 ? [] : [`${minutes}분`]),
  ];
  return `${parts.join(" ")} 동안 열려요` as const;
}

const labelOf = ({ name, environment }: KeyOnACard) =>
  environment === null ? name : (`${name} (${environment})` as const);

export function whyItIsNotGiven(key: KeyOnACard) {
  if (key.held === "once") return null;
  return key.held === "never"
    ? (`이 기기의 금고에 ${labelOf(key)} 키가 없어요` as const)
    : (`이 기기의 금고에 ${labelOf(key)} 키가 여러 개예요` as const);
}
