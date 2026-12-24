import { match, nothingReached } from "chrome-vault/src/match";
import { oneAtATime } from "chrome-vault/src/match-turns";
import { nameOfThisDevice } from "chrome-vault/src/name-of-a-device";
import {
  fileOfThisDevice,
  serverOfTheBuild,
  storageOf,
} from "chrome-vault/src/this-device";

export const MATCH_ALARM = "match-entries";
export const minutesBetweenMatches = 5;

export const matchOnThisDevice = oneAtATime(async () => {
  const server = await serverOfTheBuild();
  if (server === null) return nothingReached;
  return match({
    ...fileOfThisDevice,
    server,
    local: storageOf(chrome.storage.local),
    session: storageOf(chrome.storage.session),
    nameOfTheDevice: nameOfThisDevice,
  });
});

export function startAMatch() {
  matchOnThisDevice().catch((error: unknown) => console.error(error));
}
