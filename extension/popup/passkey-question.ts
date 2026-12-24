import { SightOfTheQuestion } from "chrome-vault/popup/sight-of-the-question";
import { close } from "chrome-vault/src/account-words";
import { pixelRatio } from "chrome-vault/src/kinds-of-numbers";
import { portOfAQuestion } from "chrome-vault/src/messages-of-a-question";
import type {
  MessageOfTheQuestion,
  MessageToTheQuestion,
  PressOfThePerson,
  PressThatCounts,
} from "chrome-vault/src/messages-of-a-question";
import { z } from "chrome-vault/src/schemas";
import { $, h } from "chrome-vault/src/ui";
import type { Child } from "chrome-vault/src/ui";
import type {
  AccountOfASignIn,
  KindOfAView,
  PlaceOfAPasskey,
  ViewOfACall,
} from "chrome-vault/src/view-of-a-call";
import {
  aNewEntry,
  anAccountWithoutAName,
  anotherPasskeyCameMeanwhile,
  keepAPasskey,
  keepInTheVault,
  keepOnThisDevice,
  labelOfTheAccount,
  labelOfTheEntry,
  labelOfTheService,
  membersMaySignInToo,
  openTheVault,
  reasonsOfNoAnswer,
  replaceThePasskey,
  signInWithAPasskey,
  thePasskeyIsHereAlready,
  thePasskeyOfTheAccountIsReplaced,
  theVaultIsLocked,
  useAnotherWay,
  whatOpeningGives,
} from "chrome-vault/src/words-of-a-passkey";

const messageOfThePage = z.object({
  token: z.string().min(1),
  pixelRatio: z.unknown().refine(pixelRatio.is),
});

const question = $("#passkey-question");
const sight = new SightOfTheQuestion(question);
const note = h("p", { role: "alert" });

let port: chrome.runtime.Port | undefined;
let token: string | undefined;
let shown: KindOfAView | undefined;
let isWaiting = false;
let tellThatAnotherCame: ((entry: string, held: string) => void) | undefined;

const tell = (message: MessageOfTheQuestion) => port?.postMessage(message);

const press = (pressed: PressOfThePerson) =>
  tell({ type: "press", press: pressed });

function say(sentence: string) {
  note.textContent = sentence;
  note.scrollIntoView({ block: "nearest" });
}

function pressWhatCounts(pressed: PressThatCounts) {
  if (isWaiting) return;
  if (!sight.isWhole()) {
    say(reasonsOfNoAnswer["not-seen"]);
    return;
  }
  isWaiting = true;
  say("");
  press(pressed);
}

const onAPress = (run: () => void) => (event: Event) => {
  if (event.isTrusted) run();
};

const way = (
  name: string,
  kind: Exclude<PressOfThePerson["kind"], PressThatCounts["kind"]>,
) =>
  h(
    "button",
    { type: "button", class: "btn", onclick: onAPress(() => press({ kind })) },
    name,
  );

const heading = (text: string) =>
  h("h1", { id: "passkey-question-heading" }, text);

const fact = (label: string, value: Child, kind?: string) => [
  h("dt", {}, label),
  h("dd", { class: kind }, value),
];

const factOfTheAccount = (account: string) =>
  fact(
    labelOfTheAccount,
    account || anAccountWithoutAName,
    "account-of-the-page",
  );

const facts = (...each: Child[]) => h("dl", { class: "facts" }, ...each);

const namedWithItsCompany = ({
  name,
  company,
}: Pick<PlaceOfAPasskey, "name" | "company">) =>
  company === null ? name : (`${name} · ${company}` as const);

const nameOfThePlace = (place: PlaceOfAPasskey) =>
  place.entry === null ? aNewEntry : namedWithItsCompany(place);

function theCreation(view: Extract<ViewOfACall, { kind: "creation" }>) {
  const { service, account, places, isAReplacement } = view;
  const cameMeanwhile = new Set<PlaceOfAPasskey>();
  const [first] = places;
  let chosen = places.find(({ entry }) => entry === view.chosen) ?? first;
  const ofTheCompany = h("p", { class: "hint", role: "status" });
  const keep = h("button", {
    type: "button",
    class: "btn btn-primary",
    onclick: onAPress(() => {
      if (chosen)
        pressWhatCounts({
          kind: "keep",
          entry: chosen.entry,
          held: chosen.held,
        });
    }),
  });

  function showTheChosen() {
    if (!chosen) return;
    const hasAnother = cameMeanwhile.has(chosen);
    ofTheCompany.textContent =
      chosen.company === null ? "" : membersMaySignInToo;
    keep.textContent =
      hasAnother || isAReplacement ? replaceThePasskey : keepInTheVault;
    say(hasAnother ? anotherPasskeyCameMeanwhile : "");
    sight.beginAnew();
  }

  tellThatAnotherCame = (entry, held) => {
    const place = places.find((each) => each.entry === entry);
    if (!place) return;
    place.held = held;
    cameMeanwhile.add(place);
    showTheChosen();
  };

  const choice = h(
    "select",
    {
      id: "passkey-question-place",
      onchange: () => {
        chosen = places[choice.selectedIndex];
        showTheChosen();
      },
    },
    places.map((place) =>
      h("option", { selected: place === chosen }, nameOfThePlace(place)),
    ),
  );
  showTheChosen();
  return {
    first: keep,
    parts: [
      heading(keepAPasskey),
      facts(
        fact(labelOfTheService, service),
        factOfTheAccount(account),
        places.length === 1 &&
          first &&
          fact(labelOfTheEntry, nameOfThePlace(first)),
      ),
      places.length > 1 &&
        h(
          "div",
          { class: "field" },
          h("label", { for: choice.id }, labelOfTheEntry),
          choice,
        ),
      ofTheCompany,
      isAReplacement && h("p", {}, thePasskeyOfTheAccountIsReplaced),
      h(
        "div",
        { class: "ways" },
        keep,
        way(keepOnThisDevice, "browser"),
        way(close, "close"),
      ),
      note,
    ],
  };
}

function buttonOfAnAccount(account: AccountOfASignIn) {
  const { entry, credential, userName, kept } = account;
  return h(
    "button",
    {
      type: "button",
      class: "account",
      onclick: onAPress(() =>
        pressWhatCounts({ kind: "sign-in", entry, credential }),
      ),
    },
    h("span", { class: "account-name" }, userName || anAccountWithoutAName),
    h("span", { class: "account-place" }, namedWithItsCompany(account)),
    kept !== null && h("span", { class: "account-place" }, kept),
  );
}

function theSignIn({
  service,
  accounts,
}: Extract<ViewOfACall, { kind: "sign-in" }>) {
  const buttons = accounts.map(buttonOfAnAccount);
  return {
    first: buttons[0],
    parts: [
      heading(signInWithAPasskey),
      facts(fact(labelOfTheService, service)),
      h("div", { class: "accounts" }, buttons),
      h(
        "div",
        { class: "ways" },
        way(useAnotherWay, "browser"),
        way(close, "close"),
      ),
      note,
    ],
  };
}

function theExcluded({
  service,
  account,
}: Extract<ViewOfACall, { kind: "excluded" }>) {
  const closing = way(close, "close");
  return {
    first: closing,
    parts: [
      heading(thePasskeyIsHereAlready),
      facts(fact(labelOfTheService, service), factOfTheAccount(account)),
      h("div", { class: "ways" }, way(keepOnThisDevice, "browser"), closing),
    ],
  };
}

function theLockedVault({
  service,
  of,
}: Extract<ViewOfACall, { kind: "locked" }>) {
  const opening = way(openTheVault, "open");
  opening.classList.add("btn-primary");
  return {
    first: opening,
    parts: [
      heading(theVaultIsLocked),
      facts(fact(labelOfTheService, service)),
      h("p", {}, whatOpeningGives[of]),
      h(
        "div",
        { class: "ways" },
        opening,
        way(of === "creation" ? keepOnThisDevice : useAnotherWay, "browser"),
        way(close, "close"),
      ),
    ],
  };
}

function screenOf(view: ViewOfACall) {
  switch (view.kind) {
    case "creation":
      return theCreation(view);
    case "sign-in":
      return theSignIn(view);
    case "excluded":
      return theExcluded(view);
    default:
      return theLockedVault(view);
  }
}

const tellThatItIsDrawn = () => tell({ type: "drawn" });

function tellWhenItIsDrawn() {
  if (document.visibilityState === "hidden") tellThatItIsDrawn();
  else requestAnimationFrame(tellThatItIsDrawn);
}

function show(view: ViewOfACall) {
  isWaiting = false;
  note.textContent = "";
  tellThatAnotherCame = undefined;
  const { first, parts } = screenOf(view);
  question.replaceChildren();
  question.append(h("div", { class: "whole" }, ...parts));
  sight.beginAnew();
  first?.focus();
  if (shown === undefined) tellWhenItIsDrawn();
  shown = view.kind;
}

function take(message: MessageToTheQuestion) {
  isWaiting = false;
  if (message.type === "view") show(message.view);
  else if (message.type === "reason") say(reasonsOfNoAnswer[message.reason]);
  else tellThatAnotherCame?.(message.entry, message.held);
}

function connect(tokenOfTheCall: string) {
  port = chrome.runtime.connect({ name: portOfAQuestion });
  port.onMessage.addListener(take);
  port.onDisconnect.addListener(() => {
    isWaiting = false;
    if (chrome.runtime?.id) connect(tokenOfTheCall);
  });
  tell({ type: "begin", token: tokenOfTheCall, shown: shown ?? null });
}

addEventListener("message", ({ data }: MessageEvent<unknown>) => {
  const read = messageOfThePage.safeParse(data);
  if (!read.success) return;
  sight.takeThePixelRatio(read.data.pixelRatio);
  if (token !== undefined) return;
  token = read.data.token;
  connect(token);
});

function moveTheFocus(isBackwards: boolean) {
  const controls = [
    ...question.querySelectorAll<HTMLElement>("select, button"),
  ];
  const present = controls.findIndex(
    (control) => control === document.activeElement,
  );
  const next = isBackwards ? Math.max(present, 0) - 1 : present + 1;
  controls.at(next % controls.length)?.focus();
}

addEventListener("keydown", (event) => {
  if (!event.isTrusted) return;
  if (event.key === "Escape") press({ kind: "close" });
  if (event.key !== "Tab") return;
  event.preventDefault();
  moveTheFocus(event.shiftKey);
});
