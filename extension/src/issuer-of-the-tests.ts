import type {
  AnswerAboutAValue,
  AnswerToAMaking,
  AnswerToASearch,
  AnswerToAnEnd,
  Issuer,
  NoAnswer,
  Refusal,
  WayToAnIssuer,
} from "chrome-vault/src/issuers";
import { answerOf, readAs } from "chrome-vault/src/requests-to-an-issuer";
import { z } from "chrome-vault/src/schemas";

const host = "localhost:47319";
const addressOfTheInterface = `http://${host}` as const;

const text = z.string().min(1);

const aboutAValue = z.object({ account: text, id: text.optional() });

const madeKey = z.object({ id: text, value: text });

const foundKeys = z.object({
  keys: z.array(z.object({ id: text, name: z.string() })),
});

const noAnswer = { kind: "no-answer" } satisfies NoAnswer;

const refused = { kind: "refused" } satisfies Refusal;

const pathOf = (path: string) => new URL(path, addressOfTheInterface);

async function about(way: WayToAnIssuer, value: string) {
  const answer = await answerOf(way, {
    method: "GET",
    address: pathOf("/about"),
    value,
  });
  if (answer?.status === 401) return refused satisfies AnswerAboutAValue;
  if (answer?.status !== 200) return noAnswer satisfies AnswerAboutAValue;
  const read = readAs(aboutAValue, answer);
  return read === null
    ? (noAnswer satisfies AnswerAboutAValue)
    : ({ kind: "taken", ...read } satisfies AnswerAboutAValue);
}

async function make(way: WayToAnIssuer, maker: string, name: string) {
  const answer = await answerOf(way, {
    method: "POST",
    address: pathOf("/keys"),
    value: maker,
    body: { name },
  });
  if (answer === null) return noAnswer satisfies AnswerToAMaking;
  if (answer.status === 401 || answer.status === 403)
    return { kind: "not-allowed" } satisfies AnswerToAMaking;
  if (answer.status >= 400 && answer.status < 500)
    return refused satisfies AnswerToAMaking;
  const read = answer.status === 201 ? readAs(madeKey, answer) : null;
  return read === null
    ? (noAnswer satisfies AnswerToAMaking)
    : ({
        kind: "made",
        key: { id: read.id, password: read.value },
      } satisfies AnswerToAMaking);
}

async function find(way: WayToAnIssuer, maker: string, name: string) {
  const address = pathOf("/keys");
  address.searchParams.set("name", name);
  const answer = await answerOf(way, { method: "GET", address, value: maker });
  if (answer?.status === 401) return refused satisfies AnswerToASearch;
  if (answer?.status !== 200) return noAnswer satisfies AnswerToASearch;
  const read = readAs(foundKeys, answer);
  if (read === null) return noAnswer satisfies AnswerToASearch;
  return {
    kind: "found",
    ids: read.keys.filter((key) => key.name === name).map(({ id }) => id),
  } satisfies AnswerToASearch;
}

async function end(way: WayToAnIssuer, maker: string, id: string) {
  const answer = await answerOf(way, {
    method: "DELETE",
    address: pathOf(`/keys/${encodeURIComponent(id)}`),
    value: maker,
  });
  if (answer?.status === 204 || answer?.status === 404)
    return { kind: "ended" } satisfies AnswerToAnEnd;
  return answer !== null && answer.status >= 400 && answer.status < 500
    ? (refused satisfies AnswerToAnEnd)
    : (noAnswer satisfies AnswerToAnEnd);
}

export const issuerOfTheTests = (way: WayToAnIssuer) =>
  ({
    hosts: [host],
    about: (value) => about(way, value),
    make: (maker, name) => make(way, maker, name),
    find: (maker, name) => find(way, maker, name),
    end: (maker, id) => end(way, maker, id),
  }) satisfies Issuer;
