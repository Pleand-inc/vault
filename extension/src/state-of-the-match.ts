import {
  noEntryIsKept,
  sentenceOfTheEntriesNotRead,
  sentenceOfTheEntriesOverTheSize,
  sentenceOfTheKeptEntries,
  theEntriesAreBeingMatched,
  theEntriesWereNotMatched,
} from "chrome-vault/src/account-words";
import { countOfEntries } from "chrome-vault/src/kinds-of-numbers";
import type { CountOfEntries } from "chrome-vault/src/kinds-of-numbers";
import { z } from "chrome-vault/src/schemas";
import { plain } from "code-checks/values/kind";

export const messageThatStartsAMatch = { type: "match-entries" } as const;

export const startsAMatch = (message: unknown) =>
  typeof message === "object" &&
  message !== null &&
  "type" in message &&
  message.type === messageThatStartsAMatch.type;

const count = z.unknown().refine(countOfEntries.is);

export const countsOfAMatch = z.object({
  kept: count,
  overTheSize: count,
  notRead: count,
});

const outcome = z.discriminatedUnion("kind", [
  countsOfAMatch.extend({ kind: z.literal("ended") }),
  z.object({ kind: z.literal("stopped") }),
]);

const state = z.object({ device: z.string(), outcome });

export type CountsOfAMatch = z.infer<typeof countsOfAMatch>;

export type OutcomeOfAMatch = z.infer<typeof outcome>;

export type StateOfTheMatch = z.infer<typeof state>;

const isNone = (entries: CountOfEntries) => plain(entries) === 0;

function sentencesOf(told: OutcomeOfAMatch) {
  if (told.kind === "stopped") return [theEntriesWereNotMatched];
  const { kept, overTheSize, notRead } = told;
  return [
    isNone(kept) ? noEntryIsKept : sentenceOfTheKeptEntries(kept),
    ...(isNone(overTheSize)
      ? []
      : [sentenceOfTheEntriesOverTheSize(overTheSize)]),
    ...(isNone(notRead) ? [] : [sentenceOfTheEntriesNotRead(notRead)]),
  ];
}

export function sentencesOfTheEntries(stored: unknown, device: string) {
  const read = state.safeParse(stored);
  if (!read.success || read.data.device !== device)
    return [theEntriesAreBeingMatched];
  return sentencesOf(read.data.outcome);
}
