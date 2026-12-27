import assert from "node:assert/strict";

const waysToWrite = (text: string) => [
  text,
  ...[0, 1, 2].flatMap((before) => {
    const bytes = Buffer.concat([Buffer.alloc(before), Buffer.from(text)]);
    const whole = bytes.subarray(0, bytes.length - (bytes.length % 3));
    const from = before === 0 ? 0 : 4;
    return [
      whole.toString("base64").slice(from),
      whole.toString("base64url").slice(from),
    ];
  }),
];

export const isWrittenIn = (written: string, text: string) =>
  waysToWrite(text).some((way) => written.includes(way));

export function assertNoneIsIn(written: string, texts: string[]) {
  assert.deepEqual(
    texts.filter((text) => isWrittenIn(written, text)),
    [],
  );
}
