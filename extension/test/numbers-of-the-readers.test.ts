import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { test } from "node:test";

import { agreementsOf, keepTheAgreements } from "chrome-vault/src/agreements";
import { requestApply } from "chrome-vault/src/app-update";
import { callOfAPage } from "chrome-vault/src/call-of-a-page";
import { ClockThatKeepsItsOrder } from "chrome-vault/src/clock-of-a-device";
import type { OpenVault } from "chrome-vault/src/connection";
import { newKeyPairs } from "chrome-vault/src/device-keys";
import { failureIn } from "chrome-vault/src/fields-of-a-change";
import { isHostResponse } from "chrome-vault/src/host";
import {
  companyNotKeptYet,
  keepTheCompanies,
  keptCompaniesOf,
} from "chrome-vault/src/kept-companies";
import {
  moment,
  secondSince1970,
  version,
} from "chrome-vault/src/kinds-of-numbers";
import { takeTheCompaniesLeft } from "chrome-vault/src/left-companies";
import type { LeftCompany } from "chrome-vault/src/left-companies";
import { keepASealedItem } from "chrome-vault/src/sealed-items";
import {
  askForACode,
  ciphertextsOf,
  entriesOf,
  putAnEntry,
  ticketFor,
} from "chrome-vault/src/server";
import type { Server, SigningDevice } from "chrome-vault/src/server";
import {
  ciphertextsOfTheCompany,
  entriesOfTheCompany,
  stateOf,
} from "chrome-vault/src/server-of-companies";
import type { SendResult } from "chrome-vault/src/share-agent";
import {
  shareDiscover,
  shareSend,
  shareState,
} from "chrome-vault/src/share-client";
import { countsOfAMatch } from "chrome-vault/src/state-of-the-match";
import type { CountsOfAMatch } from "chrome-vault/src/state-of-the-match";
import { loadSettings, nameOfTheLeftCompaniesOf } from "chrome-vault/src/store";
import { TabsOfTheChanges } from "chrome-vault/src/tabs-of-the-changes";
import { creation } from "chrome-vault/test/calls-of-pages";
import { serverOfTheTests } from "chrome-vault/test/fake-server";
import { storageArea } from "chrome-vault/test/fakes";
import { entryOf } from "chrome-vault/test/match-devices";
import { pageOfTheQuestion } from "chrome-vault/test/page-of-the-question";
import { plain } from "code-checks/values/kind";

type Reader = (value: unknown) => Promise<readonly unknown[]>;

const greatest = Number.MAX_SAFE_INTEGER;
const least = Number.MIN_SAFE_INTEGER;
const numbersOfNoRow = [
  Number.NaN,
  Number.POSITIVE_INFINITY,
  Number.NEGATIVE_INFINITY,
  "1",
  null,
];

const whole = {
  accepted: [least, -1, 0, greatest],
  refused: [least - 1, 1.5, greatest + 1, ...numbersOfNoRow],
};
const wholeFromZero = {
  accepted: [0, 1, greatest],
  refused: [-1, 1.5, greatest + 1, ...numbersOfNoRow],
};
const wholeFromOne = {
  accepted: [1, 2, greatest],
  refused: [0, -1, 1.5, greatest + 1, ...numbersOfNoRow],
};
const eachNumber = {
  accepted: [-Number.MAX_VALUE, -1.5, 0, 1.5, greatest + 1, Number.MAX_VALUE],
  refused: numbersOfNoRow,
};

const fractionsAboveZero = {
  accepted: [Number.MIN_VALUE, 0.5, 1, Number.MAX_VALUE],
  refused: [0, -0.5, ...numbersOfNoRow],
};

const question = await pageOfTheQuestion();

const now = 1_800_000_000;
const identifier = "00000000-0000-4000-8000-000000000001";

const device = {
  by: "device",
  person: "person-1",
  device: "device-1",
  keyPairs: await newKeyPairs(),
  signedAt: secondSince1970.of(now),
} satisfies SigningDevice;

const { settings } = serverOfTheTests();

const serverThatAnswers = (...bodies: [body: unknown, status?: 401 | 599][]) =>
  ({
    settings,
    fetch: async () => {
      const [body, status = 200] = bodies.shift() ?? [];
      return Response.json(body, { status });
    },
    now: () => moment.of(now * 1000),
  }) satisfies Server;

const openVault = () =>
  ({
    kind: "open",
    keyOfTheFile: new Uint8Array(randomBytes(32)),
    vault: "vault-1",
    storage: storageArea(),
    hasAServer: true,
  }) satisfies OpenVault;

function useChrome(chrome: object) {
  Object.assign(globalThis, { chrome });
}

const answeredByTheExtension = (reply: object) =>
  useChrome({ runtime: { sendMessage: async () => ({ ok: true, ...reply }) } });

const givenOrNothing = async (given: Promise<unknown>) =>
  given.then(
    (value) => [value],
    () => [],
  );

const entryWith = (fields: Record<string, unknown>) => ({
  entries: [
    {
      id: identifier,
      version: 1,
      deleted: false,
      generation: 1,
      ciphertext: "AQ",
      ...fields,
    },
  ],
});

const stateWith = (fields: Record<string, unknown>) => ({
  devices: [],
  grants: [],
  newest: null,
  wrappings: [],
  ...fields,
});

const stateOfTheExtensionWith = (fields: Record<string, unknown>) => ({
  state: {
    listening: true,
    name: "PC",
    id: null,
    addrs: [],
    error: "",
    pairing: null,
    outbound: null,
    ...fields,
  },
});

type GenerationOfAKeptCompany = "newestGeneration" | "generationOfTheEntries";
type NumberOfAFailure = "count" | "step";
type NumberOfTheHost = "id" | "port";

const keptWith = (field: GenerationOfAKeptCompany) =>
  (async (value) => {
    const open = openVault();
    const one = Object.assign(
      { ...companyNotKeptYet("company") },
      { [field]: value },
    );
    await keepTheCompanies(open, { one });
    return Object.values(await keptCompaniesOf(open)).map(
      (read) => read[field],
    );
  }) satisfies Reader;

const leftWith = (field: Exclude<keyof LeftCompany, "name">) =>
  (async (value) => {
    const open = openVault();
    await keepASealedItem(
      open,
      {
        name: nameOfTheLeftCompaniesOf(open.vault),
        boundTo: `chrome-vault/account-companies-left/v1/${open.vault}`,
      },
      JSON.stringify([
        { name: "company", removed: 0, kept: 0, [field]: value },
      ]),
    );
    return (await takeTheCompaniesLeft(open)).map((read) => read[field]);
  }) satisfies Reader;

const endedWith = (field: keyof CountsOfAMatch) =>
  (async (value) => {
    const read = countsOfAMatch.safeParse({
      kept: 0,
      overTheSize: 0,
      notRead: 0,
      [field]: value,
    }).data;
    return read === undefined ? [] : [read[field]];
  }) satisfies Reader;

const failedWith = (field: NumberOfAFailure) =>
  (async (value) => {
    const at = "2026-12-22T03:00:00.000Z";
    const read = failureIn({
      ...entryOf("entry", "password"),
      changeFailure: { at, count: 1, [field]: value },
    });
    return read === null ? [] : [read[field]];
  }) satisfies Reader;

const sentWith = (field: Exclude<keyof SendResult, "name">) =>
  (async (value) => {
    answeredByTheExtension({
      result: { name: "PC", sent: 0, rejected: 0, [field]: value },
    });
    return givenOrNothing(
      shareSend("peer", ["entry-1"]).then((read) => read[field]),
    );
  }) satisfies Reader;

const answeredByTheHost = (field: NumberOfTheHost) =>
  (async (value) => {
    const answer = { ok: true, [field]: value };
    return isHostResponse(answer) ? [answer[field]] : [];
  }) satisfies Reader;

const readers = {
  "the version of an agreement": [
    wholeFromOne,
    async (value) => {
      const open = openVault();
      const one = {
        version: version.of(1),
        digest: "digest",
        sentByThisDevice: true,
      };
      await keepTheAgreements(open, {
        one: Object.assign({ ...one }, { version: value }),
      });
      return Object.values(await agreementsOf(open)).map(
        (read) => read.version,
      );
    },
  ],
  "the version of a listed entry": [
    wholeFromOne,
    async (value) => {
      const server = serverThatAnswers([entryWith({ version: value })]);
      const read = await entriesOf(server, device);
      return read.kind === "taken"
        ? read.body.entries.map((entry) => entry.version)
        : [];
    },
  ],
  "the version of a ciphertext": [
    wholeFromOne,
    async (value) => {
      const server = serverThatAnswers([entryWith({ version: value })]);
      const read = await ciphertextsOf(server, device, ["entry-1"]);
      return read.kind === "taken"
        ? read.body.entries.map((entry) => entry.version)
        : [];
    },
  ],
  "the version in the answer to a written entry": [
    whole,
    async (value) => {
      const server = serverThatAnswers([{ version: value, deleted: false }]);
      const read = await putAnEntry(server, device, {
        id: "entry-1",
        version: version.of(1),
        deleted: false,
        ciphertext: Uint8Array.of(1),
      });
      return read.kind === "taken" ? [read.body.version] : [];
    },
  ],
  "the version of a listed entry of a company": [
    wholeFromOne,
    async (value) => {
      const server = serverThatAnswers([entryWith({ version: value })]);
      const read = await entriesOfTheCompany(server, device, "company-1");
      return read.kind === "taken"
        ? read.body.entries.map((entry) => entry.version)
        : [];
    },
  ],
  "the generation of a ciphertext of a company": [
    wholeFromOne,
    async (value) => {
      const server = serverThatAnswers([entryWith({ generation: value })]);
      const read = await ciphertextsOfTheCompany(server, device, {
        company: "company-1",
        identifiers: ["entry-1"],
      });
      return read.kind === "taken"
        ? read.body.entries.map((entry) => entry.generation)
        : [];
    },
  ],
  "the newest generation of a company": [
    wholeFromOne,
    async (value) => {
      const newest = {
        generation: value,
        addedAt: "2026-12-22T03:00:00.000Z",
      };
      const server = serverThatAnswers([stateWith({ newest })]);
      const read = await stateOf(server, device, "company-1");
      return read.kind === "taken" ? [read.body.newest?.generation] : [];
    },
  ],
  "the generation of a wrapping": [
    wholeFromOne,
    async (value) => {
      const wrapping = {
        generation: value,
        wrappedKey: "AQ",
        writer: { person: identifier, device: identifier },
        signature: "AQ",
      };
      const server = serverThatAnswers([stateWith({ wrappings: [wrapping] })]);
      const read = await stateOf(server, device, "company-1");
      return read.kind === "taken"
        ? read.body.wrappings.map((each) => each.generation)
        : [];
    },
  ],
  "the newest generation of a kept company": [
    wholeFromZero,
    keptWith("newestGeneration"),
  ],
  "the generation of the entries of a kept company": [
    wholeFromZero,
    keptWith("generationOfTheEntries"),
  ],
  "the removed entries of a left company": [wholeFromZero, leftWith("removed")],
  "the kept entries of a left company": [wholeFromZero, leftWith("kept")],
  "the kept entries of an ended match": [wholeFromZero, endedWith("kept")],
  "the large entries of an ended match": [
    wholeFromZero,
    endedWith("overTheSize"),
  ],
  "the unread entries of an ended match": [wholeFromZero, endedWith("notRead")],
  "the count of the tries of a change": [wholeFromOne, failedWith("count")],
  "the failed step of a change": [wholeFromOne, failedWith("step")],
  "the tab of an earlier change": [
    whole,
    async (value) => {
      const closed = new Array<unknown>();
      const session = storageArea();
      await session.set({ "tabs-of-the-changes": [value] });
      useChrome({
        storage: { session },
        tabs: {
          onCreated: { addListener: () => undefined },
          remove: async (id: unknown) => closed.push(id),
        },
      });
      await new TabsOfTheChanges().closeWhatIsLeft();
      return closed;
    },
  ],
  "the algorithm of a key that a page takes": [
    eachNumber,
    async (value) => {
      const read = callOfAPage.safeParse({
        ...creation(),
        parameters: [{ type: "public-key", alg: value }],
      }).data;
      return read?.kind === "creation"
        ? read.parameters.map(({ alg }) => alg)
        : [];
    },
  ],
  "the pixel ratio of a page with a question": [
    fractionsAboveZero,
    async (value) =>
      question.pixelRatiosTakenFrom({ token: "token", pixelRatio: value }),
  ],
  "the time in a refusal": [
    eachNumber,
    async (value) => {
      const server = serverThatAnswers([{ time: value }, 401]);
      const read = await ticketFor(server, "name@example.com", "1");
      return read.kind === "refused" && read.time !== null ? [read.time] : [];
    },
  ],
  "the minutes until the vault locks": [
    eachNumber,
    async (value) => {
      const local = storageArea();
      await local.set({ settings: { autoLockMinutes: value } });
      useChrome({ storage: { local } });
      const read = plain((await loadSettings()).autoLockMinutes);
      return read === 1440 ? [] : [read];
    },
  ],
  "the end of a pairing": [
    eachNumber,
    async (value) => {
      const pairing = { until: value, stage: "waiting" };
      answeredByTheExtension(stateOfTheExtensionWith({ pairing }));
      return givenOrNothing(shareState().then((read) => read.pairing?.until));
    },
  ],
  "the moment of the last received entry": [
    eachNumber,
    async (value) => {
      const lastReceived = { from: "PC", title: "entry", at: value };
      answeredByTheExtension(stateOfTheExtensionWith({ lastReceived }));
      return givenOrNothing(shareState().then((read) => read.lastReceived?.at));
    },
  ],
  "the moment of an installation": [
    eachNumber,
    async (value) => {
      answeredByTheExtension({ result: { at: value, ok: true, message: "" } });
      return givenOrNothing(requestApply().then((read) => read.at));
    },
  ],
  "the port of a found device": [
    eachNumber,
    async (value) => {
      const peer = { name: "PC", addr: "10.0.0.2", port: value, paired: true };
      answeredByTheExtension({ peers: [peer] });
      return givenOrNothing(shareDiscover().then(([read]) => read?.port));
    },
  ],
  "the port in an answer of the host": [eachNumber, answeredByTheHost("port")],
  "the number of a request in an answer of the host": [
    eachNumber,
    answeredByTheHost("id"),
  ],
  "the entries that a paired device took": [wholeFromZero, sentWith("sent")],
  "the entries that a paired device refused": [
    wholeFromZero,
    sentWith("rejected"),
  ],
} satisfies Record<
  string,
  [set: { accepted: unknown[]; refused: unknown[] }, read: Reader]
>;

for (const [name, [{ accepted, refused }, read]] of Object.entries(readers))
  test(`${name} is read as the same number up to the edges of its set, and no other value is`, async () => {
    for (const value of accepted)
      assert.deepEqual(await read(value), [value], String(value));
    for (const value of refused)
      assert.deepEqual(await read(value), [], String(value));
  });

test("a failure of a change without a step is read and names no step", () => {
  const changeFailure = { at: "2026-12-22T03:00:00.000Z", count: 2 };

  assert.deepEqual(
    failureIn({ ...entryOf("entry", "password"), changeFailure }),
    changeFailure,
  );
});

async function secondsSignedAfter(stored: unknown) {
  const signed = new Array<unknown>();
  const session = storageArea();
  await session.set({ "last-second-signed/device-1": stored });
  const server = serverThatAnswers(
    [{ time: 1_700_000_000.5 }, 401],
    [entryWith({})],
  );
  const clock = new ClockThatKeepsItsOrder(server, session);
  const answer = await clock.askedInOrder(device, async (signing) => {
    signed.push(signing.signedAt);
    return entriesOf(server, signing);
  });
  assert.equal(answer.kind, "taken");
  return signed;
}

test("a refusal with a fraction of a second is answered with a second request that is signed at that time", async () => {
  assert.deepEqual(await secondsSignedAfter(undefined), [now, 1_700_000_000.5]);
});

test("a stored last second is followed by the next one, and one that is no whole number by the second of the clock", async () => {
  for (const [stored, first] of [
    [now + 3, now + 4],
    ["x", now],
    [now + 3.5, now],
    [null, now],
  ] as const)
    assert.equal((await secondsSignedAfter(stored))[0], first);
});

test("an answer with the status 599 cannot be used", async () => {
  assert.deepEqual(
    await askForACode(serverThatAnswers([{}, 599]), "name@example.com"),
    { kind: "unfit" },
  );
});
