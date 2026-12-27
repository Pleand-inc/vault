import { lastChangeIn } from "chrome-vault/src/fields-of-a-change";
import {
  failureOfAKeyIn,
  isStillBeingMade,
  keyBeingMadeIn,
} from "chrome-vault/src/fields-of-a-key-change";
import { hasAKeyThatWasNotEnded } from "chrome-vault/src/keys-at-the-issuer";
import {
  KeysOfTheFile,
  servedChangeOfTheKey,
} from "chrome-vault/src/keys-to-change";
import type { IssuersOfADevice } from "chrome-vault/src/keys-to-change";
import type { Entry } from "chrome-vault/src/vault";
import {
  theDeviceIsNotConnected,
  theFirstChangeComes,
  theLastChange,
  triesAgain,
} from "chrome-vault/src/words-of-a-change";

export interface PlaceOfTheKeys {
  entries: Entry[];
  issuers: IssuersOfADevice | null;
  isConnected: boolean;
}

export const labelOfTheKeyChange = "키 자동 변경";
export const descriptionOfTheKeyChange =
  "금고가 열려 있을 때 새 키로 바꿔요. 금고 밖에서도 쓰는 키라면 안 함으로 두세요";
export const endTheKeyYouUsedBefore = "전에 쓰던 키를 지워 주세요";

const theVaultCouldNotEndTheKey =
  "전에 쓰던 키를 금고가 끝내지 못했어요. 키를 만든 서비스에서 지워 주세요";
const isChanging = "지금 새 키로 바꾸고 있어요";
const anotherEntryHoldsTheValue =
  "값이 같은 항목이 또 있어서 바꾸지 않아요. 하나만 남겨 주세요";
const noMaker =
  "이 키의 계정에서 새 키를 만들 발급용 키가 없어요. 터미널에서 vault key add --vault --maker로 넣어 주세요";
const theKeyIsRefused = "서비스가 지금 키를 받지 않아요. 새 키를 넣어 주세요";

export const whatIsLeftOfAKey = (entry: Entry) =>
  hasAKeyThatWasNotEnded(entry) ? theVaultCouldNotEndTheKey : null;

export function howTheChangeOfAKeyStands(
  key: Entry,
  { entries, issuers, isConnected }: PlaceOfTheKeys,
  now: Date,
) {
  const change = servedChangeOfTheKey(key, issuers);
  if (change === null || issuers === null) return null;
  const being = keyBeingMadeIn(key);
  if (being !== null && isStillBeingMade(being, now)) return isChanging;
  const keys = new KeysOfTheFile(entries, issuers);
  if (keys.isUsedBesides(key)) return anotherEntryHoldsTheValue;
  if (!isConnected) return theDeviceIsNotConnected;
  const failure = failureOfAKeyIn(key);
  if (
    keys.makersAt(change.issuer, key).length === 0 ||
    failure?.why === "no-maker"
  )
    return noMaker;
  if (failure?.why === "key-refused") return theKeyIsRefused;
  if (failure !== null) return triesAgain({ at: failure.at }, now);
  const last = lastChangeIn(key);
  return last === null ? theFirstChangeComes : theLastChange(last, now);
}
