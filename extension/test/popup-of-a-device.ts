import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { mock } from "node:test";
import { setImmediate as nextTurn } from "node:timers/promises";

import { CardsOfTheApprovals } from "chrome-vault/popup/approvals";
import type { PopupAroundTheCards } from "chrome-vault/popup/approvals";
import { drawTheChangedSettings } from "chrome-vault/popup/changed-settings";
import { ApprovalsOfADevice } from "chrome-vault/src/approvals";
import type { DeviceOfTheApprovals } from "chrome-vault/src/approvals";
import { bytesToB64 } from "chrome-vault/src/crypto";
import {
  approvalsReachedBy,
  messageOfTheApprovalsIn,
} from "chrome-vault/src/messages-of-the-approvals";
import { showHowManyApprovalsWait } from "chrome-vault/src/number-on-the-icon";
import { questionOfThePage } from "chrome-vault/src/question";
import type { WayToAServer } from "chrome-vault/src/server";
import type { Entry } from "chrome-vault/src/vault";
import { askingMacOf } from "chrome-vault/test/asking-mac";
import {
  addresses,
  companyWithItsPeople,
  firstDeviceAt,
} from "chrome-vault/test/company-devices";
import { extensionFolder } from "chrome-vault/test/copied-extension";
import {
  openAPage,
  shownWithin,
  textsShownWithin,
} from "chrome-vault/test/document-of-the-tests";
import type { AskingDeviceOfTheFake } from "chrome-vault/test/fake-asking-devices";
import { serverOfTheTests } from "chrome-vault/test/fake-server";
import {
  entryOf,
  firstDevice,
  furtherDevice,
} from "chrome-vault/test/match-devices";
import type { MatchingDevice } from "chrome-vault/test/match-devices";
import { plain } from "code-checks/values/kind";
import {
  milliseconds,
  millisecondsOfSeconds,
  seconds,
} from "code-checks/values/time";
import type { Seconds } from "code-checks/values/time";

export const nameOfTheMac = "작업실 맥";
export const nameOfACompany = "보기 회사";
export const lineOfTheApprovals = "GET /api/approvals";
export const lineOfTheMacs = "GET /api/asking-devices";
export const lineOfTheSettings = "GET /api/key-confirmation";
export const answersOfACard = ["승인", "거절", "명령 연결 끊기"];
export const reasonsOfACard = ["이유 보내기", "거절", "명령 연결 끊기"];
export const lookOfTheBackground = {
  readsTheMacs: false,
  isAtAnOpening: false,
  readsTheSettings: false,
};

const html = readFileSync(
  path.join(extensionFolder, "popup/popup.html"),
  "utf8",
);
const turnsWithoutAMessage = 4;
const step = milliseconds.of(500);

export const keyOf = (
  title: string,
  password: string,
  further: Partial<Entry> = {},
) => {
  const { username: _, ...entry } = entryOf(title, password);
  return {
    ...entry,
    url: "https://api.example.com/v1",
    kind: "key",
    scheme: "bearer",
    ...further,
  } satisfies Entry;
};

export const keysOfTheVault = () => [
  keyOf("first", "value of first"),
  keyOf("second", "value of second"),
  keyOf("records", "value of records", {
    environment: "production",
    level: "asked",
  }),
];

const messagesOnTheirWay = new Set<object>();
const requestsHeld = new Set<object>();

export async function settled() {
  for (let quiet = 0; quiet < turnsWithoutAMessage; quiet += 1) {
    await nextTurn();
    if (messagesOnTheirWay.size > requestsHeld.size) quiet = 0;
  }
}

type OnTheWay = (
  request: Request,
  go: () => Promise<Response>,
) => Promise<Response>;

const lineOf = (request: Request) =>
  `${request.method} ${new URL(request.url).pathname}` as const;

function straight(...[, go]: Parameters<OnTheWay>) {
  return go();
}

class ShownCard {
  readonly element: HTMLElement;

  constructor(element: HTMLElement) {
    this.element = element;
  }

  texts() {
    return textsShownWithin(this.element);
  }

  sentence() {
    return this.element.querySelector(".msg")?.textContent ?? "";
  }

  button(text: string) {
    const found = [...this.element.querySelectorAll("button")].find(
      (each) => each.textContent === text && !each.hidden,
    );
    assert.ok(found, `the card shows no ${text}`);
    return found;
  }

  buttons() {
    return shownWithin(this.element)
      .filter(({ tag }) => tag === "button")
      .map((button) => button.textContent);
  }

  isPressable(text: string) {
    return this.button(text).getAttribute("aria-disabled") === "false";
  }

  textsAt(name: string) {
    const row = [...this.element.querySelectorAll("li")].find(
      (each) => each.querySelector("strong")?.textContent === name,
    );
    assert.ok(row, `the card shows no key ${name}`);
    return textsShownWithin(row).slice(1);
  }

  async press(text: string) {
    this.button(text).click();
    await settled();
  }

  logins() {
    return this.rowsOfTheLogins().map((row) => textsShownWithin(row));
  }

  names() {
    return this.logins().map(([name]) => name);
  }

  control(name: string) {
    const row = this.rowsOfTheLogins().find(
      (each) => textsShownWithin(each)[0] === name,
    );
    const control = row?.querySelector("input");
    assert.ok(control, `the card lists no login ${name}`);
    return control;
  }

  picked() {
    return this.names().filter(
      (name) => name !== undefined && this.control(name).checked,
    );
  }

  async pick(name: string) {
    this.control(name).click();
    await settled();
  }

  private rowsOfTheLogins() {
    return [...this.element.querySelectorAll<HTMLElement>(".approval-login")];
  }
}

type PlacesOfAPopup = Pick<
  PopupAroundTheCards,
  "place" | "placeOfTheChangedSettings"
>;

export class PopupOfADevice {
  readonly device: MatchingDevice;
  readonly worker: ApprovalsOfADevice;
  readonly sentToTheHost = new Array<unknown>();
  uses = 0;
  private onTheWay = straight;
  private readonly place: HTMLElement;
  private readonly placeOfTheChangedSettings: HTMLElement;
  private readonly cards: CardsOfTheApprovals;

  constructor(
    device: MatchingDevice,
    { place, placeOfTheChangedSettings }: PlacesOfAPopup,
    showHowManyWait: DeviceOfTheApprovals["showHowManyWait"],
  ) {
    this.device = device;
    this.place = place;
    this.placeOfTheChangedSettings = placeOfTheChangedSettings;
    this.worker = new ApprovalsOfADevice({
      way: this.way(),
      local: device.pages.storage,
      session: device.session,
      keyOfTheFile: async () => (device.isLocked ? null : device.dek),
      file: () => device.pages.disk.file(),
      write: async (...written) => {
        this.sentToTheHost.push(written);
        return device.pages.disk.write(...written);
      },
      commands: device.pages.commands,
      showHowManyWait,
    });
    drawTheChangedSettings(placeOfTheChangedSettings, () => undefined);
    this.cards = new CardsOfTheApprovals({
      place,
      placeOfTheChangedSettings,
      background: approvalsReachedBy((message) => this.told(message)),
      question: questionOfThePage(),
      use: () => {
        this.uses += 1;
      },
    });
  }

  async open() {
    this.cards.open();
    await settled();
  }

  async openForAPress() {
    await this.open();
    await pass(seconds.of(1));
  }

  close() {
    this.cards.close();
  }

  async lock() {
    this.device.isLocked = true;
    this.device.session.data.delete("dek");
    this.close();
    await this.worker.noneWaits();
  }

  holdTheNextAnswerTo(line: string) {
    const releases = new Array<() => void>();
    this.onTheWay = async (request, go) => {
      const answer = await go();
      if (lineOf(request) !== line) return answer;
      this.onTheWay = straight;
      const held = {};
      requestsHeld.add(held);
      await new Promise<undefined>((resolve) => {
        releases.push(() => resolve(undefined));
      });
      requestsHeld.delete(held);
      return answer;
    };
    return {
      release: async () => {
        for (const release of releases) release();
        await settled();
      },
    };
  }

  holdEach(line: RegExp) {
    const releases = new Array<() => void>();
    this.onTheWay = async (request, go) => {
      if (!line.test(lineOf(request))) return go();
      const held = {};
      requestsHeld.add(held);
      try {
        await new Promise<undefined>((resolve, reject) => {
          releases.push(() => resolve(undefined));
          request.signal.addEventListener("abort", () =>
            reject(new TypeError("fetch failed")),
          );
        });
      } finally {
        requestsHeld.delete(held);
      }
      return go();
    };
    return {
      release: async () => {
        this.onTheWay = straight;
        for (const release of releases) release();
        await settled();
      },
    };
  }

  asked() {
    return this.device.fake.asked.filter(
      ({ path: asked }) =>
        asked.startsWith("/api/approvals") ||
        asked.startsWith("/api/asking-devices"),
    );
  }

  lines() {
    return this.asked().map(
      ({ method, path: asked }) => `${method} ${asked}` as const,
    );
  }

  asksForTheSettings() {
    return this.device.fake.askedOf(lineOfTheSettings).length;
  }

  saysThatASettingWaits() {
    return !this.placeOfTheChangedSettings.hidden;
  }

  asksForTheApprovals() {
    return this.lines().filter((line) => line === lineOfTheApprovals).length;
  }

  puts() {
    return this.asked().filter(({ method }) => method === "PUT");
  }

  ends() {
    return this.asked().filter(({ method }) => method === "POST");
  }

  shownCards() {
    return [...this.place.querySelectorAll<HTMLElement>(".approval")].map(
      (element) => new ShownCard(element),
    );
  }

  card(at = 0) {
    const card = this.shownCards()[at];
    assert.ok(card, "the popup shows no such card");
    return card;
  }

  texts() {
    return textsShownWithin(this.place);
  }

  private way() {
    const way = this.device.pages.way();
    return {
      now: way.now,
      fetch: async (...sent) => {
        const request = new Request(...sent);
        return this.onTheWay(request, () => way.fetch(request));
      },
    } satisfies WayToAServer;
  }

  private async told(message: object) {
    messagesOnTheirWay.add(message);
    try {
      return structuredClone(
        await this.worker.answerTo(
          messageOfTheApprovalsIn(structuredClone(message)),
        ),
      );
    } finally {
      messagesOnTheirWay.delete(message);
    }
  }
}

export async function pass(length: Seconds) {
  const end = Date.now() + plain(millisecondsOfSeconds(length));
  while (Date.now() < end) {
    for (const fake of serversOfTheTests) fake.advance(step);
    mock.timers.tick(plain(step));
    await settled();
  }
}

const serversOfTheTests = new Set<ReturnType<typeof serverOfTheTests>>();

class IconOfTheTests {
  text = "";

  readonly action = {
    setBadgeBackgroundColor: async () => undefined,
    setBadgeText: async ({ text }: { text: string }) => {
      this.text = text;
    },
  };
}

export function popupBeside(device: MatchingDevice) {
  const place = document.createElement("div");
  const placeOfTheChangedSettings = document.createElement("div");
  $("#screen-list").append(place, placeOfTheChangedSettings);
  return new PopupOfADevice(
    device,
    { place, placeOfTheChangedSettings },
    async () => undefined,
  );
}

function $(selector: string) {
  const element = document.querySelector<HTMLElement>(selector);
  assert.ok(element);
  return element;
}

export function popupOn(device: MatchingDevice) {
  const icon = new IconOfTheTests();
  device.session.data.set("dek", bytesToB64(device.dek));
  Object.assign(globalThis, {
    chrome: {
      storage: { local: device.pages.storage, session: device.session },
      action: icon.action,
    },
  });
  serversOfTheTests.clear();
  serversOfTheTests.add(device.fake);
  mock.timers.reset();
  mock.timers.enable({
    apis: ["setTimeout", "setInterval", "Date"],
    now: plain(device.fake.now()),
  });
  openAPage(html);
  $("#screen-list").hidden = false;
  return {
    icon,
    popup: new PopupOfADevice(
      device,
      {
        place: $("#approvals"),
        placeOfTheChangedSettings: $("#changed-settings"),
      },
      showHowManyApprovalsWait,
    ),
  };
}

export async function macBeside(
  device: MatchingDevice,
  name = nameOfTheMac,
  changed: Partial<AskingDeviceOfTheFake> = {},
) {
  return askingMacOf(
    {
      fake: device.fake,
      address: device.pages.address,
      keyOfTheAccount: await device.pages.keyOfTheAccount(),
    },
    name,
    changed,
  );
}

export async function deviceWithAPopup(entries: Entry[] = keysOfTheVault()) {
  const fake = serverOfTheTests();
  const { device, key } = await firstDevice(fake, entries);
  const mac = await macBeside(device);
  const { icon, popup } = popupOn(device);
  fake.asked.length = 0;
  return {
    fake,
    device,
    mac,
    icon,
    popup,
    furtherPopup: async (held: Entry[] = keysOfTheVault()) => {
      const asked = fake.asked.length;
      const further = popupBeside(await furtherDevice(fake, key, held));
      fake.asked.splice(asked);
      return further;
    },
  };
}

export async function popupBeforeTheNameOfACompany(
  entriesIn: (company: string) => Entry[],
) {
  const { fake, company } = companyWithItsPeople(
    serverOfTheTests(),
    nameOfACompany,
  );
  const device = await firstDeviceAt(fake, addresses.p);
  await device.hold(entriesIn(company.id));
  const mac = await macBeside(device);
  const { popup } = popupOn(device);
  return { company, device, mac, popup };
}

export async function popupInACompany(entriesIn: (company: string) => Entry[]) {
  const opened = await popupBeforeTheNameOfACompany(() => []);
  await opened.device.match();
  await opened.device.hold(entriesIn(opened.company.id));
  return opened;
}

export function questionShown() {
  const dialog = document.querySelector("dialog");
  return dialog?.open === true ? textsShownWithin(dialog) : null;
}

type AnswerToTheQuestion = "confirm" | "cancel";

export async function answerTheQuestion(answer: AnswerToTheQuestion) {
  document.getElementById(`question-${answer}`)?.click();
  await settled();
}
