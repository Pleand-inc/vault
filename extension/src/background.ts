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
import { fillCredentials, fillTheNewPassword } from "chrome-vault/src/autofill";
import { answerWithTheUses } from "chrome-vault/src/computers-with-uses";
import { isAnAccountConnected } from "chrome-vault/src/connected-accounts-of-the-mac";
import { isTheNameOfAConnection } from "chrome-vault/src/connection";
import {
  passwordBeingSetIn,
  standOfThePassword,
} from "chrome-vault/src/fields-of-a-change";
import {
  KEY_CHANGE_ALARM,
  changeTheKeys,
  minutesBetweenKeyChanges,
} from "chrome-vault/src/key-changes";
import { tab as tabKind } from "chrome-vault/src/kinds-of-numbers";
import type { Tab } from "chrome-vault/src/kinds-of-numbers";
import { loginsOfAPage } from "chrome-vault/src/logins-of-a-page";
import type { LoginOfAPage } from "chrome-vault/src/logins-of-a-page";
import {
  kindsOfTheLogins,
  makeALogin,
  offersToMakeAPassword,
  readAsAMessageToMake,
} from "chrome-vault/src/made-logins";
import { tellsThatTheMarksWereSeen } from "chrome-vault/src/marks-seen";
import {
  MATCH_ALARM,
  giveAServerAndStartAMatch,
  minutesBetweenMatches,
  startAMatch,
} from "chrome-vault/src/matches";
import { isAMessageOfTheApprovals } from "chrome-vault/src/messages-of-the-approvals";
import { asksForTheUses } from "chrome-vault/src/messages-of-the-uses";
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
import { openThePopupForAPressIn } from "chrome-vault/src/press-that-opened-the-popup";
import {
  SHARE_ALARM,
  ensureListening,
  handleShareMessage,
  isShareMessage,
  stopListening,
} from "chrome-vault/src/share-agent";
import { pageSupport } from "chrome-vault/src/site";
import { startsAMatch } from "chrome-vault/src/state-of-the-match";
import {
  LOCK_ALARM,
  MARK_OF_A_WRITE,
  getSessionDek,
  lock,
  onLockStateChange,
  touch,
} from "chrome-vault/src/store";
import {
  TYPED_LOGINS_ALARM,
  answerToATypedLogin,
  forgetEachTypedLogin,
  lookAtEachTypedLogin,
  readAsAMessageOfATypedLogin,
  showTheTypedLoginOf,
} from "chrome-vault/src/typed-logins-of-the-tabs";
import { checkForUpdate, injectIntoOpenTabs } from "chrome-vault/src/update";
import {
  USES_ALARM,
  readTheUsesWhenAnHourPassed,
  seeTheMarksOfTheKeys,
} from "chrome-vault/src/uses-of-this-device";
import type { Entry } from "chrome-vault/src/vault";
import { milliseconds } from "code-checks/values/time";

const timeBetweenTwoChecks = milliseconds.of(10_000);

void chrome.storage.session.setAccessLevel({ accessLevel: "TRUSTED_CONTEXTS" });

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === LOCK_ALARM) void lock();
  if (alarm.name === SHARE_ALARM) void ensureListening();
  if (alarm.name === MATCH_ALARM) giveAServerAndStartAMatch();
  if (alarm.name === CHANGE_ALARM) void changeAPassword();
  if (alarm.name === KEY_CHANGE_ALARM) changeTheKeys();
  if (alarm.name === APPROVALS_ALARM) askForTheApprovals();
  if (alarm.name === USES_ALARM) readTheUsesWhenAnHourPassed();
  if (alarm.name === TYPED_LOGINS_ALARM) lookAtEachTypedLogin();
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
lookAtEachTypedLogin();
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
    void forgetEachTypedLogin();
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
    if (asksForTheUses(message) && fromExtensionPage(sender)) {
      answerWithTheUses(message).then(reply, (err: unknown) =>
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
    const aboutATypedLogin = readAsAMessageOfATypedLogin(message);
    if (aboutATypedLogin !== null) {
      answerToATypedLogin(aboutATypedLogin, sender).then(reply, () =>
        reply(null),
      );
      return true;
    }
    if (!sender.tab || !isInlineMessage(message)) return false;
    handleInline(message, sender).then(reply, (err: unknown) =>
      reply(errorReply(err)),
    );
    return true;
  },
);

const namedWithItsFile = ({ vault, entry }: LoginOfAPage) =>
  vault === null
    ? entry
    : ({ ...entry, id: `${vault}/${entry.id}` as const } satisfies Entry);

interface LoginToFill {
  entry: Entry;
  kind: VaultKindOfALogin;
}

async function loginsToFillAt(pageUrl: string) {
  const read = await loginsOfAPage(pageUrl);
  const kindOf = await kindsOfTheLogins();
  return {
    read,
    state: read.state,
    logins: (read.state === "ready" ? read.logins : []).map(
      (login) =>
        ({
          entry: namedWithItsFile(login),
          kind: kindOf(login),
        }) satisfies LoginToFill,
    ),
  };
}

const isInAPrivateWindow = ({ tab }: chrome.runtime.MessageSender) =>
  tab?.incognito !== false;

async function makeAndFill(
  message: VaultMessageToMake,
  sender: chrome.runtime.MessageSender,
  origin: string,
) {
  const form = readAsAMessageToMake(message);
  const tabId = sender.tab?.id;
  if (form === null || tabId === undefined || isInAPrivateWindow(sender))
    return { ok: false, reason: "no-form" } satisfies VaultInlineResult;
  const password = await makeALogin(origin, form);
  if (password === null)
    return { ok: false, reason: "not-made" } satisfies VaultInlineResult;
  const [injection] = await chrome.scripting.executeScript({
    target: { tabId, frameIds: [sender.frameId ?? 0] },
    func: fillTheNewPassword,
    args: [origin, password],
  });
  return { ok: injection?.result === true } satisfies VaultInlineResult;
}

const candidatesFor = (logins: LoginToFill[], now: Date) =>
  logins
    .toSorted((a, b) =>
      (a.entry.title ?? "").localeCompare(b.entry.title ?? "", "ko"),
    )
    .flatMap(({ entry, kind }) => {
      const { id, title = "", username = "" } = entry;
      const present = {
        id,
        title,
        username,
        ...(kind === "made" && { isMade: true }),
      } satisfies VaultCandidate;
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

const whatAPressDoesOnALockedVault = async () =>
  (await isAnAccountConnected()) ? "asks-a-device" : "locked";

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
      showTheTypedLoginOf(tab);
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
      const { read, state, logins } = await loginsToFillAt(pageUrl);
      const candidates = candidatesFor(logins, new Date());
      const makesAPassword =
        !isInAPrivateWindow(sender) &&
        (await offersToMakeAPassword(pageUrl, read));
      return {
        ok: true,
        state:
          state === "locked" ? await whatAPressDoesOnALockedVault() : state,
        candidates,
        ...(makesAPassword && { makesAPassword }),
      } satisfies VaultInlineStatus;
    }
    case "inline-make":
      return makeAndFill(message, sender, new URL(pageUrl).origin);
    case "inline-fill": {
      const { state, logins } = await loginsToFillAt(pageUrl);
      if (state !== "ready")
        return { ok: false, state } satisfies VaultInlineResult;
      const login = logins.find(({ entry }) => entry.id === message.entryId);
      const password =
        message.withTheNewPassword === true
          ? login && passwordBeingSetIn(login.entry)?.password
          : login?.entry.password;
      if (!login || password === undefined)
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
        args: [
          new URL(pageUrl).origin,
          {
            username: login.entry.username ?? "",
            password,
            kind: login.kind,
          },
          "icon",
        ],
      });
      await touch();
      return (
        injection?.result ??
        ({ ok: false, reason: "no-result" } satisfies VaultInlineResult)
      );
    }
    case "inline-unlock":
      if (sender.tab?.id === undefined)
        return { ok: false, reason: "no-tab" } satisfies VaultInlineResult;
      await openThePopupForAPressIn(tabKind.of(sender.tab.id));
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
