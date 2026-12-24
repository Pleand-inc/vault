import { giveItTheServerOfTheBuild } from "chrome-vault/src/connection-of-an-earlier-version";
import { match } from "chrome-vault/src/match";
import { oneAtATime } from "chrome-vault/src/match-turns";
import { nameOfThisDevice } from "chrome-vault/src/name-of-a-device";
import {
  fileOfThisDevice,
  storageOf,
  wayToAServer,
} from "chrome-vault/src/this-device";

export const MATCH_ALARM = "match-entries";
export const minutesBetweenMatches = 5;

export const matchOnThisDevice = oneAtATime(() =>
  match({
    ...fileOfThisDevice,
    way: wayToAServer,
    local: storageOf(chrome.storage.local),
    session: storageOf(chrome.storage.session),
    nameOfTheDevice: nameOfThisDevice,
  }),
);

const tell = (error: unknown) => console.error(error);

export function startAMatch() {
  matchOnThisDevice().catch(tell);
}

export function giveAServerAndStartAMatch() {
  void giveItTheServerOfTheBuild().catch(tell).then(startAMatch);
}
