import type {
  CountOfEntries,
  CountOfKeys,
} from "chrome-vault/src/kinds-of-numbers";
import { plain } from "code-checks/values/kind";

export const titleOfThePage = "회사 계정";

export const headingOfTheConnection = "회사 계정에 연결";
export const labelOfTheServer = "회사 서버 주소";
export const descriptionOfTheServer = "회사 금고 사이트의 주소를 넣어 주세요";
export const findTheServer = "서버 찾기";
export const noAddressOfAServer = "주소를 확인해 주세요. 예: vault.example.com";
export const noServerAtTheAddress =
  "이 주소에서 회사 서버를 찾지 못했어요. 주소를 확인하거나 잠시 뒤에 다시 시도해 주세요";
export const changeTheServer = "서버 주소 바꾸기";
export const theServerIsAskedOnceMore =
  "회사 서버 주소를 한 번 다시 넣어 주세요. 연결과 항목은 그대로 있어요";
export const connectToThisServer = "이 서버에 연결";
export const askForACode = "코드 받기";
export const labelOfTheCode = "메일로 온 코드";
export const connect = "연결";
export const askForANewCode = "코드 다시 받기";
export const changeTheAddress = "메일 주소 바꾸기";
export const sentenceOfANewCode = "코드를 다시 보냈어요";
export const waiting = "확인하는 중이에요";

export const connectByAPasskey = "패스키로 연결";
export const headingOfTheConnectionKey = "연결 키 입력";
export const labelOfTheConnectionKey = "연결 키";
export const descriptionOfTheConnectionKey =
  "보관한 연결 키나, 연결된 기기에서 만든 일회용 키예요";
export const howToGetAOneTimeKey =
  "연결된 기기의 계정 페이지에서 '다른 기기 연결하기'를 눌러 일회용 키를 만들어 주세요";

export const headingOfTheOneTimeKey = "일회용 키";
export const sentenceOfTheOneTimeKey =
  "새 기기의 연결 키 칸에 이 키를 넣어 주세요. 10분 동안 한 번 쓸 수 있어요";
export const theOneTimeKeyIsCopied = "일회용 키를 복사했어요";
export const close = "닫기";

export const headingOfTheKeyToKeep = "연결 키를 보관해 주세요";
export const sentenceOfTheKeyToKeep =
  "다른 기기를 연결할 때 이 키를 넣어요. 이 화면을 닫으면 다시 볼 수 없어요";
export const copy = "복사";
export const saveAsAFile = "파일로 저장";
export const theKeyIsCopied = "연결 키를 복사했어요";
export const theKeyIsKept = "연결 키를 보관했어요";
export const done = "완료";
export const nameOfTheFileOfAConnectionKey = "vault-connection-key.txt";

export const headingOfTheDevices = "연결된 기기";
export const thisDevice = "이 기기";
export const deviceThatIsNotSealed = "확인되지 않은 기기";
export const end = "연결 끊기";
export const cancel = "취소";
export const connectAFurtherAccount = "다른 계정 연결하기";
export const headingOfTheOtherAccounts = "이 금고의 다른 계정";
export const accountWithoutAConnection = "연결하지 않은 계정";
export const anAccountDoesNotOpen =
  "열지 못한 계정이 있어서 그 계정의 항목은 보이지 않아요";
export const theMovedEntryIsLeft =
  "옮긴 항목이 전 계정에도 남아 있어요. 전 계정의 항목을 삭제해 주세요";
export const connectAFurtherDevice = "다른 기기 연결하기";
export const drawANewKey = "연결 키 새로 만들기";
export const theKeyIsNotKept = "연결 키를 아직 보관하지 않았어요";
export const questionOfANewKey =
  "연결 키를 새로 만들까요? 전에 보관한 키는 쓸 수 없게 돼요";
export const questionOfTheEndOfThisDevice =
  "이 기기의 연결을 끊을까요? 다시 쓰려면 연결 키로 새로 연결해야 해요";
export const questionOfTheEndOfTheLastDevice =
  "이 기기의 연결을 끊을까요? 보관한 연결 키가 없어서, 끊으면 이 계정에 다시 연결할 수 없어요";
export const questionOfTheEndOfTheLastDeviceWithAPasskey =
  "이 기기의 연결을 끊을까요? 다시 쓰려면 패스키로 새로 연결해야 해요";

export const headingOfTheMacs = "명령을 연결한 Mac";
export const thisMac = "이 Mac";
export const macThatIsNotConfirmed = "확인되지 않은 Mac";
export const connectTheCommands = "이 Mac의 명령 연결하기";
export const theCommandsAreConnected = "이 Mac의 명령을 연결했어요";
export const questionOfAnotherAccount =
  "이 Mac의 명령을 이 계정에 연결할까요? 지금 연결된 다른 계정에서는 끊겨요";
export const connectAfterTheQuestion = "연결하기";

export const messagesOfTheMacs = {
  notConnected:
    "이 Mac의 명령을 연결하지 못했어요. 잠시 뒤에 다시 시도해 주세요",
  tooManyMacs:
    "명령을 연결한 Mac이 이미 10대예요. 쓰지 않는 Mac의 연결을 끊고 다시 시도해 주세요",
} as const;

export const allowKeys = "키 허용";
export const save = "저장";
export const headingOfTheKeysOfAMac = (name: string) =>
  `${name}에 키 허용` as const;
export const sentenceOfTheKeysOfAMac = (name: string) =>
  `고른 키는 ${name}의 명령이 승인 없이 바로 써요` as const;
export const headingOfTheValues = "주소 없는 값";
export const sentenceOfTheKeysThatAreAsked =
  "쓸 때마다 묻는 중요한 키는 여기에 없어요";
export const thereIsNoKeyToAllow =
  "허용할 수 있는 키가 없어요. 금고에 보통 키를 넣으면 여기에서 고를 수 있어요";
export const passwordForAnAddition = "새 키를 허용하려면 넣어 주세요";
export const messagesOfTheKeysOfAMac = {
  notOffered: "이 서버에서는 아직 키를 허용할 수 없어요",
  noPasskey: "패스키를 확인하지 못해서 저장하지 않았어요",
  notWhole: "일부 키를 저장하지 못했어요. 잠시 뒤에 다시 시도해 주세요",
} as const;
export const sentenceOfTheAllowedKeys = (name: string, count: CountOfKeys) =>
  plain(count) === 0
    ? (`저장했어요. ${name}에 허용한 키가 없어요` as const)
    : (`저장했어요. ${name}에 허용한 키가 ${plain(count)}개예요` as const);

export const questionOfTheEndOfAMac = (name: string) =>
  `${name}의 명령 연결을 끊을까요? 다시 쓰려면 그 Mac에서 새로 연결해야 해요` as const;

export const sentenceOfTheEndOfAMac = (name: string) =>
  `${name}의 명령 연결을 끊었어요` as const;

export const sentenceOfTheMacsOf = (name: string) =>
  `${name}에서 연결한 Mac의 명령도 함께 끊겨요` as const;

export const sentenceOfTheMacsThatMayBeOf = (name: string) =>
  `${name}에서 연결한 Mac이 있으면 그 명령도 함께 끊겨요` as const;

export const theConnectionEnded = "이 기기의 연결이 끊겼어요";
export const theConnectionOfAnAccountEnded = (name: string) =>
  `${theConnectionEnded} (${name})` as const;
export const connectAgain = "다시 연결";

export const theVaultIsLocked =
  "금고가 잠겨 있어요. 금고를 연 뒤에 이 페이지를 다시 열어 주세요";
export const thereIsNoVault = "금고를 먼저 만들어 주세요";
export const settingsOfTheVault = "금고 설정";

export const messages = {
  noCode: "메일로 온 코드를 입력해 주세요",
  wrongCode: "코드가 맞지 않거나 시간이 지났어요. 코드를 다시 받아 주세요",
  ticketRanOut: "코드를 확인한 지 오래됐어요. 코드를 다시 받아 주세요",
  wrongConnectionKey: "연결 키가 맞지 않아요. 보관한 키를 다시 확인해 주세요",
  wrongOneTimeKey:
    "일회용 키가 맞지 않거나 시간이 지났어요. 연결된 기기에서 새로 만들어 주세요",
  keyOfAnotherAccount:
    "이 계정의 연결 키가 아니에요. 연결된 기기에서 연결 키를 새로 만든 뒤에 다시 시도해 주세요",
  passkeyNotGiven:
    "패스키를 확인하지 못했어요. 다시 시도하거나 연결 키를 넣어 주세요",
  passkeyOfAnotherAccount:
    "이 패스키로는 이 계정에 연결할 수 없어요. 연결 키를 넣어 주세요",
  accountThatIsThere: "이미 있는 계정이에요. 아래 목록에서 골라 주세요",
  keepTheKeyFirst: "연결 키를 보관한 뒤에 눌러 주세요",
  anotherDeviceDrewAKey:
    "다른 기기에서 연결 키를 먼저 바꿨어요. 다시 시도해 주세요",
  askedTooOften: "코드를 너무 자주 요청했어요. 잠시 뒤에 다시 시도해 주세요",
  away: "지금 연결할 수 없어요. 잠시 뒤에 다시 시도해 주세요",
  fault: "문제가 생겼어요. 잠시 뒤에 다시 시도해 주세요",
} as const;

export const labelOfTheAddress = (domain?: string) =>
  domain === undefined ? "메일 주소" : "회사 메일";

export const descriptionOfTheAddress = (domain?: string) =>
  domain === undefined
    ? "이 주소로 코드를 보내요"
    : (`@${domain} 메일로 코드를 보내요` as const);

export const addressThatIsNotTaken = (domain?: string) =>
  domain === undefined
    ? "메일 주소를 확인해 주세요"
    : (`@${domain} 메일을 입력해 주세요` as const);

export const sentenceOfTheSentCode = (address: string) =>
  `${address}로 코드를 보냈어요` as const;

export const sentenceOfTheFixedAddress = (address: string) =>
  `${address}로 코드를 보내요` as const;

export const questionOfTheEndOf = (name: string) =>
  `${name}의 연결을 끊을까요? 끊으면 되돌릴 수 없어요` as const;

export const sentenceOfTheEndOf = (name: string) =>
  `${name}의 연결을 끊었어요` as const;

const minute = 60;
const hour = 60 * minute;
const day = 24 * hour;
const daysToldFromNow = 30;

export function dateOf(moment: Date, now: Date) {
  const date = `${moment.getMonth() + 1}월 ${moment.getDate()}일` as const;
  if (moment.getFullYear() === now.getFullYear()) return date;
  return `${moment.getFullYear()}년 ${date}` as const;
}

export function timeOfDayOf(moment: Date) {
  const hours = moment.getHours();
  const half = hours < 12 ? "오전" : "오후";
  const minutes = moment.getMinutes();
  const time = `${half} ${hours % 12 || 12}시` as const;
  return minutes === 0 ? time : (`${time} ${minutes}분` as const);
}

export const dateAndTimeOf = (moment: Date, now: Date) =>
  `${dateOf(moment, now)} ${timeOfDayOf(moment)}` as const;

export function whenAdded(added: Date, now: Date) {
  const seconds = Math.floor((now.getTime() - added.getTime()) / 1000);
  if (seconds < minute) return "방금";
  if (seconds < hour) return `${Math.floor(seconds / minute)}분 전` as const;
  if (seconds < day) return `${Math.floor(seconds / hour)}시간 전` as const;
  if (seconds < daysToldFromNow * day)
    return `${Math.floor(seconds / day)}일 전` as const;
  return dateOf(added, now);
}

export function nameOfADeviceOn(os: string) {
  if (os === "mac") return "Mac";
  if (os === "win") return "Windows";
  return "Chrome";
}

export const headingOfTheEntries = "항목";
export const theEntriesAreBeingMatched = "항목을 계정과 맞추고 있어요";
export const noEntryIsKept = "아직 보관한 항목이 없어요";
export const theEntriesWereNotMatched =
  "항목을 계정과 맞추지 못했어요. 잠시 뒤에 다시 맞춰요";

export const sentenceOfTheKeptEntries = (count: CountOfEntries) =>
  `항목 ${plain(count)}개를 계정에 보관하고 있어요` as const;

export const sentenceOfTheEntriesOverTheSize = (count: CountOfEntries) =>
  `항목 ${plain(count)}개는 너무 커서 계정에 두지 못했어요. 메모를 줄이면 다음에 올라가요` as const;

export const sentenceOfTheEntriesNotRead = (count: CountOfEntries) =>
  `계정의 항목 ${plain(count)}개는 이 기기에서 읽지 못했어요` as const;

export const unknownCompany = "알 수 없는 회사";
export const labelOfAFingerprint = "확인 글자";
export const approve = "승인";
export const headingOfTheDevicesThatWait = "승인을 기다리는 기기";
export const compareWithThePageOfTheDevice =
  "의심스러우면 그 기기의 계정 페이지에 보이는 확인 글자와 같은지 비교해 주세요";
export const compareWithThePageOfAnAdmin =
  "의심스러우면 관리자 화면의 확인 글자와 같은지 비교해 주세요";
export const approveOnThisDevice = "이 기기에서 승인하기";
export const nobodyApprovesButThisDeviceMay =
  "이 회사에 승인하는 기기가 없어요. 이 기기에서 승인하게 하면 다른 기기는 모두 다시 승인을 받아야 해요";
export const questionOfApprovingOnThisDevice =
  "이 기기에서 승인할까요? 다른 기기는 이 기기를 받아들이고 다시 승인을 받아야 바뀐 항목을 받아요";
export const thisDeviceApprovesNow = "이제 이 기기에서 승인해요";
export const accept = "받아들이기";
export const anotherDeviceApprovesNow =
  "승인하는 기기가 바뀌었어요. 관리자 화면의 확인 글자와 같을 때만 받아들여 주세요";
export const theNewRootIsAccepted = "새로 승인하는 기기를 받아들였어요";
export const mayNotManageTheCompany =
  "이 회사를 관리하는 권한이 없어요. 권한을 확인한 뒤에 다시 시도해 주세요";

export const memberWith = (address: string | null) =>
  address ?? "주소를 알 수 없는 멤버";

export const deviceOfAMember = (address: string | null) =>
  `${memberWith(address)}의 기기` as const;

export const sentenceOfAnApproval = (address: string | null) =>
  `${deviceOfAMember(address)}를 승인했어요` as const;

export const headingOfTheDevicesOfACompany = "회사의 기기";
export const labelOfTheRootToCompare =
  "승인하는 기기를 받아들일 때 비교할 확인 글자";
export const endInACompany = "끊기";

export const questionOfTheEndInACompany = (address: string | null) =>
  `${deviceOfAMember(address)}를 이 회사에서 끊을까요? 그 기기에서 회사 항목이 지워지고, 되돌릴 수 없어요` as const;

export const sentenceOfTheEndInACompany = (address: string | null) =>
  `${deviceOfAMember(address)}를 끊었어요` as const;

export const noOtherDeviceApproves = (company: string, device: string) =>
  `${company}에서 승인하는 기기가 ${device}뿐이에요. 끊으면 새 기기를 정하고 모두 다시 승인을 받아야 해요` as const;

export const noOtherDeviceHoldsTheKey = (company: string, device: string) =>
  `${company}의 항목을 여는 키가 ${device}에만 있어요. 끊으면 이 회사의 항목을 아무도 열 수 없어요` as const;

export const theNeedOfTheCompaniesIsNotKnown =
  "회사에 꼭 필요한 기기인지 지금 확인하지 못했어요";

export const sentenceOfTheSharedEntries = (count: CountOfEntries) =>
  `항목 ${plain(count)}개를 함께 쓰고 있어요` as const;

export const sentenceOfTheSharedEntriesOverTheSize = (count: CountOfEntries) =>
  `항목 ${plain(count)}개는 너무 커서 회사에 두지 못했어요. 메모를 줄이면 다음에 올라가요` as const;

export const sentenceOfTheSharedEntriesNotRead = (count: CountOfEntries) =>
  `회사의 항목 ${plain(count)}개는 이 기기에서 읽지 못했어요` as const;

export const sentenceOfTheRemovedEntries = (
  company: string | null,
  count: CountOfEntries,
) =>
  `${company ?? unknownCompany}의 항목 ${plain(count)}개를 이 기기에서 지웠어요. 이 기기가 그 회사에서 빠졌어요` as const;

export const sentenceOfTheEntriesKeptAsOnesOfThePerson = (
  company: string | null,
  count: CountOfEntries,
) =>
  `${company ?? unknownCompany}에 아직 보내지 않은 항목 ${plain(count)}개는 개인 항목으로 남겼어요` as const;

export const sentencesOfACompany = {
  "refuses-the-state":
    "승인하는 기기의 정보가 전과 달라서 회사 항목을 맞추지 않아요. 관리자에게 알려 주세요",
  "enrollment-ended":
    "이 기기는 이 회사의 항목을 쓸 수 없어요. 다시 쓰려면 이 기기의 연결을 끊고 새로 연결해 주세요",
  stopped: "회사 항목을 맞추지 못했어요. 잠시 뒤에 다시 맞춰요",
  "keeps-no-root": "이 회사의 관리자가 기기를 연결하면 승인을 받을 수 있어요",
  "not-enrolled":
    "이 계정의 다른 기기에서 금고를 열면 이 기기도 회사 항목을 쓸 수 있어요. 그 기기를 더 쓰지 않으면 위 목록에서 연결을 끊어 주세요",
  "nobody-approves":
    "이 회사에 승인하는 기기가 없어요. 관리자가 승인할 기기를 정하면 승인을 받을 수 있어요",
  waits: "관리자의 승인을 기다리고 있어요",
  "holds-no-key":
    "회사 항목을 여는 키를 기다리고 있어요. 이 회사의 항목을 쓰는 다른 기기에서 금고를 열면 받아요",
  shares: "아직 함께 쓰는 항목이 없어요",
} as const;

export const titleOfAChangeOn = (title: string | undefined, device: string) =>
  [title ?? "", `(${device}에서 바꾼 것)` as const]
    .filter((part) => part !== "")
    .join(" ");
