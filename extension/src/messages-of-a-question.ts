import { z } from "chrome-vault/src/schemas";
import type { ViewOfACall } from "chrome-vault/src/view-of-a-call";
import type { ReasonOfNoAnswer } from "chrome-vault/src/words-of-a-passkey";

export const portOfAQuestion = "passkey-question";
export const documentOfTheQuestion = "popup/passkey-question.html";

const pressThatKeeps = z.object({
  kind: z.literal("keep"),
  entry: z.string().nullable(),
  held: z.string().nullable(),
});

const pressThatSignsIn = z.object({
  kind: z.literal("sign-in"),
  entry: z.string(),
  credential: z.string(),
});

const pressOfThePerson = z.discriminatedUnion("kind", [
  pressThatKeeps,
  pressThatSignsIn,
  z.object({ kind: z.enum(["open", "browser", "close"]) }),
]);

export type PressThatKeeps = z.infer<typeof pressThatKeeps>;
export type PressThatSignsIn = z.infer<typeof pressThatSignsIn>;
export type PressThatCounts = PressThatKeeps | PressThatSignsIn;
export type PressOfThePerson = z.infer<typeof pressOfThePerson>;

export const messageOfTheQuestion = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("begin"),
    token: z.string().min(1),
    shown: z.enum(["locked", "creation", "excluded", "sign-in"]).nullable(),
  }),
  z.object({ type: z.literal("drawn") }),
  z.object({ type: z.literal("press"), press: pressOfThePerson }),
]);

export type MessageOfTheQuestion = z.infer<typeof messageOfTheQuestion>;

export type MessageToTheQuestion =
  | { type: "view"; view: ViewOfACall }
  | { type: "reason"; reason: ReasonOfNoAnswer }
  | { type: "came-meanwhile"; entry: string; held: string };
