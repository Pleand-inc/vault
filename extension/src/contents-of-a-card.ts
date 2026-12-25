import {
  nameUnderASeal,
  sealsOfAskingDevices,
} from "chrome-vault/src/account-keys";
import type { SealedDevice } from "chrome-vault/src/account-keys";
import { keyOfTheQuestionsOf } from "chrome-vault/src/asking-device-keys";
import { base64UrlOf } from "chrome-vault/src/base64url";
import type { Bytes } from "chrome-vault/src/crypto";
import { bytesStoredAs } from "chrome-vault/src/device-keys";
import { nameInTheList } from "chrome-vault/src/entry-screens";
import { isAskedEachTime } from "chrome-vault/src/keys-for-an-approval";
import type { KeysNamed } from "chrome-vault/src/keys-for-an-approval";
import type { LoginsFitting } from "chrome-vault/src/logins-for-an-approval";
import type {
  AskedOnACard,
  ConfirmedCard,
  ContentsOfACard,
  KeyOnACard,
  LoginOnACard,
  MacOfACard,
} from "chrome-vault/src/messages-of-the-approvals";
import { companyIn } from "chrome-vault/src/places-of-an-entry";
import type { CompanyOnThisDevice } from "chrome-vault/src/places-of-an-entry";
import { openedQuestion } from "chrome-vault/src/question-of-an-approval";
import type {
  KeyAsked,
  QuestionOfALogin,
  QuestionOfARun,
} from "chrome-vault/src/question-of-an-approval";
import { siteLabel } from "chrome-vault/src/site";

export interface VaultBehindACard {
  person: string;
  keyOfTheAccount: Bytes;
  keysNamed: KeysNamed;
  loginsFitting: LoginsFitting;
  companies: CompanyOnThisDevice[];
}

export interface AskedApproval {
  approval: string;
  question: Bytes;
}

interface ConfirmedApproval {
  card: ConfirmedCard;
  asked: QuestionOfARun | QuestionOfALogin;
  keyOfTheQuestions: Bytes;
}

interface SealedMac extends SealedDevice {
  id: string;
}

export const sealedMacOf = (mac: MacOfACard) =>
  ({
    id: mac.id,
    encryptionPublicKey: bytesStoredAs(mac.encryptionPublicKey),
    signaturePublicKey: bytesStoredAs(mac.signaturePublicKey),
    description: bytesStoredAs(mac.description),
    seal: bytesStoredAs(mac.seal),
  }) satisfies SealedMac;

const macOfACard = (mac: SealedMac) =>
  ({
    id: mac.id,
    encryptionPublicKey: base64UrlOf(mac.encryptionPublicKey),
    signaturePublicKey: base64UrlOf(mac.signaturePublicKey),
    description: base64UrlOf(mac.description),
    seal: base64UrlOf(mac.seal),
  }) satisfies MacOfACard;

function keyOnACard(
  { name, environment }: KeyAsked,
  { keyMinutes, askedMinutes }: QuestionOfARun,
  { keysNamed, companies }: VaultBehindACard,
) {
  const [first, ...further] = keysNamed({ name, environment });
  const asked = { name, environment };
  if (first === undefined)
    return {
      ...asked,
      held: "never",
      isAskedEachTime: false,
      company: null,
      opensFor: null,
    } satisfies KeyOnACard;
  if (further.length > 0)
    return {
      ...asked,
      held: "more-than-once",
      isAskedEachTime: [first, ...further].some(isAskedEachTime),
      company: null,
      opensFor: null,
    } satisfies KeyOnACard;
  return {
    ...asked,
    held: "once",
    isAskedEachTime: isAskedEachTime(first),
    company: companyIn(first.entry, companies),
    opensFor: isAskedEachTime(first) ? askedMinutes : keyMinutes,
  } satisfies KeyOnACard;
}

const lookTheSame = (one: LoginOnACard, other: LoginOnACard) =>
  one.name === other.name &&
  one.username === other.username &&
  one.company === other.company;

function loginsOnACard(
  page: string,
  { loginsFitting, companies }: VaultBehindACard,
) {
  const logins = loginsFitting(page).map(
    (entry) =>
      ({
        id: entry.id,
        name: nameInTheList(entry),
        username: entry.username || null,
        company: companyIn(entry, companies),
        site: siteLabel(entry.url),
      }) satisfies LoginOnACard,
  );
  return logins.map((login) => {
    const alike = logins.filter((other) => lookTheSame(login, other));
    return {
      ...login,
      site: alike.length > 1 ? login.site : null,
    } satisfies LoginOnACard;
  });
}

function askedOnACard(
  question: QuestionOfARun | QuestionOfALogin,
  vault: VaultBehindACard,
) {
  if (question.kind === "login")
    return {
      kind: "login",
      site: siteLabel(question.page),
      minutes: question.minutes,
      logins: loginsOnACard(question.page, vault),
    } satisfies AskedOnACard;
  return {
    kind: "keys",
    program: question.program,
    keys: question.keys.map((key) => keyOnACard(key, question, vault)),
  } satisfies AskedOnACard;
}

export async function confirmedApproval(
  { approval, question }: AskedApproval,
  mac: SealedMac,
  vault: VaultBehindACard,
) {
  const name = await nameUnderASeal(
    vault.keyOfTheAccount,
    mac,
    sealsOfAskingDevices,
  );
  if (name === null) return null;
  const keyOfTheQuestions = await keyOfTheQuestionsOf(vault.keyOfTheAccount, {
    encryption: mac.encryptionPublicKey,
    signature: mac.signaturePublicKey,
  });
  const opened = await openedQuestion(
    keyOfTheQuestions,
    { person: vault.person, device: mac.id },
    question,
  );
  if (opened === null) return null;
  return {
    asked: opened,
    keyOfTheQuestions,
    card: {
      kind: "confirmed",
      approval,
      question: base64UrlOf(question),
      mac: macOfACard(mac),
      name,
      askedAt: opened.askedAt,
      asked: askedOnACard(opened, vault),
    },
  } satisfies ConfirmedApproval;
}

export const unconfirmedCard = (approval: string) =>
  ({ kind: "unconfirmed", approval }) satisfies ContentsOfACard;
