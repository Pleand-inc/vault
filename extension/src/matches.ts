import { giveItTheServerOfTheBuild } from "chrome-vault/src/connection-of-an-earlier-version";
import { furtherFilesOfThisDevice } from "chrome-vault/src/further-files";
import { match } from "chrome-vault/src/match";
import type { DeviceOfAMatch, WhatAMatchReached } from "chrome-vault/src/match";
import { oneAtATime } from "chrome-vault/src/match-turns";
import { nameOfThisDevice } from "chrome-vault/src/name-of-a-device";
import {
  fileOfThisDevice,
  storageOf,
  wayToAServer,
} from "chrome-vault/src/this-device";

export const MATCH_ALARM = "match-entries";
export const minutesBetweenMatches = 5;

type FileToMatch = Omit<DeviceOfAMatch, "way" | "local" | "nameOfTheDevice">;

const tell = (error: unknown) => console.error(error);

const matchOf = (file: FileToMatch) =>
  match({
    ...file,
    way: wayToAServer,
    local: storageOf(chrome.storage.local),
    nameOfTheDevice: nameOfThisDevice,
  });

async function matchTheFurtherFiles() {
  const { files } = await furtherFilesOfThisDevice();
  let again = false;
  for (const file of files)
    try {
      if ((await matchOf(file)).again) again = true;
    } catch (error) {
      tell(error);
    }
  return again;
}

async function matchEachFile() {
  const ofTheFirst = matchOf({
    ...fileOfThisDevice,
    session: storageOf(chrome.storage.session),
  });
  await ofTheFirst.catch(() => undefined);
  const again = await matchTheFurtherFiles();
  const reached = await ofTheFirst;
  return {
    ...reached,
    again: reached.again || again,
  } satisfies WhatAMatchReached;
}

export const matchOnThisDevice = oneAtATime(matchEachFile);

export function startAMatch() {
  matchOnThisDevice().catch(tell);
}

export function giveAServerAndStartAMatch() {
  void giveItTheServerOfTheBuild().catch(tell).then(startAMatch);
}
