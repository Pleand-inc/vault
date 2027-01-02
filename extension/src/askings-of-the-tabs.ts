import { askTheHostForALogin } from "chrome-vault/src/asking-of-a-login";
import type {
  AskingOfTheHost,
  LoginOfAnotherDevice,
  RefusalOfALogin,
} from "chrome-vault/src/asking-of-a-login";
import { fillCredentials } from "chrome-vault/src/autofill";
import { isTheFirstAccountConnected } from "chrome-vault/src/connected-accounts-of-the-mac";
import type { Tab } from "chrome-vault/src/kinds-of-numbers";
import { openThePopupForAPressIn } from "chrome-vault/src/press-that-opened-the-popup";
import { withoutAReload } from "chrome-vault/src/update";
import {
  noLoginCame,
  nothingToFill,
  textBeforeTheFirstWait,
  textOfAWait,
  theProgramsAreOfAnEarlierVersion,
} from "chrome-vault/src/words-of-an-asking";
import { plain } from "code-checks/values/kind";

export interface PageThatAsks {
  tab: Tab;
  origin: string;
}

const errorsOfAnEarlierVersion = new Set(["unknown-type", "bad-request"]);
const errorsThatOpenThePopup = new Set([
  "not-connected",
  "server-not-reached",
  ...errorsOfAnEarlierVersion,
]);

const opensThePopup = async (error: string) =>
  errorsThatOpenThePopup.has(error) ||
  (error === "device-cannot-give" && !(await isTheFirstAccountConnected()));

type EventOf<Listened extends "onUpdated" | "onRemoved"> = Parameters<
  Parameters<(typeof chrome.tabs)[Listened]["addListener"]>[0]
>;

const askings = new Map<Tab, AskingOfATab>();

const originOf = (address: string | undefined) =>
  address !== undefined && URL.canParse(address)
    ? new URL(address).origin
    : null;

const hasLoaded = (tab: Tab) =>
  chrome.tabs.get(plain(tab)).then(
    ({ status }) => status === "complete",
    () => false,
  );

async function standsOnThePageOf(tab: Tab, box: VaultBox | null) {
  try {
    const answer = await chrome.tabs.sendMessage<
      VaultMessageToTheIcon,
      unknown
    >(plain(tab), { type: "asking-box", box }, { frameId: 0 });
    return answer === true;
  } catch {
    return false;
  }
}

async function hasNothingToFill(
  { tab, origin }: PageThatAsks,
  { username, password }: LoginOfAnotherDevice,
) {
  try {
    const [injection] = await chrome.scripting.executeScript({
      target: { tabId: plain(tab), frameIds: [0] },
      func: fillCredentials,
      args: [
        origin,
        { username: username ?? "", password, kind: "kept" },
        "another-device",
      ],
    });
    const result = injection?.result;
    return result?.ok === false && result.reason !== "origin-changed";
  } catch {
    return false;
  }
}

class AskingOfATab {
  private readonly page: PageThatAsks;
  private asking: AskingOfTheHost | undefined;
  private box: VaultBox;
  private letTheExtensionReload: () => void;

  constructor(page: PageThatAsks) {
    this.page = page;
    this.box = { text: textBeforeTheFirstWait, isWaiting: true };
    this.letTheExtensionReload = () => undefined;
  }

  begin() {
    askings.set(this.page.tab, this);
    chrome.tabs.onUpdated.addListener(this.follow);
    chrome.tabs.onRemoved.addListener(this.leave);
    void withoutAReload(
      () =>
        new Promise<void>((resolve) => {
          this.letTheExtensionReload = resolve;
        }),
    );
    this.asking = askTheHostForALogin(this.page.origin, {
      waits: (event) => {
        this.box = { text: textOfAWait[event], isWaiting: true };
        void this.show();
      },
      gets: (login) => void this.fillWith(login),
      isRefused: (refusal) => void this.sayTheReasonOf(refusal),
      getsNoAnswer: () => this.endWith(noLoginCame),
    });
    void this.show();
  }

  get goesOn() {
    return this.box.isWaiting;
  }

  private get isForgotten() {
    return askings.get(this.page.tab) !== this;
  }

  private stopAsking() {
    this.asking?.withdraw();
    this.asking = undefined;
    this.letTheExtensionReload();
  }

  private forget() {
    chrome.tabs.onUpdated.removeListener(this.follow);
    chrome.tabs.onRemoved.removeListener(this.leave);
    if (!this.isForgotten) askings.delete(this.page.tab);
  }

  withdraw() {
    this.stopAsking();
    this.forget();
    void standsOnThePageOf(this.page.tab, null);
  }

  async show() {
    const { tab } = this.page;
    const hadLoaded = await hasLoaded(tab);
    if (this.isForgotten) return;
    const { box } = this;
    const stands = await standsOnThePageOf(tab, box);
    if (stands && !box.isWaiting) this.forget();
    if (stands || !hadLoaded || !(await hasLoaded(tab))) return;
    if (!this.isForgotten) this.withdraw();
  }

  private endWith(text: string) {
    this.stopAsking();
    this.box = { text, isWaiting: false };
    void this.show();
  }

  private async sayTheReasonOf({ error, message }: RefusalOfALogin) {
    this.endWith(
      errorsOfAnEarlierVersion.has(error)
        ? theProgramsAreOfAnEarlierVersion
        : message,
    );
    if (await opensThePopup(error))
      openThePopupForAPressIn(this.page.tab).catch(() => undefined);
  }

  private async fillWith(login: LoginOfAnotherDevice) {
    const isLeftEmpty = await hasNothingToFill(this.page, login);
    if (this.isForgotten) return;
    if (isLeftEmpty) this.endWith(nothingToFill);
    else this.withdraw();
  }

  private readonly follow = (
    ...[tab, { status }, { url }]: EventOf<"onUpdated">
  ) => {
    if (tab !== plain(this.page.tab)) return;
    if (originOf(url) !== this.page.origin) this.withdraw();
    else if (status === "complete") void this.show();
  };

  private readonly leave = (...[tab]: EventOf<"onRemoved">) => {
    if (tab === plain(this.page.tab)) this.withdraw();
  };
}

export function askForTheLoginOf(page: PageThatAsks) {
  const standing = askings.get(page.tab);
  if (standing?.goesOn === true) {
    void standing.show();
    return;
  }
  standing?.withdraw();
  new AskingOfATab(page).begin();
}

export function showTheAskingOf(tab: Tab) {
  void askings.get(tab)?.show();
}

export function withdrawTheAskingOf(tab: Tab) {
  askings.get(tab)?.withdraw();
}

export function withdrawEachAsking() {
  for (const asking of askings.values()) asking.withdraw();
}
