import {
  fieldsOfAKeyOnACard,
  fieldsOfALoginOnACard,
} from "chrome-vault/src/messages-of-the-approvals";
import type {
  AskedOnACard,
  LoginOnACard,
} from "chrome-vault/src/messages-of-the-approvals";

const areTheSame = <Row extends object>(
  ones: Row[],
  others: Row[],
  fields: (keyof Row)[],
) =>
  ones.length === others.length &&
  ones.every((row, place) =>
    fields.every(
      (field) =>
        JSON.stringify(row[field]) === JSON.stringify(others[place]?.[field]),
    ),
  );

export const areTheSameLogins = (
  ones: LoginOnACard[],
  others: LoginOnACard[],
) => areTheSame(ones, others, fieldsOfALoginOnACard);

export const canBeGiven = (asked: AskedOnACard) =>
  asked.kind === "keys"
    ? asked.keys.every(({ held }) => held === "once")
    : asked.logins.length > 0;

export function showsTheSame(one: AskedOnACard, other: AskedOnACard) {
  if (one.kind === "keys" && other.kind === "keys")
    return areTheSame(one.keys, other.keys, fieldsOfAKeyOnACard);
  return (
    one.kind === "login" &&
    other.kind === "login" &&
    areTheSameLogins(one.logins, other.logins)
  );
}
