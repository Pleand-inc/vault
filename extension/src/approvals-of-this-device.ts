import { ApprovalsOfADevice } from "chrome-vault/src/approvals";
import { commandsReachedBy } from "chrome-vault/src/commands-of-the-mac";
import { callHost } from "chrome-vault/src/host";
import { messageOfTheApprovalsIn } from "chrome-vault/src/messages-of-the-approvals";
import { showHowManyApprovalsWait } from "chrome-vault/src/number-on-the-icon";
import {
  fileOfThisDevice,
  storageOf,
  wayToAServer,
} from "chrome-vault/src/this-device";

export const APPROVALS_ALARM = "ask-for-the-approvals";
const minutesBetweenTwoAsks = 0.5;

const approvals = new ApprovalsOfADevice({
  ...fileOfThisDevice,
  way: wayToAServer,
  local: storageOf(chrome.storage.local),
  session: storageOf(chrome.storage.session),
  commands: commandsReachedBy(callHost),
  showHowManyWait: showHowManyApprovalsWait,
});

const tell = (error: unknown) => console.error(error);

export function askForTheApprovals() {
  approvals
    .list({
      readsTheMacs: false,
      isAtAnOpening: false,
      readsTheSettings: false,
    })
    .catch(tell);
}

export function beginToAskForTheApprovals() {
  void chrome.alarms.create(APPROVALS_ALARM, {
    periodInMinutes: minutesBetweenTwoAsks,
  });
  askForTheApprovals();
}

export function endToAskForTheApprovals() {
  void chrome.alarms.clear(APPROVALS_ALARM);
  approvals.noneWaits().catch(tell);
}

export function showNoApprovalWithoutAConnection() {
  approvals.lookAtTheConnection().catch(tell);
}

export const answerToAMessageOfTheApprovals = async (message: unknown) =>
  approvals.answerTo(messageOfTheApprovalsIn(message));
