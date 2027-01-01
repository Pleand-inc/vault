import assert from "node:assert/strict";
import { test } from "node:test";

import { b64ToBytes, bytesToB64 } from "chrome-vault/src/crypto";
import type { Bytes } from "chrome-vault/src/crypto";
import { saveDeviceState } from "chrome-vault/src/devices";
import type { PairedDevice } from "chrome-vault/src/devices";
import type { HostRequest, SharePeer } from "chrome-vault/src/host";
import { port } from "chrome-vault/src/kinds-of-numbers";
import {
  acknowledge,
  generateIdentity,
  initiate,
  initiateHello,
  loadIdentity,
  receiveNext,
  respond,
  respondHello,
  sendDone,
  signHello,
} from "chrome-vault/src/share";
import type { Channel, Identity, Intent } from "chrome-vault/src/share";
import {
  beginPairing,
  cancelPairing,
  discoverPeers,
  ensureListening,
  forgetDevice,
  getShareState,
  listDevices,
  sendTo,
  startPairing,
  stopListening,
  stopPairing,
} from "chrome-vault/src/share-agent";
import { createVault, readEntries, writeEntries } from "chrome-vault/src/vault";
import type { Entry, Vault } from "chrome-vault/src/vault";
import { Lane, NativePort, storageArea } from "chrome-vault/test/fakes";
import { kindOf, plain } from "code-checks/values/kind";
import type { Kind } from "code-checks/values/kind";
import { count } from "code-checks/values/sets";

const TWO_MINUTES = 2 * 60_000;

const countOfConnections = kindOf(["countOfConnections"], count);
type CountOfConnections = Kind<typeof countOfConnections>;
const oneConnection = countOfConnections.of(1);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

class ShareHost {
  readonly ports = new Array<NativePort>();
  readonly peers = new Array<SharePeer>();
  private readonly farLanes = new Map<NativePort, Lane>();
  private readonly connectionWaiters = new Array<(far: Channel) => void>();
  refusalOfAConnection = "";
  private listenOpens = Promise.resolve();
  private openListening = () => {};

  holdListening() {
    this.listenOpens = new Promise((open) => {
      this.openListening = () => open();
    });
  }

  releaseListening() {
    this.openListening();
  }

  connect() {
    const native = new NativePort();
    native.onPost = (message) => this.answer(native, message);
    this.ports.push(native);
    return native;
  }

  nextConnection() {
    return new Promise<Channel>((resolve) =>
      this.connectionWaiters.push(resolve),
    );
  }

  peerConnects() {
    const [listening] = this.ports;
    assert.ok(listening, "받기 포트가 열려 있다");
    const far = this.farEndOf(listening);
    listening.deliver({ ok: true, event: "share-peer", addr: "10.0.0.2:1" });
    return far;
  }

  peerHangsUp() {
    const [listening] = this.ports;
    assert.ok(listening, "받기 포트가 열려 있다");
    listening.deliver({ ok: true, event: "share-closed" });
  }

  requestsOf(type: string) {
    return this.ports.flatMap((native) =>
      native.posted.filter(
        (message) => isRecord(message) && message.type === type,
      ),
    );
  }

  async untilDisconnected(connections: CountOfConnections) {
    while (this.requestsOf("share-disconnect").length < plain(connections))
      await new Promise((resolve) => setImmediate(resolve));
  }

  private farEndOf(native: NativePort) {
    const lane = new Lane();
    this.farLanes.set(native, lane);
    return {
      send: async (bytes: Bytes) =>
        native.deliver({
          ok: true,
          event: "share-data",
          data: bytesToB64(bytes),
        }),
      recv: () => lane.take(),
    } satisfies Channel;
  }

  private answer(native: NativePort, message: unknown) {
    if (!isRecord(message) || typeof message.id !== "number") return;
    const reply = { ok: true, id: message.id };
    if (message.type === "share-listen")
      Object.assign(reply, { name: "이 PC", port: 7000, addrs: ["10.0.0.1"] });
    if (message.type === "share-discover")
      Object.assign(reply, { peers: this.peers });
    if (message.type === "share-connect" && this.refusalOfAConnection !== "")
      Object.assign(reply, { ok: false, message: this.refusalOfAConnection });
    else if (message.type === "share-connect")
      this.connectionWaiters.shift()?.(this.farEndOf(native));
    if (message.type === "share-send" && typeof message.data === "string")
      this.farLanes.get(native)?.put(b64ToBytes(message.data));
    const answered =
      message.type === "share-listen" ? this.listenOpens : Promise.resolve();
    void answered.then(() => native.deliver(reply));
  }
}

const { vault, dek } = await createVault("correct horse battery", [
  {
    id: "mail",
    title: "회사 메일",
    url: "https://mail.example.com",
    username: "alice@example.com",
    password: "W0rk!secret",
  },
]);
const storedIdentityOfMe = await generateIdentity();
const me = await loadIdentity(storedIdentityOfMe);
const identity = async () => loadIdentity(await generateIdentity());

async function useChrome(vaultOnDisk: Vault | null, sessionDek: Bytes | null) {
  const host = new ShareHost();
  const session = storageArea();
  if (sessionDek) session.data.set("dek", bytesToB64(sessionDek));
  Object.assign(globalThis, {
    chrome: {
      storage: { session, local: storageArea() },
      runtime: {
        connectNative: () => host.connect(),
        async sendNativeMessage(_: string, message: HostRequest) {
          assert.equal(message.type, "read");
          return { ok: true, vault: vaultOnDisk, revision: "r1", location: "" };
        },
      },
    },
  });
  stopListening();
  cancelPairing();
  await stopPairing();
  return host;
}

async function pairedWith(devices: PairedDevice[]) {
  await saveDeviceState(dek, vault.id, {
    identity: storedIdentityOfMe,
    devices,
  });
}

const deviceOf = (peer: Identity, name: string, spki = peer.spki) =>
  ({
    id: peer.id,
    name,
    spki: bytesToB64(spki),
    pairedAt: "2026-01-01T00:00:00.000Z",
    lastSeenAt: "2026-01-02T00:00:00.000Z",
  }) satisfies PairedDevice;

const peerOf = (id: string, name: string) =>
  ({ name, id, addr: "10.0.0.9", port: port.of(7000) }) satisfies SharePeer;

async function receiveAsResponder(far: Channel, responder: Identity) {
  const session = await respond(far);
  await respondHello(far, session, async () => ({
    ...(await signHello(session, responder, "responder")),
    name: "받는 PC",
    status: "ok",
  }));
  while (await receiveNext(far, session.key)) await acknowledge(far, true);
}

async function helloFrom(host: ShareHost, initiator: Identity, intent: Intent) {
  const far = host.peerConnects();
  const session = await initiate(far);
  const peer = await initiateHello(far, session, {
    ...(await signHello(session, initiator, "initiator")),
    name: "보내는 PC",
    intent,
  });
  return { far, peer };
}

test("잠겨 있거나 금고 파일이 없으면 기기 목록은 비어 있고, 열려 있으면 공개키 없이 이름 순으로 준다", async () => {
  const [office, home] = await Promise.all([identity(), identity()]);
  const devices = [deviceOf(office, "회사 PC"), deviceOf(home, "집 PC")];
  await useChrome(vault, dek);
  await pairedWith(devices);
  assert.deepEqual(await listDevices(), [
    {
      id: home.id,
      name: "집 PC",
      pairedAt: "2026-01-01T00:00:00.000Z",
      lastSeenAt: "2026-01-02T00:00:00.000Z",
    },
    {
      id: office.id,
      name: "회사 PC",
      pairedAt: "2026-01-01T00:00:00.000Z",
      lastSeenAt: "2026-01-02T00:00:00.000Z",
    },
  ]);
  for (const [vaultOnDisk, sessionDek] of [
    [vault, null],
    [null, dek],
  ] as const) {
    await useChrome(vaultOnDisk, sessionDek);
    await pairedWith(devices);
    assert.deepEqual(await listDevices(), []);
  }
});

test("잠겨 있거나 금고 파일이 없으면 보내기, 기기 찾기, 연결 요청, 기기 지우기는 잠금 해제부터 하라고 거절한다", async () => {
  const actions = [
    () => sendTo("someone", ["mail"]),
    () => discoverPeers(),
    () => beginPairing("10.0.0.2", port.of(7000)),
    () => forgetDevice("someone"),
  ];
  for (const [vaultOnDisk, sessionDek] of [
    [vault, null],
    [null, dek],
  ] as const) {
    const host = await useChrome(vaultOnDisk, sessionDek);
    for (const action of actions)
      await assert.rejects(action(), /먼저 잠금을 해제해 주세요/);
    assert.equal(host.ports.length, 0);
  }
});

test("ensureListening 은 잠겨 있으면 받기를 열지 않고, 열려 있으면 여러 번 불려도 받기 포트를 하나만 연다", async () => {
  const lockedHost = await useChrome(vault, null);
  await ensureListening();
  assert.equal(lockedHost.ports.length, 0);
  assert.equal((await getShareState()).listening, false);

  const host = await useChrome(vault, dek);
  await pairedWith([]);
  host.holdListening();
  const both = Promise.all([ensureListening(), ensureListening()]);
  await new Promise((resolve) => setTimeout(resolve, 100));
  host.releaseListening();
  await both;
  await ensureListening();
  assert.equal(host.ports.length, 1);
  assert.equal(host.requestsOf("share-listen").length, 1);
  assert.equal((await getShareState()).listening, true);
});

test("보내기: 받는 기기의 공개키가 등록된 것과 다르면 지문이 같아도 항목을 보내지 않는다", async () => {
  const host = await useChrome(vault, dek);
  const [receiver, impostorKey] = await Promise.all([identity(), identity()]);
  host.peers.push(peerOf(receiver.id, "받는 PC"));

  await pairedWith([deviceOf(receiver, "받는 PC")]);
  const sent = host
    .nextConnection()
    .then((far) => receiveAsResponder(far, receiver));
  assert.deepEqual(await sendTo(receiver.id, ["mail"]), {
    name: "받는 PC",
    sent: 1,
    rejected: 0,
  });
  await sent;

  await pairedWith([deviceOf(receiver, "받는 PC", impostorKey.spki)]);
  void host.nextConnection().then((far) => receiveAsResponder(far, receiver));
  await assert.rejects(
    sendTo(receiver.id, ["mail"]),
    /전에 연결한 기기와 달라요/,
  );
});

test("보내기: 고른 항목에 발급용 키가 있으면 함께 고른 로그인도 보내지 않고 거절한다", async () => {
  const receiver = await identity();
  const maker = {
    id: "maker",
    title: "records-maker",
    url: "https://api.example.com/",
    password: "value of the maker",
    kind: "key",
    scheme: "bearer",
    level: "maker",
  } satisfies Entry;
  const withAMaker = await writeEntries(vault, dek, [
    ...(await readEntries(vault, dek)),
    maker,
  ]);
  const host = await useChrome(withAMaker, dek);
  host.peers.push(peerOf(receiver.id, "받는 PC"));
  await pairedWith([deviceOf(receiver, "받는 PC")]);

  await assert.rejects(
    sendTo(receiver.id, ["mail", maker.id]),
    /발급용 키는 다른 기기로 보내지 않아요/u,
  );

  assert.deepEqual(host.requestsOf("share-connect"), []);
});

test("받기: 보낸 기기의 공개키가 등록된 것과 다르면 지문이 같아도 모르는 기기로 답한다", async () => {
  const host = await useChrome(vault, dek);
  const sender = await identity();
  await pairedWith([deviceOf(sender, "보내는 PC")]);
  await ensureListening();
  const known = await helloFrom(host, sender, "send");
  assert.equal(known.peer.status, "ok");
  await sendDone(known.far);
  await host.untilDisconnected(oneConnection);

  const impostorKey = await identity();
  await pairedWith([deviceOf(sender, "보내는 PC", impostorKey.spki)]);
  const { peer } = await helloFrom(host, sender, "send");
  assert.equal(peer.status, "unknown");
});

test("기기 찾기는 이 PC 를 빼고, 이미 연결된 기기인지를 paired 로 알린다", async () => {
  const host = await useChrome(vault, dek);
  const [paired, stranger] = await Promise.all([identity(), identity()]);
  await pairedWith([deviceOf(paired, "회사 PC")]);
  host.peers.push(
    peerOf(me.id, "이 PC"),
    peerOf(paired.id, "회사 PC"),
    peerOf(stranger.id, "처음 보는 PC"),
  );
  assert.deepEqual(await discoverPeers(), [
    { ...peerOf(paired.id, "회사 PC"), paired: true },
    { ...peerOf(stranger.id, "처음 보는 PC"), paired: false },
  ]);
});

for (const typed of [50_123, 99_999])
  test(`연결 요청은 호스트에 포트 ${typed} 을 숫자 그대로 보낸다`, async () => {
    const host = await useChrome(vault, dek);
    await pairedWith([]);
    const connected = host.nextConnection();
    void beginPairing("10.0.0.2", port.of(typed)).catch(() => undefined);
    await connected;

    assert.match(
      JSON.stringify(host.requestsOf("share-connect")),
      new RegExp(`"port":${typed}[,}]`, "u"),
    );
  });

test("호스트가 거절한 연결 요청은 호스트가 말한 까닭으로 끝난다", async () => {
  const host = await useChrome(vault, dek);
  await pairedWith([]);
  const refusal = "상대 기기의 주소와 포트가 요청에 없어요";
  host.refusalOfAConnection = refusal;

  await assert.rejects(beginPairing("10.0.0.2", port.of(99_999)), {
    message: refusal,
  });

  assert.deepEqual((await getShareState()).outbound, {
    stage: "failed",
    message: refusal,
  });
});

test("받기가 시작되기 전에 연결 요청 받기를 누르면 받기를 시작하고 연결 요청을 기다린다", async () => {
  await useChrome(vault, dek);
  await pairedWith([]);
  const { listening: listenedBefore } = await getShareState();

  const { listening, pairing } = await startPairing();

  assert.equal(listenedBefore, false);
  assert.equal(listening, true);
  assert.equal(pairing?.stage, "waiting");
});

test("연결 요청 받기는 누른 때부터 2분 동안 열려 있고, 2분이 지나면 닫힌다", async (t) => {
  await useChrome(vault, dek);
  await pairedWith([]);
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  assert.equal((await startPairing()).pairing?.stage, "waiting");
  t.mock.timers.tick(TWO_MINUTES - 1);
  assert.equal((await getShareState()).pairing?.stage, "waiting");
  t.mock.timers.tick(1);
  assert.equal((await getShareState()).pairing, null);
});

test("모르는 기기의 연결 요청은 연결 요청 받기를 누른 뒤 2분 동안만 pair 로 받고, 그 뒤로는 unknown 으로 거절한다", async (t) => {
  const host = await useChrome(vault, dek);
  await pairedWith([]);
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  await startPairing();
  const stranger = await identity();
  const during = await helloFrom(host, stranger, "pair");
  assert.equal(during.peer.status, "pair");
  host.peerHangsUp();
  await host.untilDisconnected(oneConnection);
  assert.equal((await getShareState()).pairing?.stage, "waiting");

  t.mock.timers.tick(TWO_MINUTES);
  const after = await helloFrom(host, stranger, "pair");
  assert.equal(after.peer.status, "unknown");
});

test("연결 요청이 코드 단계로 진행 중이면 2분이 지나도 연결 요청 받기를 닫지 않는다", async (t) => {
  const host = await useChrome(vault, dek);
  await pairedWith([]);
  t.mock.timers.enable({ apis: ["setTimeout", "Date"] });
  await startPairing();
  await helloFrom(host, await identity(), "pair");
  while ((await getShareState()).pairing?.stage !== "code")
    await new Promise((resolve) => setImmediate(resolve));
  t.mock.timers.tick(TWO_MINUTES);
  assert.equal((await getShareState()).pairing?.stage, "code");
});
