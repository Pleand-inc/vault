import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { mock } from "node:test";

import { CardsOfTheApprovals } from "chrome-vault/popup/approvals";
import type { PopupAroundTheCards } from "chrome-vault/popup/approvals";
import { drawTheChangedSettings } from "chrome-vault/popup/changed-settings";
import { ApprovalsOfADevice } from "chrome-vault/src/approvals";
import { bytesToB64 } from "chrome-vault/src/crypto";
import {
  approvalsReachedBy,
  messageOfTheApprovalsIn,
} from "chrome-vault/src/messages-of-the-approvals";
import { NumberOfThoseThatWait } from "chrome-vault/src/number-of-those-that-wait";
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
  textsShownWithin,
} from "chrome-vault/test/document-of-the-tests";
import type { AskingDeviceOfTheFake } from "chrome-vault/test/fake-asking-devices";
import { serverOfTheTests } from "chrome-vault/test/fake-server";
import type { ServerOfTheTests } from "chrome-vault/test/fake-server";
import {
  entryOf,
  firstDevice,
  furtherDevice,
} from "chrome-vault/test/match-devices";
import type { MatchingDevice } from "chrome-vault/test/match-devices";
import {
  givenUp,
  onItsWay,
  passAt,
  settled,
  whileHeld,
} from "chrome-vault/test/messages-on-their-way";
import { cardsShownIn } from "chrome-vault/test/shown-cards";
import { plain } from "code-checks/values/kind";
import { seconds } from "code-checks/values/time";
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

type OnTheWay = (
  request: Request,
  go: () => Promise<Response>,
) => Promise<Response>;

const lineOf = (request: Request) =>
  `${request.method} ${new URL(request.url).pathname}` as const;

function straight(...[, go]: Parameters<OnTheWay>) {
  return go();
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
  private readonly number: NumberOfThoseThatWait;

  constructor(
    device: MatchingDevice,
    { place, placeOfTheChangedSettings }: PlacesOfAPopup,
    number: NumberOfThoseThatWait,
  ) {
    this.device = device;
    this.number = number;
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
      number,
    });
    drawTheChangedSettings(placeOfTheChangedSettings, () => undefined);
    this.cards = new CardsOfTheApprovals({
      place,
      placeOfTheChangedSettings,
      accounts: () => [
        {
          background: approvalsReachedBy((message) => this.told(message), null),
          further: null,
        },
      ],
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
    await this.number.none();
  }

  holdTheNextAnswerTo(line: string) {
    const releases = new Array<() => void>();
    this.onTheWay = async (request, go) => {
      const answer = await go();
      if (lineOf(request) !== line) return answer;
      this.onTheWay = straight;
      await whileHeld(
        new Promise<undefined>((resolve) => {
          releases.push(() => resolve(undefined));
        }),
      );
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
      const released = new Promise<undefined>((resolve) => {
        releases.push(() => resolve(undefined));
      });
      await whileHeld(Promise.race([released, givenUp(request)]));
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
    return cardsShownIn(this.place);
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

  private told(message: object) {
    return onItsWay(async () =>
      structuredClone(
        await this.worker.answerTo(
          messageOfTheApprovalsIn(structuredClone(message)),
        ),
      ),
    );
  }
}

const serversOfTheTests = new Set<ServerOfTheTests>();

export const pass = (length: Seconds) => passAt(serversOfTheTests, length);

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
    new NumberOfThoseThatWait(async () => undefined),
  );
}

function $(selector: string) {
  const element = document.querySelector<HTMLElement>(selector);
  assert.ok(element);
  return element;
}

export function openThePageOfThePopupWith({
  now,
}: Pick<ServerOfTheTests, "now">) {
  mock.timers.reset();
  mock.timers.enable({
    apis: ["setTimeout", "setInterval", "Date"],
    now: plain(now()),
  });
  openAPage(html);
  $("#screen-list").hidden = false;
  return {
    place: $("#approvals"),
    placeOfTheChangedSettings: $("#changed-settings"),
  } satisfies PlacesOfAPopup;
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
  return {
    icon,
    popup: new PopupOfADevice(
      device,
      openThePageOfThePopupWith(device.fake),
      new NumberOfThoseThatWait((count) =>
        showHowManyApprovalsWait("first", count),
      ),
    ),
  };
}

export async function macBeside(
  { pages }: Pick<MatchingDevice, "pages">,
  name = nameOfTheMac,
  changed: Partial<AskingDeviceOfTheFake> = {},
) {
  return askingMacOf(
    {
      fake: pages.fake,
      address: pages.address,
      keyOfTheAccount: await pages.keyOfTheAccount(),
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
