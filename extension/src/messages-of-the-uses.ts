import { countOfUses } from "chrome-vault/src/kinds-of-numbers";
import { z } from "chrome-vault/src/schemas";

const typeOfTheMessage = "uses-at-the-computers";

const messageForTheUses = z.object({
  type: z.literal(typeOfTheMessage),
  furtherVault: z.string().nullable(),
});

const useAtAComputer = z.object({
  entry: z.string(),
  from: z.string(),
  first: z.iso.datetime(),
  last: z.iso.datetime(),
  times: z.unknown().refine(countOfUses.is),
});

const usesAtTheComputers = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("none") }),
  z.object({ kind: z.literal("unread") }),
  z.object({ kind: z.literal("read"), lines: z.array(useAtAComputer) }),
]);

export type UseAtAComputer = z.infer<typeof useAtAComputer>;

export type UsesAtTheComputers = z.infer<typeof usesAtTheComputers>;

export const noComputers = { kind: "none" } satisfies UsesAtTheComputers;

export const computersWereNotRead = {
  kind: "unread",
} satisfies UsesAtTheComputers;

export const asksForTheUses = (message: unknown) =>
  messageForTheUses.safeParse(message).success;

export const furtherVaultAskedFor = (message: unknown) =>
  messageForTheUses.parse(message).furtherVault;

export async function usesAskedOfTheBackground(furtherVault: string | null) {
  const message = {
    type: typeOfTheMessage,
    furtherVault,
  } satisfies z.infer<typeof messageForTheUses>;
  try {
    return usesAtTheComputers.parse(await chrome.runtime.sendMessage(message));
  } catch {
    return computersWereNotRead;
  }
}
