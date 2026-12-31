import {
  ApprovalsOfADevice,
  answerWithoutAFile,
  locked,
} from "chrome-vault/src/approvals";
import { commandsReachedBy } from "chrome-vault/src/commands-of-the-mac";
import {
  furtherFileOfThisDevice,
  furtherFilesOfThisDevice,
} from "chrome-vault/src/further-files";
import type { FurtherFile } from "chrome-vault/src/further-files";
import { callHost } from "chrome-vault/src/host";
import { messageOfTheApprovalsIn } from "chrome-vault/src/messages-of-the-approvals";
import { NumberOfThoseThatWait } from "chrome-vault/src/number-of-those-that-wait";
import {
  forgetTheApprovalsThatWait,
  showHowManyApprovalsWait,
} from "chrome-vault/src/number-on-the-icon";
import {
  fileOfThisDevice,
  storageOf,
  wayToAServer,
} from "chrome-vault/src/this-device";

export const APPROVALS_ALARM = "ask-for-the-approvals";
const minutesBetweenTwoAsks = 0.5;
const nameOfTheFirst = "first";

type Act = (approvals: ApprovalsOfADevice) => Promise<unknown>;

const numbers = new Map<string, NumberOfThoseThatWait>();

function numberOf(account: string) {
  const held = numbers.get(account);
  if (held !== undefined) return held;
  const number = new NumberOfThoseThatWait((count) =>
    showHowManyApprovalsWait(account, count),
  );
  numbers.set(account, number);
  return number;
}

const approvalsOfTheFirst = new ApprovalsOfADevice({
  ...fileOfThisDevice,
  way: wayToAServer,
  local: storageOf(chrome.storage.local),
  session: storageOf(chrome.storage.session),
  commands: commandsReachedBy(callHost),
  number: numberOf(nameOfTheFirst),
});

const approvalsIn = ({ holder, ...file }: FurtherFile) =>
  new ApprovalsOfADevice({
    ...file,
    way: wayToAServer,
    local: storageOf(chrome.storage.local),
    commands: commandsReachedBy(callHost, holder.vault),
    number: numberOf(holder.vault),
  });

const tell = (error: unknown) => console.error(error);

async function inEachFurtherFile(act: Act) {
  const { files } = await furtherFilesOfThisDevice();
  for (const file of files) act(approvalsIn(file)).catch(tell);
}

function inEachFile(act: Act) {
  act(approvalsOfTheFirst).catch(tell);
  inEachFurtherFile(act).catch(tell);
}

export function askForTheApprovals() {
  inEachFile((approvals) =>
    approvals.list({
      readsTheMacs: false,
      isAtAnOpening: false,
      readsTheSettings: false,
    }),
  );
}

export function beginToAskForTheApprovals() {
  void chrome.alarms.create(APPROVALS_ALARM, {
    periodInMinutes: minutesBetweenTwoAsks,
  });
  askForTheApprovals();
}

export function endToAskForTheApprovals() {
  void chrome.alarms.clear(APPROVALS_ALARM);
  for (const number of numbers.values()) number.none().catch(tell);
  forgetTheApprovalsThatWait().catch(tell);
}

export function showNoApprovalWithoutAConnection() {
  inEachFile((approvals) => approvals.lookAtTheConnection());
}

export async function answerToAMessageOfTheApprovals(told: unknown) {
  const message = messageOfTheApprovalsIn(told);
  if (message.furtherVault === null)
    return approvalsOfTheFirst.answerTo(message);
  const read = await furtherFileOfThisDevice(message.furtherVault);
  if (read.kind === "locked") return locked;
  return read.kind === "open"
    ? approvalsIn(read.file).answerTo(message)
    : answerWithoutAFile(message);
}
