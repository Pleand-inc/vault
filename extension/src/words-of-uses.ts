import { dateOf, timeOfDayOf } from "chrome-vault/src/account-words";
import type { CountOfUses } from "chrome-vault/src/kinds-of-numbers";
import type { TimeAKeyWasMade } from "chrome-vault/src/marks-of-uses";
import type { Use } from "chrome-vault/src/uses-of-a-key";
import { plain } from "code-checks/values/kind";

type KindOfTheTime = TimeAKeyWasMade["kind"];

const sinceTheKeyWasMade = {
  changed: "바꾼 지 90일이 지났어요",
  added: "금고에 넣은 지 90일이 지났어요",
} satisfies Record<KindOfTheTime, string>;

export const labelsOfTheTimeAKeyWasMade = {
  changed: "바꾼 때",
  added: "금고에 넣은 때",
} satisfies Record<KindOfTheTime, string>;

export const changeTheKey = "키를 바꿔 주세요";
export const theKeyBeforeIsStillUsed = "전에 쓰던 키를 아직 쓰는 곳이 있어요";
export const replaceTheKeyWhereItIsUsed =
  `${theKeyBeforeIsStillUsed}. 그곳의 키를 새 키로 바꿔 주세요` as const;
export const theRecordOfUses = "사용 기록";
export const backFromTheRecord = "뒤로";
export const noLineYet = "아직 기록이 없어요";
export const noUseYet = "아직 쓴 기록이 없어요";
export const labelOfTheLastUse = "마지막으로 쓴 때";
export const labelOfThePlaceOfAUse = "쓴 곳";
const today = "오늘";
const yesterday = "어제";

export const howToChangeTheKey = (kind: KindOfTheTime) =>
  `${sinceTheKeyWasMade[kind]}. 서비스에서 새 키를 만들어 '비밀번호'에 입력해 주세요. 전에 쓰던 키는 쓰는 곳이 없을 때까지 지우지 말고 두세요` as const;

export const deleteTheKeyBeforeAt = (service: string) =>
  `전에 쓰던 키를 35일 동안 쓴 곳이 없어요. ${service}에서 지워 주세요` as const;

export const notReadYetAt = (service: string) =>
  `아직 ${service}에서 읽지 못했어요` as const;

export const whenItWasReadAt = (service: string, when: string) =>
  `${when}에 ${service}에서 읽은 내용이에요` as const;

export const howToAddAMakerOf = (service: string) =>
  `마지막으로 쓴 때를 보려면 터미널에서 vault key add --vault --maker로 ${service}의 개인 키를 넣어 주세요` as const;

export const whatTheRecordHolds = (service: string) =>
  `${service}에서 1시간마다 마지막으로 쓴 곳을 읽어요. 그 사이에 다른 곳에서 쓴 것은 남지 않아요` as const;

export const whatTheComputersTell =
  "컴퓨터에 허용한 키는 그 컴퓨터가 금고에서 받을 때마다 남아요. 서버에 연결하지 못한 동안 쓴 것은 남지 않아요";
export const readingTheUsesAtTheComputers =
  "컴퓨터에서 쓴 기록을 불러오는 중이에요";
export const theUsesAtTheComputersWereNotRead =
  "컴퓨터에서 쓴 기록을 불러오지 못했어요. 잠시 뒤에 다시 열어 주세요";

export const labelOfTheNameAt = (service: string) =>
  `${service}의 키 이름` as const;

export const theKeyBeforeNamed = (name: string) =>
  `전에 쓰던 키 ${name}` as const;

const startOfTheDayOf = (moment: Date) =>
  new Date(moment.getFullYear(), moment.getMonth(), moment.getDate());

export function dayOfAUse(used: Date, now: Date) {
  const start = startOfTheDayOf(used).getTime();
  if (start === startOfTheDayOf(now).getTime()) return today;
  const dayBefore = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - 1,
  );
  return start === dayBefore.getTime() ? yesterday : dateOf(used, now);
}

export function timesOfALine({ first, last }: Pick<Use, "first" | "last">) {
  const until = timeOfDayOf(new Date(last));
  return first === last
    ? until
    : (`${timeOfDayOf(new Date(first))}부터 ${until}까지` as const);
}

export const withHowOften = (times: string, count: CountOfUses) =>
  plain(count) === 1 ? times : (`${times} ${plain(count)}번` as const);
