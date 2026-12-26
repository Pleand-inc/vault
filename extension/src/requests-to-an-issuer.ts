import type { WayToAnIssuer } from "chrome-vault/src/issuers";
import type { z } from "chrome-vault/src/schemas";

const longestTimeOfARequest = 30_000;

export interface AskedOfAnIssuer {
  method: "GET" | "POST" | "DELETE";
  address: URL;
  value: string;
  body?: Record<string, string>;
}

export interface AnswerOfAnIssuer {
  status: Response["status"];
  text: string;
}

export async function answerOf(
  way: WayToAnIssuer,
  { method, address, value, body }: AskedOfAnIssuer,
) {
  const limit = new AbortController();
  const timer = setTimeout(() => limit.abort(), longestTimeOfARequest);
  try {
    const response = await way.fetch(address.href, {
      method,
      headers: {
        authorization: `Bearer ${value}` as const,
        ...(body !== undefined && { "content-type": "application/json" }),
      },
      ...(body !== undefined && { body: JSON.stringify(body) }),
      cache: "no-store",
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
      signal: limit.signal,
    });
    return {
      status: response.status,
      text: await response.text(),
    } satisfies AnswerOfAnIssuer;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function readAs<Form extends z.ZodType>(
  form: Form,
  { text }: AnswerOfAnIssuer,
) {
  try {
    return form.safeParse(JSON.parse(text)).data ?? null;
  } catch {
    return null;
  }
}
