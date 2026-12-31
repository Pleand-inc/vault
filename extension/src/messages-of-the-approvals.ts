import { minutesOfAKey } from "chrome-vault/src/kinds-of-numbers";
import { z } from "chrome-vault/src/schemas";
import {
  eachUse,
  periodOfImportantKeys,
} from "chrome-vault/src/settings-of-the-keys";

const startOfAMessage = "approvals-";

const macOfACard = z.object({
  id: z.string(),
  encryptionPublicKey: z.string(),
  signaturePublicKey: z.string(),
  description: z.string(),
  seal: z.string(),
});

const keyOnACard = z.object({
  name: z.string(),
  environment: z.string().nullable(),
  held: z.enum(["once", "never", "more-than-once"]),
  isAskedEachTime: z.boolean(),
  company: z.string().nullable(),
  opensFor: z
    .union([
      eachUse,
      periodOfImportantKeys,
      z.object({ minutes: z.unknown().refine(minutesOfAKey.is) }),
    ])
    .nullable(),
});

const loginOnACard = z.object({
  id: z.string(),
  name: z.string(),
  username: z.string().nullable(),
  company: z.string().nullable(),
  site: z.string().nullable(),
});

const askedOnACard = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("keys"),
    program: z.string(),
    keys: z.array(keyOnACard),
  }),
  z.object({
    kind: z.literal("login"),
    site: z.string(),
    minutes: z.unknown().refine(minutesOfAKey.is),
    logins: z.array(loginOnACard),
  }),
]);

const confirmedCard = z.object({
  kind: z.literal("confirmed"),
  approval: z.string(),
  question: z.string(),
  mac: macOfACard,
  name: z.string(),
  askedAt: z.string(),
  asked: askedOnACard,
});

const contentsOfACard = z.discriminatedUnion("kind", [
  confirmedCard,
  z.object({ kind: z.literal("unconfirmed"), approval: z.string() }),
]);

const closed = z.object({ kind: z.enum(["locked", "not-connected"]) });

const connectedMacs = z.array(z.string()).nullable();

const replyToAList = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("listed"),
    cards: z.array(contentsOfACard),
    connectedMacs,
    aSettingWaits: z.boolean(),
  }),
  z.object({
    kind: z.literal("unread"),
    connectedMacs,
    aSettingWaits: z.boolean().nullable(),
  }),
  closed,
]);

const replyToAPreparation = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("prepared"), answer: z.string() }),
  z.object({ kind: z.literal("changed"), card: contentsOfACard }),
  z.object({ kind: z.literal("unread") }),
  closed,
]);

const replyToARequest = z.object({
  kind: z.enum([
    "taken",
    "over",
    "without-an-answer",
    "away",
    "not-taken",
    "locked",
    "not-connected",
  ]),
});

const idOfAFurtherVault = z.string().nullable();

const messageOfTheApprovals = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("approvals-list"),
    furtherVault: idOfAFurtherVault,
    readsTheMacs: z.boolean(),
    isAtAnOpening: z.boolean(),
  }),
  z.object({
    type: z.literal("approvals-prepare"),
    furtherVault: idOfAFurtherVault,
    card: confirmedCard,
    login: z.string().nullable(),
  }),
  z.object({
    type: z.literal("approvals-answer"),
    furtherVault: idOfAFurtherVault,
    approval: z.string(),
    answer: z.string().nullable(),
  }),
  z.object({
    type: z.literal("approvals-end"),
    furtherVault: idOfAFurtherVault,
    mac: z.string(),
  }),
]);

export const fieldsOfAKeyOnACard = keyOnACard.keyof().options;

export const fieldsOfALoginOnACard = loginOnACard.keyof().options;

export type MacOfACard = z.infer<typeof macOfACard>;

export type KeyOnACard = z.infer<typeof keyOnACard>;

export type TimeOnACard = NonNullable<KeyOnACard["opensFor"]>;

export type LoginOnACard = z.infer<typeof loginOnACard>;

export type AskedOnACard = z.infer<typeof askedOnACard>;

export type ConfirmedCard = z.infer<typeof confirmedCard>;

export type ContentsOfACard = z.infer<typeof contentsOfACard>;

export type ReplyToAList = z.infer<typeof replyToAList>;

export type ReplyToAPreparation = z.infer<typeof replyToAPreparation>;

export type ReplyToARequest = z.infer<typeof replyToARequest>;

export type MessageOfTheApprovals = z.infer<typeof messageOfTheApprovals>;

export type LookOfThePopup = Omit<
  Extract<MessageOfTheApprovals, { type: "approvals-list" }>,
  "type" | "furtherVault"
>;

export const isAMessageOfTheApprovals = (message: unknown) =>
  typeof message === "object" &&
  message !== null &&
  "type" in message &&
  typeof message.type === "string" &&
  message.type.startsWith(startOfAMessage);

export const messageOfTheApprovalsIn = (message: unknown) =>
  messageOfTheApprovals.parse(message);

type Send = (message: MessageOfTheApprovals) => Promise<unknown>;

export const approvalsReachedBy = (
  send: Send,
  furtherVault: MessageOfTheApprovals["furtherVault"],
) => ({
  list: async (look: LookOfThePopup) =>
    replyToAList.parse(
      await send({ type: "approvals-list", furtherVault, ...look }),
    ),
  prepare: async (card: ConfirmedCard, login: string | null) =>
    replyToAPreparation.parse(
      await send({ type: "approvals-prepare", furtherVault, card, login }),
    ),
  answer: async (approval: string, answer: string | null) =>
    replyToARequest.parse(
      await send({ type: "approvals-answer", furtherVault, approval, answer }),
    ),
  end: async (mac: string) =>
    replyToARequest.parse(
      await send({ type: "approvals-end", furtherVault, mac }),
    ),
});

export type ApprovalsOfTheBackground = ReturnType<typeof approvalsReachedBy>;
