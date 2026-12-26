import { issuerOfTheTests } from "chrome-vault/src/issuer-of-the-tests";

export interface NoAnswer {
  kind: "no-answer";
}

export interface Refusal {
  kind: "refused";
}

export interface AccountOfAValue {
  kind: "taken";
  account: string;
  id?: string;
}

export interface MadeKey {
  id: string;
  password: string;
}

export type AnswerAboutAValue = AccountOfAValue | Refusal | NoAnswer;

export type AnswerToAMaking =
  | { kind: "made"; key: MadeKey }
  | { kind: "not-allowed" }
  | Refusal
  | NoAnswer;

export type AnswerToASearch =
  | { kind: "found"; ids: string[] }
  | Refusal
  | NoAnswer;

export type AnswerToAnEnd = { kind: "ended" } | Refusal | NoAnswer;

export interface WayToAnIssuer {
  fetch: typeof fetch;
}

export interface Issuer {
  hosts: string[];
  about: (value: string) => Promise<AnswerAboutAValue>;
  make: (maker: string, name: string) => Promise<AnswerToAMaking>;
  find: (maker: string, name: string) => Promise<AnswerToASearch>;
  end: (maker: string, id: string) => Promise<AnswerToAnEnd>;
}

export type Issuers = Record<string, Issuer>;

export const issuersOfTheBuild = (way: WayToAnIssuer) =>
  ({ "test-issuer": issuerOfTheTests(way) }) satisfies Issuers;
