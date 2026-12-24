import { bytesToB64 } from "chrome-vault/src/crypto";
import type { Bytes } from "chrome-vault/src/crypto";
import {
  ensureDeviceState,
  loadDeviceState,
  updateDevices,
  upsertDevice,
} from "chrome-vault/src/devices";
import type { PairedDevice } from "chrome-vault/src/devices";
import { HostUnavailableError } from "chrome-vault/src/host";
import {
  countOfEntries,
  countOfEntriesNotSeen,
  moment,
} from "chrome-vault/src/kinds-of-numbers";
import type {
  CountOfEntries,
  Moment,
  Port,
} from "chrome-vault/src/kinds-of-numbers";
import {
  ConnectionClosedError,
  HandshakeError,
  RejectedError,
  SharePort,
  acknowledge,
  awaitPairing,
  confirmPairing,
  entryAsReceived,
  generateIdentity,
  initiate,
  initiateHello,
  loadIdentity,
  normalizeSas,
  receiveNext,
  signHello,
  respond,
  respondHello,
  sendDone,
  sendEntry,
} from "chrome-vault/src/share";
import type { Identity, PeerHello, Session } from "chrome-vault/src/share";
import {
  getSessionDek,
  loadSettings,
  loadVault,
  updateVault,
} from "chrome-vault/src/store";
import { readEntries, writeEntries } from "chrome-vault/src/vault";
import type { Entry } from "chrome-vault/src/vault";
import { plain } from "code-checks/values/kind";

export const SHARE_ALARM = "share-listen";
const PAIRING_MS = 2 * 60_000;
const STATE_KEY = "share";
const UNSEEN_KEY = "unseenReceived";

interface RespondingPairing {
  until: Moment;
  stage: "waiting" | "code" | "request";
  peerName?: string;
  sas?: string;
}

interface RequestingPairing {
  stage: "connecting" | "code" | "waiting" | "done" | "failed";
  peerName?: string;
  message?: string;
}

export interface ShareState {
  listening: boolean;
  name: string;
  id: string | null;
  addrs: string[];
  error: string;
  pairing: RespondingPairing | null;
  outbound: RequestingPairing | null;
  lastReceived?: { from: string; title: string; at: Moment };
}

let state: ShareState;
state = {
  listening: false,
  name: "",
  id: null,
  addrs: [],
  error: "",
  pairing: null,
  outbound: null,
};

async function publish() {
  await chrome.storage.session.set({ [STATE_KEY]: state });
}

export async function getShareState() {
  return state;
}

interface Unlocked {
  dek: Bytes;
  vaultId: string;
  identity: Identity;
  devices: PairedDevice[];
  myName: string;
}

async function unlocked() {
  const dek = await getSessionDek();
  if (!dek) return null;
  const vault = await loadVault();
  if (!vault) return null;
  const st = await ensureDeviceState(dek, vault.id);
  const { deviceName } = await loadSettings();
  return {
    dek,
    vaultId: vault.id,
    identity: await loadIdentity(st.identity),
    devices: st.devices,
    myName: deviceName,
  } satisfies Unlocked;
}

const known = (devices: PairedDevice[], peer: PeerHello) =>
  devices.find((d) => d.id === peer.id && d.spki === bytesToB64(peer.spki));

function describe(err: unknown) {
  if (err instanceof HostUnavailableError)
    return "vault 앱과 연결되지 않았어요";
  return err instanceof Error ? err.message : String(err);
}

async function touchDevice(u: Unlocked, id: string) {
  await updateDevices(u.dek, u.vaultId, (devices) =>
    devices.map((d) =>
      d.id === id ? { ...d, lastSeenAt: new Date().toISOString() } : d,
    ),
  );
}

let listener: SharePort | undefined;
let starting: Promise<void> | undefined;

export function ensureListening() {
  if (starting) return starting;
  const started = (async () => {
    try {
      const u = await unlocked();
      if (!u) {
        stopListening();
        return;
      }
      if (listener && !listener.isGone) return;
      let lastErr: unknown;
      for (let attempt = 0; attempt < 5; attempt++) {
        if (attempt) await new Promise((r) => setTimeout(r, 300));
        const port = new SharePort();
        try {
          const { name, addrs } = await port.listen({
            name: u.myName,
            deviceId: u.identity.id,
          });
          listener = port;
          Object.assign(state, {
            listening: true,
            name,
            id: u.identity.id,
            addrs,
            error: "",
          });
          await publish();
          void serveConnections(port);
          return;
        } catch (err) {
          port.close();
          lastErr = err;
          if (err instanceof HostUnavailableError) break;
        }
      }
      Object.assign(state, {
        listening: false,
        name: u.myName,
        id: u.identity.id,
        addrs: [],
        error: describe(lastErr),
      });
      await publish();
    } finally {
      starting = undefined;
    }
  })();
  starting = started;
  return started;
}

export function stopListening() {
  listener?.close();
  listener = undefined;
  Object.assign(state, { listening: false, addrs: [], pairing: null });
  void publish();
}

const isServing = (port: SharePort) => listener === port && !port.isGone;

async function serveConnections(port: SharePort) {
  port.onGone = () => {
    if (listener === port) {
      listener = undefined;
      Object.assign(state, {
        listening: false,
        addrs: [],
        pairing: null,
        error: "",
      });
      void publish();
    }
  };
  while (isServing(port)) {
    try {
      await port.waitPeer();
    } catch {
      return;
    }
    try {
      await handleInbound(port);
    } catch (err) {
      if (
        !(err instanceof ConnectionClosedError) &&
        !(err instanceof HandshakeError) &&
        !(err instanceof HostUnavailableError)
      ) {
        console.warn("share: 받기 중 오류", err);
      }
    } finally {
      await port.disconnect();
    }
  }
}

let resolvePairingDecision: ((allow: boolean) => void) | undefined;
let pairingTimer: ReturnType<typeof setTimeout> | undefined;

const pairingActive = () =>
  Boolean(state.pairing && state.pairing.until > moment.of(Date.now()));

const endOfAPairingThatStartsNow = () => moment.of(Date.now() + PAIRING_MS);

function waitForPairing() {
  state.pairing = { until: endOfAPairingThatStartsNow(), stage: "waiting" };
  clearTimeout(pairingTimer);
  pairingTimer = setTimeout(() => {
    if (state.pairing?.stage === "waiting") {
      state.pairing = null;
      void publish();
    }
  }, PAIRING_MS);
}

interface PeerConnection {
  port: SharePort;
  session: Session;
  peer: PeerHello;
  u: Unlocked;
}

async function handleInbound(port: SharePort) {
  const session = await respond(port);
  const u = await unlocked();
  if (!u) {
    const identityOfNobody = await throwawayIdentity();
    await respondHello(port, session, async () => ({
      ...(await signHello(session, identityOfNobody, "responder")),
      name: "",
      status: "busy",
    }));
    return;
  }
  const statusFor = (initiator: PeerHello) => {
    if (initiator.intent === "pair") {
      return pairingActive() ? "pair" : "unknown";
    }
    return known(u.devices, initiator) ? "ok" : "unknown";
  };
  const { peer, status } = await respondHello(
    port,
    session,
    async (initiator) => {
      const judgedBeforeSigning = statusFor(initiator);
      return {
        ...(await signHello(session, u.identity, "responder")),
        name: u.myName,
        status: judgedBeforeSigning,
      };
    },
  );
  if (status === "ok") await receiveEntries({ port, session, u, peer });
  else if (status === "pair") await receivePairing({ port, session, u, peer });
}

async function throwawayIdentity() {
  return loadIdentity(await generateIdentity());
}

async function receiveEntries({ port, session, u, peer }: PeerConnection) {
  const from = (known(u.devices, peer)?.name || peer.name) ?? "";
  let count = 0;
  for (;;) {
    const entry = await receiveNext(port, session.key);
    if (!entry) break;
    try {
      const dek = await getSessionDek();
      if (!dek) throw new Error("잠김");
      const now = new Date().toISOString();
      await updateVault(async (vault) => {
        if (!vault) throw new Error("금고 파일이 사라졌어요");
        const entries = await readEntries(vault, dek);
        return writeEntries(vault, dek, [
          ...entries,
          entryAsReceived(entry, from, now),
        ]);
      });
      count++;
      state.lastReceived = {
        from,
        title: entry.title || entry.url || "",
        at: moment.of(Date.now()),
      };
      await acknowledge(port, true);
    } catch {
      await acknowledge(port, false);
    }
  }
  if (count) {
    await bumpUnseen(countOfEntries.of(count));
    await touchDevice(u, peer.id);
    await publish();
  }
}

async function receivePairing({ port, session, u, peer }: PeerConnection) {
  state.pairing = {
    until: endOfAPairingThatStartsNow(),
    stage: "code",
    peerName: peer.name,
    sas: session.sas,
  };
  await publish();
  let ok = false;
  try {
    ok = await awaitPairing(port, session);
  } catch (err) {
    if (pairingActive()) waitForPairing();
    await publish();
    throw err;
  }
  if (!ok) {
    waitForPairing();
    await publish();
    return;
  }
  state.pairing = {
    until: endOfAPairingThatStartsNow(),
    stage: "request",
    peerName: peer.name,
    sas: session.sas,
  };
  await publish();
  const allow = await new Promise<boolean>((resolve) => {
    resolvePairingDecision = resolve;
    setTimeout(() => resolve(false), PAIRING_MS);
  });
  resolvePairingDecision = undefined;
  await confirmPairing(port, session, allow);
  if (allow) {
    await updateDevices(u.dek, u.vaultId, (devices) =>
      upsertDevice(devices, {
        id: peer.id,
        name: peer.name || "이름 없는 기기",
        spki: bytesToB64(peer.spki),
        pairedAt: new Date().toISOString(),
      }),
    );
  }
  clearTimeout(pairingTimer);
  state.pairing = null;
  await publish();
}

export async function startPairing() {
  await ensureListening();
  if (!state.listening) return state;
  if (state.pairing?.stage === "code" || state.pairing?.stage === "request")
    return state;
  waitForPairing();
  await publish();
  return state;
}

export async function stopPairing() {
  clearTimeout(pairingTimer);
  resolvePairingDecision?.(false);
  state.pairing = null;
  await publish();
}

export function decidePairing(allow: boolean) {
  resolvePairingDecision?.(allow);
}

export interface SendResult {
  name: string;
  sent: CountOfEntries;
  rejected: CountOfEntries;
}

export async function sendTo(peerId: string, entryIds: string[]) {
  const u = await unlocked();
  if (!u) throw new Error("먼저 잠금을 해제해 주세요");
  const device = u.devices.find((d) => d.id === peerId);
  if (!device)
    throw new Error(
      "연결된 기기가 아니에요. 설정에서 기기를 다시 연결해 주세요",
    );
  const vault = await loadVault();
  if (!vault) throw new Error("금고 파일이 없어요");
  const all = await readEntries(vault, u.dek);
  const entries = entryIds
    .map((id) => all.find((e) => e.id === id))
    .filter((e): e is Entry => Boolean(e));
  if (!entries.length) throw new Error("보낼 항목이 없어요");

  const port = new SharePort();
  try {
    const peers = await port.discover(2500, device.id);
    const target = peers.find((p) => p.id === device.id);
    if (!target) {
      throw new Error(
        `"${device.name}" 기기를 찾을 수 없어요. 상대 PC에서 Chrome이 켜져 있고 금고가 열려 있는지, 같은 네트워크인지 확인해 주세요`,
      );
    }
    await port.connect(target.addr, target.port);
    const session = await initiate(port);
    const hello = await initiateHello(port, session, {
      ...(await signHello(session, u.identity, "initiator")),
      name: u.myName,
      intent: "send",
    });
    if (hello.id !== device.id || bytesToB64(hello.spki) !== device.spki) {
      throw new Error(
        `"${device.name}" 기기가 전에 연결한 기기와 달라요. 상대가 다시 설치했거나 중간에 다른 기기가 끼어들었을 수 있어요. 설정에서 기기를 지우고 다시 연결해 주세요`,
      );
    }
    if (hello.status !== "ok") {
      throw new Error(
        hello.status === "busy"
          ? `"${device.name}" 기기의 금고가 잠겨 있어요. 그 금고를 연 뒤에 다시 보내 주세요`
          : `"${device.name}" 기기에 이 PC가 연결되어 있지 않아요. 설정의 다른 기기에서 다시 연결해 주세요`,
      );
    }
    let sent = 0;
    let rejected = 0;
    for (const e of entries) {
      try {
        await sendEntry(port, session.key, e);
        sent++;
      } catch (err) {
        if (!(err instanceof RejectedError)) throw err;
        rejected++;
      }
    }
    await sendDone(port);
    await touchDevice(u, device.id);
    return {
      name: device.name,
      sent: countOfEntries.of(sent),
      rejected: countOfEntries.of(rejected),
    } satisfies SendResult;
  } finally {
    port.close();
  }
}

let outbound: PeerConnection | undefined;

export async function discoverPeers() {
  const u = await unlocked();
  if (!u) throw new Error("먼저 잠금을 해제해 주세요");
  const port = new SharePort();
  try {
    const peers = await port.discover(1500);
    return peers
      .filter((p) => p.id !== u.identity.id)
      .map((p) => ({ ...p, paired: u.devices.some((d) => d.id === p.id) }));
  } finally {
    port.close();
  }
}

export async function beginPairing(addr: string, tcpPort: Port) {
  cancelPairing();
  const u = await unlocked();
  if (!u) throw new Error("먼저 잠금을 해제해 주세요");
  state.outbound = { stage: "connecting" };
  await publish();
  const port = new SharePort();
  try {
    await port.connect(addr, tcpPort);
    const session = await initiate(port);
    const peer = await initiateHello(port, session, {
      ...(await signHello(session, u.identity, "initiator")),
      name: u.myName,
      intent: "pair",
    });
    if (peer.status !== "pair") {
      throw new Error(
        peer.status === "busy"
          ? "상대 PC의 금고가 잠겨 있어요. 그 금고를 연 뒤에 다시 시도해 주세요"
          : `"${peer.name || addr}" 기기가 연결 요청을 받고 있지 않아요. 상대 PC의 설정에서 "연결 요청 받기"를 누른 뒤 다시 시도해 주세요`,
      );
    }
    outbound = { port, session, peer, u };
    port.onClosed = () => {
      if (outbound?.port === port) {
        outbound = undefined;
        state.outbound = {
          stage: "failed",
          peerName: peer.name,
          message: "상대가 연결을 끊었어요",
        };
        void publish();
      }
    };
    state.outbound = { stage: "code", peerName: peer.name };
    await publish();
    return state;
  } catch (err) {
    port.close();
    state.outbound = { stage: "failed", message: describe(err) };
    await publish();
    throw err;
  }
}

export async function submitPairingCode(code: string) {
  const o = outbound;
  if (!o) throw new Error("진행 중인 연결 요청이 없어요");
  if (normalizeSas(code).length !== 6) throw new Error("코드는 숫자 6자리예요");
  if (normalizeSas(code) !== o.session.sas) {
    cancelPairing();
    state.outbound = {
      stage: "failed",
      peerName: o.peer.name,
      message:
        "코드가 달라서 연결하지 않았어요. 다른 기기이거나 중간에 누가 끼어들었을 수 있어요",
    };
    await publish();
    return state;
  }
  state.outbound = { stage: "waiting", peerName: o.peer.name };
  await publish();
  try {
    await confirmPairing(o.port, o.session, true);
    const ok = await awaitPairing(o.port, o.session);
    if (ok) {
      await updateDevices(o.u.dek, o.u.vaultId, (devices) =>
        upsertDevice(devices, {
          id: o.peer.id,
          name: o.peer.name || "이름 없는 기기",
          spki: bytesToB64(o.peer.spki),
          pairedAt: new Date().toISOString(),
        }),
      );
      state.outbound = { stage: "done", peerName: o.peer.name };
    } else {
      state.outbound = {
        stage: "failed",
        peerName: o.peer.name,
        message: "상대가 연결을 허용하지 않았어요",
      };
    }
  } catch (err) {
    state.outbound = {
      stage: "failed",
      peerName: o.peer.name,
      message: describe(err),
    };
  } finally {
    if (outbound === o) outbound = undefined;
    o.port.close();
    await publish();
  }
  return state;
}

export function cancelPairing() {
  const o = outbound;
  outbound = undefined;
  o?.port.close();
  if (
    state.outbound &&
    state.outbound.stage !== "done" &&
    state.outbound.stage !== "failed"
  )
    state.outbound = null;
  void publish();
}

export async function clearOutbound() {
  state.outbound = null;
  await publish();
}

export type DeviceSummary = Pick<
  PairedDevice,
  "id" | "name" | "pairedAt" | "lastSeenAt"
>;

export async function listDevices() {
  const dek = await getSessionDek();
  const vault = dek ? await loadVault() : null;
  if (!dek || !vault) return [];
  const st = await loadDeviceState(dek, vault.id);
  return (st?.devices ?? [])
    .map(
      ({ id, name, pairedAt, lastSeenAt }) =>
        ({ id, name, pairedAt, lastSeenAt }) satisfies DeviceSummary,
    )
    .toSorted((a, b) => a.name.localeCompare(b.name, "ko"));
}

export async function forgetDevice(id: string) {
  const u = await unlocked();
  if (!u) throw new Error("먼저 잠금을 해제해 주세요");
  await updateDevices(u.dek, u.vaultId, (devices) =>
    devices.filter((d) => d.id !== id),
  );
}

export async function restartListening() {
  stopListening();
  await ensureListening();
}

async function bumpUnseen(received: CountOfEntries) {
  const { [UNSEEN_KEY]: current } = await chrome.storage.local.get(UNSEEN_KEY);
  const next =
    (countOfEntriesNotSeen.is(current) ? plain(current) : 0) + plain(received);
  await chrome.storage.local.set({ [UNSEEN_KEY]: next });
  await chrome.action.setBadgeBackgroundColor({ color: "#4f46e5" });
  await chrome.action.setBadgeText({ text: String(next) });
}

export async function markSeen() {
  await chrome.storage.local.remove(UNSEEN_KEY);
  await chrome.action.setBadgeText({ text: "" });
}

export type ShareMessage =
  | { type: "share-state" }
  | { type: "share-seen" }
  | { type: "share-devices" }
  | { type: "share-forget"; id: string }
  | { type: "share-send"; peerId: string; entryIds: string[] }
  | { type: "share-discover" }
  | { type: "share-pair-begin"; addr: string; port: Port }
  | { type: "share-pair-code"; code: string }
  | { type: "share-pair-cancel" }
  | { type: "share-pair-clear" }
  | { type: "share-pairing-start" }
  | { type: "share-pairing-stop" }
  | { type: "share-pairing-decide"; allow: boolean }
  | { type: "share-restart" };

export const isShareMessage = (m: unknown): m is ShareMessage =>
  typeof m === "object" &&
  m !== null &&
  "type" in m &&
  typeof m.type === "string" &&
  m.type.startsWith("share-");

export async function handleShareMessage(m: ShareMessage) {
  switch (m.type) {
    case "share-state":
      return { ok: true, state: await getShareState() };
    case "share-seen":
      await markSeen();
      return { ok: true };
    case "share-devices":
      return { ok: true, devices: await listDevices() };
    case "share-forget":
      await forgetDevice(m.id);
      return { ok: true, devices: await listDevices() };
    case "share-send":
      return { ok: true, result: await sendTo(m.peerId, m.entryIds) };
    case "share-discover":
      return { ok: true, peers: await discoverPeers() };
    case "share-pair-begin":
      return { ok: true, state: await beginPairing(m.addr, m.port) };
    case "share-pair-code":
      return { ok: true, state: await submitPairingCode(m.code) };
    case "share-pair-cancel":
      cancelPairing();
      return { ok: true };
    case "share-pair-clear":
      await clearOutbound();
      return { ok: true };
    case "share-pairing-start":
      return { ok: true, state: await startPairing() };
    case "share-pairing-stop":
      await stopPairing();
      return { ok: true };
    case "share-pairing-decide":
      decidePairing(m.allow);
      return { ok: true };
    case "share-restart":
      await restartListening();
      return { ok: true, state: await getShareState() };
  }
  return undefined;
}
