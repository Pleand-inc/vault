import { messages, whenAdded } from "chrome-vault/src/account-words";

export const noPasskeyIsAdded = "추가한 패스키가 없어요";
export const remove = "지우기";
export const thePasskeyIsNotUsable =
  "나중에 추가한 패스키와 도메인이 달라서 지금은 쓸 수 없어요";
export const thePasskeyIsAdded = "패스키를 추가했어요";
export const theVaultIsOpen = "금고를 열었어요";
export const thePasskeyMayBeDeleted =
  "이 기기에 만들어진 패스키는 금고에서 쓰지 않으니, 기기의 비밀번호 목록에서 지워도 돼요";

export const reasonsOfNoAddition = {
  alreadyAdded: "이 기기의 패스키는 이미 추가했어요",
  noOutput: "이 기기의 패스키로는 금고를 열 수 없어요",
  notGiven: "패스키를 확인하지 못했어요. 다시 시도해 주세요",
  fault: messages.fault,
  locked:
    "금고가 잠겨서 패스키를 추가하지 않았어요. 금고를 연 뒤에 다시 시도해 주세요",
} as const;

export const reasonsOfNoOpening = {
  opensNothing: "이 패스키로는 금고를 열 수 없어요. 다른 방법으로 열어 주세요",
  notGiven: "패스키를 확인하지 못해서 금고가 잠겨 있어요. 다시 시도해 주세요",
  fault: messages.fault,
} as const;

export const questionOfAPasskeyToRemove =
  "이 패스키를 지울까요? 지우면 이 패스키로 금고를 열 수 없고, 되돌릴 수 없어요";
export const thePasskeyIsRemoved = "패스키를 지웠어요";
export const thePasskeyIsRemovedHereAlone =
  "패스키를 지웠어요. 이 기기의 연결이 끊겨서 회사 계정에는 남아 있어요";
export const theServerOfThePasskeyIsNotKnown =
  "회사 서버 주소를 몰라서 지우지 못했어요. '회사 계정'에서 서버 주소를 넣은 뒤에 다시 지워 주세요";
export const thePasskeyHasToStay =
  "마스터 비밀번호가 없어서 이 패스키는 지울 수 없어요. 마스터 비밀번호를 먼저 만들어 주세요";

export const removeTheMasterPassword = "마스터 비밀번호 없애기";
export const questionOfTheMasterPassword =
  "마스터 비밀번호를 없앨까요? 금고는 패스키나 복구 키로만 열리고, 터미널에서는 복구 키를 물어요";
export const theMasterPasswordIsRemoved =
  "마스터 비밀번호를 없앴어요. 전에 받은 백업 파일은 그때의 마스터 비밀번호로 열려요";
export const theMasterPasswordStays =
  "패스키를 확인하지 못해서 마스터 비밀번호를 그대로 두었어요";

export const theRecoveryKeyStays =
  "패스키를 확인하지 못해서 복구 키를 그대로 두었어요";
export const theRecoveryKeyStaysOnALockedVault =
  "금고가 잠겨서 복구 키를 그대로 두었어요. 금고를 연 뒤에 다시 시도해 주세요";

export const makeAVaultWithAPasskey = "패스키로 금고 만들기";
export const nameTheServerFirst =
  "회사 서버 주소를 먼저 넣어 주세요. 회사 서버가 없으면 위에서 마스터 비밀번호로 금고를 만들어 주세요";
export const makeThePasskey = "패스키 만들기";
export const theRecoveryKeyOfAVaultWithAPasskey =
  "패스키를 쓸 수 없을 때 금고를 여는 유일한 방법이에요. 완료를 눌러야 금고가 만들어져요";
export const theVaultIsMade =
  "금고를 만들었어요. 금고를 연 채 사이트에 로그인하면 저장할지 물어요. 그 사이트에서 도구 모음의 Chrome Vault 아이콘을 눌러 직접 추가할 수도 있어요";
export const thereIsAVaultAlready = "이미 금고가 있어서 새로 만들지 않았어요";

export const makeAMasterPassword = "복구 키로 마스터 비밀번호 만들기";
export const linkToAForgottenPassword =
  "비밀번호를 잊으셨나요? 복구 키로 재설정";

export const recoveryOfAForgottenPassword = {
  heading: "비밀번호를 잊었을 때 — 복구 키로 재설정",
  button: "비밀번호 재설정",
} as const;

export const recoveryWithoutAMasterPassword = {
  heading: makeAMasterPassword,
  button: "마스터 비밀번호 만들기",
} as const;

export const theBackupIsRestored =
  "백업을 복원했어요. 패스키나 복구 키로 금고를 열어 주세요";
export const notTheRecoveryKeyOfTheBackup = "이 백업의 복구 키가 아니에요";

export const nameOfTheUserOn = (device: string) => `${device} 금고` as const;

export const sentenceOfTheAddition = (added: Date, now: Date) =>
  `${whenAdded(added, now)} 추가` as const;
