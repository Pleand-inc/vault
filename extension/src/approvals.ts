import { sealedAnswer } from "chrome-vault/src/answer-to-an-approval";
import { AsksOfAMatch } from "chrome-vault/src/asks-of-a-match";
import type { AsksOfADevice } from "chrome-vault/src/asks-of-a-match";
import { base64UrlOf } from "chrome-vault/src/base64url";
import type { CommandsOfTheMac } from "chrome-vault/src/commands-of-the-mac";
import { connectedDeviceOf, markAsEnded } from "chrome-vault/src/connection";
import type {
  OpenVault,
  StorageOfAConnection,
} from "chrome-vault/src/connection";
import {
  cardOfAnOpenedApproval,
  openedApproval,
  sealedMacOf,
  unconfirmedCard,
} from "chrome-vault/src/contents-of-a-card";
import type {
  OpenedApproval,
  VaultBehindACard,
} from "chrome-vault/src/contents-of-a-card";
import { bytesStoredAs } from "chrome-vault/src/device-keys";
import { openedFileOf } from "chrome-vault/src/file-of-a-match";
import type {
  DeviceWithAFile,
  OpenedFile,
} from "chrome-vault/src/file-of-a-match";
import {
  changeTheSettingsKeptBy,
  settingsKeptBy,
} from "chrome-vault/src/kept-settings-of-the-keys";
import {
  answerAboutKeys,
  keysNamedIn,
} from "chrome-vault/src/keys-for-an-approval";
import { countOfApprovals } from "chrome-vault/src/kinds-of-numbers";
import type { CountOfApprovals } from "chrome-vault/src/kinds-of-numbers";
import {
  answerAboutALogin,
  loginsFittingIn,
} from "chrome-vault/src/logins-for-an-approval";
import type {
  LookOfThePopup,
  MessageOfTheApprovals,
  ReplyToAList,
  ReplyToAPreparation,
  ReplyToARequest,
} from "chrome-vault/src/messages-of-the-approvals";
import { companiesOnThisDevice } from "chrome-vault/src/places-of-an-entry";
import { askForTheSettingsOfTheKeys } from "chrome-vault/src/request-for-the-settings-of-the-keys";
import { WayWithALimit, statusOfAskedTooOften } from "chrome-vault/src/server";
import type { Answer } from "chrome-vault/src/server";
import {
  answerAnApproval,
  approvalsOf,
} from "chrome-vault/src/server-of-approvals";
import type {
  AnswerToAnApproval,
  ApprovalOfTheServer,
} from "chrome-vault/src/server-of-approvals";
import {
  askingDevicesOf,
  endAnAskingDevice,
} from "chrome-vault/src/server-of-asking-devices";
import type { AskingDeviceOfTheServer } from "chrome-vault/src/server-of-asking-devices";
import {
  askingDeviceBeside,
  handTheSettingsOver,
} from "chrome-vault/src/settings-for-the-mac";
import {
  afterAReading,
  followTheSame,
  settingsForAKeyBy,
  waitingIn,
} from "chrome-vault/src/settings-of-the-keys";
import type { SettingsOfTheOwners } from "chrome-vault/src/settings-of-the-keys";
import { Stopped } from "chrome-vault/src/stopped";
import { canBeGiven, showsTheSame } from "chrome-vault/src/what-a-card-shows";
import { milliseconds } from "code-checks/values/time";

export interface DeviceOfTheApprovals extends AsksOfADevice, DeviceWithAFile {
  local: StorageOfAConnection;
  commands: CommandsOfTheMac;
  showHowManyWait: (count: CountOfApprovals) => Promise<void>;
}

interface WhatIsRead extends LookOfThePopup {
  readsTheSettings: boolean;
}

type PressedCard = Omit<
  Extract<MessageOfTheApprovals, { type: "approvals-prepare" }>,
  "type"
>;

type ConnectedDevice = NonNullable<
  Awaited<ReturnType<typeof connectedDeviceOf>>
>;

interface ConnectedVault {
  holder: OpenVault;
  file: OpenedFile;
  connected: ConnectedDevice;
}

const longestWaitForTheSettingsOfTheKeys = milliseconds.of(3_000);

const locked = { kind: "locked" } as const;
const notConnected = { kind: "not-connected" } as const;

const noneWaits = new Array<string>();

const hasNotEnded = ({ endedAt }: AskingDeviceOfTheServer) => endedAt === null;

const connectedMacsIn = (macs: AskingDeviceOfTheServer[]) =>
  macs.filter(hasNotEnded).map(({ id }) => id);

const settingsOf = ({ holder, connected }: ConnectedVault) =>
  settingsKeptBy(holder, connected.signing.device);

const aPartWaitsIn = (settings: SettingsOfTheOwners) =>
  waitingIn(settings).length > 0;

async function vaultBehindTheCards(vault: ConnectedVault) {
  const { entries } = vault.file;
  return {
    keysNamed: keysNamedIn(entries, settingsForAKeyBy(await settingsOf(vault))),
    loginsFitting: loginsFittingIn(entries),
    companies: await companiesOnThisDevice(vault.holder),
  } satisfies VaultBehindACard;
}

const accountOf = ({ connected }: ConnectedVault) => ({
  person: connected.signing.person,
  keyOfTheAccount: connected.keyOfTheAccount,
});

interface WaitingApproval {
  id: string;
  opened: OpenedApproval | null;
}

async function waitingApproval(
  { id, askingDevice, question }: ApprovalOfTheServer,
  macs: AskingDeviceOfTheServer[],
  vault: ConnectedVault,
) {
  const mac = macs.find((each) => each.id === askingDevice);
  return {
    id,
    opened:
      mac === undefined
        ? null
        : await openedApproval(
            { approval: id, question },
            mac,
            accountOf(vault),
          ),
  } satisfies WaitingApproval;
}

const isOfARun = ({ opened }: WaitingApproval) =>
  opened !== null && opened.asked.kind !== "login";

async function macsReadBy(asks: AsksOfAMatch) {
  const answer = await asks.asked((device) =>
    askingDevicesOf(asks.server, device),
  );
  return answer.kind === "taken" ? answer.body.devices : null;
}

async function listsReadBy(
  asks: AsksOfAMatch,
  { readsTheMacs }: Pick<WhatIsRead, "readsTheMacs">,
) {
  const answer = await asks.asked((device) => approvalsOf(asks.server, device));
  const approvals = answer.kind === "taken" ? answer.body.approvals : null;
  const isWithoutACard = approvals === null || approvals.length === 0;
  return {
    approvals,
    macs: isWithoutACard && !readsTheMacs ? [] : await macsReadBy(asks),
  };
}

function replyTo(answer: Answer, way: WayWithALimit) {
  if (answer.kind === "taken") return { kind: "taken" } as const;
  if (answer.kind === "away")
    return way.gotAnAnswer
      ? ({ kind: "away" } as const)
      : ({ kind: "without-an-answer" } as const);
  return answer.kind === "refused" && answer.status !== statusOfAskedTooOften
    ? ({ kind: "over" } as const)
    : ({ kind: "not-taken" } as const);
}

class NumberOfThoseThatWait {
  private readonly show: DeviceOfTheApprovals["showHowManyWait"];
  private begun = 0;
  private newest = 0;
  private waiting = noneWaits;

  constructor(show: DeviceOfTheApprovals["showHowManyWait"]) {
    this.show = show;
  }

  readingBegins() {
    this.begun += 1;
    const reading = this.begun;
    return async (waiting: string[]) => {
      if (reading < this.newest) return;
      this.newest = reading;
      this.waiting = waiting;
      await this.show(countOfApprovals.of(waiting.length));
    };
  }

  async isOver(approval: string) {
    if (!this.waiting.includes(approval)) return;
    await this.readingBegins()(
      this.waiting.filter((each) => each !== approval),
    );
  }

  none() {
    return this.readingBegins()(noneWaits);
  }
}

export class ApprovalsOfADevice {
  private readonly device: DeviceOfTheApprovals;
  private readonly number: NumberOfThoseThatWait;

  constructor(device: DeviceOfTheApprovals) {
    this.device = device;
    this.number = new NumberOfThoseThatWait(device.showHowManyWait);
  }

  answerTo(message: MessageOfTheApprovals) {
    if (message.type === "approvals-list")
      return this.list({
        readsTheMacs: message.readsTheMacs,
        isAtAnOpening: message.isAtAnOpening,
        readsTheSettings: true,
      });
    if (message.type === "approvals-prepare") return this.prepare(message);
    if (message.type === "approvals-answer") return this.answer(message);
    return this.end(message.mac);
  }

  noneWaits() {
    return this.number.none();
  }

  async lookAtTheConnection() {
    const vault = await this.openVault();
    if (vault.kind === "not-connected") await this.number.none();
  }

  async list(reading: WhatIsRead) {
    const found = this.number.readingBegins();
    const vault = await this.openVault();
    if (vault.kind === "unread")
      return {
        kind: "unread",
        connectedMacs: null,
        aSettingWaits: null,
      } satisfies ReplyToAList;
    if (vault.kind !== "open") return this.closed(vault);
    return this.asking(vault, async (asks) => {
      const wereReadAtTheOpening =
        reading.isAtAnOpening && (await this.readAtAnOpening(asks, vault));
      const { approvals, macs } = await listsReadBy(asks, reading);
      const connectedMacs =
        reading.readsTheMacs && macs !== null ? connectedMacsIn(macs) : null;
      if (approvals === null || macs === null)
        return {
          kind: "unread",
          connectedMacs,
          aSettingWaits: aPartWaitsIn(await settingsOf(vault)),
        } satisfies ReplyToAList;
      await found(approvals.map(({ id }) => id));
      const waiting = await Promise.all(
        approvals.map((approval) => waitingApproval(approval, macs, vault)),
      );
      if (
        reading.readsTheSettings &&
        !wereReadAtTheOpening &&
        waiting.some(isOfARun)
      )
        await this.readForACard(asks, vault);
      const behind = await vaultBehindTheCards(vault);
      return {
        kind: "listed",
        cards: waiting.map(({ id, opened }) =>
          opened === null
            ? unconfirmedCard(id)
            : cardOfAnOpenedApproval(opened, behind),
        ),
        connectedMacs,
        aSettingWaits: aPartWaitsIn(await settingsOf(vault)),
      } satisfies ReplyToAList;
    });
  }

  async prepare({ card: shown, login }: PressedCard) {
    const vault = await this.openVault();
    if (vault.kind === "unread")
      return { kind: "unread" } satisfies ReplyToAPreparation;
    if (vault.kind !== "open") return this.closed(vault);
    const answered = {
      approval: shown.approval,
      question: bytesStoredAs(shown.question),
    };
    const mac = sealedMacOf(shown.mac);
    return this.asking(vault, async (asks) => {
      if (shown.asked.kind === "keys" && canBeGiven(shown.asked))
        await this.readForACard(asks, vault);
      const behind = await vaultBehindTheCards(vault);
      const opened = await openedApproval(answered, mac, accountOf(vault));
      if (opened === null)
        return {
          kind: "changed",
          card: unconfirmedCard(shown.approval),
        } satisfies ReplyToAPreparation;
      const { asked, keyOfTheQuestions } = opened;
      const card = cardOfAnOpenedApproval(opened, behind);
      if (!showsTheSame(shown.asked, card.asked))
        return { kind: "changed", card } satisfies ReplyToAPreparation;
      const answer = await sealedAnswer(
        answered,
        { encryptionPublicKey: mac.encryptionPublicKey, keyOfTheQuestions },
        asked.kind === "login"
          ? answerAboutALogin(behind.loginsFitting(asked.page), login)
          : answerAboutKeys(asked, behind.keysNamed),
      );
      return {
        kind: "prepared",
        answer: base64UrlOf(answer),
      } satisfies ReplyToAPreparation;
    });
  }

  async answer({ approval, answer }: AnswerToAnApproval) {
    const reply = await this.requested((asks) =>
      asks.asked((device) =>
        answerAnApproval(asks.server, device, { approval, answer }),
      ),
    );
    if (reply.kind === "taken" || reply.kind === "over")
      await this.number.isOver(approval);
    return reply;
  }

  end(mac: string) {
    return this.requested((asks) =>
      asks.asked((device) => endAnAskingDevice(asks.server, device, mac)),
    );
  }

  private async requested(request: (asks: AsksOfAMatch) => Promise<Answer>) {
    const vault = await this.openVault();
    if (vault.kind === "unread")
      return { kind: "away" } satisfies ReplyToARequest;
    if (vault.kind !== "open") return this.closed(vault);
    return this.asking(
      vault,
      async (asks, way) =>
        replyTo(await request(asks), way) satisfies ReplyToARequest,
    );
  }

  private async readAtAnOpening(asks: AsksOfAMatch, vault: ConnectedVault) {
    const { commands } = this.device;
    if ((await askingDeviceBeside(vault.connected, commands)) === null)
      return false;
    await this.readTheSettings(asks, vault);
    handTheSettingsOver(vault.holder, commands);
    return true;
  }

  private async readForACard(asks: AsksOfAMatch, vault: ConnectedVault) {
    const followsOtherSettings = await this.readTheSettings(asks, vault);
    if (followsOtherSettings)
      handTheSettingsOver(vault.holder, this.device.commands);
  }

  private async readTheSettings(
    asks: AsksOfAMatch,
    { holder, connected }: ConnectedVault,
  ) {
    let followsOtherSettings = false;
    const way = new WayWithALimit(
      this.device.way,
      longestWaitForTheSettingsOfTheKeys,
    );
    try {
      const answer = await asks.asked((device) =>
        askForTheSettingsOfTheKeys(
          { ...asks.server, fetch: way.fetch },
          device,
        ),
      );
      if (answer.kind !== "taken") return false;
      await changeTheSettingsKeptBy(
        holder,
        connected.signing.device,
        (kept) => {
          const read = afterAReading(kept, answer.body);
          followsOtherSettings = !followTheSame(kept, read);
          return read;
        },
      );
      return followsOtherSettings;
    } finally {
      way.close();
    }
  }

  private async openVault() {
    const keyOfTheFile = await this.device.keyOfTheFile();
    if (keyOfTheFile === null) return locked;
    const file = await openedFileOf(this.device, keyOfTheFile);
    if (file === null) return { kind: "unread" } as const;
    const holder = {
      kind: "open",
      keyOfTheFile,
      vault: file.vault.id,
      storage: this.device.local,
    } satisfies OpenVault;
    const connected = await connectedDeviceOf(holder);
    if (connected === null) return notConnected;
    return { kind: "open", holder, file, connected } as const;
  }

  private async closed<Closed extends typeof locked | typeof notConnected>(
    reply: Closed,
  ) {
    await this.number.none();
    return reply;
  }

  private async asking<Got>(
    { holder, connected }: ConnectedVault,
    act: (asks: AsksOfAMatch, way: WayWithALimit) => Promise<Got>,
  ) {
    const way = new WayWithALimit(this.device.way);
    try {
      return await act(
        new AsksOfAMatch({ ...this.device, way }, connected),
        way,
      );
    } catch (error) {
      if (!(error instanceof Stopped)) throw error;
      if (error.reason !== "not-recognized") return this.closed(locked);
      await markAsEnded(holder, connected.signing.device);
      return this.closed(notConnected);
    } finally {
      way.close();
    }
  }
}
