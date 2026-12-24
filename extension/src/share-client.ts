import type { SharePeer } from "chrome-vault/src/host";
import {
  countOfEntries,
  moment,
  port,
} from "chrome-vault/src/kinds-of-numbers";
import type {
  DeviceSummary,
  SendResult,
  ShareMessage,
  ShareState,
} from "chrome-vault/src/share-agent";

interface DiscoveredPeer extends SharePeer {
  paired: boolean;
}

type PairingStage = NonNullable<ShareState["pairing"]>["stage"];
type OutboundStage = NonNullable<ShareState["outbound"]>["stage"];

const PAIRING_STAGES = {
  waiting: true,
  code: true,
  request: true,
} satisfies Record<PairingStage, true>;
const OUTBOUND_STAGES = {
  connecting: true,
  code: true,
  waiting: true,
  done: true,
  failed: true,
} satisfies Record<OutboundStage, true>;

const NO_ANSWER = "확장이 응답하지 않아요. 화면을 닫고 다시 열어 주세요";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;
const isText = (value: unknown): value is string => typeof value === "string";
const isBoolean = (value: unknown): value is boolean =>
  typeof value === "boolean";
const isTextOrAbsent = (value: unknown) => value === undefined || isText(value);
const isListOf =
  <T>(check: (value: unknown) => value is T) =>
  (value: unknown): value is T[] =>
    Array.isArray(value) && value.every(check);
const isPairingStage = (value: unknown) =>
  isText(value) && Object.hasOwn(PAIRING_STAGES, value);
const isOutboundStage = (value: unknown) =>
  isText(value) && Object.hasOwn(OUTBOUND_STAGES, value);

const isPairing = (value: unknown) =>
  value === null ||
  (isRecord(value) &&
    moment.is(value.until) &&
    isPairingStage(value.stage) &&
    isTextOrAbsent(value.peerName) &&
    isTextOrAbsent(value.sas));

const isOutbound = (value: unknown) =>
  value === null ||
  (isRecord(value) &&
    isOutboundStage(value.stage) &&
    isTextOrAbsent(value.peerName) &&
    isTextOrAbsent(value.message));

const isLastReceived = (value: unknown) =>
  value === undefined ||
  (isRecord(value) &&
    isText(value.from) &&
    isText(value.title) &&
    moment.is(value.at));

const isShareState = (value: unknown): value is ShareState =>
  isRecord(value) &&
  isBoolean(value.listening) &&
  isText(value.name) &&
  (value.id === null || isText(value.id)) &&
  isListOf(isText)(value.addrs) &&
  isText(value.error) &&
  isPairing(value.pairing) &&
  isOutbound(value.outbound) &&
  isLastReceived(value.lastReceived);

const isDeviceSummary = (value: unknown): value is DeviceSummary =>
  isRecord(value) &&
  isText(value.id) &&
  isText(value.name) &&
  isText(value.pairedAt) &&
  isTextOrAbsent(value.lastSeenAt);

const isSendResult = (value: unknown): value is SendResult =>
  isRecord(value) &&
  isText(value.name) &&
  countOfEntries.is(value.sent) &&
  countOfEntries.is(value.rejected);

const isDiscoveredPeer = (value: unknown): value is DiscoveredPeer =>
  isRecord(value) &&
  isText(value.name) &&
  isTextOrAbsent(value.id) &&
  isText(value.addr) &&
  port.is(value.port) &&
  isBoolean(value.paired);

const isDeviceList = isListOf(isDeviceSummary);
const isPeerList = isListOf(isDiscoveredPeer);

const errorIn = (reply: unknown) =>
  isRecord(reply) && isText(reply.error) ? reply.error : undefined;

function answerOf(reply: unknown) {
  if (!reply) throw new Error(NO_ANSWER);
  if (!isRecord(reply) || !reply.ok) throw new Error(errorIn(reply));
  return reply;
}

export async function shareCall(message: ShareMessage) {
  return answerOf(await chrome.runtime.sendMessage(message));
}

function stateIn(reply: Record<string, unknown>) {
  if (!isShareState(reply.state)) throw new Error(NO_ANSWER);
  return reply.state;
}

function devicesIn(reply: Record<string, unknown>) {
  if (!isDeviceList(reply.devices)) throw new Error(NO_ANSWER);
  return reply.devices;
}

function resultIn(reply: Record<string, unknown>) {
  if (!isSendResult(reply.result)) throw new Error(NO_ANSWER);
  return reply.result;
}

function peersIn(reply: Record<string, unknown>) {
  if (!isPeerList(reply.peers)) throw new Error(NO_ANSWER);
  return reply.peers;
}

export const shareCallForState = (message: ShareMessage) =>
  shareCall(message).then(stateIn);
export const shareState = () => shareCallForState({ type: "share-state" });
export const shareDevices = () =>
  shareCall({ type: "share-devices" }).then(devicesIn);
export const shareSend = (peerId: string, entryIds: string[]) =>
  shareCall({ type: "share-send", peerId, entryIds }).then(resultIn);
export const shareDiscover = () =>
  shareCall({ type: "share-discover" }).then(peersIn);

function passShareState(value: unknown, callback: (state: ShareState) => void) {
  if (isShareState(value)) callback(value);
}

export function onShareState(callback: (state: ShareState) => void) {
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area === "session") passShareState(changes.share?.newValue, callback);
  });
  shareState().then(callback, () => undefined);
}
