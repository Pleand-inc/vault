import { type Kind, kindOf } from "code-checks/values/kind";
import { type SetOf, anyNumber, count, finite } from "code-checks/values/sets";

const fewestIterations = 100_000;
const mostIterations = 10_000_000;
const shortestPassword = 12;
const longestPassword = 64;
const mostMinutesOfAnOpenKey = 5_256_000;
const mostMinutesOfAKey = 1440;
const mostMinutesOfAnAskedKey = 480;

const heldExactly = {
  names: ["whole"],
  holds: (value) => Number.isSafeInteger(value),
} satisfies SetOf<"whole">;

const heldExactlyFromZero = {
  names: count.names,
  holds: (value) => heldExactly.holds(value) && value >= 0,
} satisfies SetOf<"whole" | "fromZero">;

const heldExactlyFromOne = {
  names: count.names,
  holds: (value) => heldExactly.holds(value) && value >= 1,
} satisfies SetOf<"whole" | "fromZero">;

export const moment = kindOf(["moment"], finite);

export type Moment = Kind<typeof moment>;

export const momentOfAPage = kindOf(["momentOfAPage"], finite);

export type MomentOfAPage = Kind<typeof momentOfAPage>;

export const secondSince1970 = kindOf(["secondSince1970"], finite);

export type SecondSince1970 = Kind<typeof secondSince1970>;

export const wholeSecondSince1970 = kindOf(
  ["secondSince1970", "wholeSecondSince1970"],
  heldExactly,
);

export type WholeSecondSince1970 = Kind<typeof wholeSecondSince1970>;

export const versionAnswered = kindOf(["versionAnswered"], heldExactly);

export type VersionAnswered = Kind<typeof versionAnswered>;

export const version = kindOf(
  ["versionAnswered", "version"],
  heldExactlyFromOne,
);

export type Version = Kind<typeof version>;

export const generationOrNone = kindOf(
  ["generationOrNone"],
  heldExactlyFromZero,
);

export type GenerationOrNone = Kind<typeof generationOrNone>;

export const generation = kindOf(
  ["generationOrNone", "generation"],
  heldExactlyFromOne,
);

export type Generation = Kind<typeof generation>;

export const countOfEntries = kindOf(["countOfEntries"], heldExactlyFromZero);

export type CountOfEntries = Kind<typeof countOfEntries>;

export const countOfKeys = kindOf(["countOfKeys"], heldExactlyFromZero);

export type CountOfKeys = Kind<typeof countOfKeys>;

export const countOfEntriesNotSeen = kindOf(["countOfEntriesNotSeen"], finite);

export const countOfTries = kindOf(["countOfTries"], heldExactlyFromOne);

export type CountOfTries = Kind<typeof countOfTries>;

export const step = kindOf(["step"], heldExactlyFromOne);

export type Step = Kind<typeof step>;

export const tab = kindOf(["tab"], heldExactly);

export type Tab = Kind<typeof tab>;

export const windowOfTheBrowser = kindOf(["windowOfTheBrowser"], heldExactly);

export type WindowOfTheBrowser = Kind<typeof windowOfTheBrowser>;

export const numberOfACall = kindOf(["numberOfACall"], anyNumber);

export type NumberOfACall = Kind<typeof numberOfACall>;

export const pixelRatio = kindOf(["pixelRatio"], {
  names: [],
  holds: (value) => finite.holds(value) && value > 0,
});

export type PixelRatio = Kind<typeof pixelRatio>;

export const algorithmOfAKey = kindOf(["algorithmOfAKey"], finite);

export const port = kindOf(["port"], finite);

export type Port = Kind<typeof port>;

export const requestToTheHost = kindOf(["requestToTheHost"], finite);

export type RequestToTheHost = Kind<typeof requestToTheHost>;

export const minutesUntilTheLock = kindOf(["minutesUntilTheLock"], finite);

export type MinutesUntilTheLock = Kind<typeof minutesUntilTheLock>;

export const iterations = kindOf(["iterations"], {
  names: count.names,
  holds: (value) =>
    Number.isInteger(value) &&
    value >= fewestIterations &&
    value <= mostIterations,
});

export type Iterations = Kind<typeof iterations>;

export const lengthOfAPassword = kindOf(["lengthOfAPassword"], {
  names: count.names,
  holds: (value) =>
    Number.isInteger(value) &&
    value >= shortestPassword &&
    value <= longestPassword,
});

export type LengthOfAPassword = Kind<typeof lengthOfAPassword>;

export const countOfCharacters = kindOf(
  ["countOfCharacters"],
  heldExactlyFromOne,
);

export type CountOfCharacters = Kind<typeof countOfCharacters>;

export const countOfBytes = kindOf(["countOfBytes"], heldExactlyFromZero);

export type CountOfBytes = Kind<typeof countOfBytes>;

export const countOfApprovals = kindOf(
  ["countOfApprovals"],
  heldExactlyFromZero,
);

export type CountOfApprovals = Kind<typeof countOfApprovals>;

export const countOfKeysWithAMark = kindOf(
  ["countOfKeysWithAMark"],
  heldExactlyFromZero,
);

export type CountOfKeysWithAMark = Kind<typeof countOfKeysWithAMark>;

export const countOfUses = kindOf(["countOfUses"], heldExactlyFromOne);

export type CountOfUses = Kind<typeof countOfUses>;

export const numberOfANeonKey = kindOf(
  ["numberOfANeonKey"],
  heldExactlyFromZero,
);

export const countOfAPeriod = kindOf(["countOfAPeriod"], heldExactlyFromOne);

export type CountOfAPeriod = Kind<typeof countOfAPeriod>;

export const minutesOfAnOpenKey = kindOf(["minutesOfAnOpenKey"], {
  names: count.names,
  holds: (value) =>
    heldExactlyFromOne.holds(value) && value <= mostMinutesOfAnOpenKey,
});

export const minutesOfAKey = kindOf(["minutesOfAnOpenKey", "minutesOfAKey"], {
  names: count.names,
  holds: (value) =>
    heldExactlyFromOne.holds(value) && value <= mostMinutesOfAKey,
});

export type MinutesOfAKey = Kind<typeof minutesOfAKey>;

export const minutesOfAnAskedKey = kindOf(
  ["minutesOfAnOpenKey", "minutesOfAKey", "minutesOfAnAskedKey"],
  {
    names: count.names,
    holds: (value) =>
      heldExactlyFromOne.holds(value) && value <= mostMinutesOfAnAskedKey,
  },
);

export const partOfADate = kindOf(["partOfADate"], heldExactlyFromZero);

export type PartOfADate = Kind<typeof partOfADate>;
