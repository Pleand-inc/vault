import assert from "node:assert/strict";

import { z } from "chrome-vault/src/schemas";
import { kindOf } from "code-checks/values/kind";
import { finite } from "code-checks/values/sets";
import type { Page } from "puppeteer-core";

const momentOfAChange = kindOf(["momentOfAChange"], finite);

const partsRecorded = ["vault-inline-box", "vault-login-question"] as const;

const changeOfAPart = z.object({
  part: z.enum(partsRecorded),
  kind: z.enum(["came", "went"]),
  at: z.unknown().refine(momentOfAChange.is),
  standing: z.array(z.enum(partsRecorded)),
  passwords: z.array(z.string()),
});

type ChangeOfAPart = z.infer<typeof changeOfAPart>;

export const recordTheParts = (page: Page) =>
  page.evaluate((parts: string) => {
    const changes = new Array<unknown>();
    Object.assign(globalThis, { changesOfTheParts: changes });
    new MutationObserver((records) => {
      for (const { addedNodes, removedNodes } of records)
        for (const [nodes, kind] of [
          [addedNodes, "came"],
          [removedNodes, "went"],
        ] as const)
          for (const node of nodes)
            if (node instanceof HTMLElement && node.matches(parts))
              changes.push({
                part: node.localName,
                kind,
                at: performance.now(),
                standing: [...document.querySelectorAll(parts)].map(
                  ({ localName }) => localName,
                ),
                passwords: [
                  ...document.querySelectorAll<HTMLInputElement>(
                    'input[type="password"]',
                  ),
                ].map(({ value }) => value),
              });
    }).observe(document.documentElement, { childList: true });
  }, partsRecorded.join());

export async function changeOf(
  page: Page,
  part: ChangeOfAPart["part"],
  kind: ChangeOfAPart["kind"],
) {
  const recorded = await page.evaluate(() =>
    JSON.stringify(Reflect.get(globalThis, "changesOfTheParts")),
  );
  const [change, ...more] = changeOfAPart
    .array()
    .parse(JSON.parse(recorded))
    .filter((each) => each.part === part && each.kind === kind);
  assert.ok(change, `no ${part} ${kind}`);
  assert.equal(more.length, 0);
  return change;
}
