import { entriesAfter } from "chrome-vault/src/changed-entries";
import {
  changeTheEntriesOf,
  furtherFileOfThisDevice,
} from "chrome-vault/src/further-files";
import { moment, tab as numberOfATab } from "chrome-vault/src/kinds-of-numbers";
import type { Tab } from "chrome-vault/src/kinds-of-numbers";
import { loginsAmong, loginsOfAPage } from "chrome-vault/src/logins-of-a-page";
import type { LoginOfAPage } from "chrome-vault/src/logins-of-a-page";
import { takeTheUserNameOf } from "chrome-vault/src/made-logins";
import {
  publicSuffixesOfTheBuild,
  siteOfAnAddress,
} from "chrome-vault/src/public-suffixes";
import { z } from "chrome-vault/src/schemas";
import { pageSupport } from "chrome-vault/src/site";
import { getSessionDek, touch, updateVault } from "chrome-vault/src/store";
import {
  isHeld,
  isOneQuestion,
  keptLogin,
  passwordMeantBy,
  whatIsAsked,
  whatToAsk,
  withTheTypedPassword,
} from "chrome-vault/src/typed-login";
import type { TypedLogin, WhatIsAsked } from "chrome-vault/src/typed-login";
import type { Entry, Vault } from "chrome-vault/src/vault";
import {
  isALoginLeft,
  leaveTheLogin,
  leaveTheSite,
  sitesNotAsked,
} from "chrome-vault/src/what-is-not-asked";
import { plain } from "code-checks/values/kind";

export const TYPED_LOGINS_ALARM = "typed-logins";

const minutesBetweenLooks = 0.5;
const longestTimeOfAQuestion = 5 * 60_000;
const startOfTheNameOfALogin = "typed-login/";

const messageOfATypedLogin = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("typed-login-taken"),
    login: z.object({
      passwords: z.array(z.object({ value: z.string(), isNew: z.boolean() })),
      username: z.string(),
    }),
  }),
  z.object({ type: z.literal("typed-login-asks") }),
  z.object({
    type: z.literal("typed-login-answered"),
    answer: z.enum(["yes", "no", "not-at-this-site"]),
  }),
  z.object({ type: z.literal("typed-login-ended") }),
]);

const heldLogin = z.object({
  tab: z.unknown().refine(numberOfATab.is),
  since: z.unknown().refine(moment.is),
  site: z.string(),
  page: z.string(),
  username: z.string(),
  password: z.string(),
  present: z.string().nullable(),
  asked: whatIsAsked.nullable(),
});

type HeldLogin = z.infer<typeof heldLogin>;

interface PageOfATab {
  tab: Tab;
  origin: string;
}

type StateOfATab = Pick<chrome.tabs.Tab, "url" | "status">;

type EventOf<Listened extends "onUpdated" | "onRemoved"> = Parameters<
  Parameters<(typeof chrome.tabs)[Listened]["addListener"]>[0]
>;

const over = { kind: "over" } satisfies VaultOutcomeOfAnAnswer;
const failed = { kind: "failed" } satisfies VaultOutcomeOfAnAnswer;

const tabsWithALogin = new Set<Tab>();
let isFollowing = false;
let turn = Promise.resolve();

function inTurn<Got>(run: () => Promise<Got>) {
  const done = turn.then(run);
  turn = done.then(
    () => undefined,
    (error: unknown) => console.error(error),
  );
  return done;
}

function start(run: () => Promise<void>) {
  inTurn(run).catch(() => undefined);
}

const nameOfTheLoginOf = (tab: Tab) =>
  `${startOfTheNameOfALogin}${plain(tab)}` as const;

async function heldLoginOf(tab: Tab) {
  const name = nameOfTheLoginOf(tab);
  const { [name]: held } = await chrome.storage.session.get(name);
  return heldLogin.safeParse(held).data ?? null;
}

async function heldLogins() {
  const kept = await chrome.storage.session.get(null);
  return Object.entries(kept).flatMap(([name, value]) => {
    if (!name.startsWith(startOfTheNameOfALogin)) return [];
    const { data } = heldLogin.safeParse(value);
    return data === undefined ? [] : [data];
  });
}

const siteOf = async (address: string | undefined) =>
  siteOfAnAddress(address, await publicSuffixesOfTheBuild());

const tell = (tab: Tab, type: VaultMessageOnATypedLogin["type"]) =>
  chrome.tabs
    .sendMessage<VaultMessageOnATypedLogin, unknown>(
      plain(tab),
      { type },
      { frameId: 0 },
    )
    .catch(() => undefined);

function follow(...[tab, { url, status }, page]: EventOf<"onUpdated">) {
  if (!numberOfATab.is(tab) || !tabsWithALogin.has(tab)) return;
  if (url !== undefined || status === "complete")
    start(() => lookAt(tab, page));
}

function leave(...[tab]: EventOf<"onRemoved">) {
  if (numberOfATab.is(tab) && tabsWithALogin.has(tab)) start(() => forget(tab));
}

async function followTheTab(tab: Tab) {
  tabsWithALogin.add(tab);
  if (isFollowing) return;
  isFollowing = true;
  chrome.tabs.onUpdated.addListener(follow);
  chrome.tabs.onRemoved.addListener(leave);
  await chrome.alarms.create(TYPED_LOGINS_ALARM, {
    periodInMinutes: minutesBetweenLooks,
  });
}

async function followNoTab() {
  if (isFollowing) {
    isFollowing = false;
    chrome.tabs.onUpdated.removeListener(follow);
    chrome.tabs.onRemoved.removeListener(leave);
  }
  await chrome.alarms.clear(TYPED_LOGINS_ALARM);
}

async function forget(tab: Tab) {
  await chrome.storage.session.remove(nameOfTheLoginOf(tab));
  if (tabsWithALogin.delete(tab) && tabsWithALogin.size === 0)
    await followNoTab();
}

async function endTheQuestionIn(tab: Tab) {
  await forget(tab);
  await tell(tab, "typed-login-over");
}

async function hold(login: HeldLogin) {
  if ((await getSessionDek()) === null) return;
  await chrome.storage.session.set({ [nameOfTheLoginOf(login.tab)]: login });
  await followTheTab(login.tab);
  if ((await getSessionDek()) === null) await endTheQuestionIn(login.tab);
}

const isTooOld = ({ since }: HeldLogin) =>
  Date.now() - plain(since) >= longestTimeOfAQuestion;

async function lookAt(tab: Tab, { url, status }: StateOfATab) {
  const login = await heldLoginOf(tab);
  if (login === null) return;
  if (isTooOld(login) || (await siteOf(url)) !== login.site)
    await endTheQuestionIn(tab);
  else if (status === "complete") await tell(tab, "typed-login-waits");
}

async function lookAtTheTabNow(tab: Tab) {
  const page = await chrome.tabs.get(plain(tab)).catch(() => null);
  if (page === null) await forget(tab);
  else await lookAt(tab, page);
}

async function isAtASiteLeft({ page }: TypedLogin) {
  const site = await siteOf(page);
  return site !== null && (await sitesNotAsked()).includes(site);
}

async function whatIsStillAsked(typed: TypedLogin, logins: LoginOfAPage[]) {
  const asks = whatToAsk(typed, logins, new Date());
  return asks?.kind === "keep" && (await isAtASiteLeft(typed)) ? null : asks;
}

async function comparedWithTheVault(typed: TypedLogin) {
  const read = await loginsOfAPage(typed.page);
  return read.state !== "ready" || read.isAFileMissing
    ? null
    : {
        logins: read.logins,
        asks: await whatIsStillAsked(typed, read.logins),
      };
}

async function take(
  { tab, origin }: PageOfATab,
  { passwords, username }: VaultLoginInTheFields,
) {
  await forget(tab);
  const meant = passwordMeantBy(passwords);
  const site = await siteOf(origin);
  if (meant === null || site === null) return;
  const typed = {
    ...meant,
    page: origin,
    username: username.trim(),
  } satisfies TypedLogin;
  await takeTheUserNameOf(typed);
  if (await isALoginLeft({ site, username: typed.username })) return;
  if (!(await comparedWithTheVault(typed))?.asks) return;
  const since = moment.of(Date.now());
  await hold({ ...typed, tab, site, since, asked: null });
  await lookAtTheTabNow(tab);
}

const questionOf = ({ kind, whose }: WhatIsAsked) =>
  ({ kind, whose }) satisfies VaultQuestionOfALogin;

async function ask(tab: Tab) {
  const login = await heldLoginOf(tab);
  if (login === null) return null;
  const asks = (await comparedWithTheVault(login))?.asks;
  if (!asks || isTooOld(login)) {
    await forget(tab);
    return null;
  }
  await hold({ ...login, asked: asks });
  return questionOf(asks);
}

const changeThatIsAsked =
  (login: HeldLogin, asked: WhatIsAsked, others: LoginOfAPage[]) =>
  (entries: Entry[]) => {
    const now = new Date();
    const vault = asked.kind === "change" ? asked.vault : null;
    const logins = [
      ...loginsAmong(entries, { vault, page: login.page }),
      ...others.filter((other) => other.vault !== vault),
    ];
    if (!isOneQuestion(whatToAsk(login, logins, now), asked)) return entries;
    return asked.kind === "keep"
      ? [...entries, keptLogin(login, now)]
      : entries.map((entry) =>
          entry.id === asked.id
            ? withTheTypedPassword(entry, login, now)
            : entry,
        );
  };

async function write(
  login: HeldLogin,
  asked: WhatIsAsked,
  logins: LoginOfAPage[],
) {
  const change = changeThatIsAsked(login, asked, logins);
  if (asked.kind === "change" && asked.vault !== null) {
    const read = await furtherFileOfThisDevice(asked.vault);
    return (
      read.kind === "open" &&
      (await changeTheEntriesOf(read.file, change)).isChanged
    );
  }
  const dek = await getSessionDek();
  return (
    dek !== null &&
    (await entriesAfter<Vault>(updateVault, dek, change)).isChanged
  );
}

async function outcomeWithoutAWrite(login: HeldLogin) {
  const compared = await comparedWithTheVault(login);
  if (compared === null) return failed;
  const { logins, asks } = compared;
  if (asks !== null) {
    await hold({ ...login, asked: asks });
    return {
      kind: "asks",
      question: questionOf(asks),
    } satisfies VaultOutcomeOfAnAnswer;
  }
  await forget(login.tab);
  return isHeld(login, logins)
    ? ({ kind: "held-already" } satisfies VaultOutcomeOfAnAnswer)
    : over;
}

async function outcomeOfAYes(login: HeldLogin, asked: WhatIsAsked) {
  const compared = await comparedWithTheVault(login);
  if (compared === null) return failed;
  const isWritten =
    isOneQuestion(compared.asks, asked) &&
    (await write(login, asked, compared.logins));
  if (!isWritten) return outcomeWithoutAWrite(login);
  await forget(login.tab);
  await touch();
  return {
    kind: asked.kind === "keep" ? "kept" : "changed",
  } satisfies VaultOutcomeOfAnAnswer;
}

async function outcomeOfANo(login: HeldLogin) {
  await leaveTheLogin(login);
  await forget(login.tab);
  return over;
}

async function endWhatIsAskedNoMoreAt(site: string) {
  for (const login of await heldLogins())
    if (
      login.site === site &&
      (await comparedWithTheVault(login))?.asks === null
    )
      await endTheQuestionIn(login.tab);
}

async function outcomeAtASiteToLeave({ tab, site }: HeldLogin) {
  if (!(await leaveTheSite(site))) return failed;
  await forget(tab);
  await endWhatIsAskedNoMoreAt(site);
  return { kind: "site-left" } satisfies VaultOutcomeOfAnAnswer;
}

async function answer(tab: Tab, given: VaultAnswerToAQuestion) {
  const login = await heldLoginOf(tab);
  if (login === null || login.asked === null) return over;
  try {
    if (given === "no") return await outcomeOfANo(login);
    if (given === "not-at-this-site") return await outcomeAtASiteToLeave(login);
    return await outcomeOfAYes(login, login.asked);
  } catch (error) {
    console.error(error);
    return failed;
  }
}

export const readAsAMessageOfATypedLogin = (message: unknown) =>
  messageOfATypedLogin.safeParse(message).data ?? null;

function pageOf({ tab, url, frameId = 0 }: chrome.runtime.MessageSender) {
  const isTaken =
    tab?.incognito === false && frameId === 0 && pageSupport(url) === "ok";
  return isTaken && url !== undefined && numberOfATab.is(tab.id)
    ? ({ tab: tab.id, origin: new URL(url).origin } satisfies PageOfATab)
    : null;
}

export async function answerToATypedLogin(
  message: VaultMessageOfATypedLogin,
  sender: chrome.runtime.MessageSender,
) {
  const page = pageOf(sender);
  if (page === null) return null;
  const { tab } = page;
  switch (message.type) {
    case "typed-login-taken":
      await inTurn(() => take(page, message.login));
      return null;
    case "typed-login-asks":
      return inTurn(() => ask(tab));
    case "typed-login-answered":
      return inTurn(() => answer(tab, message.answer));
    case "typed-login-ended":
      await inTurn(() => forget(tab));
      return null;
    default:
      return null;
  }
}

export function showTheTypedLoginOf(tab: Tab) {
  start(() => lookAtTheTabNow(tab));
}

export function lookAtEachTypedLogin() {
  start(async () => {
    const logins = await heldLogins();
    if (logins.length === 0) await followNoTab();
    for (const { tab } of logins) {
      await followTheTab(tab);
      await lookAtTheTabNow(tab);
    }
  });
}

export async function forgetEachTypedLogin() {
  for (const { tab } of await heldLogins()) await endTheQuestionIn(tab);
}
