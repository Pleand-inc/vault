import type { TypeOfAKey } from "chrome-vault/src/asked-keys";

export const namesOfTheTypes = {
  "service-management": "서비스 관리",
  "sending-and-malls": "발송과 쇼핑몰",
  "customer-data": "고객 데이터",
  "server-secrets": "서버 비밀값",
  "usage-fees": "사용료",
  "team-internal": "팀 내부",
} as const satisfies Record<TypeOfAKey, string>;

export const withoutAType = "없음";
export const importantKey = "중요한 키";
export const usualKey = "보통 키";

export const asTheTypeSays = (isAsked: boolean) =>
  `종류대로 (${isAsked ? importantKey : usualKey})` as const;
