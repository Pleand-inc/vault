import {
  countOfApprovals,
  countOfEntriesNotSeen,
  countOfKeysWithAMark,
} from "chrome-vault/src/kinds-of-numbers";
import type {
  CountOfApprovals,
  CountOfEntries,
  CountOfKeysWithAMark,
} from "chrome-vault/src/kinds-of-numbers";
import { z } from "chrome-vault/src/schemas";
import { plain } from "code-checks/values/kind";

const nameOfTheEntriesNotSeen = "unseenReceived";
const nameOfTheApprovalsThatWait = "approvals-that-wait";
const nameOfTheKeysWithANewMark = "keys-with-a-new-mark";
const colorBehindTheNumber = "#4f46e5";
const none = countOfApprovals.of(0);

const countsOfTheAccounts = z.record(
  z.string(),
  z.unknown().refine(countOfApprovals.is),
);

async function entriesNotSeen() {
  const { [nameOfTheEntriesNotSeen]: kept } = await chrome.storage.local.get(
    nameOfTheEntriesNotSeen,
  );
  return countOfEntriesNotSeen.is(kept) ? plain(kept) : 0;
}

async function approvalsThatWaitAtEachAccount() {
  const { [nameOfTheApprovalsThatWait]: kept } =
    await chrome.storage.session.get(nameOfTheApprovalsThatWait);
  return countsOfTheAccounts.safeParse(kept).data ?? {};
}

async function approvalsThatWait() {
  let sum = 0;
  for (const count of Object.values(await approvalsThatWaitAtEachAccount()))
    sum += plain(count);
  return sum;
}

async function keysWithANewMark() {
  const { [nameOfTheKeysWithANewMark]: kept } = await chrome.storage.local.get(
    nameOfTheKeysWithANewMark,
  );
  return countOfKeysWithAMark.is(kept) ? plain(kept) : 0;
}

async function drawTheNumber() {
  const shown =
    (await approvalsThatWait()) ||
    (await entriesNotSeen()) ||
    (await keysWithANewMark());
  if (shown > 0)
    await chrome.action.setBadgeBackgroundColor({
      color: colorBehindTheNumber,
    });
  await chrome.action.setBadgeText({ text: shown > 0 ? String(shown) : "" });
}

let lastChange = Promise.resolve();

function inTurn(change: () => Promise<void>) {
  const changed = lastChange.then(change);
  lastChange = changed.catch(() => undefined);
  return changed;
}

export const countFurtherEntriesNotSeen = (received: CountOfEntries) =>
  inTurn(async () => {
    const next = (await entriesNotSeen()) + plain(received);
    await chrome.storage.local.set({ [nameOfTheEntriesNotSeen]: next });
    await drawTheNumber();
  });

export const forgetTheEntriesNotSeen = () =>
  inTurn(async () => {
    await chrome.storage.local.remove(nameOfTheEntriesNotSeen);
    await drawTheNumber();
  });

export const showHowManyApprovalsWait = (
  account: string,
  count: CountOfApprovals,
) =>
  inTurn(async () => {
    const kept = await approvalsThatWaitAtEachAccount();
    if (count === (kept[account] ?? none)) return;
    await chrome.storage.session.set({
      [nameOfTheApprovalsThatWait]: { ...kept, [account]: count },
    });
    await drawTheNumber();
  });

export const forgetTheApprovalsThatWait = () =>
  inTurn(async () => {
    await chrome.storage.session.remove(nameOfTheApprovalsThatWait);
    await drawTheNumber();
  });

export const showHowManyKeysGotAMark = (count: CountOfKeysWithAMark) =>
  inTurn(async () => {
    const next = plain(count);
    if (next === (await keysWithANewMark())) return;
    await chrome.storage.local.set({ [nameOfTheKeysWithANewMark]: next });
    await drawTheNumber();
  });
