import { changeTheKey, goOnWithTheKey } from "chrome-vault/src/change-of-a-key";
import type {
  DeviceOfTheKeyChanges,
  WhereKeysChange,
} from "chrome-vault/src/change-of-a-key";
import { EndOfAKey } from "chrome-vault/src/end-of-a-key";
import {
  FileOfAChange,
  isInAPlaceReached,
  openedOn,
} from "chrome-vault/src/file-of-a-change";
import { withTheTimesOfItsKeys } from "chrome-vault/src/keys-at-the-issuer";
import { KeysOfTheFile } from "chrome-vault/src/keys-to-change";
import type { WhatAMatchReached } from "chrome-vault/src/match";
import type { Entry } from "chrome-vault/src/vault";
import {
  noWordOfAShop,
  wordsOfTheShopsOn,
} from "chrome-vault/src/words-of-the-shops";
import type { WordsOfTheShops } from "chrome-vault/src/words-of-the-shops";

interface KeyAfterAMatch {
  where: WhereKeysChange;
  key: Entry;
  reached: WhatAMatchReached;
}

type Search = (keys: KeysOfTheFile, now: Date) => Entry[];

async function endWhatPassed({ where, key, reached }: KeyAfterAMatch) {
  if ((await where.file.standOf(key, reached)) !== "agreed") return;
  const entries = await where.file.entries();
  const keys = new KeysOfTheFile(entries, where.held);
  for (const ended of keys.toEndOf(key, where.file.now()))
    await new EndOfAKey(where, key, ended).run();
}

async function writeTheTimes({ where: { file }, key }: KeyAfterAMatch) {
  await file.change((entries) =>
    entries.map((entry) =>
      entry.id === key.id ? withTheTimesOfItsKeys(entry, file.now()) : entry,
    ),
  );
}

class KeysAtAnAlarm {
  private readonly device: DeviceOfTheKeyChanges;
  private readonly file: FileOfAChange;
  private words: WordsOfTheShops;

  constructor(
    device: DeviceOfTheKeyChanges,
    file: FileOfAChange,
    words: WordsOfTheShops,
  ) {
    this.device = device;
    this.file = file;
    this.words = words;
  }

  async run() {
    await this.withEach((keys, now) => keys.withAnEnd(now), endWhatPassed);
    await this.withEach(
      (keys, now) => keys.withoutTheirTimes(now),
      writeTheTimes,
    );
    await this.withEach(
      (keys, now) => keys.withACutChange(now),
      ({ where, key, reached }) => goOnWithTheKey(where, key, reached),
    );
    await this.withEach(
      (keys, now) => keys.toChange(now),
      ({ where, key }) => changeTheKey(where, key.id),
    );
  }

  private async withEach(
    search: Search,
    act: (found: KeyAfterAMatch) => Promise<void>,
  ) {
    const passed = new Set<string>();
    const notPassed = ((keys, now) =>
      search(keys, now).filter(({ id }) => !passed.has(id))) satisfies Search;
    for (;;) {
      const found = await this.firstAfterAMatch(notPassed);
      if (found === null) return;
      passed.add(found.key.id);
      await act(found);
    }
  }

  private async found(search: Search) {
    const keys = new KeysOfTheFile(await this.file.entries(), this.held());
    return search(keys, this.file.now());
  }

  private held() {
    return { wordsOfTheShops: this.words, issuers: this.device.issuers };
  }

  private async firstAfterAMatch(search: Search) {
    if ((await this.found(search)).length === 0) return null;
    const reached = await this.device.match();
    if (reached.wordsOfTheShops === null) return null;
    this.words = reached.wordsOfTheShops;
    const key = (await this.found(search)).find((entry) =>
      isInAPlaceReached(entry, reached),
    );
    return key === undefined
      ? null
      : ({
          where: { device: this.device, file: this.file, held: this.held() },
          key,
          reached,
        } satisfies KeyAfterAMatch);
  }
}

export async function changeTheKeysOf(device: DeviceOfTheKeyChanges) {
  const holder = await openedOn(device);
  if (holder === null) return;
  await new KeysAtAnAlarm(
    device,
    new FileOfAChange(device, holder),
    (await wordsOfTheShopsOn(holder)) ?? noWordOfAShop,
  ).run();
}
