import { callOfAPage, canBeOfTheVault } from "chrome-vault/src/call-of-a-page";
import type { CallOfAPage } from "chrome-vault/src/call-of-a-page";
import {
  tab as tabKind,
  windowOfTheBrowser,
} from "chrome-vault/src/kinds-of-numbers";
import type {
  Tab,
  WindowOfTheBrowser,
} from "chrome-vault/src/kinds-of-numbers";
import {
  documentOfTheQuestion,
  messageOfTheQuestion,
  portOfAQuestion,
} from "chrome-vault/src/messages-of-a-question";
import type {
  MessageToTheQuestion,
  PressOfThePerson,
  PressThatCounts,
} from "chrome-vault/src/messages-of-a-question";
import {
  companiesBeside,
  furtherVaultsOfACall,
  keptPasskeyOf,
  signInOf,
  standOfTheVault,
} from "chrome-vault/src/presses-of-a-call";
import type { ResultOfAPress } from "chrome-vault/src/presses-of-a-call";
import { publicSuffixesOfTheBuild } from "chrome-vault/src/public-suffixes";
import { pageOfACall, rpIdOfTheCall } from "chrome-vault/src/rp-id";
import type { PageOfACall } from "chrome-vault/src/rp-id";
import { z } from "chrome-vault/src/schemas";
import {
  getSessionDek,
  onLockStateChange,
  touch,
} from "chrome-vault/src/store";
import { withoutAReload } from "chrome-vault/src/update";
import {
  viewOfACreation,
  viewOfALockedVault,
  viewOfASignIn,
} from "chrome-vault/src/view-of-a-call";
import type {
  KindOfAView,
  PlaceOfACall,
  VaultOfACall,
  ViewOfACall,
} from "chrome-vault/src/view-of-a-call";
import { plain } from "code-checks/values/kind";

const portOfACall = "passkey-call";

const messageOfTheCaller = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("begin"),
    token: z.string().min(1),
    call: z.unknown(),
    isShown: z.boolean(),
    isStanding: z.boolean(),
  }),
  z.object({ type: z.literal("visibility"), isShown: z.boolean() }),
  z.object({
    type: z.literal("end"),
    by: z.enum(["abort", "time", "removal", "escape"]),
  }),
]);

type MessageOfTheCaller = z.infer<typeof messageOfTheCaller>;
type BeginningOfACall = Extract<MessageOfTheCaller, { type: "begin" }>;
type EndByThePage = Extract<MessageOfTheCaller, { type: "end" }>["by"];

interface QuestionOfACall {
  port: chrome.runtime.Port;
  shown: KindOfAView | null;
}

interface CallInATab {
  tab: Tab;
  window: WindowOfTheBrowser;
  page: PageOfACall;
  asked: CallOfAPage;
}

const toTheBrowser = { kind: "browser" } satisfies VaultPasskeyOutcome;

const failedWith = (error: VaultPasskeyError) =>
  ({ kind: "error", error }) satisfies VaultPasskeyOutcome;

const calls = new Map<Tab, StandingCall>();
const questionsWithoutACall = new Map<string, QuestionOfACall>();

function tabOf({ sender }: chrome.runtime.Port) {
  const id = sender?.tab?.id;
  return id === undefined ? undefined : tabKind.of(id);
}

class Moment {
  private readonly waiting = new Array<() => void>();
  private isHere = false;

  arrive() {
    this.isHere = true;
    for (const goOn of this.waiting.splice(0)) goOn();
  }

  reached() {
    return new Promise<void>((resolve) => {
      if (this.isHere) resolve();
      else this.waiting.push(resolve);
    });
  }
}

function tell(
  port: chrome.runtime.Port | undefined,
  message: MessageToTheQuestion | VaultMessageToTheCaller,
) {
  try {
    port?.postMessage(message);
  } catch {
    return;
  }
}

class StandingCall {
  readonly token: string;
  readonly tab: Tab;
  private readonly port: chrome.runtime.Port;
  private readonly window: WindowOfTheBrowser;
  private readonly page: PageOfACall;
  private readonly asked: CallOfAPage;
  private readonly place: PlaceOfACall;
  private readonly decision = new Moment();
  private readonly end = new Moment();
  private question: chrome.runtime.Port | undefined;
  private view: ViewOfACall | undefined;
  private shown: KindOfAView | null = null;
  private pageIsShown: boolean;
  private isAsked: boolean;
  private isSettling = false;
  private isOver = false;
  private outcomeAfterwards: VaultPasskeyOutcome | undefined;
  private turn = Promise.resolve();

  constructor(
    port: chrome.runtime.Port,
    { tab, window, page, asked }: CallInATab,
    { token, isShown, isStanding }: BeginningOfACall,
  ) {
    this.port = port;
    this.token = token;
    this.tab = tab;
    this.window = window;
    this.page = page;
    this.asked = asked;
    this.place = { rpId: asked.rpId ?? page.host, origin: page.origin };
    this.pageIsShown = isShown;
    this.isAsked = isStanding;
  }

  begin() {
    this.inTurn(() => this.enter());
  }

  private inTurn(run: () => Promise<void>) {
    this.turn = this.turn.then(run).catch((error: unknown) => {
      console.error(error);
      this.finish(toTheBrowser);
    });
  }

  private async enter() {
    const suffixes = await publicSuffixesOfTheBuild();
    if (rpIdOfTheCall(this.page, this.asked.rpId, suffixes) === null) {
      this.finish(toTheBrowser);
      return;
    }
    let other = calls.get(this.tab);
    while (other !== undefined && !other.isAsked) {
      await other.decision.reached();
      other = calls.get(this.tab);
    }
    if (this.isOver) return;
    if (other !== undefined) {
      this.finish(failedWith("OperationError"));
      return;
    }
    if (!canBeOfTheVault(this.asked)) {
      this.finish(toTheBrowser);
      return;
    }
    calls.set(this.tab, this);
    void withoutAReload(() => this.end.reached());
    if (this.isAsked) this.takeTheWaitingQuestion();
    else await this.decide();
  }

  private takeTheWaitingQuestion() {
    const waiting = questionsWithoutACall.get(this.token);
    if (waiting === undefined || tabOf(waiting.port) !== this.tab) return;
    questionsWithoutACall.delete(this.token);
    this.takeTheQuestion(waiting);
  }

  takeTheQuestion({ port, shown }: QuestionOfACall) {
    this.question = port;
    if (this.view) {
      tell(port, { type: "view", view: this.view });
      return;
    }
    this.shown = shown;
    this.inTurn(() => (shown === null ? this.decide() : this.goOn()));
  }

  private async viewOfTheVault() {
    const stand = await standOfTheVault();
    if (stand.kind === "locked")
      return viewOfALockedVault(this.asked, this.place.rpId);
    if (stand.kind !== "open") return null;
    const { entries, vault, keyOfTheFile } = stand;
    const first = {
      entries,
      companies: await companiesBeside(vault, keyOfTheFile),
    } satisfies VaultOfACall;
    if (this.asked.kind === "creation")
      return viewOfACreation(this.asked, this.place, first);
    return viewOfASignIn(this.asked, this.place.rpId, {
      vaults: [first, ...(await furtherVaultsOfACall())],
      now: new Date(),
    });
  }

  private async decide() {
    const view = await this.viewOfTheVault();
    if (view === null) this.finish(toTheBrowser);
    else this.show(view);
  }

  private show(view: ViewOfACall) {
    if (this.isOver) return;
    this.view = view;
    this.shown = view.kind;
    if (!this.isAsked) tell(this.port, { type: "show" });
    this.isAsked = true;
    this.decision.arrive();
    tell(this.question, { type: "view", view });
  }

  private async goOn() {
    if (this.isOver || this.shown === null) return;
    const isLocked = (await getSessionDek()) === null;
    if (isLocked && this.shown !== "locked")
      this.show(viewOfALockedVault(this.asked, this.place.rpId));
    if (!isLocked && this.shown === "locked" && this.pageIsShown)
      await this.decide();
  }

  goOnAfterTheLockChanged() {
    this.inTurn(() => this.goOn());
  }

  takeTheVisibility(isShown: boolean) {
    this.pageIsShown = isShown;
    this.inTurn(() => this.goOn());
  }

  takeTheEnd(by: EndByThePage) {
    if (by === "escape") {
      this.takeThePress({ kind: "close" });
      return;
    }
    const outcome = failedWith(
      by === "abort" ? "AbortError" : "NotAllowedError",
    );
    if (this.isSettling) this.outcomeAfterwards ??= outcome;
    else this.finish(outcome);
  }

  takeThePress(press: PressOfThePerson) {
    if (this.isOver || this.isSettling) return;
    switch (press.kind) {
      case "open":
        chrome.action
          .openPopup({ windowId: plain(this.window) })
          .catch(() => undefined);
        return;
      case "browser":
        this.finish(toTheBrowser);
        return;
      case "close":
        this.finish(
          failedWith(
            this.shown === "excluded" ? "InvalidStateError" : "NotAllowedError",
          ),
        );
        return;
      default:
        this.isSettling = true;
        this.inTurn(() => this.settle(press));
    }
  }

  private async resultOf(press: PressThatCounts) {
    const { asked, place } = this;
    const isOver = () => this.isOver;
    if (press.kind === "keep" && asked.kind === "creation")
      return keptPasskeyOf({ asked, place, isOver }, press);
    if (press.kind === "sign-in" && asked.kind === "sign-in")
      return signInOf({ asked, place, isOver }, press);
    return { kind: "over" } satisfies ResultOfAPress;
  }

  private async settle(press: PressThatCounts) {
    const result = await this.resultOf(press);
    if (result.kind === "answer") {
      this.finish(result);
      await touch();
      return;
    }
    this.isSettling = false;
    if (this.outcomeAfterwards) this.finish(this.outcomeAfterwards);
    else if (result.kind === "locked") await this.goOn();
    else if (result.kind === "no-answer")
      tell(this.question, { type: "reason", reason: result.reason });
    else if (result.kind === "came-meanwhile")
      tell(this.question, {
        type: "came-meanwhile",
        entry: result.entry,
        held: result.held,
      });
  }

  tellThatItIsDrawn() {
    tell(this.port, { type: "drawn" });
  }

  leave() {
    this.isOver = true;
    if (calls.get(this.tab) === this) calls.delete(this.tab);
    this.decision.arrive();
    this.end.arrive();
  }

  private finish(outcome: VaultPasskeyOutcome) {
    if (this.isOver) return;
    this.leave();
    tell(this.port, { type: "settled", outcome });
  }
}

function callIn(port: chrome.runtime.Port, call: unknown) {
  const tab = port.sender?.tab;
  const page = pageOfACall(port.sender?.origin);
  const asked = callOfAPage.safeParse(call);
  if (tab?.id === undefined || page === null || !asked.success) return null;
  return {
    tab: tabKind.of(tab.id),
    window: windowOfTheBrowser.of(tab.windowId),
    page,
    asked: asked.data,
  } satisfies CallInATab;
}

function listenToACaller(port: chrome.runtime.Port) {
  let standing: StandingCall | undefined;
  port.onMessage.addListener((sent: unknown) => {
    const { data: message } = messageOfTheCaller.safeParse(sent);
    if (message === undefined) return;
    if (message.type !== "begin") {
      if (message.type === "end") standing?.takeTheEnd(message.by);
      else standing?.takeTheVisibility(message.isShown);
      return;
    }
    const call = standing === undefined ? callIn(port, message.call) : null;
    if (call === null) {
      tell(port, { type: "settled", outcome: toTheBrowser });
      return;
    }
    standing = new StandingCall(port, call, message);
    standing.begin();
  });
  port.onDisconnect.addListener(() => standing?.leave());
}

const callOfTheToken = (token: string, tab: Tab | undefined) =>
  [...calls.values()].find((call) => call.token === token && call.tab === tab);

function listenToAQuestion(port: chrome.runtime.Port) {
  let token: string | undefined;
  const tab = tabOf(port);
  port.onMessage.addListener((sent: unknown) => {
    const { data: message } = messageOfTheQuestion.safeParse(sent);
    if (message === undefined) return;
    if (message.type === "begin") {
      if (token !== undefined) return;
      token = message.token;
      const question = { port, shown: message.shown };
      const call = callOfTheToken(token, tab);
      if (call) call.takeTheQuestion(question);
      else questionsWithoutACall.set(token, question);
      return;
    }
    if (token === undefined) return;
    const call = callOfTheToken(token, tab);
    if (message.type === "press") call?.takeThePress(message.press);
    else call?.tellThatItIsDrawn();
  });
  port.onDisconnect.addListener(() => {
    if (token !== undefined) questionsWithoutACall.delete(token);
  });
}

const isTheDocumentOfTheQuestion = ({ sender }: chrome.runtime.Port) =>
  sender?.url ===
  `chrome-extension://${chrome.runtime.id}/${documentOfTheQuestion}`;

export function answerTheCallsOfThePages() {
  chrome.runtime.onConnect.addListener((port) => {
    if (port.sender?.id !== chrome.runtime.id) return;
    if (port.name === portOfACall) listenToACaller(port);
    if (port.name === portOfAQuestion && isTheDocumentOfTheQuestion(port))
      listenToAQuestion(port);
  });
  onLockStateChange(() => {
    for (const call of calls.values()) call.goOnAfterTheLockChanged();
  });
}

export async function canAnswerAt(origin: string | undefined) {
  const page = pageOfACall(origin);
  return (
    page !== null &&
    rpIdOfTheCall(page, undefined, await publicSuffixesOfTheBuild()) !== null
  );
}
