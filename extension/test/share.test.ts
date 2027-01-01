import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";

import { b64ToBytes, bytesToB64, open, seal } from "chrome-vault/src/crypto";
import type { Box, Bytes } from "chrome-vault/src/crypto";
import { HostUnavailableError } from "chrome-vault/src/host";
import {
  ConnectionClosedError,
  RejectedError,
  SharePort,
  acknowledge,
  awaitPairing,
  confirmPairing,
  entryAsReceived,
  fingerprint,
  formatSas,
  generateIdentity,
  initiate,
  initiateHello,
  loadIdentity,
  normalizeSas,
  receiveNext,
  respond,
  respondHello,
  sendDone,
  sendEntry,
  signHello,
} from "chrome-vault/src/share";
import type {
  Channel,
  Identity,
  Intent,
  PeerStatus,
  Session,
  SharedEntry,
} from "chrome-vault/src/share";
import {
  createVault,
  readEntries,
  unlockWithPassword,
  writeEntries,
} from "chrome-vault/src/vault";
import type { Entry, KeyScheme } from "chrome-vault/src/vault";
import { passkeyOf } from "chrome-vault/test/asks-of-a-service";
import { Lane, NativePort, endOf } from "chrome-vault/test/fakes";

const encode = (text: string) => new TextEncoder().encode(text);
const decode = (bytes: Bytes) => new TextDecoder().decode(bytes);
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

function pair() {
  const aToB = new Lane();
  const bToA = new Lane();
  return [endOf(bToA, aToB), endOf(aToB, bToA)] as const;
}

function mirror() {
  const lane = new Lane();
  return endOf(lane, lane);
}

const ENTRY = {
  title: "회사 메일",
  url: "https://mail.example.com",
  username: "alice@example.com",
  password: "S3cret!pw#42",
  notes: "",
} satisfies SharedEntry;
const ENTRY2 = {
  title: "사내 위키",
  url: "https://wiki.example.com",
  username: "alice",
  password: "W1ki!pw",
  notes: "메모",
} satisfies SharedEntry;

const identity = async () => loadIdentity(await generateIdentity());

const helloOfInitiator = async (
  session: Session,
  me: Identity,
  intent: Intent,
) => ({
  ...(await signHello(session, me, "initiator")),
  name: "보내는 PC",
  intent,
});

const helloOfResponder = async (
  session: Session,
  me: Identity,
  status: PeerStatus,
) => ({
  ...(await signHello(session, me, "responder")),
  name: "받는 PC",
  status,
});

test("핸드셰이크: 양쪽이 같은 코드·키·transcript 를 얻는다", async () => {
  const [a, b] = pair();
  const [sender, receiver] = await Promise.all([initiate(a), respond(b)]);
  assert.match(sender.sas, /^\d{6}$/);
  assert.equal(sender.sas, receiver.sas);
  assert.deepEqual(sender.transcript, receiver.transcript);
});

test("formatSas 는 여섯 자리를 세 자리씩 띄워 보여 준다", () => {
  assert.equal(formatSas("483921"), "483 921");
});

test("신원: 지문은 공개키에서 정해지고, 저장본을 다시 읽어도 같다", async () => {
  const stored = await generateIdentity();
  const once = await loadIdentity(stored);
  const twice = await loadIdentity(stored);
  assert.equal(once.id, twice.id);
  assert.equal(once.id, await fingerprint(b64ToBytes(stored.spki)));
  assert.notEqual(once.id, (await identity()).id, "기기마다 다른 신원");
});

test("지문은 공개키 SHA-256 의 앞 10바이트를 16진수 20글자로 쓴 것이다", async () => {
  const spki = b64ToBytes((await generateIdentity()).spki);
  const digest = createHash("sha256").update(spki).digest("hex");
  assert.equal(await fingerprint(spki), digest.slice(0, 20));
});

test("저장본에서 꺼낸 서명 키는 다시 내보낼 수 없다", async () => {
  const me = await identity();
  assert.equal(me.priv.extractable, false);
});

async function greeted(
  decide: (peerId: string) => PeerStatus,
  intent: Intent = "send",
) {
  const [a, b] = pair();
  const [me, you] = await Promise.all([identity(), identity()]);
  const [sender, receiver] = await Promise.all([initiate(a), respond(b)]);
  const helloOfMe = await helloOfInitiator(sender, me, intent);
  const [peerOfSender, { peer: peerOfReceiver, status }] = await Promise.all([
    initiateHello(a, sender, helloOfMe),
    respondHello(b, receiver, (p) =>
      helloOfResponder(receiver, you, decide(p.id)),
    ),
  ]);
  return {
    a,
    b,
    me,
    you,
    sender,
    receiver,
    peerOfSender,
    peerOfReceiver,
    status,
  };
}

test("인사: 양쪽이 서로의 신원·이름을 확인하고, 응답자의 판단이 개시자에게 전달된다", async () => {
  const { me, you, peerOfSender, peerOfReceiver, status } = await greeted(
    (id) => (id ? "ok" : "unknown"),
  );
  assert.equal(peerOfReceiver.id, me.id);
  assert.equal(bytesToB64(peerOfReceiver.spki), bytesToB64(me.spki));
  assert.equal(peerOfReceiver.name, "보내는 PC");
  assert.equal(peerOfReceiver.intent, "send");
  assert.equal(peerOfSender.id, you.id);
  assert.equal(peerOfSender.name, "받는 PC");
  assert.equal(peerOfSender.status, "ok");
  assert.equal(status, "ok");
});

test("같은 세션에서 개시자의 인사를 개시자에게 되돌려 보내면 서명이 맞지 않는다", async () => {
  const [a, b] = pair();
  const [sender] = await Promise.all([initiate(a), respond(b)]);
  const me = await identity();
  await assert.rejects(
    initiateHello(mirror(), sender, await helloOfInitiator(sender, me, "send")),
    /서명이 이 연결과 맞지 않아요/,
  );
});

test("연결된 기기: 항목 여러 개를 차례로 보내고 done 으로 끝낸다 (받는 쪽은 저장할 때마다 ack)", async () => {
  const { a, b, sender, receiver } = await greeted(() => "ok");
  const received = new Array<SharedEntry>();
  await Promise.all([
    (async () => {
      await sendEntry(a, sender.key, ENTRY);
      await sendEntry(a, sender.key, ENTRY2);
      await sendDone(a);
    })(),
    (async () => {
      for (;;) {
        const e = await receiveNext(b, receiver.key);
        if (!e) break;
        received.push(e);
        await acknowledge(b, true);
      }
    })(),
  ]);
  assert.deepEqual(received, [ENTRY, ENTRY2]);
});

async function sendAndReceive(entry: SharedEntry) {
  const { a, b, sender, receiver } = await greeted(() => "ok");
  const [, received] = await Promise.all([
    sendEntry(a, sender.key, entry),
    (async () => {
      const e = await receiveNext(b, receiver.key);
      await acknowledge(b, true);
      return e;
    })(),
  ]);
  return received;
}

async function savedOnTheOtherDevice(entry: SharedEntry) {
  const received = await sendAndReceive(entry);
  assert.ok(received);
  const pw = "correct horse battery";
  const { vault, dek } = await createVault(pw, []);
  const written = await writeEntries(vault, dek, [
    entryAsReceived(received, "다른 기기", "2026-12-14T00:00:00.000Z"),
  ]);
  const [saved] = await readEntries(
    written,
    await unlockWithPassword(written, pw),
  );
  assert.ok(saved);
  return saved;
}

for (const scheme of [
  "x-api-key",
  "apikey-and-bearer",
  "sigv4",
  "bearer",
  "variable",
] satisfies KeyScheme[]) {
  test(`${scheme} 키를 보내면 받는 쪽이 저장한 항목에 kind 와 scheme 이 그대로 있다`, async () => {
    const key = {
      title: "records",
      url: "https://example.r2.cloudflarestorage.com/records/",
      username: "AKID",
      password: "value",
      notes: "",
      kind: "key",
      scheme,
    } satisfies SharedEntry;
    const saved = await savedOnTheOtherDevice(key);
    assert.equal(saved.kind, "key");
    assert.equal(saved.scheme, scheme);
    assert.equal(saved.password, "value");
  });
}

const fieldsOfAKeyIn = (entry: Entry) =>
  Object.fromEntries(
    Object.entries(entry).filter(([name]) =>
      [
        "kind",
        "scheme",
        "environment",
        "level",
        "type",
        "confirmation",
      ].includes(name),
    ),
  );

const keyWithNeither = {
  kind: "key",
  scheme: "bearer",
} satisfies Partial<Entry>;

for (const [name, fields] of Object.entries({
  "환경 production 과 등급 asked 가 있는 키": {
    ...keyWithNeither,
    environment: "production",
    level: "asked",
  },
  "등급 maker 가 있는 키": { ...keyWithNeither, level: "maker" },
  "종류 service-management 와 쓸 때 확인 usual 이 있는 키": {
    ...keyWithNeither,
    type: "service-management",
    confirmation: "usual",
  },
  "쓸 때 확인 important 가 있는 키": {
    ...keyWithNeither,
    level: "asked",
    confirmation: "important",
  },
  "종류 usage-fees 만 있는 키": { ...keyWithNeither, type: "usage-fees" },
  "환경도 등급도 종류도 쓸 때 확인도 없는 키": keyWithNeither,
  로그인: {},
} satisfies Record<string, Partial<Entry>>))
  test(`보낸 항목(${name})의 필드만 받는 쪽이 저장한 항목에 있다`, async () => {
    const saved = await savedOnTheOtherDevice({ ...ENTRY, ...fields });
    assert.deepEqual(fieldsOfAKeyIn(saved), fields);
  });

test("보내는 로그인에 환경, 등급, 종류, 쓸 때 확인이 적혀 있어도 받는 쪽은 저장하지 않는다", async () => {
  const saved = await savedOnTheOtherDevice({
    ...ENTRY,
    environment: "production",
    level: "asked",
    type: "service-management",
    confirmation: "usual",
  });
  assert.deepEqual(fieldsOfAKeyIn(saved), {});
});

test("회사의 항목을 보내면 받는 쪽이 저장한 항목에는 회사도, 바꿔야 한다는 표시도, 옮겨 간 항목의 식별자도 없다", async () => {
  const ofACompany = {
    ...ENTRY,
    id: "id-of-the-sender",
    company: "00000000-0000-4000-8000-0000000000a1",
    movedTo: "id-of-another",
    passwordToChangeSince: "2026-12-05T09:10:11.012Z",
    passkeyToChangeSince: "2026-12-05T09:10:11.012Z",
  } satisfies Entry;

  const saved = await savedOnTheOtherDevice(ofACompany);

  assert.equal(saved.password, ENTRY.password);
  for (const field of [
    "company",
    "movedTo",
    "passwordToChangeSince",
    "passkeyToChangeSince",
  ])
    assert.equal(field in saved, false, field);
});

test("패스키가 있는 항목을 보내면 받는 쪽이 저장한 항목에 확장이 모르는 멤버까지 그대로 있고, privateKey 가 없는 패스키는 저장하지 않는다", async () => {
  const passkey = { ...(await passkeyOf()), ofAnotherProgram: "kept" };
  const saved = await savedOnTheOtherDevice({ ...ENTRY, passkey });
  assert.deepEqual(saved.passkey, passkey);

  const withoutItsKey = await savedOnTheOtherDevice({
    ...ENTRY,
    passkey: { ...passkey, privateKey: undefined },
  });
  assert.equal(withoutItsKey.password, ENTRY.password);
  assert.equal("passkey" in withoutItsKey, false);
});

test("비밀번호가 확실하지 않은 로그인을 보내면 받는 쪽은 저장된 비밀번호만 받고 비밀번호 자동 변경의 필드는 하나도 받지 않는다", async () => {
  const fieldsOfAChange = {
    change: { recipe: "test-site", days: 30 },
    passwordBeingSet: {
      password: "new-secret-2",
      since: "2026-12-05T09:10:11.012Z",
    },
    passwordKept: [
      { password: "older-secret-0", until: "2027-01-05T09:10:11.012Z" },
    ],
    passwordChangedAt: "2026-12-05T09:10:11.012Z",
    changeFailure: { at: "2026-12-05T09:10:11.012Z", count: 1 },
  };

  const saved = await savedOnTheOtherDevice({ ...ENTRY, ...fieldsOfAChange });

  assert.equal(saved.password, ENTRY.password);
  assert.deepEqual(
    Object.keys(fieldsOfAChange).filter((name) => name in saved),
    [],
  );
});

test("새 키를 만드는 중인 키를 보내면 받는 쪽은 지금 키만 받고 키 자동 변경의 필드는 하나도 받지 않는다", async () => {
  const at = "2026-12-22T09:10:11.012Z";
  const key = {
    ...ENTRY,
    id: "id-of-the-sender",
    ...keyWithNeither,
    password: "present-key",
    change: { issuer: "test-issuer", days: 30 },
    passwordChangedAt: at,
    changeFailure: { at, count: 1, why: "no-maker" },
    keyBeingMade: {
      issuer: "test-issuer",
      name: "vault-20261222-0123456789abcdef",
      since: at,
      id: "1",
      password: "being-made-key",
    },
    keysAtTheIssuer: [
      { issuer: "test-issuer", password: "replaced-key", until: at },
    ],
  } satisfies Entry;

  const saved = await savedOnTheOtherDevice(key);

  assert.equal(saved.password, "present-key");
  const text = JSON.stringify(saved);
  for (const absent of [
    "being-made-key",
    "replaced-key",
    "change",
    "passwordChangedAt",
    "changeFailure",
    "keyBeingMade",
    "keysAtTheIssuer",
  ])
    assert.equal(text.includes(absent), false, absent);
});

test("보내는 쪽의 id·시각은 가지 않고, 받는 쪽이 id·시각을 새로 매긴다", async () => {
  const stored = {
    ...ENTRY,
    id: "id-of-the-sender",
    createdAt: "2020-01-01T00:00:00.000Z",
    updatedAt: "2020-01-02T00:00:00.000Z",
  } satisfies Entry;
  const received = await sendAndReceive(stored);
  assert.deepEqual(received, ENTRY);
  assert.ok(received);
  const now = "2026-12-14T00:00:00.000Z";
  const saved = entryAsReceived(received, "다른 기기", now);
  assert.notEqual(saved.id, stored.id);
  assert.match(saved.id, /^[0-9a-f-]{36}$/);
  assert.deepEqual(
    [saved.createdAt, saved.updatedAt, saved.receivedAt, saved.receivedFrom],
    [now, now, now, "다른 기기"],
  );
});

test("받은 항목의 kind 가 key 가 아니거나 scheme 이 아는 방식이 아니면 그 필드는 저장하지 않는다", async () => {
  const { a, b, sender, receiver } = await greeted(() => "ok");
  const odd = { ...ENTRY, kind: "login", scheme: "basic" };
  const box = await seal(
    sender.key,
    encode(JSON.stringify(odd)),
    "chrome-vault/share/entry/v1",
  );
  await a.send(encode(JSON.stringify({ t: "entry", box })));
  assert.deepEqual(await receiveNext(b, receiver.key), ENTRY);
});

for (const odd of [
  { environment: "" },
  { environment: "Production" },
  { environment: "a".repeat(33) },
  { level: "open" },
  { type: "other", confirmation: "high" },
  { type: 7, confirmation: 7 },
])
  test(`받은 키의 ${JSON.stringify(odd)} 는 저장하지 않는다`, async () => {
    const { a, b, sender, receiver } = await greeted(() => "ok");
    const key = { ...ENTRY, ...keyWithNeither };
    const box = await seal(
      sender.key,
      encode(JSON.stringify({ ...key, ...odd })),
      "chrome-vault/share/entry/v1",
    );
    await a.send(encode(JSON.stringify({ t: "entry", box })));
    assert.deepEqual(await receiveNext(b, receiver.key), key);
  });

test("받는 쪽이 저장하지 못하면 reject → 보내는 쪽은 RejectedError, 다음 항목은 계속 보낼 수 있다", async () => {
  const { a, b, sender, receiver } = await greeted(() => "ok");
  await Promise.all([
    (async () => {
      await assert.rejects(sendEntry(a, sender.key, ENTRY), RejectedError);
      await sendEntry(a, sender.key, ENTRY2);
      await sendDone(a);
    })(),
    (async () => {
      await receiveNext(b, receiver.key);
      await acknowledge(b, false);
      assert.deepEqual(await receiveNext(b, receiver.key), ENTRY2);
      await acknowledge(b, true);
      assert.equal(await receiveNext(b, receiver.key), null);
    })(),
  ]);
});

test("기기 연결: 개시자가 코드를 맞춘 뒤 pair(ok), 응답자가 허용하면 pair(ok) — 거절도 전달된다", async () => {
  const ok = await greeted(() => "pair", "pair");
  assert.equal(ok.status, "pair");
  assert.equal(ok.peerOfReceiver.intent, "pair");
  await Promise.all([
    (async () => {
      await confirmPairing(ok.a, ok.sender, true);
      assert.equal(await awaitPairing(ok.a, ok.sender), true);
    })(),
    (async () => {
      assert.equal(await awaitPairing(ok.b, ok.receiver), true);
      await confirmPairing(ok.b, ok.receiver, true);
    })(),
  ]);

  const denied = await greeted(() => "pair", "pair");
  await Promise.all([
    (async () => {
      await confirmPairing(denied.a, denied.sender, true);
      assert.equal(await awaitPairing(denied.a, denied.sender), false);
    })(),
    (async () => {
      await awaitPairing(denied.b, denied.receiver);
      await confirmPairing(denied.b, denied.receiver, false);
    })(),
  ]);
});

test("상대가 pair 없이 연결을 끊으면 awaitPairing 은 통로의 오류로 거부된다", async () => {
  const [a, b] = pair();
  const [sender] = await Promise.all([initiate(a), respond(b)]);
  const closed = new ConnectionClosedError();
  const cut = {
    send: async () => undefined,
    recv: () => Promise.reject(closed),
  } satisfies Channel;
  await assert.rejects(awaitPairing(cut, sender), (err) => err === closed);
});

test("세션마다 코드와 키가 다르다", async () => {
  const sas = new Set<string>();
  for (let i = 0; i < 5; i++) {
    const [a, b] = pair();
    const [s] = await Promise.all([initiate(a), respond(b)]);
    sas.add(s.sas);
  }
  assert.ok(sas.size >= 4, `5번 중 ${sas.size}가지 코드`);
});

const HELLO_AAD = "chrome-vault/share/hello/v2";

const isBox = (value: unknown): value is Box =>
  isRecord(value) &&
  typeof value.iv === "string" &&
  typeof value.ct === "string";

function boxIn(frame: unknown) {
  assert.ok(isRecord(frame) && isBox(frame.box));
  return frame.box;
}

test("중간자: 양쪽과 따로 핸드셰이크하면 두 코드가 다르고, 한쪽의 인사를 다른 세션으로 옮기면 서명이 맞지 않는다", async () => {
  const [senderSide, mitmAsResponder] = pair();
  const [mitmAsInitiator, receiverSide] = pair();
  const [sender, mitmR, mitmI, receiver] = await Promise.all([
    initiate(senderSide),
    respond(mitmAsResponder),
    initiate(mitmAsInitiator),
    respond(receiverSide),
  ]);
  assert.equal(sender.sas, mitmR.sas);
  assert.equal(mitmI.sas, receiver.sas);
  assert.notEqual(
    sender.sas,
    receiver.sas,
    "10^-6 확률의 우연이 아니라면 달라야 한다",
  );

  const [me, mitm] = await Promise.all([identity(), identity()]);
  const helloOfSenderResealedForReceiver = {
    send: async () => undefined,
    recv: async () => {
      void initiateHello(
        senderSide,
        sender,
        await helloOfInitiator(sender, me, "send"),
      ).catch(() => undefined);
      const plain = await open(
        mitmR.key,
        boxIn(JSON.parse(decode(await mitmAsResponder.recv()))),
        HELLO_AAD,
      );
      return encode(
        JSON.stringify({
          t: "hello",
          box: await seal(receiver.key, plain, HELLO_AAD),
        }),
      );
    },
  } satisfies Channel;
  await assert.rejects(
    respondHello(helloOfSenderResealedForReceiver, receiver, () =>
      helloOfResponder(receiver, mitm, "ok"),
    ),
    /서명이 이 연결과 맞지 않아요/,
  );
});

function withLastByteOfThePublicKeyFlipped(frame: unknown) {
  if (!isRecord(frame) || frame.t !== "pub" || typeof frame.k !== "string")
    return frame;
  const k = Buffer.from(frame.k, "base64");
  const last = k.length - 1;
  k[last] = (k[last] ?? 0) ^ 1;
  return { ...frame, k: k.toString("base64") };
}

test("개시자가 커밋과 다른 키를 내면 응답자가 거부한다", async () => {
  const [a, b] = pair();
  const bad = {
    send: (bytes: Bytes) =>
      a.send(
        encode(
          JSON.stringify(
            withLastByteOfThePublicKeyFlipped(JSON.parse(decode(bytes))),
          ),
        ),
      ),
    recv: () => a.recv(),
  } satisfies Channel;
  await Promise.all([
    initiate(bad).catch(() => undefined),
    assert.rejects(respond(b), /먼저 보낸 확인값과 달라요/),
  ]);
});

test("순서가 틀린 메시지는 거부한다", async () => {
  const [a, b] = pair();
  await a.send(encode(JSON.stringify({ t: "pub", k: "AA==" })));
  await assert.rejects(respond(b), /commit 대신 pub/);
});

test("인사를 기다리는데 done 이 오면 거부한다", async () => {
  const [c, d] = pair();
  const [, r] = await Promise.all([initiate(c), respond(d)]);
  await sendDone(c);
  await assert.rejects(
    initiateHello(d, r, await helloOfInitiator(r, await identity(), "send")),
    /hello 대신 done/,
  );
});

test("다른 세션의 키로는 항목을 열 수 없다", async () => {
  const [a, b] = pair();
  const [s] = await Promise.all([initiate(a), respond(b)]);
  const [c, d] = pair();
  const [, r2] = await Promise.all([initiate(c), respond(d)]);
  void sendEntry(a, s.key, ENTRY).catch(() => undefined);
  await assert.rejects(receiveNext(b, r2.key), /열 수 없어요/);
});

test("normalizeSas 는 숫자만 남긴다", () => {
  assert.equal(normalizeSas(" 483 921 "), "483921");
  assert.equal(normalizeSas("483-921"), "483921");
});

function sharePortOverNativePort() {
  const native = new NativePort();
  Object.defineProperty(globalThis, "chrome", {
    value: { runtime: { connectNative: () => native } },
    configurable: true,
  });
  return { native, port: new SharePort() };
}

const frameFromHost = (text: string) => ({
  ok: true,
  event: "share-data",
  data: bytesToB64(encode(text)),
});

test("호스트 포트: 상대가 보낸 프레임은 recv 를 부르기 전에 와도 온 순서대로 받는다", async () => {
  const { native, port } = sharePortOverNativePort();
  native.deliver(frameFromHost("first"));
  native.deliver(frameFromHost("second"));
  assert.equal(decode(await port.recv()), "first");
  assert.equal(decode(await port.recv()), "second");
});

test("호스트 포트: waitPeer 를 부르기 전에 연결해 온 상대도 waitPeer 가 받는다", async () => {
  const { native, port } = sharePortOverNativePort();
  native.deliver({ ok: true, event: "share-peer", addr: "192.168.0.2:7777" });
  assert.equal(await port.waitPeer(), "192.168.0.2:7777");
});

test("호스트 포트: 연결이 끝나면 recv 가 거부되고, 다음 상대가 연결해 오면 다시 받는다", async () => {
  const { native, port } = sharePortOverNativePort();
  const closedMessages = new Array<string>();
  port.onClosed = (message) => closedMessages.push(message);
  native.deliver({ ok: true, event: "share-closed" });
  await assert.rejects(port.recv(), ConnectionClosedError);
  assert.deepEqual(closedMessages, ["상대가 연결을 끊었어요"]);
  native.deliver({ ok: true, event: "share-peer", addr: "next" });
  const frame = port.recv();
  native.deliver(frameFromHost("after"));
  assert.equal(decode(await frame), "after");
});

test("호스트 포트: 호스트와의 포트가 끊기면 다음 상대가 와도 되돌아오지 않는다", async () => {
  const { native, port } = sharePortOverNativePort();
  const goneMessages = new Array<string>();
  port.onGone = (message) => goneMessages.push(message);
  native.drop();
  native.deliver({ ok: true, event: "share-peer", addr: "next" });
  assert.equal(port.isGone, true);
  assert.equal(goneMessages.length, 1);
  await assert.rejects(port.recv(), HostUnavailableError);
  await assert.rejects(port.request("share-send"), HostUnavailableError);
});

test("호스트 포트: disconnect 는 지금 연결만 끊고, 포트는 다음 상대를 계속 받는다", async () => {
  const { native, port } = sharePortOverNativePort();
  const disconnecting = port.disconnect();
  native.deliver({ ok: true, id: 1 });
  await disconnecting;
  assert.deepEqual(native.posted, [{ id: 1, type: "share-disconnect" }]);
  assert.equal(native.disconnected, false);
  native.deliver({ ok: true, event: "share-peer", addr: "next" });
  assert.equal(await port.waitPeer(), "next");
});

test("호스트 포트: close 는 호스트에 share-close 를 보내고 포트를 닫는다", async () => {
  const { native, port } = sharePortOverNativePort();
  port.close();
  assert.deepEqual(native.posted, [{ type: "share-close" }]);
  assert.equal(native.disconnected, true);
  await assert.rejects(port.recv(), HostUnavailableError);
});

test("호스트 포트: 이미 끊어진 포트를 close 해도 오류를 내지 않는다", () => {
  const { native, port } = sharePortOverNativePort();
  native.refusesMessages = true;
  assert.doesNotThrow(() => port.close());
  assert.equal(port.isGone, true);
});
