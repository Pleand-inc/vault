import { actInAPage } from "chrome-vault/src/act-in-a-page";
import type { AnswerOfAPage } from "chrome-vault/src/act-in-a-page";
import { moment, tab as tabKind } from "chrome-vault/src/kinds-of-numbers";
import type { Moment, Tab } from "chrome-vault/src/kinds-of-numbers";
import { isAtAHostOf } from "chrome-vault/src/recipes";
import { z } from "chrome-vault/src/schemas";
import type {
  ActWithALimit,
  AddressOfATab,
  TabOfAChange,
} from "chrome-vault/src/steps-of-a-change";
import { plain } from "code-checks/values/kind";
import { milliseconds as lengthOfTime } from "code-checks/values/time";
import type { Milliseconds } from "code-checks/values/time";

const nameOfTheTabs = "tabs-of-the-changes";
const timeInWhichAPressOpensATab = 1_000;
const longestTimeUntilATabShowsItsAddress = 1_000;
const timeBetweenTwoLooksAtANewTab = lengthOfTime.of(50);

const numbersOfTabs = z.array(z.unknown().refine(tabKind.is));

const after = (time: Milliseconds) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, plain(time));
  });

const inTime = (answered: Promise<AnswerOfAPage | null>, limit: Milliseconds) =>
  new Promise<AnswerOfAPage | null>((resolve) => {
    const timer = setTimeout(() => resolve(null), plain(limit));
    void answered.then((answer) => {
      clearTimeout(timer);
      resolve(answer);
    });
  });

const tabWith = (id: Tab) =>
  chrome.tabs.get(plain(id)).then(
    (tab) => tab,
    () => null,
  );

async function storedTabs() {
  const { [nameOfTheTabs]: stored } =
    await chrome.storage.session.get(nameOfTheTabs);
  return numbersOfTabs.safeParse(stored).data ?? [];
}

async function firstAddressOf(id: Tab) {
  const end = Date.now() + longestTimeUntilATabShowsItsAddress;
  while (Date.now() <= end) {
    const tab = await tabWith(id);
    if (tab === null) return "";
    const address = tab.pendingUrl || tab.url;
    if (address) return address;
    await after(timeBetweenTwoLooksAtANewTab);
  }
  return "";
}

interface PressOfAChange {
  hosts: string[];
  at: Moment;
  tabOfThePerson: Tab | undefined;
  isThePersonAtTheSite: boolean;
}

export class TabsOfTheChanges {
  private readonly open = new Set<Tab>();
  private lastWrite: Promise<unknown> = Promise.resolve();
  private lastPress: PressOfAChange | undefined;

  constructor() {
    chrome.tabs.onCreated.addListener((tab) => {
      this.closeWhatTheChangeOpened(tab).catch(() => undefined);
    });
  }

  async openedAt(address: string) {
    const made = await chrome.tabs.create({ url: address, active: false });
    if (made.id === undefined)
      throw new TypeError("the tab of a change has no number");
    const id = tabKind.of(made.id);
    this.open.add(id);
    await this.store((tabs) => [...tabs, id]);
    return id;
  }

  async close(id: Tab) {
    this.open.delete(id);
    const isClosed = await chrome.tabs.remove(plain(id)).then(
      () => true,
      async () => (await tabWith(id)) === null,
    );
    if (isClosed) await this.store((tabs) => tabs.filter((tab) => tab !== id));
  }

  async closeWhatIsLeft() {
    for (const id of await storedTabs())
      if (!this.open.has(id)) await this.close(id);
  }

  async closeEach() {
    this.open.clear();
    await this.closeWhatIsLeft();
  }

  async beforeAPress(hosts: string[]) {
    const [active] = await chrome.tabs.query({
      active: true,
      lastFocusedWindow: true,
    });
    this.lastPress = {
      hosts,
      at: moment.of(Date.now()),
      tabOfThePerson:
        active?.id === undefined ? undefined : tabKind.of(active.id),
      isThePersonAtTheSite: isAtAHostOf({ hosts }, active?.url ?? ""),
    };
  }

  private store(next: (tabs: Tab[]) => Tab[]) {
    const write = this.lastWrite.then(async () =>
      chrome.storage.session.set({ [nameOfTheTabs]: next(await storedTabs()) }),
    );
    this.lastWrite = write.catch(() => undefined);
    return write;
  }

  private async closeWhatTheChangeOpened(opened: chrome.tabs.Tab) {
    if (opened.id === undefined) return;
    const id = tabKind.of(opened.id);
    const press = this.lastPress;
    if (
      press === undefined ||
      press.isThePersonAtTheSite ||
      Date.now() > plain(press.at) + timeInWhichAPressOpensATab ||
      this.open.size === 0 ||
      this.open.has(id)
    )
      return;
    if (!isAtAHostOf(press, await firstAddressOf(id))) return;
    await chrome.tabs.remove(plain(id));
    if (press.tabOfThePerson !== undefined)
      await chrome.tabs.update(plain(press.tabOfThePerson), { active: true });
  }
}

export class OwnTab implements TabOfAChange {
  private readonly tabs: TabsOfTheChanges;
  private id: Tab | undefined;

  constructor(tabs: TabsOfTheChanges) {
    this.tabs = tabs;
  }

  async open(address: string) {
    if (this.id === undefined) this.id = await this.tabs.openedAt(address);
    else await chrome.tabs.update(plain(this.id), { url: address });
  }

  async shows() {
    const tab = this.id === undefined ? null : await tabWith(this.id);
    if (tab === null) return { kind: "closed" } satisfies AddressOfATab;
    return tab.pendingUrl === undefined && tab.url !== ""
      ? ({ kind: "shown", address: tab.url ?? null } satisfies AddressOfATab)
      : ({ kind: "loading" } satisfies AddressOfATab);
  }

  async acts({ hosts, act, milliseconds }: ActWithALimit) {
    if (this.id === undefined) return null;
    if (act.kind === "press" && act.isToClick)
      await this.tabs.beforeAPress(hosts);
    const answered = chrome.scripting
      .executeScript({
        target: { tabId: plain(this.id) },
        injectImmediately: true,
        func: actInAPage,
        args: [hosts, act],
      })
      .then(
        ([injection]) => injection?.result ?? null,
        () => null,
      );
    return inTime(answered, milliseconds);
  }

  async close() {
    if (this.id !== undefined) await this.tabs.close(this.id);
  }
}
