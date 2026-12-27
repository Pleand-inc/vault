import { partOfACompany } from "chrome-vault/account/companies";
import { partOfTheMacs } from "chrome-vault/account/macs";
import { rowThatEnds } from "chrome-vault/account/row-that-ends";
import { Account, hasEnded } from "chrome-vault/src/account";
import type {
  AddressScreen,
  CodeScreen,
  ConnectionKeyScreen,
  DevicesScreen,
  FoundServerScreen,
  Holder,
  KeyToKeepScreen,
  Message,
  OneTimeKeyScreen,
  QuestionBeforeAnAct,
  Row,
  Screen,
  ScreenWithoutAVault,
  ServerScreen,
} from "chrome-vault/src/account";
import * as words from "chrome-vault/src/account-words";
import { authenticatorOfTheBrowser } from "chrome-vault/src/authenticator";
import { commandsReachedBy } from "chrome-vault/src/commands-of-the-mac";
import { nameOfTheConnectionOf } from "chrome-vault/src/connection";
import { HostUnavailableError, callHost } from "chrome-vault/src/host";
import { takeTheCompaniesLeft } from "chrome-vault/src/left-companies";
import { nameOfThisDevice } from "chrome-vault/src/name-of-a-device";
import {
  partsOfTheCompanies,
  sentencesOfTheCompaniesLeft,
  thisDeviceBecameARoot,
} from "chrome-vault/src/parts-of-the-companies";
import { questionOfThePage } from "chrome-vault/src/question";
import type { Asked } from "chrome-vault/src/question";
import {
  messageThatStartsAMatch,
  sentencesOfTheEntries,
} from "chrome-vault/src/state-of-the-match";
import {
  drawTheStepOfTheServer,
  nameAndAddressOf,
} from "chrome-vault/src/step-of-the-server";
import {
  STATE_OF_THE_COMPANIES,
  STATE_OF_THE_MATCH,
  getSessionDek,
  nameOfTheLeftCompaniesOf,
  onLockStateChange,
  readVaultFile,
} from "chrome-vault/src/store";
import {
  fileOfThisDevice,
  storageOf,
  wayToAServer,
} from "chrome-vault/src/this-device";
import { typedField } from "chrome-vault/src/typed-field";
import { $, download, h, toast } from "chrome-vault/src/ui";
import { plain } from "code-checks/values/kind";
import { placed } from "code-checks/values/places";
import type { Place } from "code-checks/values/places";

type Act = () => Promise<Screen | null>;

type Cause = "press" | "event";

const heading = $("#heading");
const said = $("#said");
const result = $("#result");
const leftCompanies = $("#left-companies");
const step = $("#step");
const lineOfWaiting = $("#waiting");
const question = questionOfThePage();

const storage = storageOf(chrome.storage.local);

let vaultOfThisPage: string | undefined;

async function vaultOfTheFile() {
  try {
    return (await readVaultFile()).vault?.id;
  } catch (error) {
    if (error instanceof HostUnavailableError) return undefined;
    throw error;
  }
}

async function holder() {
  vaultOfThisPage ??= await vaultOfTheFile();
  if (vaultOfThisPage === undefined) return { kind: "none" } satisfies Holder;
  const keyOfTheFile = await getSessionDek();
  if (keyOfTheFile === null) return { kind: "locked" } satisfies Holder;
  return {
    kind: "open",
    keyOfTheFile,
    vault: vaultOfThisPage,
    storage,
  } satisfies Holder;
}

async function startAMatch() {
  await chrome.runtime.sendMessage(messageThatStartsAMatch);
}

const account = new Account({
  way: wayToAServer,
  textOfTheLink: location.hash.slice(1),
  authenticator: authenticatorOfTheBrowser,
  session: storageOf(chrome.storage.session),
  holder,
  nameOfTheDevice: nameOfThisDevice,
  startAMatch,
  file: fileOfThisDevice.file,
  write: fileOfThisDevice.write,
  commands: commandsReachedBy(callHost),
});

const textAt = (message: Message | null, at: Message["at"]) =>
  message?.at === at ? message.text : null;

function alertWith(text: string) {
  said.querySelector("[role=alert]")?.remove();
  const alert = h("p", { role: "alert", tabindex: "-1" }, text);
  said.prepend(alert);
  alert.focus();
}

function takeTheAlertAway() {
  const alert = said.querySelector("[role=alert]");
  if (alert === null) return;
  if (alert === document.activeElement) heading.focus();
  alert.remove();
}

function sayAFault(error: unknown) {
  console.error(error);
  alertWith(words.messages.fault);
}

let actsWaiting = 0;

async function whileWaiting<Got>(run: () => Promise<Got>) {
  actsWaiting += 1;
  lineOfWaiting.textContent = words.waiting;
  try {
    return await run();
  } catch (error) {
    sayAFault(error);
    return null;
  } finally {
    actsWaiting -= 1;
    if (actsWaiting === 0) {
      lineOfWaiting.textContent = "";
      tellOfTheCompaniesLeft().catch(sayAFault);
    }
  }
}

const follow = (act: Act, after: Cause) =>
  whileWaiting(async () => show(await act(), after));

const press = (act: Act) => follow(act, "press");

const submitted = (act: Act) => (event: Event) => {
  event.preventDefault();
  void press(act);
};

const sentence = (text: string) => h("p", {}, text);

const buttonThatSubmits = (text: string) =>
  h("button", { class: "btn btn-primary", type: "submit" }, text);

const buttonOf = (text: string, act: Act) =>
  h(
    "button",
    { class: "btn", type: "button", onclick: () => void press(act) },
    text,
  );

interface AskedAct extends Asked {
  act: Act;
}

async function ask({ act, ...asked }: AskedAct) {
  if (await question.ask(asked)) await press(act);
  drawTheCompanies().catch(sayAFault);
  tellOfTheCompaniesLeft().catch(sayAFault);
}

interface ActAfterAQuestion {
  question: () => Promise<Screen | QuestionBeforeAnAct | null>;
  confirm: string;
  act: Act;
}

async function askBefore({ question: asked, confirm, act }: ActAfterAQuestion) {
  const got = await whileWaiting(asked);
  if (got?.kind !== "question") {
    show(got, "press");
    return;
  }
  await ask({ text: got.text, further: got.further, confirm, act });
}

const pressEnd = (screen: DevicesScreen, row: Row) =>
  askBefore({
    question: () => account.askForTheEndOf(screen, row),
    confirm: words.end,
    act: () => account.endADevice(screen, row),
  });

const buttonThatChangesTheServer = () =>
  buttonOf(words.changeTheServer, () => account.changeTheServer());

function stepOfTheServer(screen: ServerScreen) {
  const box = h("div");
  const { field, button } = drawTheStepOfTheServer(
    box,
    wayToAServer,
    (settings) => void press(() => account.takeTheServer(settings)),
  );
  button.className = "btn btn-primary";
  field.value = screen.typed;
  return {
    heading: words.headingOfTheConnection,
    body: h(
      "div",
      { class: "parts" },
      screen.isForAConnection && sentence(words.theServerIsAskedOnceMore),
      box,
    ),
    field,
  };
}

function serverForTheConnection(screen: FoundServerScreen) {
  return {
    heading: words.headingOfTheConnection,
    body: h(
      "form",
      {
        class: "parts",
        onsubmit: submitted(() => account.connectToTheServer()),
      },
      nameAndAddressOf(screen.server),
      h(
        "div",
        { class: "actions" },
        buttonThatSubmits(words.connectToThisServer),
        buttonThatChangesTheServer(),
      ),
    ),
    field: null,
  };
}

function stepOfTheFixedAddress(screen: AddressScreen, address: string) {
  return {
    heading: words.headingOfTheConnection,
    body: h(
      "form",
      {
        class: "parts",
        onsubmit: submitted(() => account.askForACode(screen, "")),
      },
      nameAndAddressOf(screen.server),
      sentence(words.sentenceOfTheFixedAddress(address)),
      h(
        "div",
        { class: "actions" },
        buttonThatSubmits(words.askForACode),
        buttonThatChangesTheServer(),
      ),
    ),
    field: null,
  };
}

function stepOfTheAddress(screen: AddressScreen) {
  if (screen.fixed !== null) return stepOfTheFixedAddress(screen, screen.fixed);
  const address = typedField({
    name: "address",
    label: words.labelOfTheAddress(screen.server.mailDomain),
    description: words.descriptionOfTheAddress(screen.server.mailDomain),
    value: screen.typed,
    message: textAt(screen.message, "field"),
    hints: {
      type: "email",
      autocomplete: "email",
      autocapitalize: "none",
      spellcheck: "false",
      enterkeyhint: "send",
    },
  });
  return {
    heading: words.headingOfTheConnection,
    body: h(
      "form",
      {
        class: "parts",
        novalidate: true,
        onsubmit: submitted(() =>
          account.askForACode(screen, address.input.value),
        ),
      },
      nameAndAddressOf(screen.server),
      address.box,
      h(
        "div",
        { class: "actions" },
        buttonThatSubmits(words.askForACode),
        buttonThatChangesTheServer(),
      ),
    ),
    field: address.input,
  };
}

function stepOfTheCode(screen: CodeScreen) {
  const code = typedField({
    name: "code",
    label: words.labelOfTheCode,
    description: words.sentenceOfTheSentCode(screen.address),
    value: screen.typed,
    message: textAt(screen.message, "field"),
    hints: {
      type: "text",
      inputmode: "numeric",
      autocomplete: "one-time-code",
      enterkeyhint: "go",
    },
  });
  return {
    heading: words.headingOfTheConnection,
    body: h(
      "form",
      {
        class: "parts",
        onsubmit: submitted(() =>
          account.giveTheCode(screen, code.input.value),
        ),
      },
      code.box,
      h(
        "div",
        { class: "actions" },
        buttonThatSubmits(words.connect),
        buttonOf(words.askForANewCode, () =>
          account.askForANewCode(screen, code.input.value),
        ),
        !screen.isFixed &&
          buttonOf(words.changeTheAddress, () => account.changeTheAddress()),
      ),
    ),
    field: code.input,
  };
}

function stepOfTheConnectionKey(screen: ConnectionKeyScreen) {
  const key = typedField({
    name: "connection-key",
    label: words.labelOfTheConnectionKey,
    description: words.descriptionOfTheConnectionKey,
    value: screen.typed,
    message: textAt(screen.message, "field"),
    hints: {
      class: "typed connection-key",
      type: "text",
      autocomplete: "off",
      autocorrect: "off",
      autocapitalize: "off",
      spellcheck: "false",
      enterkeyhint: "go",
    },
  });
  return {
    heading: words.headingOfTheConnectionKey,
    body: h(
      "form",
      {
        class: "parts",
        onsubmit: submitted(() =>
          account.giveTheConnectionKey(screen, key.input.value),
        ),
      },
      screen.needsAOneTimeKey && sentence(words.howToGetAOneTimeKey),
      key.box,
      h(
        "div",
        { class: "actions" },
        buttonThatSubmits(words.connect),
        screen.offersAPasskey &&
          buttonOf(words.connectByAPasskey, () =>
            account.connectByAPasskey(screen, key.input.value),
          ),
      ),
    ),
    field: key.input,
  };
}

async function copyToTheClipboard(key: string, sentenceOfTheCopy: string) {
  try {
    await navigator.clipboard.writeText(key);
    toast(sentenceOfTheCopy);
  } catch (error) {
    sayAFault(error);
  }
}

const buttonThatCopies = (key: string, sentenceOfTheCopy: string) =>
  h(
    "button",
    {
      class: "btn",
      type: "button",
      onclick: () => void copyToTheClipboard(key, sentenceOfTheCopy),
    },
    words.copy,
  );

const inGroups = (key: string) =>
  h(
    "p",
    { class: "key-in-groups" },
    key.split("-").map((group) => h("span", {}, group)),
  );

function oneTimeKey(screen: OneTimeKeyScreen) {
  return {
    heading: words.headingOfTheOneTimeKey,
    body: h(
      "div",
      { class: "parts" },
      inGroups(screen.key),
      sentence(words.sentenceOfTheOneTimeKey),
      h(
        "div",
        { class: "actions" },
        buttonThatCopies(screen.key, words.theOneTimeKeyIsCopied),
        buttonOf(words.close, () => account.closeTheOneTimeKey()),
      ),
    ),
    field: null,
  };
}

function keyToKeep(screen: KeyToKeepScreen) {
  const message = textAt(screen.message, "field");
  const kept = h("input", {
    type: "checkbox",
    id: "kept",
    "aria-describedby": "kept-message",
    "aria-invalid": message !== null && "true",
  });
  return {
    heading: words.headingOfTheKeyToKeep,
    body: h(
      "form",
      {
        class: "parts",
        onsubmit: submitted(() => account.confirmKept(screen, kept.checked)),
      },
      sentence(words.sentenceOfTheKeyToKeep),
      inGroups(screen.key),
      h(
        "div",
        { class: "actions" },
        buttonThatCopies(screen.key, words.theKeyIsCopied),
        h(
          "button",
          {
            class: "btn",
            type: "button",
            onclick: () =>
              download(
                words.nameOfTheFileOfAConnectionKey,
                `${screen.key}\n`,
                "text/plain",
              ),
          },
          words.saveAsAFile,
        ),
      ),
      h(
        "div",
        { class: "kept" },
        kept,
        h("label", { for: "kept" }, words.theKeyIsKept),
        h("p", { class: "field-message", id: "kept-message" }, message),
      ),
      h("div", { class: "actions" }, buttonThatSubmits(words.done)),
    ),
    field: kept,
  };
}

const buttonThatAsks = (text: string, asked: AskedAct) =>
  h(
    "button",
    { class: "btn", type: "button", onclick: () => void ask(asked) },
    text,
  );

const rowOf = (screen: DevicesScreen, row: Row, place: Place) =>
  rowThatEnds(
    {
      id: `device-${plain(place)}` as const,
      name: row.name,
      mark: row.isThisDevice ? words.thisDevice : null,
      added: row.added,
    },
    () => void pressEnd(screen, row),
  );

const macsOn = (screen: DevicesScreen) =>
  partOfTheMacs(screen.macs, {
    connect: () =>
      void askBefore({
        question: () => account.askToConnectTheCommands(screen),
        confirm: words.connectAfterTheQuestion,
        act: () => account.connectTheCommands(screen),
      }),
    end: (mac) =>
      void ask({
        text: words.questionOfTheEndOfAMac(mac.name),
        confirm: words.end,
        act: () => account.endTheCommandsOf(mac),
      }),
  });

async function drawTheEntries() {
  const section = document.querySelector<HTMLElement>("#entries");
  const device = section?.dataset.device;
  if (!section || device === undefined) return;
  const { [STATE_OF_THE_MATCH]: stored } =
    await chrome.storage.session.get(STATE_OF_THE_MATCH);
  if (!section.isConnected) return;
  section.replaceChildren(
    h("h2", {}, words.headingOfTheEntries),
    ...sentencesOfTheEntries(stored, device).map(sentence),
  );
}

let listShown: DevicesScreen | undefined;
let drawsOfTheCompanies = 0;
let isToldThatThisDeviceApproves = false;

async function stateOfTheCompanies() {
  const { [STATE_OF_THE_COMPANIES]: stored } = await chrome.storage.session.get(
    STATE_OF_THE_COMPANIES,
  );
  return stored;
}

async function drawTheCompanies() {
  drawsOfTheCompanies += 1;
  const draw = drawsOfTheCompanies;
  const screen = listShown;
  if (screen === undefined) return;
  const parts = await partsOfTheCompanies(
    await stateOfTheCompanies(),
    screen.device,
    new Date(plain(wayToAServer.now())),
  );
  const isOvertaken = draw !== drawsOfTheCompanies || screen !== listShown;
  if (isOvertaken || question.isOpen()) return;
  const focused = document.activeElement?.id ?? "";
  $("#companies").replaceChildren(
    ...parts.map((part) =>
      partOfACompany(part, {
        approve: (company, device) =>
          void press(() => account.approve(screen, company, device)),
        approveOnThisDevice: (company) =>
          void ask({
            text: words.questionOfApprovingOnThisDevice,
            confirm: words.approveOnThisDevice,
            act: () => account.approveOnThisDevice(screen, company),
          }),
        accept: (company, offered) =>
          void press(() => account.acceptTheRoot(screen, company, offered)),
        end: (company, device) =>
          void askBefore({
            question: () => account.askForTheEndInACompany(company, device),
            confirm: words.endInACompany,
            act: () => account.endInACompany(screen, company.id, device),
          }),
      }),
    ),
  );
  if (focused !== "") document.getElementById(focused)?.focus();
  if (!isToldThatThisDeviceApproves) return;
  isToldThatThisDeviceApproves = false;
  takeTheAlertAway();
  result.textContent = words.thisDeviceApprovesNow;
}

let isShownOnAnOpenVault = false;

async function tellOfTheCompaniesLeft() {
  const waitsForAScreen = actsWaiting > 0 || question.isOpen();
  if (!isShownOnAnOpenVault || waitsForAScreen) return;
  const now = await holder();
  if (now.kind !== "open") return;
  const left = await takeTheCompaniesLeft(now);
  leftCompanies.append(...sentencesOfTheCompaniesLeft(left).map(sentence));
}

function followTheCompanies(told: unknown) {
  if (listShown === undefined) return;
  isToldThatThisDeviceApproves ||= thisDeviceBecameARoot(
    told,
    listShown.device,
  );
  drawTheCompanies().catch(sayAFault);
}

function listOfTheDevices(screen: DevicesScreen) {
  return {
    heading: words.headingOfTheDevices,
    body: h(
      "div",
      { class: "parts" },
      screen.keyIsNotKept && h("p", { class: "notice" }, words.theKeyIsNotKept),
      h(
        "ul",
        { class: "devices" },
        placed(screen.rows).map(({ item, place }) =>
          rowOf(screen, item, place),
        ),
      ),
      h(
        "div",
        { class: "actions" },
        buttonOf(words.connectAFurtherDevice, () =>
          account.makeAOneTimeKey(screen),
        ),
        buttonThatAsks(words.drawANewKey, {
          text: words.questionOfANewKey,
          confirm: words.drawANewKey,
          act: () => account.drawANewConnectionKey(),
        }),
      ),
      macsOn(screen),
      h("div", { class: "companies", id: "companies" }),
      h("section", {
        class: "entries",
        id: "entries",
        "data-device": screen.device,
      }),
    ),
    field: null,
  };
}

function withoutAVault(screen: ScreenWithoutAVault) {
  return {
    heading: words.titleOfThePage,
    body: h(
      "div",
      { class: "parts" },
      sentence(
        screen.kind === "locked"
          ? words.theVaultIsLocked
          : words.thereIsNoVault,
      ),
      h(
        "p",
        {},
        h("a", { href: "../options/options.html" }, words.settingsOfTheVault),
      ),
    ),
    field: null,
  };
}

function endedConnection() {
  return {
    heading: words.titleOfThePage,
    body: h(
      "div",
      { class: "parts" },
      sentence(words.theConnectionEnded),
      h(
        "div",
        { class: "actions" },
        h(
          "button",
          {
            class: "btn btn-primary",
            type: "button",
            onclick: () => void press(() => account.reconnect()),
          },
          words.connectAgain,
        ),
      ),
    ),
    field: null,
  };
}

function drawingOf(screen: Screen) {
  if (screen.kind === "no-vault" || screen.kind === "locked")
    return withoutAVault(screen);
  if (screen.kind === "server") return stepOfTheServer(screen);
  if (screen.kind === "found-server") return serverForTheConnection(screen);
  if (screen.kind === "address") return stepOfTheAddress(screen);
  if (screen.kind === "code") return stepOfTheCode(screen);
  if (screen.kind === "connection-key") return stepOfTheConnectionKey(screen);
  if (screen.kind === "one-time-key") return oneTimeKey(screen);
  if (screen.kind === "key-to-keep") return keyToKeep(screen);
  if (screen.kind === "devices") return listOfTheDevices(screen);
  return endedConnection();
}

function resultOf(screen: Screen) {
  if (screen.kind === "code" && screen.isSentAgain)
    return words.sentenceOfANewCode;
  if (screen.kind === "devices") return screen.sentence;
  return null;
}

const messageOf = (screen: Screen) =>
  "message" in screen ? screen.message : null;

const millisecondsBetweenTwoLooksAtTheClock = 1000;

let looksAtTheClock: ReturnType<typeof setInterval> | undefined;

function leaveWhenItEnds(screen: OneTimeKeyScreen) {
  looksAtTheClock = setInterval(() => {
    if (!hasEnded(screen, wayToAServer.now())) return;
    clearInterval(looksAtTheClock);
    void follow(() => account.leaveTheOneTimeKeyThatEnded(), "event");
  }, millisecondsBetweenTwoLooksAtTheClock);
}

function show(screen: Screen | null, after: Cause) {
  if (screen === null) return;
  clearInterval(looksAtTheClock);
  if (screen.kind === "one-time-key") leaveWhenItEnds(screen);
  question.close();
  const drawn = drawingOf(screen);
  const message = messageOf(screen);
  heading.textContent = drawn.heading;
  step.replaceChildren(drawn.body);
  said.querySelector("[role=alert]")?.remove();
  result.textContent = resultOf(screen);
  if (message?.at === "step") alertWith(message.text);
  else if (message !== null || after === "press")
    (drawn.field ?? heading).focus();
  listShown = screen.kind === "devices" ? screen : undefined;
  isShownOnAnOpenVault = !["no-vault", "locked"].includes(screen.kind);
  if (after === "press" || !isShownOnAnOpenVault)
    leftCompanies.replaceChildren();
  drawTheCompanies().catch(sayAFault);
  drawTheEntries().catch(sayAFault);
}

async function loaded() {
  vaultOfThisPage = undefined;
  return account.load();
}

onLockStateChange(() => void follow(loaded, "event"));

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && vaultOfThisPage !== undefined) {
    if (nameOfTheConnectionOf(vaultOfThisPage) in changes)
      void follow(() => account.storageChanged(), "event");
    if (changes[nameOfTheLeftCompaniesOf(vaultOfThisPage)]?.newValue)
      tellOfTheCompaniesLeft().catch(sayAFault);
  }
  if (area !== "session") return;
  if (STATE_OF_THE_MATCH in changes) drawTheEntries().catch(sayAFault);
  if (STATE_OF_THE_COMPANIES in changes)
    followTheCompanies(changes[STATE_OF_THE_COMPANIES]?.newValue);
});

heading.textContent = words.titleOfThePage;
startAMatch().catch(sayAFault);
await follow(loaded, "event");
