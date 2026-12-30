import type {
  PartsThatWait,
  Period,
  TimeOfAKey,
  UnitOfAPeriod,
} from "chrome-vault/src/settings-of-the-keys";
import {
  importantKey,
  namesOfTheTypes,
  usualKey,
} from "chrome-vault/src/words-of-the-types";
import { plain } from "code-checks/values/kind";

const namesOfTheUnits = {
  minute: "분",
  hour: "시간",
  day: "일",
  month: "개월",
  year: "년",
} as const satisfies Record<UnitOfAPeriod, string>;

export const theSettingsChanged = "키 확인 설정이 바뀌었어요";
export const showTheChangedSettings = "바뀐 설정 보기";
export const whatAConfirmationDoes =
  "웹에서 키를 덜 자주 묻도록 바꿨어요. 확인하면 이 기기가 바뀐 설정을 따라요. 그때까지는 더 자주 묻는 쪽을 따라요";
export const keysOfThePerson = "내 개인 키";
export const followTheChangedSettings = "바뀐 설정 따르기";
export const labelOfTheMasterPassword = "마스터 비밀번호";
export const theChangedSettingsAreFollowed = "이제 바뀐 설정을 따라요";
export const theSettingsStay =
  "패스키를 확인하지 못해서 설정을 그대로 두었어요";
export const theSettingsChangedAgain =
  "설정이 다시 바뀌어서 그대로 두었어요. 바뀐 내용을 확인하고 다시 눌러 주세요";

export const periodInWords = ({ count, unit }: Period) =>
  `${plain(count)}${namesOfTheUnits[unit]}` as const;

const timeInWords = (time: TimeOfAKey) =>
  "each" in time ? "쓸 때마다" : periodInWords(time);

const lineOfATime = (
  name: typeof usualKey | typeof importantKey,
  part: PartsThatWait["usual"] | PartsThatWait["important"],
) =>
  part === null
    ? []
    : [
        `${name}: ${timeInWords(part.follows)} → ${timeInWords(part.waits)}` as const,
      ];

export const linesOfWhatWaits = ({
  usual,
  important,
  typesThatBecomeUsual,
}: PartsThatWait) => [
  ...lineOfATime(usualKey, usual),
  ...lineOfATime(importantKey, important),
  ...(typesThatBecomeUsual.length === 0
    ? []
    : [
        `보통 키가 되는 종류: ${typesThatBecomeUsual.map((type) => namesOfTheTypes[type]).join(", ")}` as const,
      ]),
];
