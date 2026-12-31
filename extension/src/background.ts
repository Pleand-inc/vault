import {
  handleAppUpdateMessage,
  isAppUpdateMessage,
} from "chrome-vault/src/app-update";
import {
  APPROVALS_ALARM,
  answerToAMessageOfTheApprovals,
  askForTheApprovals,
  beginToAskForTheApprovals,
  endToAskForTheApprovals,
  showNoApprovalWithoutAConnection,
} from "chrome-vault/src/approvals-of-this-device";
import {
  askForTheLoginOf,
  showTheAskingOf,
  withdrawEachAsking,
  withdrawTheAskingOf,
} from "chrome-vault/src/askings-of-the-tabs";
import { fillCredentials } from "chrome-vault/src/autofill";
import { commandsReachedBy } from "chrome-vault/src/commands-of-the-mac";
import { isTheNameOfAConnection } from "chrome-vault/src/connection";
import {
  passwordBeingSetIn,
  standOfThePassword,
} from "chrome-vault/src/fields-of-a-change";
import { furtherFilesOfThisDevice } from "chrome-vault/src/further-files";
import { HostUnavailableError, callHost } from "chrome-vault/src/host";
import {
  KEY_CHANGE_ALARM,
  changeTheKeys,
  minutesBetweenKeyChanges,
} from "chrome-vault/src/key-changes";
import { tab as tabKind } from "chrome-vault/src/kinds-of-numbers";
import type { Tab } from "chrome-vault/src/kinds-of-numbers";
import { tellsThatTheMarksWereSeen } from "chrome-vault/src/marks-seen";
import {
  MATCH_ALARM,
  giveAServerAndStartAMatch,
  minutesBetweenMatches,
  startAMatch,
} from "chrome-vault/src/matches";
import { isAMessageOfTheApprovals } from "chrome-vault/src/messages-of-the-approvals";
import { entriesInUse } from "chrome-vault/src/moves";
import {
  answerTheCallsOfThePages,
  canAnswerAt,
} from "chrome-vault/src/passkey-calls";
import {
  CHANGE_ALARM,
  changeAPassword,
  closeTheTabsOfTheChanges,
  minutesBetweenChanges,
} from "chrome-vault/src/password-changes";
import {
  SHARE_ALARM,
  ensureListening,
  handleShareMessage,
  isShareMessage,
  stopListening,
} from "chrome-vault/src/share-agent";
import { entryFillability, pageSupport } from "chrome-vault/src/site";
import { startsAMatch } from "chrome-vault/src/state-of-the-match";
import {
  LOCK_ALARM,
  MARK_OF_A_WRITE,
  getSessionDek,
  loadVault,
  lock,
  onLockStateChange,
  touch,
} from "chrome-vault/src/store";
import { checkForUpdate, injectIntoOpenTabs } from "chrome-vault/src/update";
import {
  USES_ALARM,
  readTheUsesWhenAnHourPassed,
  seeTheMarksOfTheKeys,
} from "chrome-vault/src/uses-of-this-device";
import { InvalidVaultError, readEntries } from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";
import { milliseconds } from "code-checks/values/time";

const timeBetweenTwoChecks = milliseconds.of(10_000);

void chrome.storage.session.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === LOCK_ALARM) void lock();
  if (alarm.name === SHARE_ALARM) void ensureListening();
  if (alarm.name === MATCH_ALARM) giveAServerAndStartAMatch();
  if (alarm.name === CHANGE_ALARM) changeAPassword();
  if (alarm.name === KEY_CHANGE_ALARM) changeTheKeys();
  if (alarm.name === APPROVALS_ALARM) askForTheApprovals();
  if (alarm.name === USES_ALARM) readTheUsesWhenAnHourPassed();
});

chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason === "install" || reason === "update") void injectIntoOpenTabs();
});

chrome.idle.onStateChanged.addListener((state) => {
  if (state === "locked") void lock();
});

void chrome.alarms.create(SHARE_ALARM, { periodInMinutes: 1 });
void chrome.alarms.create(MATCH_ALARM, {
  periodInMinutes: minutesBetweenMatches,
});
void chrome.alarms.create(CHANGE_ALARM, {
  periodInMinutes: minutesBetweenChanges,
});
void chrome.alarms.create(KEY_CHANGE_ALARM, {
  periodInMinutes: minutesBetweenKeyChanges,
});
closeTheTabsOfTheChanges();
void ensureListening();
answerTheCallsOfThePages();
onLockStateChange((isUnlocked) => {
  if (isUnlocked) {
    withdrawEachAsking();
    void ensureListening();
    giveAServerAndStartAMatch();
    beginToAskForTheApprovals();
    readTheUsesWhenAnHourPassed();
  } else {
    endToAskForTheApprovals();
    stopListening();
    closeTheTabsOfTheChanges();
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
  const isAWriteOfTheFile = area === "session" && MARK_OF_A_WRITE in changes;
  const isAChangeOfTheConnection =
    area === "local" && Object.keys(changes).some(isTheNameOfAConnection);
  if (isAWriteOfTheFile || isAChangeOfTheConnection) startAMatch();
  if (isAChangeOfTheConnection) showNoApprovalWithoutAConnection();
});

const isInlineMessage = (m: unknown): m is VaultInlineMessage =>
  typeof m === "object" &&
  m !== null &&
  "type" in m &&
  typeof m.type === "string" &&
  m.type.startsWith("inline-");

const isUpdateCheck = (m: unknown) =>
  typeof m === "object" &&
  m !== null &&
  "type" in m &&
  m.type === "update-check";

const isAQuestionOfAPage = (m: unknown) =>
  typeof m === "object" &&
  m !== null &&
  "type" in m &&
  m.type === "passkey-can-answer";

const fromExtensionPage = (sender: chrome.runtime.MessageSender) =>
  sender.url?.startsWith(chrome.runtime.getURL("")) === true;

const errorReply = (err: unknown) => ({
  ok: false,
  error: err instanceof Error ? err.message : String(err),
});

chrome.runtime.onMessage.addListener(
  (message: unknown, sender, reply: (response?: unknown) => void) => {
    if (sender.id !== chrome.runtime.id) return false;
    if (isUpdateCheck(message) && fromExtensionPage(sender)) {
      checkForUpdate().then(reply, () => reply("none"));
      return true;
    }
    if (startsAMatch(message) && fromExtensionPage(sender)) {
      startAMatch();
      reply({ ok: true });
      return false;
    }
    if (isShareMessage(message) && fromExtensionPage(sender)) {
      handleShareMessage(message).then(reply, (err: unknown) =>
        reply(errorReply(err)),
      );
      return true;
    }
    if (isAMessageOfTheApprovals(message) && fromExtensionPage(sender)) {
      answerToAMessageOfTheApprovals(message).then(reply, (err: unknown) =>
        reply(errorReply(err)),
      );
      return true;
    }
    if (tellsThatTheMarksWereSeen(message) && fromExtensionPage(sender)) {
      seeTheMarksOfTheKeys().then(
        () => reply({ ok: true }),
        (err: unknown) => reply(errorReply(err)),
      );
      return true;
    }
    if (isAppUpdateMessage(message) && fromExtensionPage(sender)) {
      handleAppUpdateMessage(message).then(reply, (err: unknown) =>
        reply(errorReply(err)),
      );
      return true;
    }
    if (isAQuestionOfAPage(message)) {
      canAnswerAt(sender.origin).then(reply, () => reply(false));
      return true;
    }
    if (!sender.tab || !isInlineMessage(message)) return false;
    handleInline(message, sender).then(reply, (err: unknown) =>
      reply(errorReply(err)),
    );
    return true;
  },
);

type EntriesFor =
  | { state: "ready"; entries: Entry[] }
  | { state: Exclude<VaultInlineState, "ready">; entries?: undefined };

const fillableIn = (entries: Entry[], pageUrl: string) =>
  entriesInUse(entries).filter((e) => entryFillability(e, pageUrl) === "ok");

const namedWithItsFile = (entry: Entry, vault: string) =>
  ({ ...entry, id: `${vault}/${entry.id}` as const }) satisfies Entry;

async function fillableInTheFurtherFiles(pageUrl: string) {
  const { files } = await furtherFilesOfThisDevice();
  return files.flatMap(({ holder, entries }) =>
    fillableIn(entries, pageUrl).map((entry) =>
      namedWithItsFile(entry, holder.vault),
    ),
  );
}

async function entriesFor(pageUrl: string) {
  const dek = await getSessionDek();
  if (!dek) return { state: "locked" } satisfies EntriesFor;
  let vault;
  try {
    vault = await loadVault();
  } catch (err) {
    if (err instanceof HostUnavailableError)
      return { state: "disconnected" } satisfies EntriesFor;
    throw err;
  }
  if (!vault) return { state: "none" } satisfies EntriesFor;
  let entries: Entry[];
  try {
    entries = await readEntries(vault, dek);
  } catch (err) {
    if (!(err instanceof InvalidVaultError)) throw err;
    await lock();
    return { state: "locked" } satisfies EntriesFor;
  }
  return {
    state: "ready",
    entries: [
      ...fillableIn(entries, pageUrl),
      ...(await fillableInTheFurtherFiles(pageUrl)),
    ],
  } satisfies EntriesFor;
}

const candidatesFor = (entries: Entry[], now: Date) =>
  entries
    .toSorted((a, b) => (a.title ?? "").localeCompare(b.title ?? "", "ko"))
    .flatMap((entry) => {
      const { id, title = "", username = "" } = entry;
      const present = { id, title, username } satisfies VaultCandidate;
      return standOfThePassword(entry, now) === "unsure"
        ? [
            present,
            {
              ...present,
              title: `${title} (새 비밀번호)` as const,
              fillsTheNewPassword: true,
            } satisfies VaultCandidate,
          ]
        : [present];
    });

async function whatAPressDoesOnALockedVault() {
  const connection = await commandsReachedBy(callHost).held();
  return connection?.device ? "asks-a-device" : "locked";
}

async function answerAboutTheAskingOf(
  tab: Tab,
  origin: string,
  message: Extract<
    VaultInlineMessage,
    { type: "inline-ask" | "inline-withdraw" | "inline-shown-again" }
  >,
) {
  switch (message.type) {
    case "inline-ask":
      if (await getSessionDek())
        return { ok: false, state: "ready" } satisfies VaultInlineResult;
      askForTheLoginOf({ tab, origin });
      break;
    case "inline-withdraw":
      withdrawTheAskingOf(tab);
      break;
    case "inline-shown-again":
      showTheAskingOf(tab);
      break;
  }
  return { ok: true } satisfies VaultInlineResult;
}

async function handleInline(
  message: VaultInlineMessage,
  sender: chrome.runtime.MessageSender,
) {
  const pageUrl = sender.url;
  if (!pageUrl || pageSupport(pageUrl) !== "ok")
    return { ok: false, state: "unsupported" } satisfies VaultInlineStatus;

  switch (message.type) {
    case "inline-status": {
      if (
        (await checkForUpdate({ throttleMs: timeBetweenTwoChecks })) ===
        "reload"
      ) {
        return { ok: false, state: "reloading" } satisfies VaultInlineStatus;
      }
      const { state, entries = [] } = await entriesFor(pageUrl);
      const candidates = candidatesFor(entries, new Date());
      return {
        ok: true,
        state:
          state === "locked" ? await whatAPressDoesOnALockedVault() : state,
        candidates,
      } satisfies VaultInlineStatus;
    }
    case "inline-fill": {
      const { state, entries = [] } = await entriesFor(pageUrl);
      if (state !== "ready")
        return { ok: false, state } satisfies VaultInlineResult;
      const entry = entries.find((e) => e.id === message.entryId);
      const password =
        message.withTheNewPassword === true
          ? entry && passwordBeingSetIn(entry)?.password
          : entry?.password;
      if (!entry || password === undefined)
        return { ok: false, reason: "no-match" } satisfies VaultInlineResult;
      const tabId = sender.tab?.id;
      if (tabId === undefined)
        return { ok: false, reason: "no-tab" } satisfies VaultInlineResult;
      const [injection] = await chrome.scripting.executeScript({
        target: {
          tabId,
          frameIds: sender.frameId === undefined ? undefined : [sender.frameId],
        },
        func: fillCredentials,
        args: [new URL(pageUrl).origin, entry.username ?? "", password],
      });
      await touch();
      return (
        injection?.result ??
        ({ ok: false, reason: "no-result" } satisfies VaultInlineResult)
      );
    }
    case "inline-unlock":
      await chrome.action.openPopup();
      return { ok: true } satisfies VaultInlineResult;
    case "inline-ask":
    case "inline-withdraw":
    case "inline-shown-again":
      return sender.tab?.id === undefined
        ? ({ ok: false, reason: "no-tab" } satisfies VaultInlineResult)
        : answerAboutTheAskingOf(
            tabKind.of(sender.tab.id),
            new URL(pageUrl).origin,
            message,
          );
    default:
      return undefined;
  }
}
